/** Skill and experience analysis (R6-R10). Owner: Ritesh. */
import { db } from '../../core/db.js'
import { findStandard } from './standard.js'

/**
 * The ids of the standard skills that match each `{ name, category }` by name or other spelling, in
 * the same order. Skills that are not in the table yet are added to it. The category is optional.
 */
export async function findOrCreateSkillIds(skills) {
  const byAlias = new Map()
  for (const { id, aliases } of await db.skill.findMany({ select: { id: true, aliases: true } })) {
    for (const alias of aliases) byAlias.set(alias.toLowerCase(), id)
  }
  const ids = []
  for (const skill of skills) {
    const known = byAlias.get(skill.name.toLowerCase())
    if (known) {
      ids.push(known)
      continue
    }
    const standard = findStandard(skill.name)
    const name = standard?.name ?? skill.name
    const category = skill.category ?? standard?.category ?? 'other'
    // MySQL ignores upper and lower case here, so "python" finds "Python".
    await db.skill.createMany({ data: [{ name, category }], skipDuplicates: true })
    ids.push((await db.skill.findUniqueOrThrow({ where: { name } })).id)
  }
  return ids
}

/** The `{ skillId, evidence }` rows to save for a resume's skills. */
export async function skillRows(skills) {
  const ids = await findOrCreateSkillIds(skills)
  const evidence = new Map()
  // Two names can mean the same skill. Keep one, with evidence if there is any.
  skills.forEach((skill, i) => evidence.set(ids[i], evidence.get(ids[i]) || skill.evidence || null))
  return [...evidence].map(([skillId, text]) => ({ skillId, evidence: text }))
}
