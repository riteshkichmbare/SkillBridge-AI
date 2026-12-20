/** What recruiters and job seekers may send to the hiring module. */
import { z } from 'zod'
import { MAX_JOB_SKILLS } from '../matching/extract.js'

export const STAGES = ['applied', 'shortlisted', 'interview', 'selected', 'rejected']
/** The recruiter sees the phone number, the email and the resume file only in these stages. */
export const CONTACT_STAGES = ['shortlisted', 'interview', 'selected']
/** The stages in order, for how far an applicant got. "rejected" is not one of them. */
const ORDER = ['applied', 'shortlisted', 'interview', 'selected']
export const furthest = (reached, stage) => (ORDER.indexOf(stage) > ORDER.indexOf(reached) ? stage : reached)
/** Why an applicant was rejected, as the applicant reads it. */
export const REJECT_REASONS = {
  skills: 'A must-have skill was missing.',
  experience: 'They looked for more experience.',
  others: 'Other applicants fitted the job better.',
  filled: 'The job has been filled.',
  place: 'The place or the starting date did not fit.',
  other: '',
}
const TEMPLATE_KINDS = ['interview', 'selected', 'rejected']
const TYPES = ['job', 'internship']
const WORKPLACES = ['office', 'remote', 'hybrid']
const EXPERIENCE = ['fresher', 'up-to-1', '1-to-3', '3-plus']
const SIZES = ['1-10', '11-50', '51-200', '201-1000', '1000+']
const POST_STATUSES = ['open', 'paused', 'closed']

const DAY = 24 * 60 * 60 * 1000
const LOGO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/

/** Today in India, like "2026-12-17". A job's last date counts until midnight there. */
export const today = (now = Date.now()) => new Date(now + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10)

const required = (message, max, tooLong = `Use at most ${max} characters.`) =>
  z.string(message).trim().min(1, message).max(max, tooLong)

// Blank means "not added" and is saved as null.
const optional = (max, tooLong = `Use at most ${max} characters.`) =>
  z
    .string()
    .trim()
    .max(max, tooLong)
    .nullish()
    .transform((value) => value || null)

const phone = optional(20, 'Enter a valid phone number.').refine(
  (value) => !value || /^\+?[0-9][0-9 ()-]{6,18}$/.test(value),
  'Enter a valid phone number.',
)

// "example.com" gets https:// in front. Only http and https are kept, so a link can never run script.
const website = optional(290)
  .transform((value) => (value && !/^[a-z][a-z0-9+.-]*:/i.test(value) ? `https://${value}` : value))
  .refine((value) => {
    if (!value) return true
    if (!URL.canParse(value)) return false
    const { protocol, hostname } = new URL(value)
    return ['http:', 'https:'].includes(protocol) && hostname.includes('.')
  }, 'Enter a valid website address, like example.com.')

export const CompanyBody = z.object(
  {
    contact_name: required('Enter your name.', 100),
    contact_title: required('Enter your job title, like HR manager.', 100),
    contact_email: z
      .string('Enter your work email.')
      .trim()
      .toLowerCase()
      .max(320, 'That email is too long.')
      .pipe(z.email('Enter a valid work email.')),
    contact_phone: phone,
    name: required('Enter the company name.', 150),
    website,
    industry: required('Enter the industry, like Software or Retail.', 100),
    size: z.enum(SIZES, 'Choose the company size.'),
    city: required('Enter the city.', 100),
    about: z
      .string('Describe the company.')
      .trim()
      .min(30, 'Describe the company in a sentence or two (at least 30 characters).')
      .max(1500, 'Use at most 1500 characters for the description.'),
    // Leave it out to keep the logo, or send null to remove it. It must fit in the database column.
    logo: z
      .string('Choose a PNG, JPEG or WebP logo.')
      .max(60_000, 'That logo is too big. Choose a smaller one.')
      .regex(LOGO, 'Choose a PNG, JPEG or WebP logo.')
      .nullable()
      .optional(),
  },
  'Enter your company details.',
)

const pay = z
  .int('Enter the pay in whole rupees.')
  .min(0, 'Enter the pay in whole rupees.')
  .max(100_000_000, 'That pay looks too high. Check the number.')
  .nullish()
  .transform((value) => value ?? null)

const description = z
  .string('Write the job description first.')
  .trim()
  .min(80, 'Write a little more about the job: at least a few sentences about the work.')
  .max(15_000, 'This job description is too long.')

export const DescriptionBody = z.object({ text: description }, 'Write the job description first.')

// A job post must not carry the recruiter's phone or email: applicants reach the company through SkillSetu, and the
// company sees their contact details once it shortlists them. The frontend checks the same before sending.
const CONTACT = /[\w.+-]+@[\w-]+\.[\w.-]+|(?:\+?91[\s-]?)?\b[6-9]\d{4}[\s-]?\d{5}\b/
// Asking applicants for money is the most common job scam.
const FEE = /\b(?:registration|security|training|joining|processing|application|interview|placement|kit)\s+(?:fees?|deposit|charges?|amount)\b|\bpay\s+(?:a\s+|the\s+)?(?:fee|deposit)\b|\brefundable\s+(?:fee|deposit|amount)\b/i
const twice = (list) => new Set(list.map((text) => text.toLowerCase())).size < list.length
// Below these the number is probably in thousands by mistake; above it a month is probably a year.
const LOWEST_PAY = { month: 1000, year: 12000 }
const HIGHEST_MONTHLY = 1_000_000

export const PostBody = z
  .object(
    {
      title: required('Enter the job title.', 200),
      description,
      type: z.enum(TYPES, 'Choose job or internship.'),
      workplace: z.enum(WORKPLACES, 'Choose office, remote or hybrid.'),
      city: optional(100),
      pay_min: pay,
      pay_max: pay,
      pay_period: z.enum(['month', 'year'], 'Choose how the pay is given.').default('month'),
      openings: z
        .int('Enter the number of openings.')
        .min(1, 'Enter at least 1 opening.')
        .max(1000, 'Enter at most 1000 openings.'),
      last_date: z.iso.date('Choose the last date to apply.'),
      education: optional(200),
      experience: z.enum(EXPERIENCE, 'Choose the experience needed.'),
      skills: z
        .array(
          z.object({
            name: required('Enter a name for each skill.', 100, 'Use at most 100 characters for a skill.'),
            importance: z.enum(['required', 'preferred']),
          }),
          'Add at least one skill.',
        )
        .min(1, 'Add at least one skill, so applicants can be matched.')
        .max(MAX_JOB_SKILLS, `Add at most ${MAX_JOB_SKILLS} skills.`),
      questions: z
        .array(
          z
            .object({
              text: required('Write each question.', 200),
              type: z.enum(['yesno', 'text'], 'Choose the kind of answer.'),
              wanted: z.enum(['yes', 'no']).nullish(),
            })
            .transform(({ text, type, wanted }) => ({ text, type, wanted: type === 'yesno' ? (wanted ?? null) : null })),
        )
        .max(5, 'Ask at most 5 questions.')
        .default([]),
      has_test: z.boolean().default(false),
    },
    'Enter the job details.',
  )
  .refine(({ title }) => title.length >= 3 && /\p{L}/u.test(title), 'Enter a real job title, like Junior web developer.')
  .refine(
    ({ title, description }) => !CONTACT.test(`${title} ${description}`),
    'Remove the phone number or email from the job. Applicants reach you through SkillSetu, and you see their details when you shortlist them.',
  )
  .refine(({ title, description }) => !FEE.test(`${title} ${description}`), 'Remove the request for money. Jobs on SkillSetu never ask applicants to pay a fee or deposit.')
  .refine(({ skills }) => skills.some(({ importance }) => importance === 'required'), 'Mark at least one skill as a must-have.')
  .refine(({ skills }) => !twice(skills.map(({ name }) => name)), 'A skill is in the list twice. Remove one of them.')
  .refine(({ questions }) => !twice(questions.map(({ text }) => text)), 'A question is asked twice. Remove one of them.')
  .refine(
    ({ pay_min, pay_max, pay_period }) => [pay_min, pay_max].every((pay) => !pay || pay >= LOWEST_PAY[pay_period]),
    'That pay looks too low. Enter it in rupees, like 15000 a month.',
  )
  .refine(
    ({ pay_min, pay_max, pay_period }) => pay_period === 'year' || [pay_min, pay_max].every((pay) => !pay || pay <= HIGHEST_MONTHLY),
    'That is more than ₹10 lakh a month. Did you mean a year?',
  )
  .refine(({ workplace, city }) => workplace === 'remote' || city, 'Enter the city of the office.')
  .refine(({ pay_min, pay_max }) => pay_max === null || pay_min !== null, 'Enter the lowest pay too.')
  .refine(({ pay_min, pay_max }) => pay_max === null || pay_max >= pay_min, 'The highest pay must not be below the lowest.')
  .refine(({ last_date }) => last_date <= today(Date.now() + 365 * DAY), 'Choose a last date within a year.')

export const StatusBody = z.object(
  { status: z.enum(POST_STATUSES, 'Choose open, paused or closed.') },
  'Choose open, paused or closed.',
)

export const ApplyBody = z.object(
  {
    resume_id: z.int32('Choose a resume.').positive('Choose a resume.'),
    // New accounts are named after their email. That would show the email too early.
    name: required('Enter your full name.', 100)
      .refine((name) => !name.includes('@'), 'Enter your full name, not your email.')
      .refine((name) => /^[\p{L}\p{M}][\p{L}\p{M} .'-]*$/u.test(name) && name.replace(/[^\p{L}]/gu, '').length >= 2, 'Enter your real full name, with letters only.'),
    phone,
    message: optional(1000, 'Use at most 1000 characters for your message.'),
    // In the order of the job's questions.
    answers: z.array(required('Answer every question.', 500, 'Use at most 500 characters for an answer.')).max(5).default([]),
    agree: z.literal(true, 'Tick the box to agree to share these details.'),
  },
  'Choose a resume.',
)

export const StageBody = z
  .object(
    {
      stage: z.enum(STAGES, 'Choose a stage.'),
      interview_at: z.iso.datetime('Choose the date and time of the interview.').nullish(),
      interview_info: optional(500, 'Use at most 500 characters for the interview details.'),
      // For the applicant: why they were rejected, and a message about it or about being selected.
      reason: z.enum(Object.keys(REJECT_REASONS), 'Choose a reason.').nullish(),
      message: optional(1000, 'Use at most 1000 characters for your message.'),
    },
    'Choose a stage.',
  )
  .refine(({ stage, interview_at }) => stage !== 'interview' || interview_at, 'Choose the date and time of the interview.')
  .refine(
    ({ stage, interview_at }) => stage !== 'interview' || new Date(interview_at) > new Date(),
    'Choose a date and time in the future.',
  )
  .refine(
    ({ stage, interview_at }) => stage !== 'interview' || new Date(interview_at) < new Date(Date.now() + 180 * DAY),
    'Choose a date within the next 6 months.',
  )

/** Why a job seeker reports a job. */
export const REPORT_REASONS = ['money', 'fake', 'contact', 'wrong', 'other']

export const ReportBody = z
  .object(
    { reason: z.enum(REPORT_REASONS, 'Choose what is wrong with the job.'), note: optional(500, 'Use at most 500 characters.') },
    'Choose what is wrong with the job.',
  )
  .refine(({ reason, note }) => reason !== 'other' || note, 'Write what is wrong with the job.')

export const ReplyBody = z
  .object(
    { reply: z.enum(['accept', 'change'], 'Choose a reply.'), note: optional(500, 'Use at most 500 characters.') },
    'Choose a reply.',
  )
  .refine(({ reply, note }) => reply === 'accept' || note, 'Write which days and times suit you.')

export const TemplateBody = z.object(
  { kind: z.enum(TEMPLATE_KINDS, 'Choose a message.'), text: optional(1000, 'Use at most 1000 characters for a message.') },
  'Choose a message.',
)

export const NoteBody = z.object({ note: optional(2000, 'Use at most 2000 characters for your note.') }, 'Write a note.')

export const SearchQuery = z.object({
  q: z.string().trim().max(100, 'Use at most 100 characters.').default(''),
  type: z.enum(TYPES).optional(),
  workplace: z.enum(WORKPLACES).optional(),
})
