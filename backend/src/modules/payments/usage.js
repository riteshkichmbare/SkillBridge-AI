/** Daily limits on the AI features that cost the most. Premium raises them; nobody gets unlimited AI. */
import { indiaDay } from '../../core/dates.js'
import { db } from '../../core/db.js'
import { HttpError } from '../../core/errors.js'

export const LIMITS = {
  interview: { free: 3, premium: 30, name: 'mock interviews and skill tests' },
  voice: { free: 2, premium: 20, name: 'voice interviews' },
  improve: { free: 3, premium: 30, name: 'resume rewrites' },
  cover: { free: 3, premium: 30, name: 'cover letters' },
}

/** Midnight in India today, as a Date. */
const startOfIndiaDay = (now) => new Date(`${indiaDay(now)}T00:00:00+05:30`)

export const isPremium = ({ premiumUntil }, now = new Date()) => Boolean(premiumUntil && premiumUntil > now)

/** How many uses of each kind are left today: { interview: { used, limit }, ... }, and whether the user has Premium. */
export async function usageOf(userId, now = new Date()) {
  const [user, rows] = await Promise.all([
    db.user.findUniqueOrThrow({ where: { id: userId }, select: { premiumUntil: true } }),
    db.aiUse.groupBy({ by: ['kind'], where: { userId, createdAt: { gte: startOfIndiaDay(now) } }, _count: { _all: true } }),
  ])
  const premium = isPremium(user, now)
  const used = (kind) => rows.find((row) => row.kind === kind)?._count._all ?? 0
  return {
    premium,
    premium_until: premium ? user.premiumUntil.toISOString() : null,
    limits: Object.fromEntries(Object.entries(LIMITS).map(([kind, limit]) => [kind, { used: used(kind), limit: premium ? limit.premium : limit.free }])),
  }
}

/**
 * Counts one use of an AI feature, or refuses with 429 when today's limit is reached. Call it before the AI runs.
 * Refunds are not given for failed AI calls: the limit is a daily ceiling, not a price.
 */
export async function useAi(userId, kind, now = new Date()) {
  const { premium, limits } = await usageOf(userId, now)
  const { used, limit } = limits[kind]
  if (used >= limit) {
    throw new HttpError(
      429,
      premium
        ? `You have used all ${limit} ${LIMITS[kind].name} for today. More tomorrow.`
        : `You have used your ${limit} free ${LIMITS[kind].name} for today. Get Premium for ${LIMITS[kind].premium} a day, or come back tomorrow.`,
    )
  }
  // The user's row is locked while counting and saving, so many requests at the same moment cannot pass the limit together.
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`
    const usedNow = await tx.aiUse.count({ where: { userId, kind, createdAt: { gte: startOfIndiaDay(now) } } })
    if (usedNow >= limit) throw new HttpError(429, `You have used all ${limit} ${LIMITS[kind].name} for today. Please try again tomorrow.`)
    await tx.aiUse.create({ data: { userId, kind } })
  })
}
