/** Turns an uploaded file into text, and removes personal details before the AI sees it (Q3). */
import { Worker } from 'node:worker_threads'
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

const READ_TIMEOUT_MS = 20_000
const READ_MEMORY_MB = 256

/**
 * Reads the file in a separate thread with its own time and memory limits. A file made to be slow or huge
 * then only stops that thread, and everyone else can keep using the app.
 */
function readInWorker(buffer, type) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./read-file.js', import.meta.url), {
      workerData: { buffer, type },
      resourceLimits: { maxOldGenerationSizeMb: READ_MEMORY_MB },
      // A PDF library may print warnings about the file. They can hold personal data, so they are dropped.
      stdout: true,
      stderr: true,
    })
    const timer = setTimeout(() => {
      reject(new Error('Reading the file took too long.'))
      worker.terminate()
    }, READ_TIMEOUT_MS)
    worker.once('message', resolve)
    worker.once('error', reject)
    worker.once('exit', () => {
      clearTimeout(timer)
      reject(new Error('The file could not be read.'))
    })
  })
}

export async function readResume(buffer, type) {
  let text
  try {
    text = await readInWorker(buffer, type)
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
