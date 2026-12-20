/**
 * Everything the app has saved about one user, ready to show and print.
 *
 * Returns sections: [{ title, items: [{ title, rows: [[label, value]], table: { columns, rows } }] }].
 * A value is text, a number, a list of texts, { date }, { image } or { activity } (a kind of login history entry).
 *
 * When a new table holds data about users, add it here. Never add passwords, tokens or 2FA secrets,
 * or details of other people, such as a recruiter's applicants.
 */
import { db } from '../../core/db.js'
import { decisionToJson } from '../hiring/service.js'

const date = (value) => (value ? { date: value.toISOString() } : null)
const yesNo = (value) => (value ? 'Yes' : 'No')
/** "BCA · DDU · 2024", without the empty parts. */
const join = (...parts) => parts.filter(Boolean).join(' · ')
const picture = (value) => (value?.startsWith('data:image/') ? { image: value } : value)
const isEmpty = (value) => value === null || value === undefined || value === '' || (Array.isArray(value) && !value.length)
/** Rows without the ones the user never filled in. */
const filled = (rows) => rows.filter(([, value]) => !isEmpty(value))

/** The skills and lines read from a resume, or the copy of them that an application keeps. */
const resumeRows = (content) => [
  ['Education', content?.education],
  ['Experience', content?.experience],
  ['Projects', content?.projects],
  ['Skills', content?.skills?.map((skill) => (skill.evidence ? `${skill.name}: ${skill.evidence}` : (skill.name ?? skill)))],
]

const account = (user) => {
  const p = user.profile
  return [
    {
      title: 'Account',
      rows: [
        ['Name', user.name],
        ['Email', user.email],
        ['Photo', picture(user.image)],
        ['Email confirmed', yesNo(user.emailVerified)],
        ['Premium until', date(user.premiumUntil)],
        ['Type of account', user.accountType === 'recruiter' ? 'Recruiter' : 'Job seeker'],
        ['Logs in with', [...new Set(user.accounts.map(({ providerId }) => (providerId === 'credential' ? 'Email and password' : 'Google')))]],
        ['Two-step verification', user.twoFactorEnabled ? 'On' : 'Off'],
        ['Notifications by email', user.notifyByEmail ? 'On' : 'Off'],
        ['Weekly job alerts by email', user.jobAlerts ? 'On' : 'Off'],
        ['Target role', user.targetRole],
        ['Hours a week for learning', user.weeklyHours],
        ['Member since', date(user.createdAt)],
      ],
    },
    p && {
      title: 'Profile details',
      rows: [
        ['Phone', p.phone],
        ['City', p.city],
        ['About', p.about],
        ['College', p.college],
        ['Course', p.course],
        ['Semester', p.semester],
        ['Graduation year', p.graduationYear],
        ['LinkedIn', p.linkedin],
        ['GitHub', p.github],
        ['Portfolio', p.portfolio],
        ['Public profile', p.publicOn ? 'On' : 'Off'],
        ['Public profile address', p.publicSlug && `/u/${p.publicSlug}`],
        ['Shown on the public profile', p.publicShow],
        ['Companies can find you', p.openToCompanies ? 'On' : 'Off'],
      ],
    },
  ].filter(Boolean)
}

const resumes = (rows) =>
  rows.map((resume) => ({
    title: resume.fileName,
    rows: [['Uploaded', date(resume.createdAt)], ['Confirmed by you', yesNo(resume.confirmed)], ...resumeRows(resume.parsedContent)],
  }))

const drafts = (rows) =>
  rows.map(({ name, updatedAt, content: c }) => ({
    title: name,
    rows: [
      ['Last changed', date(updatedAt)],
      ['Name', c.name],
      ['Headline', c.headline],
      ['Contact', [c.email, c.phone, c.city, c.linkedin, c.github, c.portfolio].filter(Boolean)],
      ['Summary', c.summary],
      ['Education', c.education?.map((e) => join(e.degree, e.school, e.start, e.end, e.note))],
      ['Experience', c.experience?.map((e) => join(e.role, e.org, e.start, e.end, e.details))],
      ['Projects', c.projects?.map((e) => join(e.name, e.tools, e.link, e.details))],
      ['Skills', c.skills?.join(', ')],
      ['Certificates', c.certificates?.map((e) => join(e.name, e.issuer, e.year))],
      ['Languages', c.languages],
      ['Achievements', c.achievements],
    ],
  }))

const jobs = (rows) =>
  rows.map((job) => ({
    title: job.title,
    rows: [
      ['Added', date(job.createdAt)],
      ['Job description', job.description],
      ['Match results', job.matches.map((m) => `${Math.round(m.score)}% with ${m.resume.fileName}`)],
      ['Skill gaps', job.matches.at(-1)?.gaps.map((gap) => `${gap.skill} (${gap.status})`)],
    ],
  }))

const applications = (rows) =>
  rows.map((a) => {
    const { reason, message } = decisionToJson(a)
    return {
      title: `${a.post.title}, ${a.post.company.name}`,
      rows: [
        ['Applied', date(a.createdAt)],
        ['Stage', a.stage],
        ['Stage changed', date(a.stageAt)],
        ['Match score', `${Math.round(a.score)}%`],
        ['Name', a.name],
        ['Phone', a.phone],
        ['Message', a.message],
        ['Interview', date(a.interviewAt)],
        ['Interview details', a.interviewInfo],
        ['Your reply to the interview', { accept: 'You will be there', change: 'You asked for another time' }[a.interviewReply]],
        ['Your note about the time', a.interviewReplyNote],
        ['Reason for the decision', reason],
        ['Message about the decision', message],
        ['Your answers', a.answers?.map(({ question, answer }) => `${question} ${answer}`)],
        ['Chat', a.messages.map(({ fromRecruiter, text }) => `${fromRecruiter ? 'Company' : 'You'}: ${text}`)],
        ...resumeRows(a.profile),
      ],
    }
  })

const jobName = ({ title, company }) => `${title}, ${company.name}`

// Without the right answers: each person has one try, and others may still take the same kind of test.
const jobTests = (rows) =>
  rows.map((test) => ({
    title: jobName(test.post),
    rows: [
      ['Started', date(test.startedAt)],
      ['Score', test.finishedAt ? `${test.correct} of ${test.total}` : 'Not finished'],
      ['Times you left the page', test.leaves],
    ],
    table: { columns: ['Question', 'Your answer'], rows: test.questions.map((q, i) => [q.question, q.options[test.chosen[i]] ?? 'Not answered']) },
  }))

const roadmaps = (rows) =>
  rows.map((roadmap) => ({
    title: roadmap.job.title,
    rows: [['Made', date(roadmap.createdAt)], ['Hours a week', roadmap.weeklyHours], ['Target date', date(roadmap.targetDate)], ['Note', roadmap.note]],
    table: {
      columns: ['Week', 'Topic', 'Task', 'Hours', 'Done'],
      rows: roadmap.items.map((i) => [i.week, i.topic, i.task, i.estimatedHours, i.completed ? (date(i.completedAt) ?? 'Yes') : 'No']),
    },
  }))

const tests = (rows) =>
  rows.map((test) => {
    const done = test.status === 'completed'
    return {
      title: test.skill ?? test.job?.title ?? 'Practice test',
      rows: [['Started', date(test.createdAt)], ['Score', done ? `${Math.round(test.overallScore ?? 0)}%` : 'Not finished']],
      table: {
        // The correct answers of a test that is still open would spoil it.
        columns: ['Question', 'Your answer', ...(done ? ['Correct answer'] : [])],
        rows: test.answers.map((a) => [a.question, a.options[a.chosenOption] ?? 'Not answered', ...(done ? [a.options[a.correctOption]] : [])]),
      },
    }
  })

const company = (c) => [
  {
    title: c.name,
    rows: [
      ['Logo', picture(c.logo)],
      ['Website', c.website],
      ['Industry', c.industry],
      ['Size', c.size],
      ['City', c.city],
      ['About', c.about],
      ['Your job title', c.contactTitle],
      ['Work email', c.contactEmail],
      ['Work phone', c.contactPhone],
      ['Your message for an interview', c.templates?.interview],
      ['Your message for a yes', c.templates?.selected],
      ['Your message for a no', c.templates?.rejected],
      ['Added', date(c.createdAt)],
    ],
  },
]

const posts = (rows) =>
  rows.map((post) => ({
    title: post.title,
    rows: [
      ['Posted', date(post.createdAt)],
      ['Status', post.status],
      ['Type', join(post.type, post.workplace, post.city)],
      ['Pay in rupees', post.payMin || post.payMax ? `${[post.payMin, post.payMax].filter(Boolean).join(' to ')} a ${post.payPeriod}` : null],
      ['Openings', post.openings],
      ['Last date', date(post.lastDate)],
      ['Education', post.education],
      ['Experience', post.experience],
      ['Skills', post.skills.map(({ skill }) => skill.name).join(', ')],
      ['Description', post.description],
      ['Questions for applicants', post.questions?.map(({ text }) => text)],
      ['Skill test', yesNo(post.hasTest)],
      ['Applications received', post._count.applications],
    ],
  }))

/** Each spoken mock interview, with every question, answer and score. */
const voice = (interviews) =>
  interviews.map((interview) => ({
    title: `Voice interview: ${interview.title}`,
    rows: [
      ['Started', date(interview.createdAt)],
      ['Score', interview.score === null ? 'Not finished' : `${interview.score}%`],
      ...interview.questions.map((question, i) => {
        const answer = interview.answers?.[i]
        return [question.text, answer ? `${answer.answer} (${answer.score}/10. ${answer.feedback})` : 'Not answered']
      }),
    ],
  }))

/** One table without a heading of its own, for short entries. */
const list = (columns, rows) => (rows.length ? [{ table: { columns, rows } }] : [])

const namesOfPost = { select: { title: true, company: { select: { name: true } } } }

export async function collect(userId) {
  const newest = { orderBy: { id: 'desc' } }
  const user = await db.user.findUnique({
    where: { id: userId },
    // Only the fields used here: the password hash, tokens and 2FA secrets are never read.
    include: {
      profile: true,
      accounts: { select: { providerId: true } },
      sessions: { ...newest, select: { userAgent: true, ipAddress: true, createdAt: true, expiresAt: true } },
      resumes: newest,
      resumeDrafts: newest,
      jobs: { ...newest, include: { matches: { orderBy: { id: 'asc' }, include: { resume: { select: { fileName: true } } } } } },
      applications: { ...newest, omit: { note: true }, include: { post: namesOfPost, messages: { orderBy: { id: 'asc' } } } },
      invitations: { ...newest, include: { post: namesOfPost } },
      jobReports: { ...newest, include: { post: namesOfPost } },
      jobTests: { ...newest, include: { post: namesOfPost } },
      roadmaps: { ...newest, include: { job: { select: { title: true } }, items: { orderBy: [{ week: 'asc' }, { id: 'asc' }] } } },
      interviews: { ...newest, include: { job: { select: { title: true } }, answers: { orderBy: { position: 'asc' } } } },
      voiceInterviews: newest,
      badges: newest,
      company: {
        include: { posts: { ...newest, include: { skills: { include: { skill: { select: { name: true } } } }, _count: { select: { applications: true } } } } },
      },
      feedback: newest,
      payments: { ...newest, where: { status: 'paid' }, include: { post: { select: { title: true } } } },
      aiUses: { ...newest, take: 500 },
      notifications: newest,
      activity: newest,
    },
  })

  const sections = [
    ['Account and profile', account(user)],
    ['Company', user.company ? company(user.company) : []],
    ['Jobs you posted', posts(user.company?.posts ?? [])],
    ['Uploaded resumes', resumes(user.resumes)],
    ['Resumes from the resume builder', drafts(user.resumeDrafts)],
    ['Job descriptions and matches', jobs(user.jobs)],
    ['Job applications', applications(user.applications)],
    ['Skill tests of jobs', jobTests(user.jobTests)],
    ['Jobs you reported', list(['Sent', 'Job', 'Reason', 'Note'], user.jobReports.map((r) => [date(r.createdAt), jobName(r.post), r.reason, r.note ?? '']))],
    ['Invitations from companies', list(['Sent', 'Job', 'Message', 'You said no'], user.invitations.map((i) => [date(i.createdAt), jobName(i.post), i.message ?? '', yesNo(i.declined)]))],
    ['Learning roadmaps', roadmaps(user.roadmaps)],
    ['Practice tests', tests(user.interviews)],
    ['Voice interviews', voice(user.voiceInterviews)],
    ['Skill badges', list(['Skill', 'Best score', 'Earned'], user.badges.map((b) => [b.skill, `${b.percent}%`, date(b.earnedAt)]))],
    ['Payments', list(['Paid', 'Plan', 'Job', 'Amount (₹)', 'Razorpay payment'], user.payments.map((p) => [date(p.paidAt), p.plan, p.post?.title ?? '', p.amount / 100, p.paymentId ?? '']))],
    ['AI features you used (newest 500)', list(['When', 'Feature'], user.aiUses.map((u) => [date(u.createdAt), u.kind]))],
    ['Feedback you sent', list(['Sent', 'Stars', 'Topic', 'Message'], user.feedback.map((f) => [date(f.createdAt), f.rating, f.topic, f.message ?? '']))],
    ['Notifications', list(['Sent', 'Title', 'Text'], user.notifications.map((n) => [date(n.createdAt), n.title, n.body]))],
    ['Logins that are still open', list(['Logged in', 'Ends', 'IP address', 'Browser'], user.sessions.map((s) => [date(s.createdAt), date(s.expiresAt), s.ipAddress ?? '', s.userAgent ?? '']))],
    ['Login history', list(['Time', 'What', 'Device', 'IP address'], user.activity.map((a) => [date(a.createdAt), { activity: a.kind }, a.device, a.ip ?? '']))],
  ]
  return sections
    .filter(([, items]) => items.length)
    .map(([title, items]) => ({ title, items: items.map((item) => ({ ...item, rows: filled(item.rows ?? []) })) }))
}
