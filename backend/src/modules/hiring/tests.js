/** The skill test of a job: ten questions on its must-have skills, with one try and a time limit. Owner: Shreya. */
import { Router } from 'express'
import { z } from 'zod'
import { requireSeeker } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { limitPerUser, toId } from '../../core/requests.js'
import { OPTION_COUNT, QUESTION_COUNT, writeQuestions } from '../interviews/questions.js'
import { listSkills, withSkills } from '../matching/service.js'

export const TEST_MINUTES = 15
// For the last answer of a slow connection.
const GRACE_MS = 30_000
const OPEN_STAGES = ['applied', 'shortlisted', 'interview']

/** What `testResult` needs. The questions stay in the database. */
export const testColumns = { postId: true, correct: true, total: true, leaves: true, endsAt: true, finishedAt: true }

const isDone = ({ finishedAt, endsAt }) => Boolean(finishedAt) || Date.now() > endsAt.getTime() + GRACE_MS

/** The result of a test, or null while it is not done. Time running out finishes it too. */
export const testResult = (test) =>
  test && isDone(test)
    ? { percent: Math.round((test.correct / test.total) * 100), correct: test.correct, total: test.total, leaves: test.leaves }
    : null

const SaveBody = z.object(
  {
    chosen: z.array(z.int().min(0).max(OPTION_COUNT - 1).nullable()).length(QUESTION_COUNT),
    // How often the applicant left the page. The recruiter sees it.
    leaves: z.int().min(0).max(1000).default(0),
    finish: z.boolean().default(false),
  },
  'Choose an option.',
)

const resultForSeeker = (test) => {
  const result = testResult(test)
  return result && { percent: result.percent, correct: result.correct, total: result.total }
}

/** Without the correct options. They are never shown, so nobody can pass them on. */
const testToJson = (title, test) => {
  const result = resultForSeeker(test)
  return {
    title,
    minutes: TEST_MINUTES,
    started: true,
    result,
    ...(!result && {
      seconds_left: Math.max(0, Math.round((test.endsAt - Date.now()) / 1000)),
      questions: test.questions.map(({ skill, question, options }) => ({ skill, text: question, options })),
      chosen: test.chosen,
      leaves: test.leaves,
    }),
  }
}

export function jobTestsRouter() {
  const router = Router()
  // Starting uses AI tokens, which are limited.
  const limitStarts = limitPerUser(10, 'Too many tests. Please try again in 15 minutes.')

  /** The user's application in the address, with its job and test. */
  async function find(req) {
    const application = await db.application.findFirst({
      where: { id: toId(req.params.applicationId), userId: req.user.id },
      include: { post: { include: withSkills } },
    })
    if (!application) throw new HttpError(404, 'Application not found.')
    const { postId, userId, post, stage } = application
    const ids = { postId, userId }
    return { post, stage, ids, test: await db.jobTest.findUnique({ where: { postId_userId: ids } }) }
  }

  // Before starting: is there a test, and is it done?
  router.get('/applications/:applicationId/test', requireSeeker, async (req, res) => {
    const { post, test } = await find(req)
    if (!test && !post.hasTest) throw new HttpError(404, 'This job has no skill test.')
    res.json({ title: post.title, minutes: TEST_MINUTES, started: Boolean(test), result: resultForSeeker(test) })
  })

  // Starts the test, or goes on with it after a refresh. The clock keeps running either way.
  router.post('/applications/:applicationId/test', requireSeeker, limitStarts, async (req, res) => {
    const { post, stage, ids, test } = await find(req)
    if (test) return res.json(testToJson(post.title, test))
    if (!post.hasTest) throw new HttpError(404, 'This job has no skill test.')
    if (!OPEN_STAGES.includes(stage)) throw new HttpError(409, 'The company has already decided on this application.')
    const skills = listSkills(post).filter(({ importance }) => importance === 'required')
    // With only a few skills, each gets more than one question.
    const asked = Array.from({ length: QUESTION_COUNT }, (_, i) => ({ skill: skills[i % skills.length].name, status: 'verify' }))
    const questions = await writeQuestions(post.title, asked)
    let created
    try {
      created = await db.jobTest.create({
        data: {
          ...ids,
          questions: questions.map(({ skill, question, options, correctOption }) => ({ skill, question, options, correctOption })),
          chosen: questions.map(() => null),
          total: questions.length,
          endsAt: new Date(Date.now() + TEST_MINUTES * 60_000),
        },
      })
    } catch (error) {
      // Started twice at the same moment: both get the first one.
      if (error.code !== 'P2002') throw error
      created = await db.jobTest.findUniqueOrThrow({ where: { postId_userId: ids } })
    }
    res.status(201).json(testToJson(post.title, created))
  })

  // Saves the answers so far. After the time is up, the ones saved before count.
  router.put('/applications/:applicationId/test', requireSeeker, async (req, res) => {
    const { chosen, leaves, finish } = validate(SaveBody, req.body)
    const { ids, test } = await find(req)
    if (!test) throw new HttpError(404, 'Start the test first.')
    if (!isDone(test)) {
      const correct = test.questions.filter(({ correctOption }, i) => chosen[i] === correctOption).length
      await db.jobTest.updateMany({
        where: { ...ids, finishedAt: null },
        data: { chosen, correct, leaves: Math.max(leaves, test.leaves), ...(finish && { finishedAt: new Date() }) },
      })
    }
    res.json({ result: resultForSeeker(await db.jobTest.findUniqueOrThrow({ where: { postId_userId: ids } })) })
  })

  return router
}
