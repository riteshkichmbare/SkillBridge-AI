/** Multiple-choice mock interview (S11-S15) and the list of results. Owner: Shreya. */
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { requireUser } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { findOwnMatch, Id, matchToJson } from '../matching/service.js'
import { notify } from '../notifications/service.js'
import { OPTION_COUNT, pickSkills, writeQuestions } from './questions.js'
import { createReport, scoreTest } from './scoring.js'

const StartBody = z.object({ match_id: z.int32('Run a job match first.') }, 'Run a job match first.')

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
const toJson = ({ id, job, status, answers }) => ({
  id,
  title: job.title,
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

  router.post('/interviews', requireUser, limitStarts, async (req, res) => {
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

  // A new test on the skills that the user got wrong in a finished test.
  router.post('/interviews/:interviewId/retry', requireUser, limitStarts, async (req, res) => {
    const old = await findOwnInterview(req)
    if (old.status !== 'completed') throw new HttpError(409, 'Finish this test first.')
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
  router.get('/interviews', requireUser, async (req, res) => {
    const interviews = await db.interview.findMany({
      where: { userId: req.user.id, status: 'completed' },
      include: details,
      orderBy: { id: 'desc' },
    })
    res.json(
      interviews.map(({ id, job, createdAt, answers }) => ({
        id,
        title: job.title,
        date: date(createdAt),
        ...scoreTest(answers),
      })),
    )
  })

  // Lets the user go on after refreshing the page.
  router.get('/interviews/:interviewId', requireUser, async (req, res) => {
    res.json(toJson(await findOwnInterview(req)))
  })

  // An answer can be changed until the test is finished. Nothing tells the user yet if it is right.
  router.post('/interviews/:interviewId/answers', requireUser, limitAnswers, async (req, res) => {
    const { question_id, choice } = validate(AnswerBody, req.body)
    const { status, answers } = await findOwnInterview(req)
    const row = answers.find(({ id }) => id === question_id)
    if (!row) throw new HttpError(404, 'Question not found.')
    if (status === 'completed') throw new HttpError(409, 'This test is already finished.')

    await db.interviewAnswer.update({ where: { id: row.id }, data: { chosenOption: choice } })
    res.json({ id: row.id, chosen: choice })
  })

  // Asking for the report finishes the test. Questions without an answer count as wrong.
  router.get('/interviews/:interviewId/report', requireUser, async (req, res) => {
    const { id, job, createdAt, status, answers } = await findOwnInterview(req)
    const report = createReport(answers)
    if (status !== 'completed') {
      await db.interview.update({
        where: { id },
        data: { status: 'completed', overallScore: report.percent },
      })
      // The report is shown either way, so a failed notification only goes in the terminal.
      await notify(req.user.id, {
        kind: 'result',
        key: String(id),
        title: 'Your test result is ready',
        body: `You scored ${report.percent}% on the ${job.title} test. See which skills to practise next.`,
        link: 'results',
      }).catch((error) => console.error(`Could not save the result notification. (${error.message})`))
    }
    res.json({ id, title: job.title, date: date(createdAt), ...report })
  })

  return router
}
