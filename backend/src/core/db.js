import { PrismaMariaDb } from '@prisma/adapter-mariadb'
import { PrismaClient } from '@prisma/client'
import { config } from './config.js'

// The "MariaDB" driver is Prisma's driver for MySQL too.
const url = new URL(config.databaseUrl)

export const db = new PrismaClient({
  adapter: new PrismaMariaDb({
    host: url.hostname,
    port: Number(url.port) || 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: decodeURIComponent(url.pathname.slice(1)),
    connectTimeout: 4000,
    acquireTimeout: 5000,
    // MySQL 8 passwords need either this or an encrypted connection, which hosting should use.
    ...(config.production ? { ssl: true } : { allowPublicKeyRetrieval: true }),
  }),
})
