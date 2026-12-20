/** The warning signs of a fake job, and the plain rules that find the clear ones without the AI. */

/**
 * Every sign the app can show. One `strong` sign is enough for a high risk.
 * `title` and `why` are shown to the user; `find` tells the AI what counts.
 */
export const SIGNS = {
  money: {
    strong: true,
    title: 'It asks you for money',
    why: 'A real company never takes a fee for registration, training, a laptop or an interview, even if it promises to return it.',
    find: 'the applicant must pay anything: a fee, a deposit, training, a kit, or buying gift cards or crypto',
  },
  secrets: {
    strong: true,
    title: 'It asks for an OTP, PIN or password',
    why: 'These open your bank account. No employer needs them, at any step.',
    find: 'the applicant must share an OTP, PIN, CVV, card number or password',
  },
  tasks: {
    strong: true,
    title: 'It pays for easy online tasks',
    why: 'Liking videos or writing reviews for pay is a common scam. It pays a little first, then asks you to deposit money.',
    find: 'pay for simple online tasks such as liking videos, following accounts, rating or reviewing places, or copy-paste typing',
  },
  income: {
    title: 'The pay looks too good',
    why: 'High pay for easy work, few hours or no skills is used to make people hurry. Compare it with similar jobs.',
    find: 'pay that is clearly far too high in India for the work, hours and experience asked for. Normal salaries do not count',
  },
  nointerview: {
    title: 'It promises a job without an interview',
    why: 'Real companies talk to you before they offer a job. Nobody can guarantee one.',
    find: 'a job, selection or placement that is guaranteed, or offered without any interview',
  },
  documents: {
    title: 'It asks for personal documents early',
    why: 'Share your Aadhaar, PAN or bank details only after a written offer that you have checked with the company.',
    find: 'the applicant must send Aadhaar, PAN, a passport or bank details in order to apply or be selected',
  },
  email: {
    title: 'It uses a free email address',
    why: 'Most companies write from their own website address. Some small ones do not, so ask for proof.',
  },
  chat: {
    title: 'It wants you to use WhatsApp or Telegram',
    why: 'Scammers prefer chat apps because they are hard to trace. Find the company’s number on its own website and call it.',
    find: 'applying, the interview or contact happens on WhatsApp, Telegram or another chat app',
  },
  link: {
    title: 'It has a short link or an online form',
    why: 'You cannot see who is behind it. Apply on the company’s own website instead.',
  },
  hurry: {
    title: 'It pushes you to hurry',
    why: 'Pressure stops you from checking. A real job can wait a day.',
    find: 'pressure to act, reply or pay at once, such as a few seats left or an offer that ends today. "Immediate joiner" does not count',
  },
}

const MONEY = String.raw`(?:₹|\brs\b\.?|\binr\b|\brupees\b)`
const CHAT = String.raw`(?:whats ?app(?! (?:business )?api)|telegram|wa\.me\/|t\.me\/)`

const RULES = {
  money: [
    /\b(registration|application|processing|training|joining|security|refundable|documentation|verification|interview|laptop|uniform|gate ?pass|onboarding|enrol?lment)\s+(fees?|charges?|deposit|amount)\b/i,
    new RegExp(String.raw`\b(you|candidates?|applicants?|please|kindly)\s+((must|should|will|have to|has to|need to|needs to)\s+)?(pay|deposit|transfer)\b.{0,40}(${MONEY}|\bfees?\b|\bmoney\b|\bamount\b)`, 'i'),
  ],
  secrets: [/\b(share|tell|give|provide|enter|submit|send (us|me))\b.{0,40}\b(otp|cvv|(upi|atm) pin|bank(ing)? password|card (number|details))\b/i],
  tasks: [
    /\b(earn|paid|get|pay)\b.{0,80}\b(per|each|every) (like|task|review|video|click|subscription)\b/i,
    /\b(earn|paid|income|salary)\b.{0,80}\b(liking|subscribing|rating|reviewing|copy[ -]?paste)\b/i,
    /\b(like|subscribe|review|rate)\b.{0,50}\b(youtube|instagram|videos|channels|google maps|hotels)\b.{0,50}\bearn\b/i,
  ],
  nointerview: [/\b(no|without( any| an)?) interview\b/i, /\b(guaranteed|100 ?%|assured) (job|placement|selection|joining)\b/i, /\bdirect (joining|selection)\b/i],
  documents: [/\b(send|share|submit|upload|provide|whats ?app|mail)\b.{0,60}\b(aadhaa?r|pan card|passport|bank (account|details)|cancelled cheque)\b/i],
  email: [/[\w.+-]+@(gmail|googlemail|yahoo|ymail|outlook|hotmail|rediffmail|proton|protonmail|icloud|aol)\.[a-z.]+/i],
  chat: [
    new RegExp(String.raw`\b(contact|message|apply|send|join|text|dm|ping|call|connect|chat|interview|reply)\b.{0,50}\b${CHAT}`, 'i'),
    new RegExp(String.raw`\b${CHAT}.{0,20}\+?\d{5}`, 'i'),
    /\b(wa|t)\.me\//i,
  ],
  link: [/\b(bit\.ly|tinyurl\.com|cutt\.ly|rebrand\.ly|is\.gd|rb\.gy|shorturl\.at|t\.ly|forms\.gle|docs\.google\.com\/forms)\/\S*/i],
  hurry: [
    /\b(only|last|few|limited) (\d+ )?(seats|slots)\b/i,
    /\b(pay|reply|respond|confirm|act) (immediately|urgently|right now|now|today|within \d+ (minutes|mins|hours|hrs))\b/i,
    /\boffer (ends|expires|is valid only) (today|tonight|in \d+)/i,
  ],
}

// "We never charge a fee" and "do not share your OTP" are warnings from an honest company, not signs.
const DENIED = /(\b(no|never|not|zero|without)\b|n['’]t\b)(\s+[\w₹/]+){0,5}?\s+(fees?|charges?|charged?|payments?|money|deposits?|amount|otp|pin|cvv|passwords?)\b/i
const isDenied = (sign, sentence) => (sign === 'money' || sign === 'secrets') && DENIED.test(sentence.replace(/\b(not|non)[ -]refundable\b/gi, ''))

const MAX_QUOTE = 200
const MAX_QUOTES = 2

/** The lines and sentences of a text. A dot inside "Rs.500" or an address does not end one. */
const sentences = (text) => text.split(/\n+|(?<=[.!?।])\s+(?=[^\d\s])/).map((part) => part.trim()).filter(Boolean)

/** The part of a long sentence around the words that were found. */
function cut(sentence, { index, 0: found }) {
  if (sentence.length <= MAX_QUOTE) return sentence
  const start = Math.max(0, index - 60)
  const end = Math.min(sentence.length, Math.max(index + found.length, start + MAX_QUOTE - 2))
  return `${start ? '…' : ''}${sentence.slice(start, end).trim()}${end < sentence.length ? '…' : ''}`
}

/** What the rules find, as [{ sign, quote }]. */
export function findByRules(text) {
  const found = []
  for (const sentence of sentences(text)) {
    for (const [sign, patterns] of Object.entries(RULES)) {
      const match = patterns.map((pattern) => pattern.exec(sentence)).find(Boolean)
      if (match && !isDenied(sign, sentence)) found.push({ sign, quote: cut(sentence, match) })
    }
  }
  return found
}

const plain = (text) => text.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim()

/** Keeps what the AI found only if its quote is really in the text that it read. */
export function keepReal(found, text) {
  const all = plain(text)
  return found
    .map(({ sign, quote }) => ({ sign, quote: quote.trim().slice(0, MAX_QUOTE) }))
    .filter(({ sign, quote }) => quote.length >= 4 && all.includes(plain(quote)) && !isDenied(sign, quote))
}

/** One entry for each sign, the strong ones first, and how risky the job looks: "high", "some" or "none". */
export function judge(found) {
  const signs = Object.entries(SIGNS)
    .map(([key, { strong = false, title, why }]) => {
      const quotes = []
      for (const { sign, quote } of found) {
        // The AI often quotes a part of a sentence that a rule already found.
        const known = quotes.some((other) => plain(other).includes(plain(quote)) || plain(quote).includes(plain(other)))
        if (sign === key && !known) quotes.push(quote)
      }
      return { sign: key, strong, title, why, quotes: quotes.slice(0, MAX_QUOTES) }
    })
    .filter(({ quotes }) => quotes.length)
  const risk = signs.some(({ strong }) => strong) || signs.length >= 3 ? 'high' : signs.length ? 'some' : 'none'
  return { risk, signs }
}

/** The signs that stop a recruiter's text from being saved: a job post, an interview note or a message. */
export const BLOCKED_IN_POSTS = ['money', 'secrets', 'tasks', 'chat', 'link']
export const BLOCKED_IN_MESSAGES = ['money', 'secrets', 'tasks']

/**
 * Why a recruiter's text cannot be saved, or null. The rules only, so it is instant and always gives the same answer.
 * Three weaker signs together are blocked too.
 */
export function scamProblem(text, blocked = BLOCKED_IN_POSTS) {
  const { risk, signs } = judge(findByRules(text))
  const sign = signs.find(({ sign }) => blocked.includes(sign)) ?? (risk === 'high' && blocked === BLOCKED_IN_POSTS ? signs[0] : null)
  if (!sign) return null
  return `Our safety check found a sign of a job scam. ${sign.title}: “${sign.quotes[0]}” Remove it to continue.`
}
