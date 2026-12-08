/** AI mock interview (S11-S15). Owner: Shreya. */
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { requireUser } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { findOwnMatch, Id, matchToJson } from '../matching/service.js'
import { pickSkills, writeQuestions } from './questions.js'
import { createReport, isScored, scoreAnswer } from './scoring.js'

const MAX_ANSWER = 5000

const StartBody = z.object({ match_id: z.int32('Run a job match first.') }, 'Run a job match first.')

const AnswerBody = z.object(
  {
    question_id: z.int32('Question not found.'),
    // Empty means "not answered".
    text: z.string('Enter your answer.').trim().max(MAX_ANSWER, `Use at most ${MAX_ANSWER} characters.`),
  },
  'Enter your answer.',
)

const details = { job: true, answers: { orderBy: { position: 'asc' } } }

// Without the sample answers: those are for the report.
const toJson = ({ id, job, status, answers }) => ({
  id,
  title: job.title,
  status,
  questions: answers.map(({ id, skill, question }) => ({ id, skill, text: question })),
})

const answerToJson = (row) =>
  isScored(row)
    ? { correctness: row.correctness, depth: row.depth, clarity: row.clarity, reason: row.feedback }
    : { notAnswered: true }

/** The interview in the address, if it belongs to this user. */
async function findOwnInterview(req) {
  const id = Id.safeParse(req.params.interviewId)
  const interview =
    id.success &&
    (await db.interview.findFirst({ where: { id: id.data, userId: req.user.id }, include: details }))
  if (!interview) throw new HttpError(404, 'Interview not found.')
  return interview
}

/** Starting and answering use AI tokens, which are limited. */
const limitPerUser = (limit, detail) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    keyGenerator: (req) => String(req.user.id),
    message: { detail },
  })

export function interviewsRouter() {
  const router = Router()
  const limitStarts = limitPerUser(10, 'Too many interviews. Please try again in 15 minutes.')
  const limitAnswers = limitPerUser(60, 'Too many answers. Please try again in 15 minutes.')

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

  // Lets the user go on after refreshing the page.
  router.get('/interviews/:interviewId', requireUser, async (req, res) => {
    res.json(toJson(await findOwnInterview(req)))
  })

  router.post('/interviews/:interviewId/answers', requireUser, limitAnswers, async (req, res) => {
    const { question_id, text } = validate(AnswerBody, req.body)
    const { status, answers } = await findOwnInterview(req)
    const row = answers.find(({ id }) => id === question_id)
    if (!row) throw new HttpError(404, 'Question not found.')
    // Sent again, for example after a refresh: the first scores stay, without asking the AI twice.
    if (isScored(row)) return res.json(answerToJson(row))
    if (status === 'completed') throw new HttpError(409, 'This interview is already finished.')

    const scores = text ? await scoreAnswer(row, text) : {}
    const saved = await db.interviewAnswer.update({
      where: { id: row.id },
      data: { answer: text, ...scores },
    })
    res.json(answerToJson(saved))
  })

  // Asking for the report finishes the interview. Questions without an answer stay "not answered".
  router.get('/interviews/:interviewId/report', requireUser, async (req, res) => {
    const { id, status, answers } = await findOwnInterview(req)
    const report = createReport(answers)
    if (status !== 'completed') {
      await db.interview.update({
        where: { id },
        data: { status: 'completed', overallScore: report.average },
      })
    }
    res.json({ ...report, average: report.average ?? 0 })
  })

  return router
}
