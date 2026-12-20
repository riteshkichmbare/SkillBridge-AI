/** Multiple-choice mock interview (S11-S15) and the list of results. Owner: Shreya. */
import { Router } from 'express'
import { z } from 'zod'
import { requireSeeker } from '../../core/auth.js'
import { day } from '../../core/dates.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { limitPerUser, toId } from '../../core/requests.js'
import { findOwnMatch, matchToJson } from '../matching/service.js'
import { awardBadge, badgeToJson, PASS_MARK } from '../badges/service.js'
import { notify } from '../notifications/service.js'
import { useAi } from '../payments/usage.js'
import { findStandard } from '../skills/standard.js'
import { OPTION_COUNT, QUESTION_COUNT, pickSkills, writeQuestions } from './questions.js'
import { createReport, scoreTest, testTitle } from './scoring.js'

const StartBody = z.object({ match_id: z.int32('Run a job match first.') }, 'Run a job match first.')

const SkillBody = z.object(
  { skill: z.string('Choose a skill.').trim().min(1, 'Choose a skill.').max(100, 'Choose a skill from the list.') },
  'Choose a skill.',
)

const AnswerBody = z.object(
  {
    question_id: z.int32('Question not found.'),
    choice: z
      .int32('Choose an option.')
      .min(0, 'Choose an option.')
      .max(OPTION_COUNT - 1, 'Choose an option.'),
  },
  'Choose an option.',
)

const details = { job: true, answers: { orderBy: { position: 'asc' } } }

// A skill test has a clock, like a job test, so there is no time to look every answer up. A little extra for a slow network.
export const SKILL_TEST_MINUTES = 15
const GRACE_MS = 30_000
// Tries on one skill in a week. Each try has new questions, and the correct answers are shown afterwards.
export const SKILL_TRIES = 3
const WEEK_MS = 7 * 24 * 60 * 60 * 1000

const endsAt = ({ skill, createdAt }) => (skill ? new Date(createdAt.getTime() + SKILL_TEST_MINUTES * 60_000) : null)
const timeIsUp = (interview) => interview.skill && Date.now() > endsAt(interview).getTime() + GRACE_MS

// Without the correct options and explanations: those are only shown once the test is finished.
const toJson = ({ id, job, skill, status, answers, createdAt }) => ({
  id,
  title: testTitle({ job, skill }),
  skill,
  ...(skill && { pass_mark: PASS_MARK, ends_at: endsAt({ skill, createdAt }).toISOString() }),
  status,
  questions: answers.map(({ id, skill, question, options, chosenOption }) => ({
    id,
    skill,
    text: question,
    options,
    chosen: chosenOption,
  })),
})

/** The interview in the address, if it belongs to this user. */
async function findOwnInterview(req) {
  const interview = await db.interview.findFirst({
    where: { id: toId(req.params.interviewId), userId: req.user.id },
    include: details,
  })
  if (!interview) throw new HttpError(404, 'Interview not found.')
  return interview
}

/**
 * The standard name of a skill that can be tested: a common skill (skills/standard.js) or one already
 * found in a resume or a job. Anything else is refused, so the AI only ever gets real skill names.
 */
async function findTestableSkill(name) {
  const standard = findStandard(name)
  if (standard) return standard.name
  // MySQL ignores upper and lower case here.
  const known = await db.skill.findUnique({ where: { name } })
  if (!known) throw new HttpError(422, 'Choose a skill from the list.')
  return known.name
}

/** Writes the questions and saves the test. `link` is its `jobId` or its `skill`. */
async function createTest(userId, title, skills, link) {
  await useAi(userId, 'interview')
  const questions = await writeQuestions(title, skills)
  const interview = await db.interview.create({
    data: { userId, ...link, answers: { create: questions.map((question, i) => ({ ...question, position: i + 1 })) } },
    include: details,
  })
  return toJson(interview)
}

/** A test of 10 questions on one skill, if the user has tries left this week. */
async function createSkillTest(userId, skill) {
  const tries = await db.interview.findMany({
    where: { userId, skill, createdAt: { gte: new Date(Date.now() - WEEK_MS) } },
    select: { createdAt: true },
    orderBy: { createdAt: 'asc' },
  })
  if (tries.length >= SKILL_TRIES) {
    const again = new Date(tries[0].createdAt.getTime() + WEEK_MS).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', timeZone: 'Asia/Kolkata' })
    throw new HttpError(429, `You have taken the ${skill} test ${SKILL_TRIES} times this week. Practise with your roadmap, and try again on ${again}.`)
  }
  return createTest(userId, `${skill} skill test`, Array(QUESTION_COUNT).fill({ skill, status: 'verify' }), { skill })
}

export function interviewsRouter() {
  const router = Router()
  // Starting uses AI tokens, which are limited.
  const limitStarts = limitPerUser(10, 'Too many interviews. Please try again in 15 minutes.')
  const limitAnswers = limitPerUser(200, 'Too many answers. Please try again in 15 minutes.')

  router.post('/interviews', requireSeeker, limitStarts, async (req, res) => {
    const { match_id } = validate(StartBody, req.body)
    const match = await findOwnMatch(req.user.id, match_id)
    const { title, gaps, strong } = matchToJson(match)
    const skills = pickSkills(gaps, strong)
    if (!skills.length) throw new HttpError(422, 'This match has no skills to ask about.')

    res.status(201).json(await createTest(req.user.id, title, skills, { jobId: match.jobId }))
  })

  // A test on one skill. Passing it with 80% or more earns the skill's badge.
  router.post('/interviews/skill', requireSeeker, limitStarts, async (req, res) => {
    const { skill } = validate(SkillBody, req.body)
    res.status(201).json(await createSkillTest(req.user.id, await findTestableSkill(skill)))
  })

  // A new test on the skills that the user got wrong in a finished test, or a skill test taken again.
  router.post('/interviews/:interviewId/retry', requireSeeker, limitStarts, async (req, res) => {
    const old = await findOwnInterview(req)
    if (old.status !== 'completed') throw new HttpError(409, 'Finish this test first.')
    if (old.skill) return res.status(201).json(await createSkillTest(req.user.id, old.skill))
    const { weak } = createReport(old.answers)
    if (!weak.length) throw new HttpError(422, 'You got every skill right. There is nothing to practise again.')

    const gaps = weak.map((skill, i) => ({ skill, status: 'weak', rank: i + 1 }))
    res.status(201).json(await createTest(req.user.id, old.job.title, pickSkills(gaps, []), { jobId: old.jobId }))
  })

  // Every finished test, newest first, for the results page.
  router.get('/interviews', requireSeeker, async (req, res) => {
    const interviews = await db.interview.findMany({
      where: { userId: req.user.id, status: 'completed' },
      include: details,
      orderBy: { id: 'desc' },
    })
    res.json(
      interviews.map(({ id, job, skill, createdAt, answers }) => ({
        id,
        title: testTitle({ job, skill }),
        skill,
        date: day(createdAt),
        ...scoreTest(answers),
      })),
    )
  })

  // Lets the user go on after refreshing the page.
  router.get('/interviews/:interviewId', requireSeeker, async (req, res) => {
    res.json(toJson(await findOwnInterview(req)))
  })

  // An answer can be changed until the test is finished. Nothing tells the user yet if it is right.
  router.post('/interviews/:interviewId/answers', requireSeeker, limitAnswers, async (req, res) => {
    const { question_id, choice } = validate(AnswerBody, req.body)
    const interview = await findOwnInterview(req)
    const row = interview.answers.find(({ id }) => id === question_id)
    if (!row) throw new HttpError(404, 'Question not found.')
    if (timeIsUp(interview)) throw new HttpError(409, 'The time for this test is up. Open the report to see your score.')
    // Only while the test is open: an answer sent at the same moment as the report must not count.
    const { count } = await db.interviewAnswer.updateMany({
      where: { id: row.id, interview: { status: 'in_progress' } },
      data: { chosenOption: choice },
    })
    if (!count) throw new HttpError(409, 'This test is already finished.')
    res.json({ id: row.id, chosen: choice })
  })

  // Asking for the report finishes the test. Questions without an answer count as wrong.
  router.get('/interviews/:interviewId/report', requireSeeker, async (req, res) => {
    const interview = await findOwnInterview(req)
    const { id, skill, createdAt, status, answers } = interview
    const title = testTitle(interview)
    const report = createReport(answers)
    let change = { earned: false, improved: false }
    // Only the request that finishes the test gives the badge, even if two arrive at once.
    const finished = status !== 'completed' && (await db.interview.updateMany({ where: { id, status: 'in_progress' }, data: { status: 'completed', overallScore: report.percent } })).count
    if (finished) {
      change = await awardBadge(req.user.id, interview, report.percent)
      // A new badge sends its own notification.
      if (!change.earned && !change.improved) {
        // The report is shown either way, so a failed notification only goes in the terminal.
        await notify(req.user.id, {
          kind: 'result',
          key: String(id),
          title: 'Your test result is ready',
          body: `You scored ${report.percent}% on the ${skill ? title : `${title} test`}. See which skills to practise next.`,
          link: 'results',
        }).catch((error) => console.error(`Could not save the result notification. (${error.message})`))
      }
    }
    const badge = skill && (await db.skillBadge.findUnique({ where: { userId_skill: { userId: req.user.id, skill } } }))
    res.json({
      id,
      title,
      skill,
      date: day(createdAt),
      ...report,
      ...(skill && {
        pass_mark: PASS_MARK,
        passed: report.percent >= PASS_MARK,
        badge: badge ? { ...badgeToJson(badge), earned_now: change.earned, improved_now: change.improved } : null,
      }),
    })
  })

  return router
}
