/**
 * A company proves that it is real by confirming a work email on its own website's address: a code goes to
 * hr@acme.com and works only if the company's website is acme.com. Then its jobs show "Verified company".
 */
import { createHash, randomInt, timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { requireRecruiter } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { sendEmailLater } from '../../core/email.js'
import { HttpError, validate } from '../../core/errors.js'
import { limitPerUser } from '../../core/requests.js'
import { findCompany } from './service.js'

const CODE_MINUTES = 15
const MAX_TRIES = 5
// Anyone can get an address on these, so they prove nothing about a company.
const FREE_EMAIL = /^(gmail|googlemail|yahoo|ymail|rocketmail|outlook|hotmail|live|msn|rediffmail|proton|protonmail|pm|icloud|me|aol|zoho|zohomail|gmx|mail|yandex|tutanota)\./

const CodeBody = z.object({ code: z.string('Enter the 6-digit code.').trim().regex(/^\d{6}$/, 'Enter the 6-digit code.') }, 'Enter the 6-digit code.')

const hash = (code) => createHash('sha256').update(code).digest()
const key = (userId) => `company-check:${userId}`
const host = (website) => new URL(website).hostname.toLowerCase().replace(/^www\./, '')

/** Why this company cannot be checked by email yet, or null. */
export function cannotVerify({ website, contactEmail }) {
  if (!website) return 'Add your company website first. The work email must be on the same address.'
  const domain = contactEmail.split('@')[1]
  if (FREE_EMAIL.test(domain)) return 'Use your work email, not a Gmail, Yahoo or Outlook address.'
  const site = host(website)
  const same = domain === site || domain.endsWith(`.${site}`) || site.endsWith(`.${domain}`)
  return same ? null : `Your work email must end with @${site}, the address of your website.`
}

export function verifyRouter() {
  const router = Router()
  const limitCodes = limitPerUser(5, 'Too many codes. Please try again in 15 minutes.')

  router.post('/company/verify', requireRecruiter, limitCodes, async (req, res) => {
    const company = await findCompany(req.user.id)
    if (company.verified) return res.json({ verified: true })
    const problem = cannotVerify(company)
    if (problem) throw new HttpError(422, problem)
    const code = String(randomInt(0, 1_000_000)).padStart(6, '0')
    // The email is part of the code, so changing the email afterwards makes the code useless.
    const value = JSON.stringify({ hash: hash(`${code}:${company.contactEmail}`).toString('hex'), tries: 0 })
    await db.$transaction([
      db.verification.deleteMany({ where: { identifier: key(req.user.id) } }),
      db.verification.create({ data: { identifier: key(req.user.id), value, expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000) } }),
    ])
    sendEmailLater({
      to: company.contactEmail,
      subject: 'Your SkillSetu company code',
      text:
        `Your code is ${code}\n\nEnter it in the SkillSetu Recruiter portal to verify ${company.name}. It works for ${CODE_MINUTES} minutes.\n\n` +
        'If you did not ask for it, ignore this email.',
    })
    res.json({ verified: false, sent_to: company.contactEmail })
  })

  router.post('/company/verify/confirm', requireRecruiter, async (req, res) => {
    const company = await findCompany(req.user.id)
    const { code } = validate(CodeBody, req.body)
    const saved = await db.verification.findFirst({ where: { identifier: key(req.user.id), expiresAt: { gt: new Date() } } })
    const wrong = new HttpError(422, 'That code is wrong or has expired. Ask for a new one.')
    if (!saved) throw wrong
    const { hash: expected, tries } = JSON.parse(saved.value)
    if (tries >= MAX_TRIES) throw new HttpError(429, 'Too many wrong codes. Ask for a new one.')
    if (!timingSafeEqual(hash(`${code}:${company.contactEmail}`), Buffer.from(expected, 'hex'))) {
      await db.verification.update({ where: { id: saved.id }, data: { value: JSON.stringify({ hash: expected, tries: tries + 1 }) } })
      throw wrong
    }
    await db.$transaction([
      db.verification.deleteMany({ where: { identifier: key(req.user.id) } }),
      db.company.update({ where: { id: company.id }, data: { verified: true } }),
    ])
    res.json({ verified: true })
  })

  return router
}
