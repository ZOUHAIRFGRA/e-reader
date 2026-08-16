import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import Fastify from 'fastify'
import cookie from '@fastify/cookie'
import rateLimit from '@fastify/rate-limit'
import { migrate } from 'drizzle-orm/postgres-js/migrator'
import { db } from './db/client'
import { authPlugin } from './auth/plugin'
import { authRoutes } from './routes/auth.routes'
import { syncRoutes } from './routes/sync.routes'
import { blobsRoutes } from './routes/blobs.routes'

const __dirname = dirname(fileURLToPath(import.meta.url))

async function main(): Promise<void> {
  await migrate(db, { migrationsFolder: join(__dirname, '../drizzle') })

  const cookieSecret = process.env.COOKIE_SECRET
  if (!cookieSecret || cookieSecret.length < 32) {
    throw new Error('COOKIE_SECRET environment variable must be set to a string of at least 32 characters')
  }

  const app = Fastify({
    logger: true,
    trustProxy: true,
    // Default is 1MB, far too small for book uploads — PDFs regularly run
    // into the hundreds of MB. 2GB is a generous ceiling, not a target.
    bodyLimit: 2 * 1024 * 1024 * 1024
  })

  await app.register(cookie, { secret: cookieSecret })
  await app.register(rateLimit, { global: false })
  await app.register(authPlugin)
  await app.register(authRoutes)
  await app.register(syncRoutes)
  await app.register(blobsRoutes)

  app.get('/health', async () => ({ ok: true }))

  const port = Number(process.env.PORT ?? 3001)
  await app.listen({ port, host: '0.0.0.0' })
}

main().catch((err: unknown) => {
  console.error(err)
  process.exit(1)
})
