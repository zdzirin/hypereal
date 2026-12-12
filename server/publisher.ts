import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import type { Exhibition, Work } from '../shared/museum'
import { museumDate } from '../shared/museum'
import { studiesFor } from '../shared/rooms'
import { Archive, BudgetReached, RESERVATION, USD_LIMIT, type Lease } from './archive'
import { curatorialBrief, printBrief, formatFor, referenceIndex, type Plan } from './curator'
import type { OpenRouter } from './openrouter'
import { printImage, restoreCopies } from './print'
import { filesFor, localFile } from './media'
import type { Storage } from './r2'

type Artist = Pick<OpenRouter, 'balance' | 'plan' | 'image'>

export class Publisher {
  constructor(
    private archive: Archive,
    private artist?: Artist,
    private budget = USD_LIMIT,
    private bucket?: Storage,
  ) {}

  private async order<T extends { cost?: number }>(
    lease: Lease,
    stage: string,
    request: (artist: Artist) => Promise<T>,
  ): Promise<T> {
    if (
      !this.artist ||
      !Number.isFinite(this.budget) ||
      this.archive.spend() + RESERVATION > Math.min(USD_LIMIT, this.budget)
    ) {
      throw new BudgetReached('Local edition')
    }
    this.archive.renew(lease)
    const account = await this.artist.balance()
    if (Math.min(account.limit_remaining ?? Infinity, USD_LIMIT - account.usage) < RESERVATION) {
      throw new BudgetReached('Provider budget reached')
    }
    const reservation = this.archive.reserve(lease, stage, this.budget)
    const result = await request(this.artist)
    this.archive.settle(reservation, result.cost)
    return result
  }

  private async print(lease: Lease, plan: Plan, index: number): Promise<Work> {
    const { prompt: _prompt, ratio: requested, ...label } = plan.works[index]
    const file = join(this.archive.images, lease.day, String(index))
    // A crash while printing copies must not trigger a second order for an already saved original.
    let ratio: number
    if (existsSync(file + '.webp')) {
      const image = await sharp(file + '.webp').metadata()
      ratio = image.width / image.height
      if (!existsSync(file + '-gallery.webp') || !existsSync(file + '-sm.webp')) {
        await restoreCopies(file)
      }
    } else {
      // Rebuild the visual reference from the saved plate on every resume.
      const anchor = referenceIndex(lease.day, index)
      let reference: string | undefined
      if (anchor !== undefined) {
        const source = join(this.archive.images, lease.day, anchor + '.webp')
        const jpeg = await sharp(source)
          .resize({ width: 1536, height: 1536, fit: 'inside', withoutEnlargement: true })
          .jpeg({ quality: 93 })
          .toBuffer()
        reference = 'data:image/jpeg;base64,' + jpeg.toString('base64')
      }
      const result = await this.order(lease, 'work-' + index, (client) =>
        client.image(
          printBrief(plan, index, !!reference),
          index === 0 ? '3:2' : requested,
          '2K',
          reference,
        ),
      )
      this.archive.renew(lease)
      ratio = await printImage(result.bytes, file)
    }
    return { ...label, ratio, image: `/editions/${lease.day}/${index}` }
  }

  private async create(lease: Lease): Promise<Exhibition> {
    const { day } = lease
    let plan = this.archive.plan(day)
    if (!plan) {
      const recent = this.archive
        .catalog(day)
        .slice(0, 28)
        .map((e) => e.title)
      const result = await this.order(lease, 'curation', (artist) =>
        artist.plan(curatorialBrief(day, recent)),
      )
      plan = structuredClone(result.value)
      const solo = formatFor(day) === 'cycle'
      for (const [i, entry] of plan.works.entries()) {
        const first = plan.works[solo ? 0 : i - (i % 2)]
        entry.artist = first.artist
        entry.medium = first.medium
      }
      this.archive.savePlan(lease, plan)
    }
    // Sequential on purpose. Only one paid call can be outstanding for this day.
    const works: Work[] = []
    for (let i = 0; i < plan.works.length; i++) works.push(await this.print(lease, plan, i))
    return { id: day, title: plan.title, intro: plan.intro, source: 'daily', works }
  }

  async publish(day = museumDate()) {
    const lease = this.archive.claim(day)
    if (!lease) return this.archive.get(day)
    try {
      let exhibit: Exhibition
      try {
        exhibit = await this.create(lease)
      } catch (error) {
        // Survive outages. Two delayed retries resume the plan and any successful images.
        if (!(error instanceof BudgetReached) && this.archive.failure(lease) < 3) throw error
        if (!(error instanceof BudgetReached))
          console.warn('Daily commission unavailable. Printing a local edition.')
        exhibit = studiesFor(day)
      }
      // A storage outage must never trigger replacement art or consume an
      // image retry. The saved plan and all six originals remain on disk.
      if (this.bucket && exhibit.source === 'daily') {
        try {
          for (const key of filesFor(exhibit)) {
            this.archive.renew(lease)
            await this.bucket.put(key, await readFile(localFile(this.archive, key)))
          }
        } catch (error) {
          this.archive.retryStorage(lease)
          throw error
        }
      }
      return this.archive.publish(lease, exhibit)
    } finally {
      this.archive.release(lease)
    }
  }
}

/** Begin a half hour before the local midnight. A sleeping host catches up on wake.
 * All public reads are limited to dates that have actually arrived. */
export function dueDate(archive: Archive, now = new Date()) {
  const today = museumDate(now)
  if (!archive.get(today)) return today
  const next = museumDate(new Date(now.getTime() + 30 * 60_000))
  if (today !== next && !archive.get(next)) return next
}

export function runDaily(archive: Archive, publisher: Publisher) {
  let pending = false
  async function tick() {
    if (pending) return
    const day = dueDate(archive)
    if (!day) return
    pending = true
    try {
      const exhibit = await publisher.publish(day)
      if (exhibit) console.log('Published', exhibit.id, exhibit.title, exhibit.source)
    } catch (error) {
      console.warn('Publication paused. Will retry.', error instanceof Error ? error.message : '')
    } finally {
      pending = false
    }
  }
  void tick()
  const timer = setInterval(tick, 30_000)
  return () => clearInterval(timer)
}
