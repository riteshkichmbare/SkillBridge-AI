import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createDB } from 'mysql-memory-server'

const backend = fileURLToPath(new URL('..', import.meta.url))

/**
 * A temporary MySQL server, so tests need no setup and never touch real data.
 * The first run downloads MySQL. GitHub's checks set TEST_DATABASE_URL to use their own server:
 * tests delete everything in that database.
 */
export async function startTestDatabase() {
  let url = process.env.TEST_DATABASE_URL
  let server
  if (!url) {
    server = await createDB({ version: '8.4.x', dbName: 'skillbridge_test' })
    url = `mysql://${server.username}@127.0.0.1:${server.port}/${server.dbName}`
  }
  execFileSync(process.execPath, ['node_modules/prisma/build/index.js', 'migrate', 'deploy'], {
    cwd: backend,
    env: { ...process.env, DATABASE_URL: url },
  })
  return { url, stop: async () => server?.stop() }
}
