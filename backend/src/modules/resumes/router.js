/** Resume upload and parsing (R1-R5). Owner: Ritesh. */
import { Router } from 'express'
import { requireUser } from '../../core/auth.js'
import { notImplemented } from '../../core/errors.js'

export const router = Router()

router.post('/resumes', requireUser, notImplemented('R1-R3'))
router.put('/resumes/:resumeId', requireUser, notImplemented('R4'))
