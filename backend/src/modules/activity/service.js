/** Login history: who logged in, from which device and IP address, and when. */
import { AsyncLocalStorage } from 'node:async_hooks'
import { db } from '../../core/db.js'

const BROWSERS = [
  // Most browsers also call themselves Chrome or Safari, so those two come last.
  [/Edg(e|A|iOS)?\//, 'Edge'],
  [/OPR\/|Opera/, 'Opera'],
  [/SamsungBrowser\//, 'Samsung Internet'],
  [/Firefox\/|FxiOS\//, 'Firefox'],
  [/Chrome\/|CriOS\//, 'Chrome'],
  [/Safari\//, 'Safari'],
]
const SYSTEMS = [
  [/iPhone/, 'iPhone'],
  [/iPad/, 'iPad'],
  [/Android/, 'Android'],
  [/Windows/, 'Windows'],
  [/Macintosh|Mac OS X/, 'Mac'],
  [/CrOS/, 'Chromebook'],
  [/Linux/, 'Linux'],
]

/** "Chrome on Windows", from the text a browser sends about itself. */
export function deviceName(userAgent) {
  const find = (list) => list.find(([pattern]) => pattern.test(userAgent ?? ''))?.[1]
  const browser = find(BROWSERS)
  const system = find(SYSTEMS)
  if (browser && system) return `${browser} on ${system}`
  return browser ?? system ?? 'Unknown device'
}

const visitors = new AsyncLocalStorage()

/** Remembers who sent the request, so that Better Auth's hooks know it too. Needs Express's "trust proxy". */
export function rememberVisitor(req, res, next) {
  const visitor = { ip: req.ip?.replace(/^::ffff:/, '') ?? null, device: deviceName(req.get('user-agent')) }
  visitors.run(visitor, next)
}

/** The { ip, device } of the request being answered. */
export const currentVisitor = () => visitors.getStore() ?? { ip: null, device: deviceName() }

/** Adds one line to the history. A failure is only logged: it must never stop someone from logging in. */
export async function record(userId, kind) {
  try {
    await db.activity.create({ data: { userId: Number(userId), kind, ...currentVisitor() } })
  } catch (error) {
    console.error(`Login history: "${kind}" was not saved. (${error.message})`)
  }
}

/** The same for a login that has not finished, where only the typed email is known. */
export async function recordByEmail(email, kind) {
  const user = await db.user.findUnique({ where: { email }, select: { id: true } }).catch(() => null)
  if (user) await record(user.id, kind)
}
