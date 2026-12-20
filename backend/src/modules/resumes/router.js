/** Resume upload and parsing (R1-R5). Owner: Ritesh. */
import { createHash, randomUUID } from 'node:crypto'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { Router } from 'express'
import multer from 'multer'
import { z } from 'zod'
import { requireSeeker } from '../../core/auth.js'
import { config } from '../../core/config.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { limitPerUser, toId } from '../../core/requests.js'
import { skillRows } from '../skills/service.js'
import { CATEGORIES, MAX_LINE_LENGTH, MAX_LINES, MAX_SKILLS, parseResume } from './extract.js'
import { fileType, namesSkill, readResume, removePersonalDetails } from './text.js'

const MAX_MB = 5

// One entry per line in the form, so empty lines are normal.
const lines = z
  .array(z.string().trim().max(MAX_LINE_LENGTH, `Use at most ${MAX_LINE_LENGTH} characters for each line.`))
  .transform((list) => list.filter(Boolean))
  .refine((list) => list.length <= MAX_LINES, `Use at most ${MAX_LINES} lines in each section.`)

const SaveBody = z
  .object(
    {
      confirmed: z.boolean(),
      parsed: z.object({
        education: lines,
        experience: lines,
        projects: lines,
        skills: z
          .array(
            z.object({
              name: z
                .string('Enter a name for each skill.')
                .trim()
                .min(1, 'Enter a name for each skill.')
                .max(100, 'Use at most 100 characters for a skill.'),
              category: z.enum(CATEGORIES),
              evidence: z.string().trim().max(500, 'Use at most 500 characters as evidence.').nullable(),
            }),
          )
          .max(MAX_SKILLS, `Add at most ${MAX_SKILLS} skills.`),
      }),
    },
    'Enter your resume details.',
  )
  .refine(({ confirmed, parsed }) => !confirmed || parsed.skills.length > 0, 'Add at least one skill.')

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

const toJson = ({ id, fileName, confirmed, createdAt, parsedContent }) => ({
  id,
  filename: fileName,
  confirmed,
  created_at: createdAt,
  parsed: parsedContent,
})

/**
 * The skills that the uploaded file does not name. They stay on the resume, but only as "listed", without proof,
 * so typing a skill into the form cannot raise a match. A resume from the resume builder has no file to compare.
 */
async function notInFile({ filePath }, skills) {
  if (filePath.endsWith('.draft') || !skills.length) return []
  let text
  try {
    const buffer = await readFile(join(config.uploadDir, filePath))
    text = await readResume(buffer, fileType(buffer))
  } catch {
    // It was read when it was uploaded, so this only happens if the file is gone. Do not block the save for that.
    return []
  }
  return skills.filter(({ name }) => !namesSkill(text, name)).map(({ name }) => name)
}

/** The resume in the address, if it belongs to this user. */
async function findOwnResume(req) {
  const resume = await db.resume.findFirst({ where: { id: toId(req.params.resumeId), userId: req.user.id } })
  if (!resume) throw new HttpError(404, 'Resume not found.')
  return resume
}

export function resumesRouter() {
  const router = Router()

  // Every upload uses AI tokens, which are limited.
  const limitUploads = limitPerUser(10, 'Too many uploads. Please try again in 15 minutes.')

  router.get('/resumes', requireSeeker, async (req, res) => {
    const resumes = await db.resume.findMany({
      where: { userId: req.user.id },
      orderBy: { id: 'desc' },
    })
    res.json(resumes.map(toJson))
  })

  router.post('/resumes', requireSeeker, limitUploads, receiveFile, async (req, res) => {
    if (!req.file) throw new HttpError(422, 'Choose a file.')
    const { buffer, originalname } = req.file
    const type = fileType(buffer)
    if (!type) throw new HttpError(422, 'Upload a PDF or Word (.docx) file.')

    // The same file again: show the saved result instead of asking the AI twice.
    const fileHash = createHash('sha256').update(buffer).digest('hex')
    const sameFile = { where: { userId_fileHash: { userId: req.user.id, fileHash } } }
    const existing = await db.resume.findUnique(sameFile)
    if (existing) return res.json(toJson(existing))

    const text = await readResume(buffer, type)
    const parsedContent = await parseResume(removePersonalDetails(text))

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
          parsedContent,
        },
      })
      res.status(201).json(toJson(resume))
    } catch (error) {
      await rm(join(config.uploadDir, filePath), { force: true })
      if (error.code !== 'P2002') throw error
      // The same file was uploaded twice at the same moment.
      res.json(toJson(await db.resume.findUniqueOrThrow(sameFile)))
    }
  })

  // Saves the user's corrections. Other modules only use the skills of confirmed resumes (R4).
  router.put('/resumes/:resumeId', requireSeeker, async (req, res) => {
    const resume = await findOwnResume(req)
    const { id } = resume
    const { parsed, confirmed } = validate(SaveBody, req.body)
    const missing = confirmed ? await notInFile(resume, parsed.skills) : []
    const unproven = (skill) => (missing.includes(skill.name) ? { ...skill, evidence: null } : skill)
    const skills = confirmed ? await skillRows(parsed.skills.map(unproven)) : []
    const data = skills.map((skill) => ({ resumeId: id, ...skill }))
    const [, , saved] = await db.$transaction([
      db.resumeSkill.deleteMany({ where: { resumeId: id } }),
      db.resumeSkill.createMany({ data }),
      db.resume.update({ where: { id }, data: { parsedContent: parsed, confirmed } }),
    ])
    res.json({ ...toJson(saved), not_in_file: missing })
  })

  router.delete('/resumes/:resumeId', requireSeeker, async (req, res) => {
    const { id, filePath } = await findOwnResume(req)
    await db.resume.deleteMany({ where: { id } })
    await rm(join(config.uploadDir, filePath), { force: true })
    res.json({ detail: 'Resume deleted.' })
  })

  return router
}
