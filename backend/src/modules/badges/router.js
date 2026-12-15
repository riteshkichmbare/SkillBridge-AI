/** The user's skill badges and the skills worth verifying next. Owner: Shreya. */
import { Router } from 'express'
import { requireSeeker } from '../../core/auth.js'
import { badgeToJson, listBadges, PASS_MARK, suggestSkills } from './service.js'
import { skillKey } from '../skills/standard.js'

export function badgesRouter() {
  const router = Router()

  router.get('/badges', requireSeeker, async (req, res) => {
    const badges = await listBadges(req.user.id)
    const verified = new Map(badges.map(({ skill, percent }) => [skillKey(skill), percent]))
    res.json({
      pass_mark: PASS_MARK,
      badges: badges.map(badgeToJson),
      suggestions: await suggestSkills(req.user.id, verified),
    })
  })

  return router
}
