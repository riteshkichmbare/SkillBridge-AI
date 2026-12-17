/** Jobs posted on SkillSetu, as job seekers see them: searching, applying and following an application. Owner: Shreya. */
import { Router } from 'express'
import { requireSeeker } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { limitPerUser, toId } from '../../core/requests.js'
import { verifiedSkills } from '../badges/service.js'
import { notify } from '../notifications/service.js'
import { ApplyBody, ReplyBody, SearchQuery } from './schemas.js'
import {
  acceptsApplications,
  companyToJson,
  contactShared,
  decisionToJson,
  openWhere,
  postToJson,
  scoreFor,
  withCompany,
} from './service.js'
import { testColumns, testResult } from './tests.js'

const SHOWN = 100
const day = (moment) => moment.toISOString().slice(0, 10)

/** How far the applicant is with the job's skill test, or null when there is nothing to take or show. */
function testToJson({ post, user, stage }) {
  const test = user.jobTests.find(({ postId }) => postId === post.id)
  const result = testResult(test)
  if (result) return { state: 'done', percent: result.percent }
  if (!['applied', 'shortlisted', 'interview'].includes(stage) || !(test || post.hasTest)) return null
  return { state: test ? 'started' : 'waiting', percent: null }
}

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
    interview_reply: application.interviewReply,
    interview_reply_note: application.interviewReplyNote,
    decision: decisionToJson(application),
    // What to learn next.
    missing: application.skillDetails.filter(({ value }) => value < 1).map(({ skill }) => skill),
    test: testToJson(application),
    unread: application._count.messages,
    // After a rejection, old messages can still be read.
    chat: contactShared(application) || application.messages.length > 0,
    // Sharing goes both ways: after shortlisting, the job seeker sees who may contact them.
    contact: contactShared(application)
      ? { name: company.user.name, title: company.contactTitle, email: company.contactEmail }
      : null,
  }
}

const applicationDetails = {
  post: { include: { company: { include: { user: { select: { name: true } } } } } },
  user: { select: { jobTests: { select: testColumns } } },
  messages: { select: { id: true }, take: 1 },
  _count: { select: { messages: { where: { fromRecruiter: true, readAt: null } } } },
}

/** The job seeker's newest confirmed resume, or the confirmed one they chose. */
export const findResume = (userId, id) =>
  db.resume.findFirst({
    where: { userId, confirmed: true, ...(id && { id }) },
    include: { skills: { include: { skill: true } } },
    orderBy: { id: 'desc' },
  })

export const resumeSkills = (resume) => resume.skills.map(({ skill, evidence }) => ({ name: skill.name, evidence }))

/** The post in the address, or null. */
async function findPost(postId) {
  const id = toId(postId)
  return id ? db.jobPost.findUnique({ where: { id }, include: withCompany }) : null
}

const CLOSED = 'This job is closed or does not exist.'

export function seekerRouter() {
  const router = Router()
  const limitApplications = limitPerUser(20, 'Too many applications. Please try again in 15 minutes.')
  const limitReplies = limitPerUser(30, 'Too many replies. Please try again in 15 minutes.')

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
    const resume = await findResume(userId, toId(req.query.resume_id))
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
    const { resume_id, name, phone, message, answers } = validate(ApplyBody, req.body)
    const questions = post.questions ?? []
    if (answers.length !== questions.length || questions.some(({ type }, i) => type === 'yesno' && !['yes', 'no'].includes(answers[i]))) {
      throw new HttpError(422, "Answer all of the company's questions. If you do not see them, refresh the page.")
    }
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
          // With the questions, because the recruiter can change those later.
          answers: questions.map(({ text, type, wanted }, i) => ({ question: text, type, wanted, answer: answers[i] })),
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

  // Accepts the interview, or asks for another time.
  router.post('/applications/:applicationId/interview-reply', requireSeeker, limitReplies, async (req, res) => {
    const { reply, note } = validate(ReplyBody, req.body)
    const old = await db.application.findFirst({ where: { id: toId(req.params.applicationId), userId: req.user.id } })
    if (!old) throw new HttpError(404, 'Application not found.')
    if (old.stage !== 'interview' || !old.interviewAt) throw new HttpError(409, 'There is no interview to reply to.')
    if (old.interviewAt < new Date()) throw new HttpError(409, 'The time of this interview has passed.')
    const application = await db.application.update({
      where: { id: old.id },
      data: { interviewReply: reply, interviewReplyNote: reply === 'change' ? note : null },
      include: applicationDetails,
    })
    const { post, name } = application
    await notify(post.company.userId, {
      kind: 'applicant',
      key: `${old.id}:${reply}:${old.interviewAt.toISOString()}`,
      title: reply === 'accept' ? 'Interview confirmed' : 'Another interview time, please',
      body:
        reply === 'accept'
          ? `${name} will come to the interview for ${post.title}.`
          : `${name} cannot come to the interview for ${post.title} at that time. Open it to see what suits them.`,
      link: `applicants/${old.id}`,
    }).catch((error) => console.error(`Could not save the reply notification. (${error.message})`))
    res.json(applicationToJson(application))
  })

  // Withdrawing deletes the copy of the resume too, so the company no longer sees anything.
  router.delete('/applications/:applicationId', requireSeeker, async (req, res) => {
    const id = toId(req.params.applicationId)
    const application = id && (await db.application.findFirst({ where: { id, userId: req.user.id } }))
    if (!application) throw new HttpError(404, 'Application not found.')
    // Otherwise someone could apply again after every "no".
    if (application.stage === 'rejected') throw new HttpError(409, 'The company has already decided on this application.')
    await db.application.deleteMany({ where: { id } })
    res.json({ detail: 'Application withdrawn.' })
  })

  return router
}
