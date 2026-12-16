import { skillKey, splitSkills } from '../skills/standard.js'

const WEIGHTS = { required: 2, preferred: 1 }

/**
 * Compares a job's skills `{ name, importance }` with a resume's `{ name, evidence }` (R13, R14).
 * A skill counts fully if the resume proves it, half if it is only listed, and not at all if it is
 * missing. A skill verified with a test (`verified` maps skillKey to the best percent) counts as
 * proven, and half if it is not on the resume yet, because employers only see the resume.
 * Plain arithmetic instead of AI, so the same input always gives the same score.
 */
export function calculateMatch(jobSkills, resumeSkills, verified = new Map()) {
  const found = new Map()
  for (const { name, evidence } of resumeSkills) {
    for (const single of splitSkills(name)) {
      const key = skillKey(single)
      found.set(key, found.get(key) || evidence || '')
    }
  }
  const details = jobSkills.map(({ name, importance }) => {
    const key = skillKey(name)
    const evidence = found.get(key)
    const missing = evidence === undefined
    const badge = verified.get(key)
    const base = { skill: name, importance, weight: WEIGHTS[importance] }
    if (badge) {
      return {
        ...base,
        value: missing ? 0.5 : 1,
        evidence: missing
          ? `Verified with a test (${badge}%), but not on the resume yet`
          : evidence || `Verified with a test (${badge}%)`,
        verified: badge,
      }
    }
    return {
      ...base,
      value: missing ? 0 : evidence ? 1 : 0.5,
      evidence: missing ? 'Not found in the resume' : evidence || 'Only listed',
    }
  })
  const total = details.reduce((sum, { weight }) => sum + weight, 0)
  const reached = details.reduce((sum, { weight, value }) => sum + weight * value, 0)
  return { score: total ? Math.round((reached / total) * 100) : 0, details }
}
