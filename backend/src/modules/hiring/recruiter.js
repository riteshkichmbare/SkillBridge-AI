/** The Recruiter portal: the company, job posts, applicants and hiring stages. Owner: Shreya. */
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { Router } from 'express'
import { requireRecruiter } from '../../core/auth.js'
import { config } from '../../core/config.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { limitPerUser } from '../../core/requests.js'
import { parseJob } from '../matching/extract.js'
import { listSkills, toJobSkills } from '../matching/service.js'
import { notify } from '../notifications/service.js'
import { skillKey, skillOptions } from '../skills/standard.js'
import { hiringCharts } from './charts.js'
import {
  CompanyBody,
  DescriptionBody,
  furthest,
  NoteBody,
  PostBody,
  REJECT_REASONS,
  STAGES,
  StageBody,
  StatusBody,
  TemplateBody,
  today,
} from './schemas.js'
import {
  acceptsApplications,
  applicantDetails,
  applicantToJson,
  companyToJson,
  contactShared,
  findCompany,
  findOwnApplicant,
  findOwnPost,
  openWhere,
  ownPostToJson,
  scoreFor,
  withCompany,
} from './service.js'

const MAX_OPEN_POSTS = 50

const ownCompanyToJson = (company, name) =>
  company && {
    ...companyToJson(company),
    contact_name: name,
    contact_title: company.contactTitle,
    contact_email: company.contactEmail,
    contact_phone: company.contactPhone,
    templates: company.templates ?? {},
  }

/** The columns of a job post, from the checked form. */
const postData = (body) => ({
  title: body.title,
  description: body.description,
  type: body.type,
  workplace: body.workplace,
  // A remote job has no office city.
  city: body.workplace === 'remote' ? null : body.city,
  payMin: body.pay_min,
  payMax: body.pay_max,
  payPeriod: body.pay_period,
  openings: body.openings,
  lastDate: new Date(body.last_date),
  education: body.education,
  experience: body.experience,
  questions: body.questions,
  hasTest: body.has_test,
})

function checkLastDate({ last_date }) {
  if (last_date < today()) throw new HttpError(422, 'The last date to apply has passed. Choose a later one.')
}

const noApplicants = () => Object.fromEntries([...STAGES, 'total'].map((key) => [key, 0]))

/** How many applicants each post has in each stage: a function from a post's id to `{ applied: 2, ..., total: 5 }`. */
async function countStages(where) {
  const rows = await db.application.groupBy({ by: ['postId', 'stage'], where, _count: { _all: true } })
  const counts = new Map()
  for (const { postId, stage, _count } of rows) {
    if (!counts.has(postId)) counts.set(postId, noApplicants())
    const count = counts.get(postId)
    count[stage] = _count._all
    count.total += _count._all
  }
  return (postId) => counts.get(postId) ?? noApplicants()
}

/** When the skills of a job change, every applicant is compared again with the new ones. */
async function scoreAgain(post) {
  const applications = await db.application.findMany({
    where: { postId: post.id },
    select: { id: true, userId: true, profile: true },
  })
  for (const { id, userId, profile } of applications) {
    const { score, details } = await scoreFor(post, profile.skills, userId)
    await db.application.update({ where: { id }, data: { score, skillDetails: details } })
  }
}

/** Jobs posted while "HTML/CSS" was still one skill have applicants with old scores. */
function hasOldScores(post, applications) {
  const list = (names) => names.map(skillKey).sort().join()
  const now = list(listSkills(post).map(({ name }) => name))
  return applications.some(({ skillDetails }) => list(skillDetails.map(({ skill }) => skill)) !== now)
}

const skillList = (skills) =>
  skills
    .map(({ skillId, required }) => `${skillId}:${required}`)
    .sort()
    .join()

/** The interview time as people in India read it, like "Mon, 21 Dec, 11:00 am". */
const indianTime = (moment) =>
  moment.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit',
  })

/** The notification [title, body] the job seeker gets for each new stage. */
const STAGE_MESSAGES = {
  shortlisted: (job) => ['You are shortlisted', `${job}. The company can now see your email, phone number and resume, and may contact you.`],
  interview: (job, { interviewAt }) => ['You have an interview', `${job}, on ${indianTime(interviewAt)} (India time). Open it to see the details.`],
  selected: (job) => ['You are selected', `${job}. Congratulations! The company will contact you about the next steps.`],
  rejected: (job, { rejectReason }) => [
    'An update on your application',
    [`${job}. The company did not choose you this time.`, REJECT_REASONS[rejectReason], 'Open it to see what you can learn next.']
      .filter(Boolean)
      .join(' '),
  ],
}

/** Tells the job seeker about a new stage. The stage is already saved, so a failure only goes in the terminal. */
async function tellApplicant(application) {
  const { stage, interviewAt, post } = application
  const message = STAGE_MESSAGES[stage]?.(`${post.title} at ${post.company.name}`.slice(0, 250), application)
  if (!message) return
  // A new interview time is a new message. Any other stage is told once.
  const key = `${application.id}:${stage}${stage === 'interview' ? `:${interviewAt.toISOString()}` : ''}`
  try {
    await notify(application.userId, { kind: 'application', key, title: message[0], body: message[1], link: 'applications' })
  } catch (error) {
    console.error(`Could not save the application notification. (${error.message})`)
  }
}

const applicantPage = (application) => ({
  ...applicantToJson(application),
  job: application.post.title,
  required_education: application.post.education,
  has_test: application.post.hasTest,
})

export function recruiterRouter() {
  const router = Router()
  const limitPosts = limitPerUser(60, 'Too many changes to your jobs. Please try again in 15 minutes.')
  // Finding the skills uses AI tokens, which are limited.
  const limitSkills = limitPerUser(15, 'Too many job descriptions. Please try again in 15 minutes.')

  // null until the recruiter has filled it in.
  router.get('/company', requireRecruiter, async (req, res) => {
    const company = await db.company.findUnique({ where: { userId: req.user.id } })
    res.json({ company: ownCompanyToJson(company, req.user.name) })
  })

  router.put('/company', requireRecruiter, async (req, res) => {
    const { contact_name, contact_title, contact_email, contact_phone, ...details } = validate(CompanyBody, req.body)
    const userId = req.user.id
    const data = { ...details, contactTitle: contact_title, contactEmail: contact_email, contactPhone: contact_phone }
    const old = await db.company.findUnique({ where: { userId }, select: { name: true, website: true } })
    // "Verified" belongs to this name and website. After changing either, the company must be checked again.
    if (old && (old.name !== data.name || old.website !== data.website)) data.verified = false
    const [company] = await db.$transaction([
      db.company.upsert({ where: { userId }, create: { userId, ...data }, update: data }),
      db.user.update({ where: { id: userId }, data: { name: contact_name } }),
    ])
    res.json({ company: ownCompanyToJson(company, contact_name) })
  })

  // The recruiter's own text for a kind of message. Empty text goes back to the standard one.
  router.put('/company/templates', requireRecruiter, async (req, res) => {
    const { id, templates } = await findCompany(req.user.id)
    const { kind, text } = validate(TemplateBody, req.body)
    const { [kind]: _old, ...others } = templates ?? {}
    const changed = text ? { ...others, [kind]: text } : others
    await db.company.update({ where: { id }, data: { templates: changed } })
    res.json({ templates: changed })
  })

  // The common skills, to choose from while posting a job.
  router.get('/skill-options', requireRecruiter, (req, res) => res.json(skillOptions()))

  router.get('/recruiter/dashboard', requireRecruiter, async (req, res) => {
    const { id: companyId } = await findCompany(req.user.id)
    const mine = { post: { companyId } }
    const [jobs, openJobs, stages, newest, interviews, charts] = await Promise.all([
      db.jobPost.count({ where: { companyId } }),
      db.jobPost.count({ where: { companyId, ...openWhere() } }),
      db.application.groupBy({ by: ['stage'], where: mine, _count: { _all: true } }),
      db.application.findMany({ where: { ...mine, stage: 'applied' }, include: { post: true }, orderBy: { id: 'desc' }, take: 5 }),
      db.application.findMany({
        where: { ...mine, stage: 'interview', interviewAt: { gte: new Date() } },
        include: { post: true },
        orderBy: { interviewAt: 'asc' },
        take: 5,
      }),
      hiringCharts(companyId),
    ])
    const row = ({ id, name, score, post, createdAt, interviewAt, interviewReply }) => ({
      id,
      name,
      score,
      job: post.title,
      applied: createdAt.toISOString().slice(0, 10),
      interview_at: interviewAt?.toISOString() ?? null,
      interview_reply: interviewReply,
    })
    res.json({
      jobs,
      open_jobs: openJobs,
      stages: Object.fromEntries(STAGES.map((name) => [name, stages.find(({ stage }) => stage === name)?._count._all ?? 0])),
      new_applicants: newest.map(row),
      interviews: interviews.map(row),
      charts,
    })
  })

  router.get('/postings', requireRecruiter, async (req, res) => {
    const { id: companyId } = await findCompany(req.user.id)
    const [posts, count] = await Promise.all([
      db.jobPost.findMany({ where: { companyId }, include: withCompany, orderBy: { id: 'desc' } }),
      countStages({ post: { companyId } }),
    ])
    res.json(posts.map((post) => ({ ...ownPostToJson(post), applicants: count(post.id) })))
  })

  // The AI reads the skills out of the description. The recruiter corrects them before posting.
  router.post('/postings/skills', requireRecruiter, limitSkills, async (req, res) => {
    const { text } = validate(DescriptionBody, req.body)
    const { skills } = await parseJob(text)
    res.json({ skills })
  })

  router.post('/postings', requireRecruiter, limitPosts, async (req, res) => {
    const userId = req.user.id
    const company = await findCompany(userId)
    const body = validate(PostBody, req.body)
    checkLastDate(body)
    const user = await db.user.findUniqueOrThrow({ where: { id: userId }, select: { emailVerified: true } })
    if (!user.emailVerified) throw new HttpError(403, 'Confirm your email before you post a job.')
    if ((await db.jobPost.count({ where: { companyId: company.id, ...openWhere() } })) >= MAX_OPEN_POSTS) {
      throw new HttpError(409, `You can have at most ${MAX_OPEN_POSTS} open jobs. Close one first.`)
    }
    const post = await db.jobPost.create({
      data: { companyId: company.id, ...postData(body), skills: { create: await toJobSkills(body.skills) } },
      include: withCompany,
    })
    res.status(201).json(ownPostToJson(post))
  })

  // The job and its applicants, the best match first. The score only sorts them: the recruiter decides.
  router.get('/postings/:postId', requireRecruiter, async (req, res) => {
    const post = await findOwnPost(req.user.id, req.params.postId)
    const load = () =>
      db.application.findMany({
        where: { postId: post.id },
        include: applicantDetails,
        orderBy: [{ score: 'desc' }, { id: 'asc' }],
      })
    let applications = await load()
    if (hasOldScores(post, applications)) {
      await scoreAgain(post)
      applications = await load()
    }
    res.set('Cache-Control', 'no-store')
    res.json({ ...ownPostToJson(post), applicants: applications.map(applicantToJson) })
  })

  router.put('/postings/:postId', requireRecruiter, limitPosts, async (req, res) => {
    const old = await findOwnPost(req.user.id, req.params.postId)
    const body = validate(PostBody, req.body)
    // An old job can still be corrected without moving its last date.
    if (body.last_date !== ownPostToJson(old).last_date) checkLastDate(body)
    const skills = await toJobSkills(body.skills)
    const post = await db.jobPost.update({
      where: { id: old.id },
      data: { ...postData(body), skills: { deleteMany: {}, create: skills } },
      include: withCompany,
    })
    if (skillList(skills) !== skillList(old.skills)) await scoreAgain(post)
    res.json(ownPostToJson(post))
  })

  router.patch('/postings/:postId/status', requireRecruiter, limitPosts, async (req, res) => {
    const old = await findOwnPost(req.user.id, req.params.postId)
    const { status } = validate(StatusBody, req.body)
    if (status === 'open' && !acceptsApplications({ ...old, status })) {
      throw new HttpError(409, 'The last date to apply has passed. Edit the job and choose a later date first.')
    }
    res.json(ownPostToJson(await db.jobPost.update({ where: { id: old.id }, data: { status }, include: withCompany })))
  })

  // Only a job that nobody applied to. The others are closed instead, so applicants keep their history.
  router.delete('/postings/:postId', requireRecruiter, async (req, res) => {
    const { id } = await findOwnPost(req.user.id, req.params.postId)
    const { count } = await db.jobPost.deleteMany({ where: { id, applications: { none: {} } } })
    if (!count) throw new HttpError(409, 'People have applied to this job. Close it instead of deleting it.')
    res.json({ detail: 'Job deleted.' })
  })

  router.get('/applicants/:applicantId', requireRecruiter, async (req, res) => {
    const application = await findOwnApplicant(req.user.id, req.params.applicantId)
    res.set('Cache-Control', 'no-store')
    res.json(applicantPage(application))
  })

  router.patch('/applicants/:applicantId/stage', requireRecruiter, async (req, res) => {
    const old = await findOwnApplicant(req.user.id, req.params.applicantId)
    const { stage, interview_at, interview_info, reason, message } = validate(StageBody, req.body)
    const application = await db.application.update({
      where: { id: old.id },
      data: {
        stage,
        reached: furthest(old.reached, stage),
        ...(stage !== old.stage && { stageAt: new Date() }),
        // They belong to this decision only.
        rejectReason: stage === 'rejected' ? (reason ?? null) : null,
        stageNote: ['selected', 'rejected'].includes(stage) ? message : null,
        // A new interview time needs a new reply.
        ...(['applied', 'shortlisted', 'interview'].includes(stage) && { interviewReply: null, interviewReplyNote: null }),
        ...(stage === 'interview' && { interviewAt: new Date(interview_at), interviewInfo: interview_info }),
        // Going back to an earlier stage clears the interview.
        ...(['applied', 'shortlisted'].includes(stage) && { interviewAt: null, interviewInfo: null }),
      },
      include: { ...applicantDetails, post: { include: withCompany } },
    })
    await tellApplicant(application)
    res.json(applicantPage(application))
  })

  // Private: the applicant never sees it.
  router.put('/applicants/:applicantId/note', requireRecruiter, async (req, res) => {
    const { id } = await findOwnApplicant(req.user.id, req.params.applicantId)
    const { note } = validate(NoteBody, req.body)
    await db.application.update({ where: { id }, data: { note } })
    res.json({ note })
  })

  router.get('/applicants/:applicantId/resume', requireRecruiter, async (req, res) => {
    const application = await findOwnApplicant(req.user.id, req.params.applicantId)
    if (!contactShared(application)) throw new HttpError(403, 'Shortlist this applicant to open their resume.')
    const { fileName, filePath } = application.resume ?? {}
    // `filePath` is a random name that this app made, never text from the user.
    if (!filePath || !existsSync(join(config.uploadDir, filePath))) {
      throw new HttpError(404, 'This applicant has no resume file. Their details are on their page.')
    }
    res.set('Cache-Control', 'no-store')
    // Always saved to the computer, never opened inside the site.
    res.download(filePath, fileName, { root: config.uploadDir })
  })

  return router
}
