/** AI mock interview (S11-S15). Owner: Shreya. */
import { Router } from 'express'
import { requireUser } from '../../core/auth.js'
import { notImplemented } from '../../core/errors.js'

export const router = Router()

router.post('/interviews', requireUser, notImplemented('S11'))
router.post('/interviews/:interviewId/answers', requireUser, notImplemented('S12-S13'))
