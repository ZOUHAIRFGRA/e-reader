import { createHash, randomUUID } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { rename, unlink } from 'node:fs/promises'
import type { FastifyPluginAsync } from 'fastify'
import { and, eq } from 'drizzle-orm'
import { db } from '../db/client'
import { books, blobs } from '../db/schema'
import { requireAuth } from '../auth/plugin'
import { isValidHash, blobPath, ensureBlobDirFor, blobExists, blobSize } from '../blobs/storage'

async function userOwnsHash(userId: string, hash: string): Promise<boolean> {
  const [row] = await db
    .select({ id: books.id })
    .from(books)
    .where(and(eq(books.userId, userId), eq(books.fileHash, hash)))
    .limit(1)
  return !!row
}

export const blobsRoutes: FastifyPluginAsync = async (app) => {
  // Stream the raw upload straight to disk instead of letting Fastify's
  // default parser buffer the whole body into memory first — matters once
  // books start running into the hundreds of MB.
  app.addContentTypeParser('application/octet-stream', (_request, payload, done) => {
    done(null, payload)
  })

  app.put('/blobs/:hash', { preHandler: requireAuth }, async (request, reply) => {
    const { hash } = request.params as { hash: string }
    if (!isValidHash(hash)) return reply.code(400).send({ error: 'hash must be a 64-character hex sha256' })
    const normalizedHash = hash.toLowerCase()

    if (blobExists(normalizedHash)) {
      await db.insert(blobs).values({ hash: normalizedHash, size: blobSize(normalizedHash) }).onConflictDoNothing()
      return { ok: true, deduped: true, size: blobSize(normalizedHash) }
    }

    ensureBlobDirFor(normalizedHash)
    const tmpPath = `${blobPath(normalizedHash)}.tmp-${randomUUID()}`
    const hasher = createHash('sha256')
    const writeStream = createWriteStream(tmpPath)
    const incoming = request.body as NodeJS.ReadableStream

    let size = 0
    try {
      await new Promise<void>((resolve, reject) => {
        incoming.on('data', (chunk: Buffer) => {
          hasher.update(chunk)
          size += chunk.length
        })
        incoming.on('error', reject)
        writeStream.on('error', reject)
        writeStream.on('finish', resolve)
        incoming.pipe(writeStream)
      })
    } catch (err) {
      await unlink(tmpPath).catch(() => {})
      throw err
    }

    const actualHash = hasher.digest('hex')
    if (actualHash !== normalizedHash) {
      await unlink(tmpPath).catch(() => {})
      return reply.code(400).send({ error: 'uploaded content does not match the declared hash' })
    }

    await rename(tmpPath, blobPath(normalizedHash))
    await db.insert(blobs).values({ hash: normalizedHash, size }).onConflictDoNothing()
    return reply.code(201).send({ ok: true, deduped: false, size })
  })

  app.head('/blobs/:hash', { preHandler: requireAuth }, async (request, reply) => {
    const { hash } = request.params as { hash: string }
    if (!isValidHash(hash)) return reply.code(400).send()
    const normalizedHash = hash.toLowerCase()
    if (!(await userOwnsHash(request.userId!, normalizedHash)) || !blobExists(normalizedHash)) {
      return reply.code(404).send()
    }
    reply.header('Content-Length', blobSize(normalizedHash))
    return reply.code(200).send()
  })

  app.get('/blobs/:hash', { preHandler: requireAuth }, async (request, reply) => {
    const { hash } = request.params as { hash: string }
    if (!isValidHash(hash)) return reply.code(400).send({ error: 'invalid hash' })
    const normalizedHash = hash.toLowerCase()

    // A blob's bytes carry no ownership info of their own (dedup is global,
    // by content), so ownership is checked against the requester's own
    // `books` rows rather than trusting the hash alone — otherwise anyone
    // with a valid session could enumerate/download any blob on the server
    // just by guessing or observing hashes.
    if (!(await userOwnsHash(request.userId!, normalizedHash))) {
      return reply.code(404).send({ error: 'not found' })
    }
    if (!blobExists(normalizedHash)) {
      return reply.code(404).send({ error: 'not found' })
    }

    const filePath = blobPath(normalizedHash)
    const size = blobSize(normalizedHash)
    const range = request.headers.range

    reply.header('Accept-Ranges', 'bytes')
    reply.header('Content-Type', 'application/octet-stream')

    if (range) {
      const match = /^bytes=(\d+)-(\d*)$/.exec(range)
      if (!match) return reply.code(416).header('Content-Range', `bytes */${size}`).send()
      const start = Number(match[1])
      const end = match[2] ? Number(match[2]) : size - 1
      if (start >= size || end >= size || start > end) {
        return reply.code(416).header('Content-Range', `bytes */${size}`).send()
      }
      reply.code(206)
      reply.header('Content-Range', `bytes ${start}-${end}/${size}`)
      reply.header('Content-Length', end - start + 1)
      return reply.send(createReadStream(filePath, { start, end }))
    }

    reply.header('Content-Length', size)
    return reply.send(createReadStream(filePath))
  })
}
