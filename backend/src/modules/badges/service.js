/** Skill badges: a skill test passed with 80% or more makes the skill "Verified". Owner: Shreya. */
import { day } from '../../core/dates.js'
import { db } from '../../core/db.js'
import { notify } from '../notifications/service.js'
import { findStandard, skillKey } from '../skills/standard.js'

export const PASS_MARK = 80

export const badgeToJson = ({ skill, percent, interviewId, earnedAt }) => ({
  skill,
  percent,
  interview_id: interviewId,
  date: day(earnedAt),
})

/** The user's badges, by skill name. */
export const listBadges = (userId) =>
  db.skillBadge.findMany({ where: { userId }, orderBy: { skill: 'asc' } })

/** Each verified skill's key (skills/standard.js) and its best score, for the match score. */
export async function verifiedSkills(userId) {
  return new Map((await listBadges(userId)).map(({ skill, percent }) => [skillKey(skill), percent]))
}

/**
 * Called when a skill test is finished. Saves a badge if the score passes, or a better score on an
 * old badge. Returns `{ earned, improved }`: what changed, so the report can celebrate it.
 */
export async function awardBadge(userId, { id, skill }, percent) {
  // Only a skill from the standard list becomes a badge, so nobody can earn a badge with a made-up name.
  if (!skill || percent < PASS_MARK || !findStandard(skill)) return { earned: false, improved: false }
  const old = await db.skillBadge.findUnique({ where: { userId_skill: { userId, skill } } })
  if (old && old.percent >= percent) return { earned: false, improved: false }
  await db.skillBadge.upsert({
    where: { userId_skill: { userId, skill } },
    create: { userId, skill, percent, interviewId: id },
    update: { percent, interviewId: id, earnedAt: new Date() },
  })
  // The report shows the badge either way, so a failed notification only goes in the terminal.
  await notify(userId, {
    kind: 'badge',
    key: `${skill}:${percent}`,
    title: old ? `New best on ${skill}: ${percent}%` : `You earned the ${skill} badge`,
    body: `You scored ${percent}% on the ${skill} test, so ${skill} is verified. It shows on your profile and counts as proven in new job matches.`,
    link: 'profile',
  }).catch((error) => console.error(`Could not save the badge notification. (${error.message})`))
  return { earned: !old, improved: !!old }
}

/**
 * Skills worth verifying, most useful first: the skills of the newest job match that the resume does
 * not prove yet, then the rest of that job, then the newest confirmed resume. Verified ones are left out.
 */
export async function suggestSkills(userId, verified) {
  const [match, resume] = await Promise.all([
    db.matchResult.findFirst({ where: { job: { userId } }, orderBy: { id: 'desc' } }),
    db.resume.findFirst({
      where: { userId, confirmed: true },
      include: { skills: { include: { skill: true } } },
      orderBy: { id: 'desc' },
    }),
  ])
  const details = match?.skillDetails ?? []
  const names = [
    ...details.filter(({ value }) => value < 1).map(({ skill }) => skill),
    ...details.map(({ skill }) => skill),
    ...(resume?.skills ?? []).map(({ skill }) => skill.name),
  ]
  const seen = new Set(verified.keys())
  const fromJob = new Set(details.map(({ skill }) => skillKey(skill)))
  const list = []
  for (const name of names) {
    const key = skillKey(name)
    if (seen.has(key)) continue
    seen.add(key)
    list.push({ skill: name, from: fromJob.has(key) ? 'job' : 'resume' })
  }
  return list.slice(0, 24)
}
