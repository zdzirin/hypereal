import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'
import type { Archetype, Artifact, Exhibition, Materials, Surface, Work } from '../shared/museum'
import { museumDate } from '../shared/museum'
import { studiesFor } from '../shared/rooms'
import { Archive, BudgetReached, RESERVATION, USD_LIMIT, type Lease } from './archive'
import {
  MATERIAL_DEFAULTS,
  curatorialBrief,
  formatFor,
  materialBrief,
  printBrief,
  referenceIndex,
  skyBrief,
  type ArchitecturePlan,
  type Plan,
} from './curator'
import type { OpenRouter } from './openrouter'
import { printImage, printMaterial, printSky, restoreCopies, restoreMaterialNormal, saveGlb } from './print'
import { filesFor, localFile } from './media'
import type { Storage } from './r2'

type Artist = Pick<OpenRouter, 'balance' | 'plan' | 'image'>

export interface Sculptor {
  reservation: number
  sculpt(input: {
    day: string
    prompt: string
    image: Buffer
    signal: AbortSignal
  }): Promise<{
    bytes: Buffer
    cost?: number
    title?: string
    alt?: string
  }>
}

const SURFACES: readonly Surface[] = ['wall', 'floor', 'exterior']

export class Publisher {
  constructor(
    private archive: Archive,
    private artist?: Artist,
    private budget = USD_LIMIT,
    private bucket?: Storage,
    private sculptor?: Sculptor,
  ) {}

  private async order<T extends { cost?: number }>(
    lease: Lease,
    stage: string,
    request: (artist: Artist) => Promise<T>,
    reservationAmount = RESERVATION,
  ): Promise<T> {
    if (
      !this.artist ||
      !Number.isFinite(this.budget) ||
      this.archive.spend() + reservationAmount > Math.min(USD_LIMIT, this.budget)
    ) {
      throw new BudgetReached('Local edition')
    }
    this.archive.renew(lease)
    const account = await this.artist.balance()
    if (Math.min(account.limit_remaining ?? Infinity, USD_LIMIT - account.usage) < reservationAmount) {
      throw new BudgetReached('Provider budget reached')
    }
    const reservation = this.archive.reserve(lease, stage, this.budget, reservationAmount)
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

  private async printSurface(lease: Lease, arch: ArchitecturePlan, surface: Surface) {
    const base = join(this.archive.images, lease.day, surface)
    let tint: string
    if (existsSync(base + '.webp')) {
      if (!existsSync(base + '-normal.webp')) {
        tint = (await restoreMaterialNormal(base)).tint
      } else {
        const { data, info } = await sharp(base + '.webp').removeAlpha().raw().toBuffer({ resolveWithObject: true })
        let r = 0,
          g = 0,
          b = 0
        const count = info.width * info.height
        for (let i = 0; i < count; i++) {
          r += data[i * 3]
          g += data[i * 3 + 1]
          b += data[i * 3 + 2]
        }
        const hex = (v: number) => Math.max(0, Math.min(255, Math.round(v / count))).toString(16).padStart(2, '0')
        tint = '#' + hex(r) + hex(g) + hex(b)
      }
    } else {
      const result = await this.order(lease, 'material-' + surface, (client) =>
        client.image(materialBrief(arch[surface], surface), '1:1', '1K'),
      )
      this.archive.renew(lease)
      tint = (await printMaterial(result.bytes, base)).tint
    }
    return {
      finish: {
        map: `/editions/${lease.day}/${surface}.webp`,
        normal: `/editions/${lease.day}/${surface}-normal.webp`,
        ...MATERIAL_DEFAULTS[surface],
      },
      tint,
    }
  }

  private async buildMaterials(lease: Lease, plan: Plan): Promise<Materials | undefined> {
    if (!plan.architecture || plan.materialsSkipped) return undefined
    try {
      const wall = await this.printSurface(lease, plan.architecture, 'wall')
      const floor = await this.printSurface(lease, plan.architecture, 'floor')
      const exterior = await this.printSurface(lease, plan.architecture, 'exterior')
      return {
        wall: wall.finish,
        floor: floor.finish,
        exterior: exterior.finish,
        exteriorTint: exterior.tint,
        lamp: plan.architecture.lamp,
        inlay: plan.architecture.inlay,
        trim: plan.architecture.trim,
        ceiling: plan.architecture.ceiling,
      }
    } catch (error) {
      // Material stage is optional: preserve completed paintings and never count
      // toward the three-strike artwork fallback or re-attempt on storage retries.
      plan.materialsSkipped = true
      this.archive.savePlan(lease, plan)
      if (!(error instanceof BudgetReached)) {
        console.warn('Architectural material generation skipped:', error instanceof Error ? error.message : '')
      }
      return undefined
    }
  }

  private async buildSky(lease: Lease, plan: Plan): Promise<string | undefined> {
    if (!plan.architecture?.sky || plan.skySkipped) return undefined
    const base = join(this.archive.images, lease.day, 'sky')
    const url = `/editions/${lease.day}/sky.webp`
    if (!existsSync(base + '.webp')) {
      try {
        const result = await this.order(lease, 'sky', (client) =>
          client.image(skyBrief(plan.architecture!.sky!), '21:9', '2K'),
        )
        this.archive.renew(lease)
        await printSky(result.bytes, base)
      } catch (error) {
        plan.skySkipped = true
        this.archive.savePlan(lease, plan)
        if (!(error instanceof BudgetReached)) {
          console.warn('Exhibition skybox generation skipped:', error instanceof Error ? error.message : '')
        }
        return undefined
      }
    }
    return url
  }

  private async buildArtifact(lease: Lease, plan: Plan): Promise<Artifact | undefined> {
    if (!this.sculptor) return undefined
    const file = join(this.archive.images, lease.day, 'artifact.glb')
    const url = `/editions/${lease.day}/artifact.glb`
    if (!existsSync(file)) {
      try {
        const reservation = this.archive.reserve(
          lease,
          'artifact',
          this.budget,
          this.sculptor.reservation,
        )
        const source = await readFile(join(this.archive.images, lease.day, '0.webp'))
        const result = await this.sculptor.sculpt({
          day: lease.day,
          prompt: `${plan.works[0].title}: ${plan.works[0].alt}`,
          image: source,
          signal: AbortSignal.timeout(180_000),
        })
        this.archive.settle(reservation, result.cost)
        await saveGlb(result.bytes, file)
      } catch (error) {
        if (!(error instanceof BudgetReached)) {
          console.warn('Outdoor artifact generation skipped:', error instanceof Error ? error.message : '')
        }
        return undefined
      }
    }
    return {
      url,
      title: plan.works[0].title,
      alt: plan.works[0].alt,
      gate: 1,
      offset: [16, 0, -10],
      shader: 'standard',
      motion: 'float',
      view: { yaw: -Math.PI / 4, pitch: 0.06 },
    }
  }

  private async create(lease: Lease): Promise<Exhibition> {
    const { day } = lease
    let plan = this.archive.plan(day)
    if (!plan) {
      const catalog = this.archive.catalog(day)
      const recentTitles = catalog.slice(0, 28).map((e) => e.title)
      const recentMediums = [
        ...new Set(catalog.slice(0, 12).flatMap((e) => e.works.map((w) => w.medium.trim())).filter(Boolean)),
      ]
      const recentArchetypes = catalog
        .slice(0, 4)
        .map((e) => e.archetype)
        .filter((a): a is Archetype => Boolean(a))
      const result = await this.order(lease, 'curation', (artist) =>
        artist.plan(curatorialBrief(day, recentTitles, recentMediums, recentArchetypes)),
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
    const materials = await this.buildMaterials(lease, plan)
    const sky = await this.buildSky(lease, plan)
    const artifact = await this.buildArtifact(lease, plan)
    const exhibit: Exhibition = { id: day, title: plan.title, intro: plan.intro, source: 'daily', works }
    if (materials) exhibit.materials = materials
    if (sky) exhibit.sky = sky
    if (artifact) exhibit.artifact = artifact
    if (plan.architecture?.archetype) exhibit.archetype = plan.architecture.archetype
    return exhibit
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

export { SURFACES }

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
