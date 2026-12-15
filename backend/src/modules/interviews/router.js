/** Multiple-choice mock interview (S11-S15) and the list of results. Owner: Shreya. */
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { requireSeeker } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { findOwnMatch, Id, matchToJson } from '../matching/service.js'
import { awardBadge, badgeToJson, PASS_MARK } from '../badges/service.js'
import { notify } from '../notifications/service.js'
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

// Without the correct options and explanations: those are only shown once the test is finished.
const toJson = ({ id, job, skill, status, answers }) => ({
  id,
  title: testTitle({ job, skill }),
  skill,
  ...(skill && { pass_mark: PASS_MARK }),
  status,
  questions: answers.map(({ id, skill, question, options, chosenOption }) => ({
    id,
    skill,
    text: question,
    options,
    chosen: chosenOption,
  })),
})

const date = (moment) => moment.toISOString().slice(0, 10)

/** The interview in the address, if it belongs to this user. */
async function findOwnInterview(req) {
  const id = Id.safeParse(req.params.interviewId)
  const interview =
    id.success &&
    (await db.interview.findFirst({ where: { id: id.data, userId: req.user.id }, include: details }))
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

/** Writes a test of 10 questions on one skill and saves it. */
async function createSkillTest(userId, skill) {
  const questions = await writeQuestions(
    `${skill} skill test`,
    Array.from({ length: QUESTION_COUNT }, () => ({ skill, status: 'verify' })),
  )
  return db.interview.create({
    data: { userId, skill, answers: { create: questions.map((question, i) => ({ ...question, position: i + 1 })) } },
    include: details,
  })
}

const limitPerUser = (limit, detail) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    keyGenerator: (req) => String(req.user.id),
    message: { detail },
  })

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

    const questions = await writeQuestions(title, skills)
    const interview = await db.interview.create({
      data: {
        userId: req.user.id,
        jobId: match.jobId,
        answers: { create: questions.map((question, i) => ({ ...question, position: i + 1 })) },
      },
      include: details,
    })
    res.status(201).json(toJson(interview))
  })

  // A test on one skill. Passing it with 80% or more earns the skill's badge.
  router.post('/interviews/skill', requireSeeker, limitStarts, async (req, res) => {
    const { skill } = validate(SkillBody, req.body)
    res.status(201).json(toJson(await createSkillTest(req.user.id, await findTestableSkill(skill))))
  })

  // A new test on the skills that the user got wrong in a finished test, or a skill test taken again.
  router.post('/interviews/:interviewId/retry', requireSeeker, limitStarts, async (req, res) => {
    const old = await findOwnInterview(req)
    if (old.status !== 'completed') throw new HttpError(409, 'Finish this test first.')
    if (old.skill) return res.status(201).json(toJson(await createSkillTest(req.user.id, old.skill)))
    const { weak } = createReport(old.answers)
    if (!weak.length) throw new HttpError(422, 'You got every skill right. There is nothing to practise again.')

    const gaps = weak.map((skill, i) => ({ skill, status: 'weak', rank: i + 1 }))
    const questions = await writeQuestions(old.job.title, pickSkills(gaps, []))
    const interview = await db.interview.create({
      data: {
        userId: req.user.id,
        jobId: old.jobId,
        answers: { create: questions.map((question, i) => ({ ...question, position: i + 1 })) },
      },
      include: details,
    })
    res.status(201).json(toJson(interview))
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
        date: date(createdAt),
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
    const { status, answers } = await findOwnInterview(req)
    const row = answers.find(({ id }) => id === question_id)
    if (!row) throw new HttpError(404, 'Question not found.')
    if (status === 'completed') throw new HttpError(409, 'This test is already finished.')

    await db.interviewAnswer.update({ where: { id: row.id }, data: { chosenOption: choice } })
    res.json({ id: row.id, chosen: choice })
  })

  // Asking for the report finishes the test. Questions without an answer count as wrong.
  router.get('/interviews/:interviewId/report', requireSeeker, async (req, res) => {
    const interview = await findOwnInterview(req)
    const { id, skill, createdAt, status, answers } = interview
    const title = testTitle(interview)
    const report = createReport(answers)
    let change = { earned: false, improved: false }
    if (status !== 'completed') {
      await db.interview.update({
        where: { id },
        data: { status: 'completed', overallScore: report.percent },
      })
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
      date: date(createdAt),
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
