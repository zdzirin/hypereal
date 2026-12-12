import { DatabaseSync } from 'node:sqlite'
import { createHash, randomUUID } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Exhibition } from '../shared/museum'
import { validDate } from '../shared/museum'
import { opening } from './opening'
import type { Plan } from './curator'

export const USD_LIMIT = 100
const MILLION = 1_000_000
// Reserve more than a capped request can normally cost. Keep the reservation on ambiguous failure.
export const RESERVATION = 0.5

export class BudgetReached extends Error {}

export class Archive {
  db: DatabaseSync
  images: string
  private cached?: { revision: string; body: Buffer; compressed: Buffer; tag: string }
  constructor(root: string) {
    this.images = join(root, 'editions')
    mkdirSync(this.images, { recursive: true })
    this.db = new DatabaseSync(join(root, 'archive.sqlite'))
    this.db.exec(`
      PRAGMA busy_timeout = 5000;
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS exhibitions (
        day TEXT PRIMARY KEY, payload TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS jobs (
        day TEXT PRIMARY KEY, owner TEXT, lease INTEGER DEFAULT 0, plan TEXT,
        failures INTEGER NOT NULL DEFAULT 0, retry_at INTEGER DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS requests (
        id INTEGER PRIMARY KEY, day TEXT NOT NULL, stage TEXT NOT NULL,
        cost_micros INTEGER NOT NULL, settled INTEGER DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS meta (
        key TEXT PRIMARY KEY, value INTEGER NOT NULL
      );
      INSERT OR IGNORE INTO meta(key, value) VALUES('revision', 0);
    `)
  }

  private transaction<T>(action: () => T): T {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const value = action()
      this.db.exec('COMMIT')
      return value
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  get(day: string): Exhibition | undefined {
    const edition = opening.find((entry) => entry.id === day)
    if (edition) return edition
    const row = this.db.prepare('SELECT payload FROM exhibitions WHERE day=?').get(day)
    return row && JSON.parse(row.payload as string)
  }

  catalog(today: string): Exhibition[] {
    const stored = this.db.prepare('SELECT day,payload FROM exhibitions WHERE day <= ?').all(today)
    // A daily edition may later be included in the portable opening week.
    const active = stored.filter((row) => !opening.some((e) => e.id === row.day))
    return [
      ...opening.filter((e) => e.id <= today),
      ...active.map((row) => JSON.parse(row.payload as string)),
    ].sort((a, b) => b.id.localeCompare(a.id))
  }

  /** Published rows are immutable. The last visible insertion changes even
   * when a second process fills a gap earlier in the timeline. Midnight also
   * changes the public date, independently of when the studio finished. */
  snapshot(today: string) {
    const last = this.db.prepare('SELECT MAX(rowid) AS id FROM exhibitions WHERE day <= ?').get(today)
    const rev = this.db.prepare("SELECT value FROM meta WHERE key='revision'").get()
    const revision = today + '/' + last?.id + '/' + (rev?.value ?? 0)
    if (this.cached?.revision === revision) return this.cached
    const body = Buffer.from(JSON.stringify({ today, catalog: this.catalog(today) }))
    const tag = 'W/"' + createHash('sha256').update(body).digest('base64url') + '"'
    this.cached = { revision, body, tag, compressed: gzipSync(body, { level: 4 }) }
    return this.cached
  }

  /** Cooperative lease across the server, CLI and restarts. Renew before each network operation. */
  claim(day: string) {
    if (!validDate(day)) throw new Error('Expected a calendar date in YYYY-MM-DD format')
    return this.transaction(() => {
      if (this.get(day)) return
      const now = Date.now()
      const row = this.db.prepare('SELECT lease,retry_at FROM jobs WHERE day=?').get(day)
      if (row && (Number(row.lease) > now || Number(row.retry_at) > now)) return
      const owner = randomUUID()
      this.db
        .prepare(
          `INSERT INTO jobs(day,owner,lease) VALUES(?,?,?)
        ON CONFLICT(day) DO UPDATE SET owner=excluded.owner, lease=excluded.lease`,
        )
        .run(day, owner, now + 300_000)
      return { day, owner }
    })
  }

  /** Separate lease for idempotent metadata/material migrations on already-published dates. */
  claimMigration(day: string) {
    if (!validDate(day)) throw new Error('Expected a calendar date in YYYY-MM-DD format')
    const key = 'migrate:' + day
    return this.transaction(() => {
      const now = Date.now()
      const row = this.db.prepare('SELECT lease FROM jobs WHERE day=?').get(key)
      if (row && Number(row.lease) > now) return
      const owner = randomUUID()
      this.db
        .prepare(
          `INSERT INTO jobs(day,owner,lease) VALUES(?,?,?)
        ON CONFLICT(day) DO UPDATE SET owner=excluded.owner, lease=excluded.lease`,
        )
        .run(key, owner, now + 300_000)
      return { day: key, owner }
    })
  }

  renew({ day, owner }: Lease) {
    const result = this.db
      .prepare('UPDATE jobs SET lease=? WHERE day=? AND owner=?')
      .run(Date.now() + 300_000, day, owner)
    if (!result.changes) throw new Error('Job lease expired')
  }

  savePlan(lease: Lease, plan: Plan) {
    this.renew(lease)
    this.db
      .prepare('UPDATE jobs SET plan=? WHERE day=? AND owner=?')
      .run(JSON.stringify(plan), lease.day, lease.owner)
  }

  plan(day: string): Plan | undefined {
    const plan = this.db.prepare('SELECT plan FROM jobs WHERE day=?').get(day)?.plan
    if (typeof plan === 'string') return JSON.parse(plan)
  }

  spend() {
    const row = this.db.prepare('SELECT COALESCE(SUM(cost_micros),0) AS total FROM requests').get()
    return Number(row?.total) / MILLION
  }

  reserve(lease: Lease, stage: string, limit: number, amount = RESERVATION) {
    return this.transaction(() => {
      this.renew(lease)
      if (!Number.isFinite(limit) || this.spend() + amount > Math.min(USD_LIMIT, limit)) {
        throw new BudgetReached('Local art budget reached')
      }
      return this.db
        .prepare('INSERT INTO requests(day,stage,cost_micros) VALUES(?,?,?)')
        .run(lease.day, stage, Math.ceil(amount * MILLION)).lastInsertRowid
    })
  }

  settle(requestId: number | bigint, cost?: number) {
    if (cost !== undefined && Number.isFinite(cost) && cost >= 0) {
      this.db
        .prepare('UPDATE requests SET cost_micros=?,settled=1 WHERE id=?')
        .run(Math.ceil(cost * MILLION), requestId)
    }
  }

  failure(lease: Lease) {
    this.renew(lease)
    const row = this.db
      .prepare(
        'UPDATE jobs SET failures=failures+1, retry_at=? WHERE day=? AND owner=? RETURNING failures',
      )
      .get(Date.now() + 300_000, lease.day, lease.owner)
    return Number(row?.failures)
  }

  retryStorage(lease: Lease) {
    this.renew(lease)
    this.db
      .prepare('UPDATE jobs SET retry_at=? WHERE day=? AND owner=?')
      .run(Date.now() + 60_000, lease.day, lease.owner)
  }

  publish(lease: Lease, exhibit: Exhibition) {
    this.transaction(() => {
      this.renew(lease)
      if (exhibit.id !== lease.day) throw new Error('Publication date mismatch')
      this.db
        .prepare('INSERT INTO exhibitions(day,payload) VALUES(?,?)')
        .run(lease.day, JSON.stringify(exhibit))
      this.db.prepare('DELETE FROM jobs WHERE day=?').run(lease.day)
    })
    return exhibit
  }

  updateExhibition(day: string, exhibit: Exhibition) {
    this.transaction(() => {
      if (exhibit.id !== day) throw new Error('Exhibition date mismatch')
      const result = this.db
        .prepare('UPDATE exhibitions SET payload=? WHERE day=?')
        .run(JSON.stringify(exhibit), day)
      if (!result.changes) throw new Error(`No stored exhibition for ${day}`)
      this.db.prepare("UPDATE meta SET value=value+1 WHERE key='revision'").run()
    })
    return exhibit
  }

  release(lease: Lease) {
    this.db
      .prepare('UPDATE jobs SET owner=NULL,lease=0 WHERE day=? AND owner=?')
      .run(lease.day, lease.owner)
  }

  close() {
    this.db.close()
  }
}
export type Lease = { day: string; owner: string }
