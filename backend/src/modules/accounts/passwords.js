import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

const derive = promisify(scrypt)
const KEY_LENGTH = 32
const OPTIONS = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 }

/** Returns "scrypt$salt$key". The password itself is never stored. */
export async function hashPassword(password) {
  const salt = randomBytes(16)
  const key = await derive(password, salt, KEY_LENGTH, OPTIONS)
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`
}

export async function checkPassword(password, stored) {
  const [, salt, key] = stored.split('$')
  const actual = await derive(password, Buffer.from(salt, 'base64'), KEY_LENGTH, OPTIONS)
  return timingSafeEqual(actual, Buffer.from(key, 'base64'))
}
