/** Turns an uploaded file into text, and removes personal details before the AI sees it (Q3). */
import mammoth from 'mammoth'
import { extractText, getDocumentProxy } from 'unpdf'
import { HttpError } from '../../core/errors.js'

const MIN_LENGTH = 50
// Groq's free plan allows about 8,000 tokens a minute, and this is roughly half of that.
const MAX_LENGTH = 15_000

/** Returns "pdf", "docx" or null. Looks at the content, because a file's name can be wrong. */
export function fileType(buffer) {
  if (buffer.subarray(0, 5).toString('latin1') === '%PDF-') return 'pdf'
  if (buffer.subarray(0, 4).toString('latin1') === 'PK\x03\x04') return 'docx'
  return null
}

async function readPdf(buffer) {
  const pdf = await getDocumentProxy(new Uint8Array(buffer))
  const { text } = await extractText(pdf, { mergePages: false })
  return text.join('\n')
}

const readDocx = async (buffer) => (await mammoth.extractRawText({ buffer })).value

export async function readResume(buffer, type) {
  let text
  try {
    text = await (type === 'pdf' ? readPdf(buffer) : readDocx(buffer))
  } catch {
    throw new HttpError(422, 'This file could not be read. It may be damaged or password-protected.')
  }
  text = text.replace(/[^\S\n]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim()
  if (text.length < MIN_LENGTH) {
    throw new HttpError(422, 'No text was found. Scanned resumes and photos are not supported.')
  }
  if (text.length > MAX_LENGTH) {
    throw new HttpError(422, 'This resume is too long. Please upload a shorter version.')
  }
  return text
}

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g
const LINK = /\b(https?:\/\/|www\.)\S+|\b(linkedin|github|gitlab)\.com\/\S+/gi
const PHONE = /\+?\(?\d[\d ().-]{7,}\d/g
const TITLE = /^(resume|résumé|cv|curriculum vitae)$/i
const NAME = /^[\p{L}\p{M}.'’-]+( [\p{L}\p{M}.'’-]+){1,4}$/u

/** Removes emails, links and phone numbers. */
export function removeContactDetails(text) {
  return text
    .replace(EMAIL, '[email]')
    .replace(LINK, '[link]')
    // Ten digits or more, so that "2019 - 2023" stays.
    .replace(PHONE, (match) => (match.replace(/\D/g, '').length >= 10 ? '[phone]' : match))
}

/**
 * Removes contact details and the name from a resume. This is a best effort: it assumes that the
 * name is the first line, and it does not find postal addresses.
 */
export function removePersonalDetails(text) {
  let result = removeContactDetails(text)
  const firstLine = result.split('\n').find((line) => !TITLE.test(line.trim()))?.trim()
  if (firstLine && NAME.test(firstLine)) {
    // Not RegExp.escape, which needs Node 24. The dot is the only special character NAME allows.
    const name = new RegExp(firstLine.replaceAll('.', '\\.'), 'giu')
    result = result.replace(name, '[name]')
  }
  return result
}
