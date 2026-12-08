/** Resume upload and parsing (R1-R5). Owner: Ritesh. */
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import multer from 'multer'
import { z } from 'zod'
import { requireUser } from '../../core/auth.js'
import { config } from '../../core/config.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { findOrCreateSkillIds } from '../skills/service.js'
import { extractSkills } from './extract.js'
import { fileType, readResume, removePersonalDetails } from './text.js'

const MAX_MB = 5

const ConfirmBody = z.object(
  {
    skills: z
      .array(
        z.object({
          name: z
            .string('Enter a name for each skill.')
            .trim()
            .min(1, 'Enter a name for each skill.')
            .max(100, 'Use at most 100 characters for a skill.'),
          evidence: z.string().trim().max(500, 'Use at most 500 characters for the proof.').nullable(),
        }),
      )
      .min(1, 'Add at least one skill.')
      .max(100, 'Add at most 100 skills.'),
  },
  'Enter your skills.',
)

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_MB * 1024 * 1024, files: 1 },
  defParamCharset: 'utf8',
}).single('file')

function receiveFile(req, res, next) {
  upload(req, res, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return next(new HttpError(413, `The file is too big. The limit is ${MAX_MB} MB.`))
    }
    next(error ? new HttpError(400, 'The file could not be uploaded. Please try again.') : undefined)
  })
}

const withSkills = { skills: { include: { skill: true } } }

function toJson(resume) {
  const skills = resume.confirmed
    ? resume.skills.map(({ skill, evidence }) => ({ name: skill.name, evidence }))
    : resume.parsedContent.skills
  return {
    id: resume.id,
    file_name: resume.fileName,
    confirmed: resume.confirmed,
    created_at: resume.createdAt,
    skills,
  }
}

/** The resume in the address, if it belongs to this user. */
async function findOwnResume(req) {
  const id = Number(req.params.resumeId)
  const valid = Number.isInteger(id) && id > 0 && id < 2 ** 31
  const resume = valid && (await db.resume.findFirst({ where: { id, userId: req.user.id } }))
  if (!resume) throw new HttpError(404, 'Resume not found.')
  return resume
}

export function resumesRouter() {
  const router = Router()

  // Every upload uses AI tokens, which are limited.
  const limitUploads = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    keyGenerator: (req) => String(req.user.id),
    message: { detail: 'Too many uploads. Please try again in 15 minutes.' },
  })

  router.get('/resumes', requireUser, async (req, res) => {
    const resumes = await db.resume.findMany({
      where: { userId: req.user.id },
      include: withSkills,
      orderBy: { id: 'desc' },
    })
    res.json({ resumes: resumes.map(toJson) })
  })

  router.post('/resumes', requireUser, limitUploads, receiveFile, async (req, res) => {
    if (!req.file) throw new HttpError(422, 'Choose a file.')
    const { buffer, originalname } = req.file
    const type = fileType(buffer)
    if (!type) throw new HttpError(422, 'Upload a PDF or Word (.docx) file.')

    // The same file again: show the saved result instead of asking the AI twice.
    const fileHash = createHash('sha256').update(buffer).digest('hex')
    const sameFile = { where: { userId_fileHash: { userId: req.user.id, fileHash } }, include: withSkills }
    const existing = await db.resume.findUnique(sameFile)
    if (existing) return res.json({ resume: toJson(existing) })

    const text = await readResume(buffer, type)
    const skills = await extractSkills(removePersonalDetails(text))

    // A random name, so nothing in the user's file name can affect where it is saved.
    const filePath = `${randomUUID()}.${type}`
    await mkdir(config.uploadDir, { recursive: true })
    await writeFile(join(config.uploadDir, filePath), buffer)
    try {
      const resume = await db.resume.create({
        data: {
          userId: req.user.id,
          fileName: originalname.slice(-255),
          filePath,
          fileHash,
          parsedContent: { skills },
        },
        include: withSkills,
      })
      res.status(201).json({ resume: toJson(resume) })
    } catch (error) {
      await rm(join(config.uploadDir, filePath), { force: true })
      if (error.code !== 'P2002') throw error
      // The same file was uploaded twice at the same moment.
      res.json({ resume: toJson(await db.resume.findUniqueOrThrow(sameFile)) })
    }
  })

  // The user has checked the skills. Can be used again later to correct them.
  router.put('/resumes/:resumeId', requireUser, async (req, res) => {
    const { id } = await findOwnResume(req)
    const { skills } = validate(ConfirmBody, req.body)
    const skillIds = await findOrCreateSkillIds(skills.map(({ name }) => name))
    // Two names can mean the same skill. Keep one, with proof if there is any.
    const evidence = new Map()
    skills.forEach((skill, i) => {
      evidence.set(skillIds[i], evidence.get(skillIds[i]) || skill.evidence || null)
    })
    const data = [...evidence].map(([skillId, proof]) => ({ resumeId: id, skillId, evidence: proof }))
    const [, , resume] = await db.$transaction([
      db.resumeSkill.deleteMany({ where: { resumeId: id } }),
      db.resumeSkill.createMany({ data }),
      db.resume.update({ where: { id }, data: { confirmed: true }, include: withSkills }),
    ])
    res.json({ resume: toJson(resume) })
  })

  router.delete('/resumes/:resumeId', requireUser, async (req, res) => {
    const { id, filePath } = await findOwnResume(req)
    await db.resume.deleteMany({ where: { id } })
    await rm(join(config.uploadDir, filePath), { force: true })
    res.json({ detail: 'Resume deleted.' })
  })

  return router
}
