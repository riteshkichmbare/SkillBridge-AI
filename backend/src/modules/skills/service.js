/** Skill and experience analysis (R6-R10). Owner: Ritesh. */
import { db } from '../../core/db.js'

/**
 * The ids of the standard skills that match each `{ name, category }` by name or alias, in the same
 * order. Skills that are not in the standard list yet are added to it.
 */
export async function findOrCreateSkillIds(skills) {
  const byAlias = new Map()
  for (const { id, aliases } of await db.skill.findMany({ select: { id: true, aliases: true } })) {
    for (const alias of aliases) byAlias.set(alias.toLowerCase(), id)
  }
  const ids = []
  for (const { name, category } of skills) {
    const known = byAlias.get(name.toLowerCase())
    if (known) {
      ids.push(known)
      continue
    }
    // MySQL ignores upper and lower case here, so "python" finds "Python".
    await db.skill.createMany({ data: [{ name, category }], skipDuplicates: true })
    ids.push((await db.skill.findUniqueOrThrow({ where: { name } })).id)
  }
  return ids
}
