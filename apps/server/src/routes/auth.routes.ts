import type { FastifyPluginAsync } from 'fastify'
import { eq } from 'drizzle-orm'
import { db } from '../db/client'
import { users } from '../db/schema'
import { verifyPassword } from '../auth/hash'
import { createSession, destroySession } from '../auth/session'
import type { AuthUser } from '@shared/types/sync'

interface LoginBody {
  email?: string
  password?: string
}

const SESSION_COOKIE = 'session'

// There is no public /auth/signup route — accounts are created out-of-band
// via `npm run create-user` (see src/scripts/createUser.ts). This is a
// single/small-household personal server, not a multi-tenant product; an
// open registration endpoint on a public HTTPS port is attack surface with
// no upside here.
export const authRoutes: FastifyPluginAsync = async (app) => {
  app.post<{ Body: LoginBody }>(
    '/auth/login',
    { config: { rateLimit: { max: 10, timeWindow: '1 minute' } } },
    async (request, reply) => {
      const { email, password } = request.body ?? {}
      if (!email || !password) {
        return reply.code(400).send({ error: 'email and password are required' })
      }

      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.email, email.toLowerCase()))
        .limit(1)
      if (!user || !(await verifyPassword(password, user.passwordHash))) {
        return reply.code(401).send({ error: 'invalid credentials' })
      }

      const deviceLabel = typeof request.headers['user-agent'] === 'string' ? request.headers['user-agent'] : null
      const { token, expiresAt } = await createSession(user.id, deviceLabel)
      reply.setCookie(SESSION_COOKIE, token, {
        httpOnly: true,
        // Always Secure+None, not just in production: the web client and
        // API are different origins even in local dev (Vite on :5174, API
        // on :3001), and a cross-origin fetch() only ever sends a cookie
        // set as SameSite=Lax on top-level navigations, never on XHR/fetch
        // — so Lax silently drops the session on every sync call. `Secure`
        // over plain http://localhost still works because Chrome treats
        // localhost as a secure context; this isn't a dev-only relaxation.
        secure: true,
        sameSite: 'none',
        path: '/',
        expires: expiresAt
      })

      const body: AuthUser = { id: user.id, email: user.email }
      return body
    }
  )

  app.post('/auth/logout', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE]
    if (token) await destroySession(token)
    reply.clearCookie(SESSION_COOKIE, { path: '/' })
    return { ok: true }
  })

  app.get('/auth/me', async (request, reply) => {
    if (!request.userId) return reply.code(401).send({ error: 'unauthorized' })
    const [user] = await db.select().from(users).where(eq(users.id, request.userId)).limit(1)
    if (!user) return reply.code(401).send({ error: 'unauthorized' })
    const body: AuthUser = { id: user.id, email: user.email }
    return body
  })
}
