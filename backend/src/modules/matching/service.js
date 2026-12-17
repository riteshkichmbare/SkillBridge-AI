import { day } from '../../core/dates.js'
import { db } from '../../core/db.js'
import { HttpError } from '../../core/errors.js'
import { toId } from '../../core/requests.js'
import { findOrCreateSkillIds } from '../skills/service.js'
import { skillKey, splitSkills } from '../skills/standard.js'

/** "HTML/CSS" as two skills. If two names mean the same skill, "required" wins. */
function singleSkills(skills) {
  const single = new Map()
  for (const { name, importance } of skills.flatMap((skill) => splitSkills(skill.name).map((name) => ({ ...skill, name })))) {
    const key = skillKey(name)
    if (!single.has(key)) single.set(key, { name, importance })
    else if (importance === 'required') single.get(key).importance = importance
  }
  return [...single.values()]
}

/** A saved match. It contains the agreed gap format (gaps/schemas.js) and what the page shows. */
export const matchToJson = ({ id, resumeId, jobId, job, score, skillDetails, gaps, createdAt }) => ({
  match_id: id,
  resume_id: resumeId,
  job_id: jobId,
  title: job.title,
  date: day(createdAt),
  score,
  details: skillDetails,
  gaps,
  strong: skillDetails.filter(({ value }) => value === 1).map(({ skill }) => skill),
})

/** The match with this id, if it belongs to this user. The roadmap and interview can use this too. */
export async function findOwnMatch(userId, matchId) {
  const match = await db.matchResult.findFirst({ where: { id: toId(matchId), job: { userId } }, include: { job: true } })
  if (!match) throw new HttpError(404, 'Match not found.')
  return match
}

/** Rows for the job_skills and job_post_skills tables. If two names mean the same skill, "required" wins. */
export async function toJobSkills(list) {
  const skills = singleSkills(list)
  const ids = await findOrCreateSkillIds(skills)
  const required = new Map()
  skills.forEach(({ importance }, i) => {
    required.set(ids[i], required.get(ids[i]) || importance === 'required')
  })
  return [...required].map(([skillId, isRequired]) => ({ skillId, required: isRequired }))
}

/** Loads a job with its skills, the required ones first. */
export const withSkills = {
  skills: {
    include: { skill: true },
    orderBy: [{ required: 'desc' }, { skill: { name: 'asc' } }],
  },
}

/** The skills of such a job, as `{ name, importance }`. */
export const listSkills = (job) =>
  singleSkills(job.skills.map(({ skill, required }) => ({
    name: skill.name,
    importance: required ? 'required' : 'preferred',
  })))
