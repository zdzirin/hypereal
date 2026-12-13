import test, { type TestContext } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, existsSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import sharp from 'sharp'
import { Archive } from '../server/archive'
import { Publisher, dueDate } from '../server/publisher'
import {
  curatorialBrief,
  exhibitionPlan,
  formatFor,
  printBrief,
  referenceIndex,
  strictExhibitionPlan,
} from '../server/curator'
import { opening } from '../server/opening'
import { archetype, museumDate, validDate } from '../shared/museum'
import { adjacent, studiesFor, roomAddress, studyNumber } from '../shared/rooms'
import { ENTRANCE, wings } from '../shared/rooms'
import { axisOf, lateral, limitStep, onAxis, THRESHOLD } from '../src/museum/plan'

function create(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'museum-'))
  const store = new Archive(root)
  t.after(() => {
    store.close()
    rmSync(root, { recursive: true, force: true })
  })
  return store
}
const date = '2027-03-15'
const value = exhibitionPlan.parse({
  ...opening[0],
  language: 'Vermilion lino on antique ivory',
  works: opening[0].works.map((w) => ({ ...w, prompt: 'one picture', ratio: '3:2' })),
})
function studio() {
  const buffer = sharp({ create: { width: 768, height: 512, channels: 3, background: '#ce8621' } })
    .png()
    .toBuffer()
  const calls = { images: 0, plan: 0 }
  return {
    calls,
    balance: async () => ({ limit: 100, limit_remaining: 99, limit_reset: null, usage: 1 }),
    plan: async () => {
      calls.plan++
      return { value, cost: 0.01 }
    },
    image: async () => {
      calls.images++
      return { bytes: await buffer, cost: 0.06 }
    },
  }
}
test('calendar follows New York, including daylight saving changes', () => {
  assert.equal(museumDate(new Date('2027-03-15T03:59:00Z')), '2027-03-14')
  assert.equal(museumDate(new Date('2027-03-15T04:00:00Z')), date)
  assert.equal(museumDate(new Date('2027-01-01T04:45:00Z')), '2026-12-31')
  assert.equal(validDate('2027-02-29'), false)
})
test('publication is single-owner, complete and idempotent', async (t) => {
  const archive = create(t),
    artist = studio()
  const p = new Publisher(archive, artist)
  const [done] = await Promise.all([p.publish(date), p.publish(date)])
  assert.equal(done?.source, 'daily')
  assert.equal(done?.works.length, 6)
  assert.deepEqual(await p.publish(date), done)
  assert.deepEqual(artist.calls, { images: 6, plan: 1 })
  assert.equal(archive.spend(), 0.37)
  for (let i = 0; i < 6; i++)
    for (const suffix of ['', '-gallery', '-sm'])
      assert.ok(existsSync(join(archive.images, date, i + suffix + '.webp')))
  assert.equal(archive.catalog(date)[0].id, date)
  assert.notEqual(archive.catalog('2027-03-14')[0].id, date)
})

test('each cycle uses one visual reference, with three pairs on survey days', async (t) => {
  const archive = create(t)
  const days = Array.from({ length: 8 }, (_, i) => '2027-03-' + (i + 15))
  assert.deepEqual(
    days.filter((day) => formatFor(day) === 'survey'),
    ['2027-03-16'],
  )
  for (const day of days.slice(0, 2)) {
    const solo = day === date
    const expected = solo ? [undefined, 0, 0, 0, 0, 0] : [undefined, 0, undefined, 2, undefined, 4]
    assert.deepEqual(
      expected.map((_, i) => referenceIndex(day, i)),
      expected,
    )
    const refs: (string | undefined)[] = []
    const client = studio()
    const artist = {
      ...client,
      async image(prompt: string, ratio: string, size?: '1K' | '2K', reference?: string) {
        assert.ok(prompt.includes(value.language))
        assert.equal(size, '2K')
        if (!refs.length) assert.equal(ratio, '3:2')
        refs.push(reference)
        return client.image()
      },
    }
    const show = await new Publisher(archive, artist).publish(day)
    assert.ok(show)
    assert.deepEqual(
      refs.map(Boolean),
      expected.map((i) => i !== undefined),
    )
    assert.equal(refs.length, 6)
    const ref = refs[1]!
    assert.match(ref, /^data:image\/jpeg;base64,/)
    const metadata = await sharp(Buffer.from(ref.split(',')[1], 'base64')).metadata()
    assert.equal(metadata.format, 'jpeg')
    assert.equal(metadata.width, 768)
    if (solo) assert.ok(refs.slice(1).every((x) => x === ref))
    show.works.forEach((work, i) => {
      const source = value.works[expected[i] ?? i]
      assert.equal(work.artist, source.artist)
      assert.equal(work.medium, source.medium)
    })
  }
})
test('an interrupted print run resumes the saved plan and repairs missing copies', async (t) => {
  const archive = create(t),
    artist = studio()
  const interrupted = {
    ...artist,
    image: async () => {
      if (artist.calls.images === 2) throw Error('offline')
      return artist.image()
    },
  }
  await assert.rejects(new Publisher(archive, interrupted).publish(date), /offline/)
  assert.equal(archive.get(date), undefined)
  const small = join(archive.images, date, '0-sm.webp')
  unlinkSync(small)
  assert.equal(archive.claim(date), undefined)
  archive.db.exec('UPDATE jobs SET retry_at=0')
  await new Publisher(archive, artist).publish(date)
  assert.deepEqual(artist.calls, { images: 6, plan: 1 })
  assert.equal(archive.spend(), 0.87)
  assert.ok(existsSync(small))
})
test('a capped or absent provider publishes locally without ordering', async (t) => {
  const archive = create(t),
    artist = studio()
  const result = await new Publisher(archive, artist, 0.49).publish(date)
  assert.deepEqual(result, studiesFor(date))
  artist.balance = async () => ({ limit: 100, limit_remaining: 0.25, limit_reset: null, usage: 99.75 })
  assert.equal((await new Publisher(archive, artist).publish('2027-03-16'))?.source, 'algorithm')
  assert.deepEqual(artist.calls, { images: 0, plan: 0 })
  assert.equal(archive.spend(), 0)
})
test('a new day is prepared early but withheld until midnight', async (t) => {
  const archive = create(t),
    p = new Publisher(archive)
  await p.publish(date)
  assert.equal(dueDate(archive, new Date('2027-03-16T03:29:00Z')), undefined)
  const next = dueDate(archive, new Date('2027-03-16T03:30:00Z'))
  assert.equal(next, '2027-03-16')
  await p.publish(next)
  assert.equal(archive.catalog(date)[0].id, date)
  assert.equal(archive.catalog(next)[0].id, next)
  assert.equal(dueDate(archive, new Date('2027-03-16T04:00:00Z')), undefined)
})
test('the infinite wing is reproducible, addressable and connected to the archive', () => {
  assert.equal(roomAddress('  FLORÉ '), roomAddress('flore\u0301'))
  assert.equal(roomAddress('0008'), 'r8')
  assert.equal(adjacent(opening, opening.at(-1)!.id, 1)?.id, 'r0')
  assert.equal(adjacent(opening, 'r0', -1)?.id, opening.at(-1)?.id)
  assert.equal(adjacent(opening, 'r99999999999999999999', 1)?.id, 'r100000000000000000000')
  const styles = new Set<number>()
  for (let i = 0; i < 100; i++) {
    const room = studiesFor('r' + i)
    assert.deepEqual(room, studiesFor(room.id))
    const types = room.works.map((_, k) => studyNumber(room.id, k))
    assert.equal(new Set(types).size, 6)
    types.forEach((n) => styles.add(n))
  }
  assert.equal(styles.size, 18)
})
test('a walk crosses only through an opening', () => {
  const a = limitStep(onAxis(6), onAxis(7, 2))
  assert.ok(axisOf(a) <= THRESHOLD + 0.001)
  const b = limitStep(onAxis(6), onAxis(7))
  assert.ok(axisOf(b) > THRESHOLD)
  assert.ok(Math.abs(lateral(limitStep(b, onAxis(8, 3)))) < 1.1)
})

test('new dailies move down the north wing without displacing the opening or archive', () => {
  const newest = studiesFor('2027-01-02')
  const yesterday = studiesFor('2027-01-01')
  const catalog = [newest, yesterday, ...opening]
  const plan = wings(catalog)
  assert.deepEqual(plan[-2], [newest, yesterday])
  assert.equal(plan[1][0].id, ENTRANCE)
  assert.equal(plan[-1][0].title, 'The Last Tenant')
  assert.equal(plan[-1][1].title, 'How to Carry the Sun')
  assert.deepEqual(plan[1], wings(opening)[1])
  assert.deepEqual(plan[-1], wings(opening)[-1])
  assert.deepEqual([...plan[-2], ...plan[1], ...plan[-1]], catalog)
})
test('all opening works have a printable image, a texture and a thumbnail', async () => {
  for (const show of opening) {
    assert.equal(show.works.length, 6)
    for (const work of show.works) {
      for (const suffix of ['', '-gallery', '-sm']) {
        const { width, height } = await sharp('collection' + work.image + suffix + '.webp').metadata()
        assert.ok(Math.abs(width / height - work.ratio) < 0.02, work.title)
      }
    }
  }
})
test('arrivals stay on the causeway until they reach the interior', async () => {
  const { arrival, HALF_BRIDGE, INTERVAL, origin } = await import('../src/museum/plan')
  for (const portrait of [true, false]) {
    for (const side of [1, -1] as const) {
      for (const fresh of [true, false]) {
        const curve = arrival(portrait, side, fresh)
        const from = curve(0)
        if (!fresh) assert.ok(Math.abs(axisOf(from) + (side * INTERVAL) / 2) < 0.0001)
        assert.ok(Math.abs(axisOf(curve(1)) - side * axisOf(origin(portrait))) < 0.0001)
        let last = from
        for (let i = 1; i <= 100; i++) {
          const to = curve(i / 100)
          if (Math.abs(axisOf(to)) > THRESHOLD) assert.ok(Math.abs(lateral(to)) < HALF_BRIDGE)
          assert.ok(Math.abs(to.yaw - last.yaw) < 0.065)
          assert.ok(Math.hypot(to.x - last.x, to.z - last.z) < 0.34)
          last = to
        }
      }
    }
  }
})

test('each shared accession connects two distinct works in both directions', async () => {
  const { pairedEntry } = await import('../shared/register')
  const { accession } = await import('../shared/museum')
  const { getExhibition } = await import('../shared/rooms')
  const otherRooms = new Set<string>()
  for (const edition of opening.filter((e) => pairedEntry(e.id, 0))) {
    const pair = pairedEntry(edition.id, 0)!
    assert.equal(pair.number, accession(edition.id, 0))
    assert.equal(pair.destination, roomAddress(pair.number))
    assert.equal(pairedEntry(edition.id, 1), undefined)
    const second = getExhibition(opening, pair.destination)!
    const work = second.works[0]
    assert.notEqual(work.image, edition.works[0].image)
    assert.equal(second.works.length, 6)
    assert.equal(second.works.filter((w) => w.image.startsWith('seed:')).length, 5)
    assert.deepEqual(pairedEntry(second.id, 0), { number: pair.number, destination: edition.id })
    for (const suffix of ['', '-gallery', '-sm']) {
      const { width, height } = await sharp('collection' + work.image + suffix + '.webp').metadata()
      assert.ok(Math.abs(width / height - work.ratio) < 0.02, work.title)
    }
    otherRooms.add(second.id)
  }
  assert.equal(otherRooms.size, 7)
})

test('the picture index can locate every stitch, including empty leading rows', async () => {
  const { patternOf, pictureRoom, trace, stitch } = await import('../shared/picture')
  const base = 2n ** 256n
  assert.equal(patternOf('r' + (base - 1n)), undefined)
  assert.equal(patternOf('r' + base), 0n)
  assert.equal(patternOf('r' + (2n * base - 1n)), base - 1n)
  assert.equal(patternOf('r' + 2n * base), undefined)
  const seen = new Set<string>()
  for (let k = 0; k < 256; k++) {
    const single = stitch(k)
    const id = pictureRoom(single)
    assert.equal(patternOf(id), single)
    assert.equal(patternOf(pictureRoom(base - 1n - single)), base - 1n - single)
    assert.equal(roomAddress(id.slice(1)), id)
    seen.add(id)
  }
  assert.equal(seen.size, 256)
  const line = trace(0n, 0, 255, true)
  assert.equal(line.toString(2).replaceAll('0', '').length, 16)
  assert.equal(trace(line, 255, 0, false), 0n)
  const wall = studiesFor(pictureRoom(line)).works[0]
  assert.equal(wall.ratio, 1)
  assert.match(wall.alt, /16 squares/)
})

test('a prolonged provider outage releases a complete local edition after two delayed retries', async (t) => {
  const archive = create(t)
  const artist = studio()
  let calls = 0
  artist.balance = async () => {
    calls++
    throw new Error('Temporary service interruption')
  }
  const publisher = new Publisher(archive, artist)
  for (let attempt = 1; attempt <= 2; attempt++) {
    await assert.rejects(publisher.publish(date), /Temporary service interruption/)
    assert.equal(archive.get(date), undefined)
    // Retrying inside the delay must not start an order.
    assert.equal(await publisher.publish(date), undefined)
    assert.equal(calls, attempt)
    const row = archive.db.prepare('SELECT retry_at FROM jobs WHERE day=?').get(date)
    assert.ok(Number(row?.retry_at) > Date.now() + 295_000)
    archive.db.exec('UPDATE jobs SET retry_at=0')
  }
  const fallback = await publisher.publish(date)
  assert.deepEqual(fallback, studiesFor(date))
  assert.equal(calls, 3)
  assert.deepEqual(await publisher.publish(date), fallback)
  assert.deepEqual(artist.calls, { images: 0, plan: 0 })
  assert.equal(archive.spend(), 0)
})

test('the studio rechecks the limit before every image and keeps partial orders off view', async (t) => {
  const archive = create(t)
  const artist = studio()
  const balance = artist.balance
  artist.balance = async () =>
    artist.calls.images >= 2
      ? { limit: 100, limit_remaining: 0.4, limit_reset: null, usage: 99.6 }
      : balance()
  const result = await new Publisher(archive, artist).publish(date)
  assert.deepEqual(result, studiesFor(date))
  assert.deepEqual(artist.calls, { plan: 1, images: 2 })
  assert.equal(archive.spend(), 0.13)
  assert.ok(archive.get(date)?.works.every((w) => w.image.startsWith('seed:')))
})

test('a second process cannot duplicate an active lease and only its new owner may publish', async (t) => {
  const first = create(t)
  const second = new Archive(join(first.images, '..'))
  t.after(() => second.close())
  const job = first.claim(date)!
  assert.ok(job)
  assert.equal(second.claim(date), undefined)
  first.reserve(job, 'curation', 100)
  assert.equal(second.spend(), 0.5)
  first.db.exec('UPDATE jobs SET lease=0')
  const replacement = second.claim(date)!
  assert.ok(replacement)
  assert.throws(() => first.publish(job, studiesFor(date)), /lease expired/)
  first.release(job)
  assert.equal(first.claim(date), undefined)
  second.publish(replacement, studiesFor(date))
  assert.equal(first.get(date)?.id, date)
})

test('both approaches to the outdoor installation stay on the bridge and face the same horizon', async () => {
  const { bridgeView, INTERVAL, OCTANT } = await import('../src/museum/plan')
  for (const side of [1, -1] as const) {
    for (let i = 0; i <= 100; i++) {
      const v = bridgeView(side, i / 100)
      assert.ok(Math.abs(lateral(v)) < 1e-7)
      assert.ok(side * axisOf(v) < INTERVAL / 2)
      if (i === 100) {
        assert.ok(INTERVAL / 2 - side * axisOf(v) < 1)
        assert.ok(Math.abs(v.yaw + OCTANT) < 0.02)
      }
    }
  }
})

test('a cached catalogue survives prepublication and sees changes made by another server', async (t) => {
  const { gunzipSync } = await import('node:zlib')
  const archive = create(t)
  const writer = new Archive(join(archive.images, '..'))
  t.after(() => writer.close())
  const before = archive.snapshot(date)
  assert.deepEqual(gunzipSync(before.compressed), before.body)
  const publisher = new Publisher(writer)
  await publisher.publish('2027-03-16')
  assert.equal(archive.snapshot(date), before)
  await publisher.publish(date)
  const fresh = archive.snapshot(date)
  assert.notEqual(fresh.tag, before.tag)
  assert.equal(JSON.parse(fresh.body.toString()).catalog[0].id, date)
  assert.ok(!fresh.body.toString().includes('2027-03-16'))
  const midnight = archive.snapshot('2027-03-16')
  assert.notEqual(fresh.tag, midnight.tag)
  assert.equal(JSON.parse(midnight.body.toString()).catalog[0].id, '2027-03-16')
  await publisher.publish('2027-03-01')
  assert.notEqual(archive.snapshot('2027-03-16').tag, midnight.tag)
})

test('a private storage outage resumes all 18 files without another image or replacing the exhibition', async (t) => {
  const archive = create(t)
  const artist = studio()
  const remote = new Map<string, Buffer>()
  let online = false
  const publisher = new Publisher(archive, artist, 100, {
    async put(key, bytes) {
      if (!online && remote.size === 4) throw Error('Object storage offline')
      if (remote.has(key)) {
        assert.deepEqual(bytes, remote.get(key))
        return 'unchanged'
      }
      remote.set(key, bytes)
      return 'copied'
    },
    async get(key) {
      return remote.get(key)
    },
  })
  for (let i = 0; i < 4; i++) {
    await assert.rejects(publisher.publish(date), /Object storage offline/)
    assert.equal(archive.get(date), undefined)
    assert.equal(remote.size, 4)
    assert.equal(await publisher.publish(date), undefined)
    archive.db.exec('UPDATE jobs SET retry_at=0')
  }
  online = true
  assert.equal((await publisher.publish(date))?.source, 'daily')
  assert.deepEqual(artist.calls, { plan: 1, images: 6 })
  assert.equal(remote.size, 18)
})

test('R2 copies are conditional, retryable and compared byte for byte', async () => {
  const { privateBucket } = await import('../server/r2')
  const config = {
    R2_ACCOUNT_ID: 'a'.repeat(32),
    R2_BUCKET: 'test-bucket',
    R2_ACCESS_KEY_ID: 'test-id',
    R2_SECRET_ACCESS_KEY: 'test-value',
  }
  assert.throws(
    () => privateBucket({ ...config, R2_SECRET_ACCESS_KEY: config.R2_ACCESS_KEY_ID }),
    /distinct/,
  )
  let written: Uint8Array<ArrayBuffer> | undefined
  const storage = privateBucket(config, async (req) => {
    assert.equal(new URL(req.url).pathname, '/test-bucket/hypereal/v1/art/air-1.webp')
    assert.ok(req.headers.has('authorization'))
    if (req.method === 'PUT') {
      assert.equal(req.headers.get('if-none-match'), '*')
      if (written) return new Response(null, { status: 412 })
      written = new Uint8Array(await req.arrayBuffer())
      return new Response(null, { status: 200 })
    }
    return written ? new Response(written) : new Response(null, { status: 404 })
  })
  const name = '/art/air-1.webp'
  assert.equal(await storage.get(name), undefined)
  const original = Buffer.from('test image')
  assert.equal(await storage.put(name, original), 'copied')
  assert.equal(await storage.put(name, original), 'unchanged')
  await assert.rejects(storage.put(name, Buffer.from('other file')), /mismatch/)
  assert.deepEqual(await storage.get(name), original)
})

test('both artwork URL families keep tomorrow, partial prints and unknown objects private', async (t) => {
  const { serveArt, inventory, filesFor } = await import('../server/media')
  const { default: express } = await import('express')
  const archive = create(t)
  await new Publisher(archive, studio()).publish(date)
  const files = inventory(archive)
  assert.equal(files.length, new Set(files).size)
  const openingCount = new Set(opening.flatMap(filesFor)).size
  assert.equal(files.length, openingCount + 7 * 3 + 6 * 3)
  let day = '2027-03-14'
  const reads: string[] = []
  const app = express()
  app.use(
    ['/art', '/editions'],
    serveArt(archive, () => day, {
      async get(name) {
        reads.push(name)
        return Buffer.from('private copy')
      },
      async put() {
        throw Error('Unexpected write')
      },
    }),
  )
  const server = app.listen(0, '127.0.0.1')
  await new Promise<void>((resolve) => server.once('listening', resolve))
  t.after(() => {
    server.close()
  })
  const address = server.address()
  assert.ok(address && typeof address === 'object')
  const base = 'http://127.0.0.1:' + address.port
  for (const path of [
    '/editions/' + date + '/0.webp',
    '/editions/' + date + '/wall.webp',
    '/editions/' + date + '/artifact.glb',
    '/art/not-in-the-catalogue.webp',
    '/editions/2027-01-01/1-sm.webp',
  ]) {
    assert.equal((await fetch(base + path)).status, 404)
  }
  assert.equal(reads.length, 0)
  day = date
  // Published legacy daily show has no materials or artifact, so staged/absent files stay 404
  for (const path of ['/editions/' + date + '/wall.webp', '/editions/' + date + '/artifact.glb']) {
    assert.equal((await fetch(base + path)).status, 404)
  }
  assert.equal(reads.length, 0)
  for (const path of ['/editions/' + date + '/0.webp', '/art/second-fold-sm.webp']) {
    const response = await fetch(base + path)
    assert.equal(response.headers.get('content-type'), 'image/webp')
    assert.equal(await response.text(), 'private copy')
  }
  const glbResponse = await fetch(base + '/art/air-silk.glb')
  assert.equal(glbResponse.status, 200)
  assert.equal(glbResponse.headers.get('content-type'), 'model/gltf-binary')
  assert.equal(reads.length, 3)
})

function makeMinimalGlb(extra?: Record<string, unknown>) {
  const json = Buffer.from(
    JSON.stringify({
      asset: { version: '2.0' },
      meshes: [{ primitives: [] }],
      ...extra,
    }),
  )
  const pad = (4 - (json.length % 4)) % 4
  const chunk = Buffer.concat([json, Buffer.alloc(pad, 0x20)])
  const header = Buffer.alloc(20)
  header.writeUInt32LE(0x46546c67, 0)
  header.writeUInt32LE(2, 4)
  header.writeUInt32LE(20 + chunk.length, 8)
  header.writeUInt32LE(chunk.length, 12)
  header.writeUInt32LE(0x4e4f534a, 16)
  return Buffer.concat([header, chunk])
}

const architecturalValue = exhibitionPlan.parse({
  ...value,
  architecture: {
    wall: 'Quiet dark ash-grey mineral lime plaster with fine stone grain',
    floor: 'Honed charcoal basalt flagstones with fine mica flecks',
    exterior: 'Salt-weathered coastal concrete masonry with vertical striations',
    lamp: '#e6d3ae',
    inlay: '#be9d73',
    trim: '#302921',
    ceiling: 'drum',
  },
})

test('architectural plan prints 6 works + 3 seamless materials (24 files), resumes normals locally, and uploads to R2', async (t) => {
  const { filesFor } = await import('../server/media')
  const archive = create(t)
  const squarePng = sharp({
    create: { width: 512, height: 512, channels: 3, background: '#5a635e' },
  })
    .png()
    .toBuffer()
  const calls: { ratio: string; size?: '1K' | '2K' }[] = []
  const artist = {
    balance: async () => ({ limit: 100, limit_remaining: 99, limit_reset: null, usage: 1 }),
    plan: async () => ({ value: architecturalValue, cost: 0.01 }),
    image: async (_prompt: string, ratio: string, size?: '1K' | '2K') => {
      calls.push({ ratio, size })
      return { bytes: await squarePng, cost: 0.06 }
    },
  }
  const remote = new Map<string, Buffer>()
  let online = false
  const publisher = new Publisher(archive, artist, 100, {
    async put(key, bytes) {
      if (!online && remote.size === 19) throw Error('R2 offline')
      if (remote.has(key)) {
        assert.deepEqual(bytes, remote.get(key))
        return 'unchanged'
      }
      remote.set(key, bytes)
      return 'copied'
    },
    async get(key) {
      return remote.get(key)
    },
  })
  await assert.rejects(publisher.publish(date), /R2 offline/)
  assert.equal(calls.length, 9)
  assert.deepEqual(calls.slice(6), [
    { ratio: '1:1', size: '1K' },
    { ratio: '1:1', size: '1K' },
    { ratio: '1:1', size: '1K' },
  ])
  // Delete a derived normal map to verify zero-spend local rebuild on resume
  const wallNormal = join(archive.images, date, 'wall-normal.webp')
  unlinkSync(wallNormal)
  archive.db.exec('UPDATE jobs SET retry_at=0')
  online = true
  const show = await publisher.publish(date)
  assert.ok(show)
  assert.equal(show.source, 'daily')
  assert.ok(show.materials)
  assert.equal(show.materials.ceiling, 'drum')
  assert.match(show.materials.exteriorTint ?? '', /^#[0-9a-f]{6}$/)
  assert.equal(calls.length, 9)
  assert.ok(existsSync(wallNormal))
  assert.equal(filesFor(show).length, 24)
  assert.equal(remote.size, 24)
})

test('material budget exhaustion preserves the completed daily paintings with procedural finishes', async (t) => {
  const archive = create(t)
  const png = sharp({ create: { width: 512, height: 512, channels: 3, background: '#886644' } })
    .png()
    .toBuffer()
  let images = 0
  const artist = {
    balance: async () => ({
      limit: 100,
      limit_remaining: images >= 6 ? 0.2 : 99,
      limit_reset: null,
      usage: images >= 6 ? 99.8 : 1,
    }),
    plan: async () => ({ value: architecturalValue, cost: 0.01 }),
    image: async () => {
      images++
      return { bytes: await png, cost: 0.06 }
    },
  }
  const show = await new Publisher(archive, artist).publish(date)
  assert.ok(show)
  assert.equal(show.source, 'daily')
  assert.equal(show.works.length, 6)
  assert.equal(show.materials, undefined)
  assert.equal(images, 6)
})

test('validateGlb enforces GLB v2 self-contained safety and Sculptor stage attaches artifact.glb', async (t) => {
  const { validateGlb } = await import('../server/print')
  const { filesFor } = await import('../server/media')
  assert.throws(() => validateGlb(Buffer.from('not a glb')), /Invalid GLB|out of bounds/)
  assert.throws(
    () => validateGlb(makeMinimalGlb({ buffers: [{ uri: 'https://evil.example/a.bin' }] })),
    /External GLB/,
  )
  const validGlb = makeMinimalGlb()
  validateGlb(validGlb)

  const archive = create(t)
  const artist = studio()
  const remote = new Map<string, Buffer>()
  const sculptor = {
    reservation: 0.5,
    async sculpt() {
      return { bytes: validGlb, cost: 0.12 }
    },
  }
  const publisher = new Publisher(
    archive,
    artist,
    100,
    {
      async put(key, bytes) {
        remote.set(key, bytes)
        return 'copied'
      },
      async get(key) {
        return remote.get(key)
      },
    },
    sculptor,
  )
  const show = await publisher.publish(date)
  assert.ok(show?.artifact)
  assert.equal(show.artifact.url, `/editions/${date}/artifact.glb`)
  assert.ok(filesFor(show).includes(`/editions/${date}/artifact.glb`))
  assert.ok(remote.has(`/editions/${date}/artifact.glb`))
})

test('Archive.updateExhibition invalidates cached snapshot revision immediately', async (t) => {
  const archive = create(t)
  await new Publisher(archive, studio()).publish(date)
  const before = archive.snapshot(date)
  const show = archive.get(date)!
  archive.updateExhibition(date, { ...show, intro: 'Updated pavilion metadata.' })
  const after = archive.snapshot(date)
  assert.notEqual(after.tag, before.tag)
  assert.ok(after.body.toString().includes('Updated pavilion metadata.'))
})

test('curatorialBrief bans woodcuts after recent relief prints, rotates archetypes, and preserves Exhibition archetype', () => {
  const withWoodcut = curatorialBrief(
    date,
    ['Prior Show'],
    ['Gelatin silver print', 'Two-colour woodcut on mulberry paper'],
    ['nave', 'rotunda', 'enfilade', 'chamber'],
  )
  assert.match(withWoodcut, /STRICT MEDIUM BAN/)
  assert.match(withWoodcut, /Two-colour woodcut on mulberry paper/)
  assert.match(withWoodcut, /STRICTLY FORBIDDEN/)
  assert.match(withWoodcut, /Do NOT choose "nave"/)
  assert.match(withWoodcut, /\[enfilade, rotunda, chamber\]/)
  assert.match(withWoodcut, /SILENT 3-CANDIDATE SELF-CRITIQUE/)

  const withoutWoodcut = curatorialBrief(date, ['Prior Show'], ['Gelatin silver print', 'Oil on linen'], ['rotunda'])
  assert.doesNotMatch(withoutWoodcut, /STRICT MEDIUM BAN/)
  assert.match(withoutWoodcut, /MEDIUM BIAS GUARD/)
  assert.match(withoutWoodcut, /Do NOT choose "rotunda"/)

  const platePrompt = printBrief(architecturalValue, 0, true)
  assert.ok(platePrompt.includes(architecturalValue.language))
  assert.ok(platePrompt.includes(architecturalValue.works[0].medium))

  for (const show of opening) {
    assert.equal(archetype.safeParse(show.archetype).success, true, `${show.id} missing valid archetype`)
  }
  const byWing = wings(opening)
  for (const wing of [byWing[1], byWing[-1]]) {
    for (let i = 1; i < wing.length; i++) {
      assert.notEqual(wing[i].archetype, wing[i - 1].archetype)
    }
  }

  assert.throws(() =>
    strictExhibitionPlan.parse({
      ...architecturalValue,
      architecture: { ...architecturalValue.architecture!, sky: 'Low sea fog under pale grey winter clouds over calm dark water.' },
    }),
  )
  const validStrict = strictExhibitionPlan.parse({
    ...architecturalValue,
    architecture: {
      ...architecturalValue.architecture!,
      archetype: 'nave',
      sky: 'Low sea fog under pale grey winter clouds over calm dark water.',
    },
  })
  assert.equal(validStrict.architecture.archetype, 'nave')
})

test('Publisher.publish forwards recent mediums and archetypes to curatorialBrief and persists exhibit.archetype', async (t) => {
  const archive = create(t)
  const png = sharp({ create: { width: 512, height: 512, channels: 3, background: '#5a635e' } })
    .png()
    .toBuffer()
  const prompts: string[] = []
  let nextArchetype: 'nave' | 'rotunda' = 'nave'
  let nextMedium = 'Woodcut on mulberry paper'
  const artist = {
    balance: async () => ({ limit: 100, limit_remaining: 99, limit_reset: null, usage: 1 }),
    plan: async (prompt: string) => {
      prompts.push(prompt)
      return {
        value: strictExhibitionPlan.parse({
          ...architecturalValue,
          works: architecturalValue.works.map((w) => ({ ...w, medium: nextMedium })),
          architecture: {
            ...architecturalValue.architecture!,
            archetype: nextArchetype,
            sky: 'Pale winter overcast above quiet slate-blue ocean swells and distant sea mist.',
          },
        }),
        cost: 0.01,
      }
    },
    image: async () => ({ bytes: await png, cost: 0.06 }),
  }

  const publisher = new Publisher(archive, artist)
  const day1 = await publisher.publish('2027-03-14')
  assert.equal(day1?.archetype, 'nave')
  assert.equal(archive.get('2027-03-14')?.archetype, 'nave')

  nextArchetype = 'rotunda'
  nextMedium = 'Cast bronze and slumped glass relief'
  const day2 = await publisher.publish(date)
  assert.equal(day2?.archetype, 'rotunda')
  assert.equal(archive.get(date)?.archetype, 'rotunda')
  assert.equal(archive.catalog(date)[0].archetype, 'rotunda')
  assert.equal(prompts.length, 2)
  assert.match(prompts[1], /STRICT MEDIUM BAN/)
  assert.match(prompts[1], /Woodcut on mulberry paper/)
  assert.match(prompts[1], /Do NOT choose "nave"/)
})
