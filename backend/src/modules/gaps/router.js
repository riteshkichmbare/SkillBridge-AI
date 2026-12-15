/** Skill gap analysis (R16-R20). Owner: Ritesh. Replies must match GapsResponse in schemas.js. */
import { Router } from 'express'
import { requireSeeker } from '../../core/auth.js'
import { findOwnMatch, matchToJson } from '../matching/service.js'

export const router = Router()

router.get('/matches/:matchId/gaps', requireSeeker, async (req, res) => {
  res.json(matchToJson(await findOwnMatch(req.user.id, req.params.matchId)))
})
