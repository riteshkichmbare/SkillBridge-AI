/** The content of a resume in the builder: its shape, how it starts, and how Job match reads it. */
import { z } from 'zod'
import { claims } from '../improver/writer.js'
import { findStandard, skillKey } from '../skills/standard.js'

export const TEMPLATES = ['modern', 'classic', 'margin', 'banner', 'sidebar', 'timeline', 'elegant', 'shaded', 'minimal', 'studio', 'bold', 'cards', 'corner', 'dark', 'pastel', 'arch', 'serif', 'angled', 'ribbon']
export const ACCENTS = ['blue', 'navy', 'ink', 'teal', 'green', 'rust', 'maroon', 'plum']

// It is saved while the user types, so only sizes are checked: a half-typed email must not stop the save.
const text = (max, what) => z.string().trim().max(max, `Use at most ${max} characters for ${what}.`).default('')
const list = (item, max, what) => z.array(item).max(max, `Add at most ${max} ${what}.`).default([])
// The app shrinks a photo to a small square before it is sent, so a real one is far below this.
export const MAX_PHOTO = 50_000
const PHOTO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/
const photo = z.union([
  z.literal(''),
  z.string('Choose a PNG, JPEG or WebP photo.').max(MAX_PHOTO, 'That photo is too big. Choose a smaller one.').regex(PHOTO, 'Choose a PNG, JPEG or WebP photo.'),
], 'Choose a PNG, JPEG or WebP photo.').default('')

export const Content = z.object(
  {
    name: text(100, 'your name'),
    // Shown only by the designed templates. An empty text when there is none.
    photo,
    headline: text(120, 'the headline'),
    email: text(320, 'your email'),
    phone: text(30, 'your phone number'),
    city: text(100, 'your city'),
    linkedin: text(300, 'a link'),
    github: text(300, 'a link'),
    portfolio: text(300, 'a link'),
    summary: text(1000, 'the summary'),
    education: list(
      z.object({
        degree: text(300, 'the course'),
        school: text(200, 'the college'),
        start: text(30, 'a date'),
        end: text(30, 'a date'),
        note: text(200, 'the result'),
      }),
      10,
      'courses',
    ),
    experience: list(
      z.object({
        role: text(150, 'the role'),
        org: text(150, 'the company'),
        start: text(30, 'a date'),
        end: text(30, 'a date'),
        details: text(2000, 'the points of one job'),
      }),
      15,
      'jobs',
    ),
    projects: list(
      z.object({
        name: text(150, 'the project name'),
        tools: text(200, 'the tools'),
        link: text(300, 'a link'),
        details: text(2000, 'the points of one project'),
      }),
      15,
      'projects',
    ),
    skills: list(text(100, 'a skill'), 60, 'skills').transform((skills) => skills.filter(Boolean)),
    certificates: list(
      z.object({ name: text(200, 'the certificate'), issuer: text(150, 'the issuer'), year: text(30, 'a date') }),
      15,
      'certificates',
    ),
    languages: text(200, 'languages'),
    achievements: text(1500, 'achievements'),
  },
  'Enter your resume.',
)

/** "One point per line" text as a list, without the "-" people type in front. */
export const points = (details) =>
  details
    .split('\n')
    .map((line) => line.replace(/^\s*[-•*]\s*/, '').trim())
    .filter(Boolean)

/**
 * A new resume filled with what the app already knows: the profile, the newest confirmed resume
 * and the verified skills. The user checks and completes it.
 */
export function startContent({ user, profile, parsed, badges = [] }) {
  const skills = new Map()
  for (const name of [...badges.map(({ skill }) => skill), ...(parsed?.skills || []).map(({ name }) => name)]) {
    if (!skills.has(skillKey(name))) skills.set(skillKey(name), name)
  }
  const { college, course, graduationYear } = profile || {}
  const education =
    college || course
      ? [{ degree: course || '', school: college || '', end: graduationYear ? String(graduationYear) : '' }]
      : (parsed?.education || []).slice(0, 10).map((line) => ({ degree: line.slice(0, 300) }))
  return Content.parse({
    name: user.name.slice(0, 100),
    headline: (user.targetRole || '').slice(0, 120),
    email: user.email,
    phone: profile?.phone || '',
    city: profile?.city || '',
    linkedin: profile?.linkedin || '',
    github: profile?.github || '',
    portfolio: profile?.portfolio || '',
    summary: profile?.about || '',
    education,
    experience: (parsed?.experience || []).slice(0, 15).map((details) => ({ details })),
    projects: (parsed?.projects || []).slice(0, 15).map((details) => ({ details })),
    skills: [...skills.values()].slice(0, 60),
  })
}

const join = (parts, by = ', ') => parts.filter(Boolean).join(by)

/**
 * The content as Job match reads a resume: one line for each course, job and project, and the skills
 * with the point that proves each one. The same shape as an uploaded resume after the AI has read it.
 */
export function toParsed(content) {
  const entry = (title, details) => join([title, points(details).map((p) => p.replace(/\.$/, '')).join('; ')], ': ').slice(0, 1000)
  const proof = [
    ...content.experience.flatMap(({ details }) => points(details)),
    ...content.projects.flatMap(({ name, tools, details }) => [
      ...points(details),
      // "Built with" on a project shows its tools in use.
      ...(name && tools ? [`${name}, built with ${tools}`] : []),
    ]),
  ]
  const skills = new Map()
  for (const name of content.skills) {
    if (skills.has(skillKey(name))) continue
    const evidence = proof.find((line) => claims(line, [name]).length)?.slice(0, 500) ?? null
    skills.set(skillKey(name), { name, category: findStandard(name)?.category ?? 'other', evidence })
  }
  return {
    education: content.education
      .map(({ degree, school, start, end, note }) => join([degree, school, join([start, end], ' - '), note]))
      .filter(Boolean),
    experience: content.experience
      .map(({ role, org, start, end, details }) => entry(join([join([role, org], ' at '), join([start, end], ' - ')]), details))
      .filter(Boolean),
    projects: content.projects
      .map(({ name, tools, details }) => entry(tools ? `${name} (${tools})`.trim() : name, details))
      .filter(Boolean),
    skills: [...skills.values()],
  }
}
