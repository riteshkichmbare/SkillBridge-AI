/** Learning roadmap (S6-S10). Owner: Shreya. */
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { requireUser } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { findOwnMatch, Id } from '../matching/service.js'
import { skillKey } from '../skills/standard.js'
import { schedule, suggestTasks } from './plan.js'
import { findResource } from './resources.js'

const DAY = 24 * 60 * 60 * 1000
const PRACTICE_HOURS = 2

const skillNames = z.array(z.string().trim().min(1).max(100)).max(50)

const RoadmapBody = z.object(
  {
    match_id: z.int32('Run a job match first.'),
    hours: z
      .int('Enter your hours per week as a whole number.')
      .min(1, 'Enter at least 1 hour per week.')
      .max(60, 'Enter at most 60 hours per week.'),
    target_date: z.iso.date('Choose a target date.'),
    // Skills the user marked as "I already know this".
    exclude: skillNames.default([]),
  },
  'Run a job match first.',
)

const ItemBody = z.object({ done: z.boolean('Tick or untick the task.') }, 'Tick or untick the task.')

const TopicsBody = z.object({ topics: skillNames.min(1, 'Choose at least one topic.') }, 'Choose at least one topic.')

const details = { job: true, items: { orderBy: [{ week: 'asc' }, { id: 'asc' }] } }

const toJson = ({ id, jobId, job, items }, note = '') => ({
  id,
  job_id: jobId,
  title: job.title,
  note,
  items: items.map((item) => ({
    id: item.id,
    week: item.week,
    topic: item.topic,
    hours: item.estimatedHours,
    task: item.task,
    resource: findResource(item.topic),
    done: item.completed,
  })),
})

function countWeeks(targetDate) {
  const days = (targetDate - Date.now()) / DAY
  if (days <= 0) throw new HttpError(422, 'Choose a target date after today.')
  if (days > 366) throw new HttpError(422, 'Choose a target date within a year.')
  return Math.ceil(days / 7)
}

export function roadmapsRouter() {
  const router = Router()

  // Every roadmap uses AI tokens, which are limited.
  const limitRoadmaps = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    keyGenerator: (req) => String(req.user.id),
    message: { detail: 'Too many roadmaps. Please try again in 15 minutes.' },
  })

  router.get('/roadmaps', requireUser, async (req, res) => {
    const roadmaps = await db.roadmap.findMany({
      where: { userId: req.user.id },
      include: details,
      orderBy: { id: 'desc' },
    })
    res.json(roadmaps.map((roadmap) => toJson(roadmap)))
  })

  router.post('/roadmaps', requireUser, limitRoadmaps, async (req, res) => {
    const { match_id, hours, target_date, exclude } = validate(RoadmapBody, req.body)
    const targetDate = new Date(target_date)
    const weeks = countWeeks(targetDate)
    const { jobId, job, gaps } = await findOwnMatch(req.user.id, match_id)
    const known = new Set(exclude.map(skillKey))
    const toLearn = gaps.filter(({ skill }) => !known.has(skillKey(skill)))
    if (!toLearn.length) throw new HttpError(422, 'This match has no skill gaps left to plan.')

    const tasks = await suggestTasks(job.title, toLearn, hours)
    const { items, leftOut } = schedule(tasks, hours, weeks)
    const roadmap = await db.roadmap.create({
      data: {
        userId: req.user.id,
        jobId,
        weeklyHours: hours,
        targetDate,
        items: {
          create: items.map(({ week, topic, task, hours: estimatedHours }) => ({
            week,
            topic,
            task,
            estimatedHours,
          })),
        },
      },
      include: details,
    })
    const note = leftOut.length
      ? `Not everything fits before your target date. Add hours or choose a later date to cover all of: ${leftOut.join(', ')}.`
      : ''
    res.status(201).json(toJson(roadmap, note))
  })

  router.patch('/roadmaps/:roadmapId/items/:itemId', requireUser, async (req, res) => {
    const { done } = validate(ItemBody, req.body)
    const roadmapId = Id.safeParse(req.params.roadmapId).data
    const id = Id.safeParse(req.params.itemId).data
    const item =
      roadmapId &&
      id &&
      (await db.roadmapItem.findFirst({ where: { id, roadmapId, roadmap: { userId: req.user.id } } }))
    if (!item) throw new HttpError(404, 'Task not found.')
    await db.roadmapItem.update({ where: { id }, data: { completed: done } })
    res.json({ id, done })
  })

  // Weak topics from an interview go into the last week of the newest roadmap (S15).
  router.post('/roadmaps/topics', requireUser, async (req, res) => {
    const { topics } = validate(TopicsBody, req.body)
    const roadmap = await db.roadmap.findFirst({
      where: { userId: req.user.id },
      include: details,
      orderBy: { id: 'desc' },
    })
    if (!roadmap) throw new HttpError(409, 'Build a roadmap first.')
    const week = roadmap.items.at(-1)?.week ?? 1
    const planned = new Set(roadmap.items.map(({ task }) => task))
    const data = [...new Set(topics)]
      .map((topic) => ({
        roadmapId: roadmap.id,
        week,
        topic,
        task: `Practise interview questions about ${topic}.`,
        estimatedHours: PRACTICE_HOURS,
      }))
      .filter(({ task }) => !planned.has(task))
    await db.roadmapItem.createMany({ data })
    res.json(toJson(await db.roadmap.findUniqueOrThrow({ where: { id: roadmap.id }, include: details })))
  })

  return router
}
