/**
 * Dashboard (S16-S20). Owner: Shreya.
 *
 * Has no tables: calculate everything from the other modules' data.
 */
import { Router } from 'express'
import { requireUser } from '../../core/auth.js'
import { db } from '../../core/db.js'

export const router = Router()

router.get('/dashboard', requireUser, async (req, res) => {
  res.json({
    resumes: await db.resume.count({ where: { userId: req.user.id } }),
    // TODO (S16-S19): fill these in once matches, roadmaps and interviews can be created.
    history: [],
    skills: null,
    progress: { percent: 0, next: null },
    interviews: [],
  })
})
