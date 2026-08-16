import fp from 'fastify-plugin'
import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { getSessionUserId } from './session'

declare module 'fastify' {
  interface FastifyRequest {
    userId?: string
  }
}

/** Attaches request.userId from the session cookie, if present and valid. Does not itself reject unauthenticated requests — routes opt into that via requireAuth. */
export const authPlugin: FastifyPluginAsync = fp(async (app) => {
  app.addHook('preHandler', async (request) => {
    const token = request.cookies.session
    if (!token) return
    const userId = await getSessionUserId(token)
    if (userId) request.userId = userId
  })
})

export function requireAuth(request: FastifyRequest, reply: FastifyReply, done: () => void): void {
  if (!request.userId) {
    reply.code(401).send({ error: 'unauthorized' })
    return
  }
  done()
}
