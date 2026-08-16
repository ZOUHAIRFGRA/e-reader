import { readFile } from 'fs/promises'
import { posix, basename, extname } from 'path'
import JSZip from 'jszip'
import { XMLParser } from 'fast-xml-parser'

export interface EpubMeta {
  title: string
  author: string | null
  publisher: string | null
  language: string | null
  isbn: string | null
  description: string | null
  coverBytes: Buffer | null
  coverExt: string | null
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_' })

function arr<T>(v: T | T[] | undefined): T[] {
  if (v === undefined) return []
  return Array.isArray(v) ? v : [v]
}

export async function extractEpubMeta(filePath: string): Promise<EpubMeta> {
  const buf = await readFile(filePath)
  const zip = await JSZip.loadAsync(buf)

  const containerXml = await zip.file('META-INF/container.xml')?.async('text')
  if (!containerXml) throw new Error('Invalid EPUB: missing META-INF/container.xml')
  const container = parser.parse(containerXml)
  const opfPath: string = container.container?.rootfiles?.rootfile?.['@_full-path']
  if (!opfPath) throw new Error('Invalid EPUB: missing OPF rootfile')
  const opfDir = posix.dirname(opfPath)

  const opfXml = await zip.file(opfPath)?.async('text')
  if (!opfXml) throw new Error('Invalid EPUB: OPF not found')
  const opf = parser.parse(opfXml)
  const pkg = opf.package
  const metadata = pkg?.metadata ?? {}
  const manifestItems = arr(pkg?.manifest?.item)

  const title = firstText(metadata['dc:title']) || basename(filePath, extname(filePath))
  const author = firstText(metadata['dc:creator'])
  const publisher = firstText(metadata['dc:publisher'])
  const language = firstText(metadata['dc:language'])
  const description = firstText(metadata['dc:description'])
  const identifiers = arr(metadata['dc:identifier'])
  const isbn =
    identifiers
      .map((i) => (typeof i === 'string' ? i : i?.['#text']))
      .find((v: string | undefined) => typeof v === 'string' && /isbn/i.test(v)) ?? null

  const coverHref = resolveCoverHref(metadata, manifestItems)
  let coverBytes: Buffer | null = null
  let coverExt: string | null = null
  if (coverHref) {
    const fullPath = posix.normalize(posix.join(opfDir, coverHref))
    const entry = zip.file(fullPath)
    if (entry) {
      coverBytes = await entry.async('nodebuffer')
      coverExt = extname(fullPath).replace('.', '') || 'jpg'
    }
  }

  return { title, author, publisher, language, isbn, description, coverBytes, coverExt }
}

function firstText(v: unknown): string | null {
  if (!v) return null
  const first = Array.isArray(v) ? v[0] : v
  if (typeof first === 'string') return first.trim() || null
  if (first && typeof first === 'object' && '#text' in first) {
    const t = (first as Record<string, unknown>)['#text']
    return typeof t === 'string' ? t.trim() || null : null
  }
  return null
}

function resolveCoverHref(
  metadata: Record<string, unknown>,
  manifestItems: Record<string, unknown>[]
): string | null {
  // EPUB 3: manifest item with properties="cover-image"
  const epub3Cover = manifestItems.find((item) =>
    String(item['@_properties'] ?? '').includes('cover-image')
  )
  if (epub3Cover) return String(epub3Cover['@_href'])

  // EPUB 2: <meta name="cover" content="<id>"> pointing at a manifest item id
  const metaList = arr(metadata.meta as Record<string, unknown> | Record<string, unknown>[])
  const coverMeta = metaList.find((m) => m['@_name'] === 'cover')
  if (coverMeta) {
    const coverId = coverMeta['@_content']
    const item = manifestItems.find((i) => i['@_id'] === coverId)
    if (item) return String(item['@_href'])
  }

  // Fallback: first manifest image item whose href/id looks like a cover
  const guess = manifestItems.find(
    (item) =>
      String(item['@_media-type'] ?? '').startsWith('image/') &&
      /cover/i.test(String(item['@_href'] ?? '') + String(item['@_id'] ?? ''))
  )
  if (guess) return String(guess['@_href'])

  return null
}
