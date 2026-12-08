/** Job description matching (R11-R15). Owner: Ritesh. */
import { Router } from 'express'
import { requireUser } from '../../core/auth.js'
import { notImplemented } from '../../core/errors.js'

export const router = Router()

router.post('/jobs', requireUser, notImplemented('R11-R12'))
router.post('/matches', requireUser, notImplemented('R13-R14'))
