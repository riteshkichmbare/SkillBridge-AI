/** Finds checked learning links. The AI never supplies links (S8). */
import { db } from '../../core/db.js'

/** Returns a function that gives the link for a topic, or null. Topics match by name or alias. */
export async function loadResources() {
  const links = new Map()
  const resources = await db.resource.findMany({
    include: { skill: { select: { name: true, aliases: true } } },
    orderBy: { id: 'asc' },
  })
  for (const { url, skill } of resources) {
    for (const name of [skill.name, ...skill.aliases]) {
      const key = name.toLowerCase()
      if (!links.has(key)) links.set(key, url)
    }
  }
  return (topic) => links.get(topic.toLowerCase()) ?? null
}
