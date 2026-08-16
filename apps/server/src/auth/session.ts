import { nanoid } from 'nanoid'
import { eq } from 'drizzle-orm'
import { db } from '../db/client'
import { sessions } from '../db/schema'

const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30 // 30 days

export async function createSession(
  userId: string,
  deviceLabel: string | null
): Promise<{ token: string; expiresAt: Date }> {
  const token = nanoid(32)
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS)
  await db.insert(sessions).values({ token, userId, deviceLabel, expiresAt })
  return { token, expiresAt }
}

/** Returns the owning userId for a valid, unexpired session token, or null. */
export async function getSessionUserId(token: string): Promise<string | null> {
  const [row] = await db.select().from(sessions).where(eq(sessions.token, token)).limit(1)
  if (!row) return null
  if (row.expiresAt.getTime() < Date.now()) return null
  return row.userId
}

export async function destroySession(token: string): Promise<void> {
  await db.delete(sessions).where(eq(sessions.token, token))
}
