/**
 * Suggested candidates: job seekers who let companies find them and fit a job they have not applied to. The recruiter
 * sees only how they fit, never a name, and can invite them. Applying is the only way to become known. Owner: Shreya.
 */
import { createHmac, randomBytes } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { requireRecruiter, requireSeeker } from '../../core/auth.js'
import { config } from '../../core/config.js'
import { day } from '../../core/dates.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { limitPerUser, toId } from '../../core/requests.js'
import { notify } from '../notifications/service.js'
import { removeContactDetails } from '../resumes/text.js'
import { scamProblem } from '../safety/signs.js'
import { skillKey } from '../skills/standard.js'
import { acceptsApplications, companyToJson, findOwnPost, openWhere, postToJson, scoreFor, withCompany } from './service.js'

const MIN_SCORE = 40
const SHOWN = 20
const POOL = 500
const MAX_INVITES = 50

const KEY = config.authSecret || randomBytes(32)

/** Stands for a candidate on one job. It is different on every job and does not lead back to the account. */
const codeFor = (postId, userId) =>
  createHmac('sha256', KEY).update(`candidate:${postId}:${userId}`).digest('hex').slice(0, 16)

const InviteBody = z.object(
  { message: z.string().trim().max(500, 'Use at most 500 characters for your message.').nullish().transform((text) => text || null) },
  'Write a message.',
)
const VisibilityBody = z.object({ open: z.boolean('Choose on or off.') }, 'Choose on or off.')

/** Everyone who may be shown for this job, with their newest confirmed resume. */
const findPool = (postId) =>
  db.user.findMany({
    where: {
      accountType: 'seeker',
      profile: { openToCompanies: true },
      resumes: { some: { confirmed: true } },
      applications: { none: { postId } },
    },
    select: {
      id: true,
      badges: { select: { skill: true, percent: true } },
      invitations: { where: { postId }, select: { declined: true } },
      resumes: { where: { confirmed: true }, orderBy: { id: 'desc' }, take: 1, include: { skills: { include: { skill: true } } } },
    },
    orderBy: { createdAt: 'desc' },
    take: POOL,
  })

const scoreUser = (post, { id, badges, resumes }) =>
  scoreFor(
    post,
    resumes[0].skills.map(({ skill, evidence }) => ({ name: skill.name, evidence })),
    id,
    new Map(badges.map(({ skill, percent }) => [skillKey(skill), percent])),
  )

export function candidatesRouter() {
  const router = Router()
  const limitInvites = limitPerUser(30, 'Too many invitations. Please try again in 15 minutes.')

  router.get('/postings/:postId/candidates', requireRecruiter, async (req, res) => {
    const post = await findOwnPost(req.user.id, req.params.postId)
    const found = await Promise.all(
      (await findPool(post.id)).map(async (user) => {
        const { score, details } = await scoreUser(post, user)
        const [invitation] = user.invitations
        return {
          code: codeFor(post.id, user.id),
          score,
          // The proof comes from the resume and could give away who it is.
          details: details.map(({ skill, importance, value, verified }) => ({ skill, importance, value, ...(verified && { verified }) })),
          invitation: invitation ? (invitation.declined ? 'declined' : 'sent') : null,
        }
      }),
    )
    res.set('Cache-Control', 'no-store')
    res.json({
      accepting: acceptsApplications(post),
      candidates: found.filter(({ score, invitation }) => score >= MIN_SCORE || invitation).sort((a, b) => b.score - a.score).slice(0, SHOWN),
    })
  })

  router.post('/postings/:postId/candidates/:code/invite', requireRecruiter, limitInvites, async (req, res) => {
    const post = await findOwnPost(req.user.id, req.params.postId)
    const { message } = validate(InviteBody, req.body)
    const problem = message && scamProblem(message)
    if (problem) throw new HttpError(422, problem)
    if (message && removeContactDetails(message) !== message) {
      throw new HttpError(422, 'Remove the phone number, email or link from your message. Candidates reach you by applying through SkillSetu.')
    }
    if (!acceptsApplications(post)) throw new HttpError(409, 'Open this job before you invite people to it.')
    const user = (await findPool(post.id)).find(({ id }) => codeFor(post.id, id) === req.params.code)
    if (!user) throw new HttpError(404, 'This candidate is no longer available.')
    if ((await db.invitation.count({ where: { postId: post.id } })) >= MAX_INVITES) {
      throw new HttpError(409, `You can invite at most ${MAX_INVITES} people to one job.`)
    }
    let invitation
    try {
      invitation = await db.invitation.create({ data: { postId: post.id, userId: user.id, message } })
    } catch (error) {
      if (error.code === 'P2002') throw new HttpError(409, 'You have already invited this candidate.')
      throw error
    }
    await notify(user.id, {
      kind: 'invite',
      key: String(invitation.id),
      title: 'A company invites you to apply',
      body: `${post.company.name} thinks you fit ${post.title}. They do not know who you are unless you apply.`.slice(0, 500),
      link: 'applications',
    }).catch((error) => console.error(`Could not save the invitation notification. (${error.message})`))
    res.status(201).json({ invitation: 'sent' })
  })

  // ---- The job seeker's side ----

  router.get('/invitations', requireSeeker, async (req, res) => {
    const userId = req.user.id
    const invitations = await db.invitation.findMany({
      where: { userId, declined: false, post: { ...openWhere(), applications: { none: { userId } } } },
      include: { post: { include: withCompany } },
      orderBy: { id: 'desc' },
    })
    res.json(
      invitations.map(({ id, message, createdAt, post }) => ({
        id,
        message,
        date: day(createdAt),
        job: { ...postToJson(post), company: companyToJson(post.company) },
      })),
    )
  })

  router.post('/invitations/:invitationId/decline', requireSeeker, async (req, res) => {
    const { count } = await db.invitation.updateMany({
      where: { id: toId(req.params.invitationId), userId: req.user.id },
      data: { declined: true },
    })
    if (!count) throw new HttpError(404, 'Invitation not found.')
    res.json({ detail: 'Invitation declined.' })
  })

  router.get('/users/me/visibility', requireSeeker, async (req, res) => {
    const profile = await db.profile.findUnique({ where: { userId: req.user.id }, select: { openToCompanies: true } })
    res.json({ open: profile?.openToCompanies ?? false })
  })

  router.put('/users/me/visibility', requireSeeker, async (req, res) => {
    const { open } = validate(VisibilityBody, req.body)
    const userId = req.user.id
    await db.profile.upsert({ where: { userId }, create: { userId, openToCompanies: open }, update: { openToCompanies: open } })
    res.json({ open })
  })

  return router
}
