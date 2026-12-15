/** Learning roadmap (S6-S10). Owner: Shreya. */
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { requireSeeker } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { Gap } from '../gaps/schemas.js'
import { skillKey } from '../skills/standard.js'
import { gameFor } from './game.js'
import { planRoadmap, schedule } from './plan.js'
import { loadResources } from './resources.js'
import { videosFor } from './videos.js'

const MAX_DAYS = 366
const PRACTICE_HOURS = 2
const PRACTICE = 'Practise interview questions about'

const id = (message) => z.int(message).positive(message).max(2 ** 31 - 1, message)

const daysFromNow = (date) => (Date.parse(date) - Date.now()) / (24 * 60 * 60 * 1000)

const CreateBody = z.object(
  {
    match_id: id('Run a job match first.'),
    hours: z
      .int('Enter whole hours per week.')
      .min(1, 'Enter at least 1 hour per week.')
      .max(60, 'Enter at most 60 hours per week.'),
    target_date: z.iso
      .date('Choose a target date.')
      .refine((date) => daysFromNow(date) > 0, 'Choose a target date in the future.')
      .refine((date) => daysFromNow(date) <= MAX_DAYS, 'Choose a target date within a year.'),
    // Skills the user says they already know.
    exclude: z.array(z.string().max(200)).max(200).default([]),
  },
  'Enter your hours per week and a target date.',
)

const ItemBody = z.object({ done: z.boolean('Say if the task is done.') }, 'Say if the task is done.')

const TopicsBody = z.object(
  {
    // Empty means the newest roadmap.
    roadmap_id: id('Roadmap not found.').nullish(),
    topics: z
      .array(z.string().trim().min(1, 'Enter a topic.').max(200, 'Use at most 200 characters for a topic.'))
      .min(1, 'Choose at least one topic.')
      .max(20, 'Choose at most 20 topics.'),
  },
  'Choose at least one topic.',
)

const withItems = {
  job: { select: { title: true } },
  items: { orderBy: [{ week: 'asc' }, { id: 'asc' }] },
}

const itemToJson = (item, findLink) => ({
  id: item.id,
  week: item.week,
  topic: item.topic,
  task: item.task,
  hours: item.estimatedHours,
  resource: findLink(item.topic),
  done: item.completed,
})

const day = (moment) => moment.toISOString().slice(0, 10)

// `created` and `hours` let the app say which week the user is in, and remind them.
const toJson = (roadmap, findLink) => ({
  id: roadmap.id,
  title: roadmap.job.title,
  note: roadmap.note,
  hours: roadmap.weeklyHours,
  created: day(roadmap.createdAt),
  target: day(roadmap.targetDate),
  items: roadmap.items.map((item) => itemToJson(item, findLink)),
})

/** A number from the address. Anything else becomes 0, which no row has. */
function toId(text) {
  const number = Number(text)
  return Number.isInteger(number) && number > 0 && number < 2 ** 31 ? number : 0
}

export function roadmapsRouter() {
  const router = Router()

  // Every roadmap uses AI tokens, which are limited.
  const limitPlans = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    keyGenerator: (req) => String(req.user.id),
    message: { detail: 'Too many roadmaps. Please try again in 15 minutes.' },
  })

  router.get('/roadmaps', requireSeeker, async (req, res) => {
    const roadmaps = await db.roadmap.findMany({
      where: { userId: req.user.id },
      include: withItems,
      orderBy: { id: 'desc' },
    })
    const findLink = await loadResources()
    res.json(roadmaps.map((roadmap) => toJson(roadmap, findLink)))
  })

  // Plans the gaps of a match, the most important first (S6, S7).
  router.post('/roadmaps', requireSeeker, limitPlans, async (req, res) => {
    const body = validate(CreateBody, req.body)
    const match = await db.matchResult.findFirst({
      where: { id: body.match_id, resume: { userId: req.user.id }, job: { userId: req.user.id } },
      include: { job: { select: { title: true } } },
    })
    if (!match) throw new HttpError(404, 'Job match not found.')

    const known = new Set(body.exclude.map(skillKey))
    const gaps = z
      .array(Gap)
      .parse(match.gaps)
      .filter(({ skill }) => !known.has(skillKey(skill)))
      .sort((a, b) => a.rank - b.rank)
    if (gaps.length === 0) throw new HttpError(422, 'This match has no skill gaps left to plan.')

    const { items, note } = await planRoadmap({
      title: match.job.title,
      gaps,
      weeklyHours: body.hours,
      targetDate: body.target_date,
    })
    const roadmap = await db.roadmap.create({
      data: {
        userId: req.user.id,
        jobId: match.jobId,
        weeklyHours: body.hours,
        targetDate: new Date(body.target_date),
        note,
        items: { create: items },
      },
      include: withItems,
    })
    res.status(201).json(toJson(roadmap, await loadResources()))
  })

  // Adds weak topics from an interview after the last task, even if that is past the target date.
  router.post('/roadmaps/topics', requireSeeker, async (req, res) => {
    const { roadmap_id, topics } = validate(TopicsBody, req.body)
    const roadmap = await db.roadmap.findFirst({
      where: { userId: req.user.id, ...(roadmap_id && { id: roadmap_id }) },
      include: withItems,
      orderBy: { id: 'desc' },
    })
    if (!roadmap) throw new HttpError(404, roadmap_id ? 'Roadmap not found.' : 'Build a roadmap first.')

    // Learning tasks do not count: a weak topic is often in the roadmap already, but needs practice.
    const planned = new Set(
      roadmap.items.filter(({ task }) => task.startsWith(PRACTICE)).map(({ topic }) => skillKey(topic)),
    )
    const tasks = []
    for (const topic of topics) {
      if (planned.has(skillKey(topic))) continue
      planned.add(skillKey(topic))
      tasks.push({
        topic,
        task: `${PRACTICE} ${topic}.`,
        estimatedHours: Math.min(roadmap.weeklyHours, PRACTICE_HOURS),
      })
    }
    const week = roadmap.items.at(-1)?.week ?? 1
    const used = roadmap.items
      .filter((item) => item.week === week)
      .reduce((total, item) => total + item.estimatedHours, 0)
    const updated = await db.roadmap.update({
      where: { id: roadmap.id },
      data: { items: { create: schedule(tasks, roadmap.weeklyHours, { week, used }) } },
      include: withItems,
    })
    res.json(toJson(updated, await loadResources()))
  })

  // A new game uses AI tokens, so players are limited. A topic played before comes from memory.
  const limitGames = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    keyGenerator: (req) => String(req.user.id),
    message: { detail: 'Too many games. Please try again in 15 minutes.' },
  })

  // YouTube searches have a small daily limit shared by everyone.
  const limitVideos = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    keyGenerator: (req) => String(req.user.id),
    message: { detail: 'Too many video searches. Please try again in 15 minutes.' },
  })

  /** The topic of one of the user's own tasks, so these routes cannot be used for anything else. */
  async function findOwnTopic(req) {
    const item = await db.roadmapItem.findFirst({
      where: {
        id: toId(req.params.itemId),
        roadmap: { id: toId(req.params.roadmapId), userId: req.user.id },
      },
      select: { topic: true },
    })
    if (!item) throw new HttpError(404, 'Task not found.')
    return item.topic
  }

  // Skill Quest, the learning game about the task's topic.
  router.post('/roadmaps/:roadmapId/items/:itemId/game', requireSeeker, limitGames, async (req, res) => {
    res.json(await gameFor(await findOwnTopic(req)))
  })

  // Video lectures about the task's topic, with thumbnails.
  router.get('/roadmaps/:roadmapId/items/:itemId/videos', requireSeeker, limitVideos, async (req, res) => {
    res.json(await videosFor(await findOwnTopic(req)))
  })

  router.patch('/roadmaps/:roadmapId/items/:itemId', requireSeeker, async (req, res) => {
    const { done } = validate(ItemBody, req.body)
    const item = await db.roadmapItem.findFirst({
      where: {
        id: toId(req.params.itemId),
        roadmap: { id: toId(req.params.roadmapId), userId: req.user.id },
      },
    })
    if (!item) throw new HttpError(404, 'Task not found.')
    const updated = await db.roadmapItem.update({ where: { id: item.id }, data: { completed: done, completedAt: done ? new Date() : null } })
    res.json(itemToJson(updated, await loadResources()))
  })

  return router
}
