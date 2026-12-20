/** What the recruiter's and the job seeker's side of hiring share. */
import { day } from '../../core/dates.js'
import { db } from '../../core/db.js'
import { HttpError } from '../../core/errors.js'
import { toId } from '../../core/requests.js'
import { verifiedSkills } from '../badges/service.js'
import { calculateMatch } from '../matching/score.js'
import { listSkills, withSkills } from '../matching/service.js'
import { removeContactDetails } from '../resumes/text.js'
import { CONTACT_STAGES, REJECT_REASONS, today } from './schemas.js'
import { testColumns, testResult } from './tests.js'

/** Loads a job post with its skills and its company. */
export const withCompany = { ...withSkills, company: true }

/** People can apply while a job is open and its last date has not passed. */
export const acceptsApplications = ({ status, lastDate }) => status === 'open' && day(lastDate) >= today()

/** The same rule for a database search. */
export const openWhere = () => ({ status: 'open', lastDate: { gte: new Date(today()) } })

export const postToJson = (post) => ({
  id: post.id,
  title: post.title,
  description: post.description,
  type: post.type,
  workplace: post.workplace,
  city: post.city,
  pay_min: post.payMin,
  pay_max: post.payMax,
  pay_period: post.payPeriod,
  openings: post.openings,
  last_date: day(post.lastDate),
  education: post.education,
  experience: post.experience,
  status: post.status,
  // False once it is paused, closed or past its last date.
  accepting: acceptsApplications(post),
  posted: day(post.createdAt),
  skills: listSkills(post),
  // Without the answer the recruiter hopes for.
  questions: (post.questions ?? []).map(({ text, type }) => ({ text, type })),
  has_test: post.hasTest,
  // A paid boost: shown first, with a "Featured" label.
  featured: Boolean(post.featuredUntil && post.featuredUntil > new Date()),
})

/** The same for the recruiter who posted it. */
export const ownPostToJson = (post) => ({ ...postToJson(post), questions: post.questions ?? [] })

/** What the recruiter told the applicant about the decision. */
export const decisionToJson = ({ stage, rejectReason, stageNote }) => ({
  reason: stage === 'rejected' ? REJECT_REASONS[rejectReason] || null : null,
  message: stageNote,
})

/** What anyone may see of a company. The recruiter's own contact details are not in it. */
export const companyToJson = ({ name, website, industry, size, city, about, logo, verified }) => ({
  name,
  website,
  industry,
  size,
  city,
  about,
  logo,
  verified,
})

/** Compares a post with the `{ name, evidence }` skills of a resume or an application. */
export async function scoreFor(post, skills, userId, verified) {
  return calculateMatch(listSkills(post), skills, verified ?? (await verifiedSkills(userId)))
}

/** Every text inside, without emails, links and phone numbers. */
function hideContacts(value) {
  if (typeof value === 'string') return removeContactDetails(value)
  if (Array.isArray(value)) return value.map(hideContacts)
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, hideContacts(inner)]))
  }
  return value
}

/** Can the recruiter see the contact details of this applicant now? */
export const contactShared = ({ stage }) => CONTACT_STAGES.includes(stage)

// A resume from the resume builder has no file, only a made-up name that ends in .draft.
const resumeFile = (resume) => (resume && !resume.filePath.endsWith('.draft') ? resume.fileName : null)

/** Loads an application with what applicantToJson needs. */
export const applicantDetails = {
  user: {
    select: {
      email: true,
      badges: { orderBy: [{ percent: 'desc' }, { skill: 'asc' }] },
      jobTests: { select: testColumns },
      invitations: { select: { postId: true } },
    },
  },
  _count: { select: { messages: { where: { fromRecruiter: false, readAt: null } } } },
  resume: { select: { fileName: true, filePath: true } },
}

/**
 * An applicant as the recruiter sees them. The resume file is there from the moment they apply. The email and
 * the phone number are only there after shortlisting: until then, they are also taken out of the resume text and the message.
 */
export function applicantToJson(application) {
  const { profile, user } = application
  const shared = contactShared(application)
  const clean = shared ? (value) => value : hideContacts
  const ofThisJob = ({ postId }) => postId === application.postId
  return {
    id: application.id,
    post_id: application.postId,
    name: application.name,
    score: application.score,
    stage: application.stage,
    applied: day(application.createdAt),
    interview_at: application.interviewAt?.toISOString() ?? null,
    interview_info: application.interviewInfo,
    interview_reply: application.interviewReply,
    interview_reply_note: clean(application.interviewReplyNote),
    decision: decisionToJson(application),
    note: application.note,
    answers: (application.answers ?? []).map(({ question, type, wanted, answer }) => ({
      question,
      type,
      answer: clean(answer),
      // Is it the answer the recruiter hoped for? null when they did not say.
      fits: wanted ? answer === wanted : null,
    })),
    test: testResult(user.jobTests.find(ofThisJob)),
    invited: user.invitations.some(ofThisJob),
    unread: shared ? application._count.messages : 0,
    message: clean(application.message),
    details: clean(application.skillDetails),
    education: clean(profile.education),
    experience: clean(profile.experience),
    projects: clean(profile.projects),
    skills: clean(profile.skills.map(({ name }) => name)),
    badges: user.badges.map(({ skill, percent }) => ({ skill, percent })),
    // The applicant agreed to send the file when applying. It is gone once they withdraw or delete that resume.
    resume_file: resumeFile(application.resume),
    contact: shared ? { email: user.email, phone: application.phone } : null,
  }
}

/** This recruiter's company. A recruiter fills it in before anything else. */
export async function findCompany(userId) {
  const company = await db.company.findUnique({ where: { userId } })
  if (!company) throw new HttpError(409, 'Add your company details first.')
  return company
}

/** The job post with this id, if it belongs to this recruiter. */
export async function findOwnPost(userId, postId) {
  const id = toId(postId)
  const post = id && (await db.jobPost.findFirst({ where: { id, company: { userId } }, include: withCompany }))
  if (!post) throw new HttpError(404, 'Job not found.')
  return post
}

/** The application with this id, if it is for one of this recruiter's jobs. */
export async function findOwnApplicant(userId, applicationId) {
  const id = toId(applicationId)
  const application =
    id &&
    (await db.application.findFirst({
      where: { id, post: { company: { userId } } },
      include: { ...applicantDetails, post: { include: withCompany } },
    }))
  if (!application) throw new HttpError(404, 'Applicant not found.')
  return application
}
