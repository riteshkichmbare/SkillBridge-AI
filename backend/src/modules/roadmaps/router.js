/** Learning roadmap (S6-S10). Owner: Shreya. */
import { Router } from 'express'
import { requireUser } from '../../core/auth.js'
import { notImplemented } from '../../core/errors.js'

export const router = Router()

router.get('/roadmaps', requireUser, notImplemented('S6-S8'))
router.post('/roadmaps', requireUser, notImplemented('S6-S8'))
