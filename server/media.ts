import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { RequestHandler } from 'express'
import type { Exhibition } from '../shared/museum'
import { otherRecord, pairedEntry } from '../shared/register'
import type { Archive } from './archive'
import { opening } from './opening'
import { contentType, type Storage } from './r2'

const sizes = ['.webp', '-gallery.webp', '-sm.webp']
export const editionKey =
  /^\/editions\/(\d{4}-\d{2}-\d{2})\/(?:[0-5](?:-sm|-gallery)?\.webp|(?:wall|floor|exterior)(?:-normal)?\.webp|sky\.webp|(?:artifact|[0-5])\.glb)$/

export function filesFor(exhibition: Exhibition) {
  const keys = new Set<string>()
  for (const work of exhibition.works) {
    if (!work.image.startsWith('seed:')) {
      for (const suffix of sizes) keys.add(work.image + suffix)
    }
    if (work.model?.url) keys.add(work.model.url)
  }
  if (exhibition.materials) {
    for (const surface of [
      exhibition.materials.wall,
      exhibition.materials.floor,
      exhibition.materials.exterior,
    ]) {
      keys.add(surface.map)
      keys.add(surface.normal)
    }
  }
  if (exhibition.sky) keys.add(exhibition.sky)
  if (exhibition.artifact?.url) keys.add(exhibition.artifact.url)
  return [...keys]
}

const openingFiles = new Set(
  opening.flatMap((show) => {
    const pair = pairedEntry(show.id, 0)
    const second = pair && otherRecord(pair.destination)
    return [...filesFor(show), ...(second ? sizes.map((suffix) => second.work.image + suffix) : [])]
  }),
)

export function inventory(archive: Archive) {
  // Include complete, embargoed editions when making a private backup.
  return [
    ...new Set([
      ...openingFiles,
      ...archive
        .catalog('9999-12-31')
        .filter((e) => e.source === 'daily')
        .flatMap(filesFor),
    ]),
  ]
}

function dayOf(key: string) {
  return editionKey.exec(key)?.[1]
}

export function localFile(archive: Archive, key: string) {
  if (openingFiles.has(key)) return join('collection', key)
  if (dayOf(key)) return join(archive.images, key.slice('/editions/'.length))
  throw Error('Unknown artwork file')
}

/** Validate eligibility before either disk or R2 is consulted. Even if the
 * entire next exhibition is staged in the bucket it has no public URLs yet. */
export function serveArt(
  archive: Archive,
  today: () => string,
  bucket?: Storage,
  dev = false,
): RequestHandler {
  return async (req, res) => {
    const key = req.baseUrl + req.path
    const day = dayOf(key)
    const show = day && day <= today() ? archive.get(day) : undefined
    const visible = openingFiles.has(key) || (show?.source === 'daily' && filesFor(show).includes(key))
    if (!visible || !['GET', 'HEAD'].includes(req.method)) {
      res.sendStatus(404)
      return
    }
    let work: Buffer | undefined
    if (bucket) {
      try {
        work = await bucket.get(key)
      } catch {
        console.warn('R2 unavailable, checking local copy of', key)
      }
    }
    try {
      work ??= await readFile(localFile(archive, key))
    } catch {
      res.set('Cache-Control', 'no-store').sendStatus(503)
      return
    }
    res
      .set('Cache-Control', dev ? 'no-cache' : 'public, max-age=31536000, immutable')
      .type(contentType(key))
      .send(work)
  }
}
