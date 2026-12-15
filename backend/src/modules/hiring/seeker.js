/** Jobs posted on SkillSetu, as job seekers see them: searching, applying and following an application. Owner: Shreya. */
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { requireSeeker } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { verifiedSkills } from '../badges/service.js'
import { notify } from '../notifications/service.js'
import { ApplyBody, SearchQuery } from './schemas.js'
import {
  acceptsApplications,
  companyToJson,
  contactShared,
  openWhere,
  postToJson,
  readId,
  scoreFor,
  withCompany,
} from './service.js'

const SHOWN = 100
const day = (moment) => moment.toISOString().slice(0, 10)

/** An application as the job seeker sees it. The recruiter's private note is never in it. */
function applicationToJson(application) {
  const { post } = application
  const { company } = post
  return {
    id: application.id,
    post_id: post.id,
    title: post.title,
    company: company.name,
    logo: company.logo,
    accepting: acceptsApplications(post),
    score: application.score,
    stage: application.stage,
    applied: day(application.createdAt),
    updated: day(application.stageAt),
    interview_at: application.interviewAt?.toISOString() ?? null,
    interview_info: application.interviewInfo,
    // Sharing goes both ways: after shortlisting, the job seeker sees who may contact them.
    contact: contactShared(application)
      ? { name: company.user.name, title: company.contactTitle, email: company.contactEmail }
      : null,
  }
}

const applicationDetails = {
  post: { include: { company: { include: { user: { select: { name: true } } } } } },
}

/** The job seeker's newest confirmed resume, or the confirmed one they chose. */
const findResume = (userId, id) =>
  db.resume.findFirst({
    where: { userId, confirmed: true, ...(id && { id }) },
    include: { skills: { include: { skill: true } } },
    orderBy: { id: 'desc' },
  })

const resumeSkills = (resume) => resume.skills.map(({ skill, evidence }) => ({ name: skill.name, evidence }))

/** The post in the address, or null. */
async function findPost(postId) {
  const id = readId(postId)
  return id ? db.jobPost.findUnique({ where: { id }, include: withCompany }) : null
}

const CLOSED = 'This job is closed or does not exist.'

export function seekerRouter() {
  const router = Router()
  const limitApplications = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    keyGenerator: (req) => String(req.user.id),
    message: { detail: 'Too many applications. Please try again in 15 minutes.' },
  })

  // Open jobs, newest first, each with the score of the newest confirmed resume.
  router.get('/openings', requireSeeker, async (req, res) => {
    const { q, type, workplace } = validate(SearchQuery, req.query)
    const userId = req.user.id
    // % and _ would match any text in a search.
    const contains = { contains: q.replace(/[\\%_]/g, '\\$&') }
    const [posts, resume, verified, applications] = await Promise.all([
      db.jobPost.findMany({
        where: {
          ...openWhere(),
          ...(type && { type }),
          ...(workplace && { workplace }),
          ...(q && {
            OR: [
              { title: contains },
              { city: contains },
              { company: { name: contains } },
              { skills: { some: { skill: { name: contains } } } },
            ],
          }),
        },
        include: withCompany,
        orderBy: { id: 'desc' },
        take: SHOWN,
      }),
      findResume(userId),
      verifiedSkills(userId),
      db.application.findMany({ where: { userId }, select: { postId: true, stage: true } }),
    ])
    const stages = new Map(applications.map(({ postId, stage }) => [postId, stage]))
    const jobs = await Promise.all(
      posts.map(async (post) => ({
        ...postToJson(post),
        company: companyToJson(post.company),
        score: resume ? (await scoreFor(post, resumeSkills(resume), userId, verified)).score : null,
        stage: stages.get(post.id) ?? null,
      })),
    )
    res.json({ jobs, has_resume: Boolean(resume) })
  })

  // One job, with how well the chosen resume fits it.
  router.get('/openings/:postId', requireSeeker, async (req, res) => {
    const userId = req.user.id
    const post = await findPost(req.params.postId)
    const application =
      post &&
      (await db.application.findUnique({
        where: { postId_userId: { postId: post.id, userId } },
        include: applicationDetails,
      }))
    // A closed job stays open to the people who applied to it.
    if (!post || (!acceptsApplications(post) && !application)) throw new HttpError(404, CLOSED)
    const resume = await findResume(userId, readId(req.query.resume_id))
    res.json({
      ...postToJson(post),
      company: companyToJson(post.company),
      match: resume && { resume_id: resume.id, ...(await scoreFor(post, resumeSkills(resume), userId)) },
      application: application && applicationToJson(application),
    })
  })

  router.post('/openings/:postId/apply', requireSeeker, limitApplications, async (req, res) => {
    const userId = req.user.id
    const post = await findPost(req.params.postId)
    if (!post || !acceptsApplications(post)) throw new HttpError(404, CLOSED)
    const { resume_id, name, phone, message } = validate(ApplyBody, req.body)
    const resume = await findResume(userId, resume_id)
    if (!resume) throw new HttpError(404, 'Choose a resume that you have checked and confirmed.')

    const skills = resumeSkills(resume)
    const { score, details } = await scoreFor(post, skills, userId)
    const { education = [], experience = [], projects = [] } = resume.parsedContent ?? {}
    let application
    try {
      application = await db.application.create({
        data: {
          postId: post.id,
          userId,
          resumeId: resume.id,
          name,
          phone,
          message,
          // A copy, so editing the resume later does not change what was sent.
          profile: { education, experience, projects, skills },
          score,
          skillDetails: details,
        },
        include: applicationDetails,
      })
    } catch (error) {
      if (error.code === 'P2002') throw new HttpError(409, 'You have already applied to this job.')
      throw error
    }
    // The application is saved, so a failed notification only goes in the terminal.
    await notify(post.company.userId, {
      kind: 'applicant',
      key: String(application.id),
      title: 'New applicant',
      body: `${name} applied for ${post.title}, with a match of ${score}%.`,
      link: `postings/${post.id}`,
    }).catch((error) => console.error(`Could not save the applicant notification. (${error.message})`))
    res.status(201).json(applicationToJson(application))
  })

  router.get('/applications', requireSeeker, async (req, res) => {
    const applications = await db.application.findMany({
      where: { userId: req.user.id },
      include: applicationDetails,
      orderBy: { id: 'desc' },
    })
    res.json(applications.map(applicationToJson))
  })

  // Withdrawing deletes the copy of the resume too, so the company no longer sees anything.
  router.delete('/applications/:applicationId', requireSeeker, async (req, res) => {
    const id = readId(req.params.applicationId)
    const application = id && (await db.application.findFirst({ where: { id, userId: req.user.id } }))
    if (!application) throw new HttpError(404, 'Application not found.')
    // Otherwise someone could apply again after every "no".
    if (application.stage === 'rejected') throw new HttpError(409, 'The company has already decided on this application.')
    await db.application.deleteMany({ where: { id } })
    res.json({ detail: 'Application withdrawn.' })
  })

  return router
}
