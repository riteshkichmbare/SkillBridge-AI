/** Runs as its own process (see readSafely in text.js): gets the text out of one PDF or Word file. */
import JSZip from 'jszip'
import mammoth from 'mammoth'
import { extractText, getDocumentProxy } from 'unpdf'

// A Word file is a zip. A tiny one can unpack to gigabytes, so stop well above what a real resume needs.
const MAX_UNPACKED = 25 * 1024 * 1024

/** Unpacks the zip piece by piece without keeping it, and stops as soon as it is too big. */
async function checkUnpackedSize(buffer) {
  const zip = await JSZip.loadAsync(buffer)
  let size = 0
  for (const file of Object.values(zip.files)) {
    await new Promise((resolve, reject) => {
      const pieces = file.internalStream('uint8array')
      pieces
        .on('data', (piece) => {
          size += piece.length
          if (size <= MAX_UNPACKED) return
          pieces.pause()
          reject(new Error('The file is too big when unpacked.'))
        })
        .on('error', reject)
        .on('end', resolve)
        .resume()
    })
  }
}

async function readPdf(buffer) {
  const pdf = await getDocumentProxy(new Uint8Array(buffer))
  const { text } = await extractText(pdf, { mergePages: false })
  return text.join('\n')
}

async function readDocx(buffer) {
  await checkUnpackedSize(buffer)
  return (await mammoth.extractRawText({ buffer })).value
}

// Any error ends this process without a reply, which the app reports as a file that cannot be read.
process.once('message', async ({ buffer, type }) => {
  const text = await (type === 'pdf' ? readPdf(buffer) : readDocx(buffer))
  process.send(text, () => process.exit())
})
