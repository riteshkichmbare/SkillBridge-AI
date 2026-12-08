/** Skill gap analysis (R16-R20). Owner: Ritesh. Replies must match GapsResponse in schemas.js. */
import { Router } from 'express'
import { requireUser } from '../../core/auth.js'
import { notImplemented } from '../../core/errors.js'

export const router = Router()

router.get('/matches/:matchId/gaps', requireUser, notImplemented('R16-R19'))
