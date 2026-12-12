import { existsSync } from 'node:fs'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import sharp from 'sharp'
import type { Ceiling, Materials, Surface } from '../shared/museum'
import { Archive, RESERVATION, USD_LIMIT } from '../server/archive'
import { MATERIAL_DEFAULTS, materialBrief, normalBrief } from '../server/curator'
import { OpenRouter } from '../server/openrouter'
import { OPENING_ARTIFACTS, OPENING_MATERIALS } from '../server/opening-assets'
import { printAiNormal, printMaterial, restoreMaterialNormal, validateGlb } from '../server/print'
import { exportOpeningSculptures } from './export-sculptures'

type Brief = {
  key?: string // opening slug under collection/art/<key>-<surface>.webp; undefined => daily edition under data/editions/<id>/
  wall: string
  floor: string
  exterior: string
  lamp: string
  inlay: string
  trim: string
  ceiling: Ceiling
}

const BRIEFS: Record<string, Brief> = {
  '2026-12-11': {
    key: 'air',
    wall: 'Quiet cool ash-grey cast architectural concrete with fine mineral pores and subtle formwork grain',
    floor: 'Honed dark charcoal basalt flagstones with faint silver mica flecks and tight mitered joints',
    exterior: 'Salt-weathered pale grey board-formed coastal concrete with fine vertical mineral striations',
    lamp: '#e6d3ae',
    inlay: '#be9d73',
    trim: '#302921',
    ceiling: 'drum',
  },
  '2026-12-10': {
    key: 'blue',
    wall: 'Deep Prussian-slate mineral lime plaster with velvety hand-trowelled chalky mottling',
    floor: 'Polished midnight blue-grey Belgian bluestone slabs with delicate pale calcite veins',
    exterior: 'Dark indigo-charcoal dressed slate masonry blocks weathered by sea mist',
    lamp: '#e1ebef',
    inlay: '#b7cad6',
    trim: '#2f4b61',
    ceiling: 'radial',
  },
  '2026-12-09': {
    key: 'rooms',
    wall: 'Deep smoked walnut architectural timber panelling with tight vertical grain and matte oil finish',
    floor: 'Warm dark espresso honed travertine terrazzo with tiny amber and bone mineral aggregate',
    exterior: 'Charred dark cedar vertical architectural siding with fine weathered wood grain',
    lamp: '#ffdcab',
    inlay: '#d59a64',
    trim: '#482315',
    ceiling: 'lattice',
  },
  '2026-12-08': {
    key: 'fruit',
    wall: 'Muted dark verdigris sea-glass mineral limewash plaster with soft botanical chalk texture',
    floor: 'Honed dark serpentine green marble tiles with faint cream mineral veining and matte sheen',
    exterior: 'Weathered grey-green mossy coastal limestone blocks with fine pitted fossil grain',
    lamp: '#e2f6e3',
    inlay: '#d7d4b3',
    trim: '#5b6d66',
    ceiling: 'ribs',
  },
  '2026-12-07': {
    key: 'map',
    wall: 'Warm smoked parchment-taupe raw linen-textured lime plaster with subtle desert ochre dust',
    floor: 'Honed dark umber sandstone slabs with fine sedimentary banding and dry matte stone grain',
    exterior: 'Sun-baked dark ochre-grey striated sandstone ashlar masonry weathered by dry wind',
    lamp: '#ead7b4',
    inlay: '#c6a26d',
    trim: '#4a3a28',
    ceiling: 'drum',
  },
  '2026-12-06': {
    key: 'machine',
    wall: 'Matte blackened graphite-iron mineral plaster with subtle brushed metallic dust and fine pores',
    floor: 'Dark oiled charcoal slate pavers with faint oxidized copper mineral flecks',
    exterior: 'Dark patinated cast-iron grey fluted concrete panels with subtle weathered seam lines',
    lamp: '#ffcc44',
    inlay: '#ecba52',
    trim: '#3a342c',
    ceiling: 'eclipse',
  },
  '2026-12-05': {
    key: 'basin',
    wall: 'Deep coastal slate-teal hand-trowelled tadelakt lime plaster with faint salt bloom',
    floor: 'Wet-honed dark tidal grey-green schist stone slabs with crisp mineral cleavage',
    exterior: 'Rough-hewn dark marine basalt masonry with pale salt-etched crevices',
    lamp: '#d8ecea',
    inlay: '#b5c8c2',
    trim: '#2c474a',
    ceiling: 'radial',
  },
  '2026-12-04': {
    key: 'tidehouse',
    wall: 'Salt-faded dark teal-grey maritime lime plaster with subtle damp mineral clouding',
    floor: 'Dark weathered Atlantic blue-grey ceramic-glazed stone flags with fine matte wear',
    exterior: 'Tide-stained dark coastal stucco and weathered seawall concrete with salt crust grain',
    lamp: '#e2f2ee',
    inlay: '#c9c2a3',
    trim: '#36544f',
    ceiling: 'ribs',
  },
  '2026-12-03': {
    key: 'festival',
    wall: 'Deep charcoal-obsidian soot-tinted lime plaster with quiet velvety matte mineral tooth',
    floor: 'Honed black volcanic basalt pavers with fine matte charcoal grain',
    exterior: 'Dark smoked volcanic tuff stone blocks with subtle warm ochre mineral flecks',
    lamp: '#ffcc44',
    inlay: '#ecba52',
    trim: '#4f3d1c',
    ceiling: 'eclipse',
  },
  '2026-12-12': {
    wall: 'Dark waxed scullery-slate mineral plaster dusted with pale calcite chalk and fine pores',
    floor: 'Cold honed dark Welsh slate larder flagstones with faint mineral veins and matte sheen',
    exterior: 'Salt-weathered dark grey cellar limestone masonry with fine chiseled grain',
    lamp: '#f0dfc0',
    inlay: '#cfa166',
    trim: '#3d281b',
    ceiling: 'lattice',
  },
}

const SURFACES: readonly Surface[] = ['wall', 'floor', 'exterior']

async function writePreview(albedoPath: string, previewPath: string) {
  const tile = await sharp(albedoPath).resize(256, 256).toBuffer()
  const composites = []
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 3; x++) {
      composites.push({ input: tile, left: x * 256, top: y * 256 })
    }
  }
  await mkdir(resolve('.local/material-previews'), { recursive: true })
  await sharp({
    create: { width: 768, height: 768, channels: 3, background: '#111111' },
  })
    .composite(composites)
    .webp({ quality: 88 })
    .toFile(previewPath)
}

async function tintOf(webpPath: string) {
  const { data, info } = await sharp(webpPath).removeAlpha().raw().toBuffer({ resolveWithObject: true })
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
  return '#' + hex(r) + hex(g) + hex(b)
}

async function writeOpeningAssetsFile(materials: Record<string, Materials>) {
  const content = `import type { Artifact, Materials } from '../shared/museum'

export const OPENING_ARTIFACTS: Record<string, Artifact> = ${JSON.stringify(OPENING_ARTIFACTS, null, 2)}

// Populated by \`npx tsx scripts/port-exhibits.ts\`
export const OPENING_MATERIALS: Record<string, Materials> = ${JSON.stringify(materials, null, 2)}
`
  await writeFile('server/opening-assets.ts', content)
}

async function main() {
  if (existsSync('.env')) process.loadEnvFile()
  const args = new Set(process.argv.slice(2))
  const dryRun = args.has('--dry-run')
  const modelsOnly = args.has('--models-only')
  const normalsOnly = args.has('--normals-only')
  const aiNormals = args.has('--ai-normals')
  const preview = args.has('--preview')
  const onlyIdx = process.argv.indexOf('--only')
  const onlyDay = onlyIdx !== -1 ? process.argv[onlyIdx + 1] : undefined

  const targetIds = Object.keys(BRIEFS).filter((id) => !onlyDay || id === onlyDay)
  if (!targetIds.length) throw new Error(`Unknown --only day: ${onlyDay}`)

  console.log(`Target exhibitions (${targetIds.length}): ${targetIds.join(', ')}`)

  // 1. Export & validate the 3 opening GLB sculptures locally
  if (!dryRun) {
    const exported = await exportOpeningSculptures('collection/art')
    for (const item of exported) {
      const bytes = await readFile(item.file)
      validateGlb(bytes)
      console.log(`[glb] ${item.file} (${bytes.length} bytes) validated`)
    }
  } else {
    console.log('[dry-run] Would export 3 opening GLBs to collection/art/')
  }

  if (modelsOnly) {
    console.log('Done (--models-only).')
    return
  }

  const archive = new Archive(resolve(process.env.HYPEREAL_DATA || 'data'))
  const key = process.env.OPENROUTER_API_KEY || process.env.openrouter
  const budget = Number(process.env.HYPEREAL_BUDGET_USD ?? USD_LIMIT)
  const client = key && process.env.HYPEREAL_OFFLINE !== '1' ? new OpenRouter(key) : undefined
  const active = archive.catalog('2026-12-12')
  const openingMaterials: Record<string, Materials> = { ...OPENING_MATERIALS }

  let paidCalls = 0
  let rebuiltNormals = 0
  let reused = 0

  try {
    for (const id of targetIds) {
      const brief = BRIEFS[id]
      const show = active.find((e) => e.id === id)
      if (!show) {
        console.warn(`[skip] ${id} not found in active catalog`)
        continue
      }

      const isOpening = Boolean(brief.key)
      const basePathFor = (surface: Surface) =>
        isOpening
          ? join('collection', 'art', `${brief.key}-${surface}`)
          : join(archive.images, id, surface)
      const urlFor = (surface: Surface, suffix: string) =>
        isOpening ? `/art/${brief.key}-${surface}${suffix}` : `/editions/${id}/${surface}${suffix}`

      const missingAlbedos = SURFACES.filter((s) => !existsSync(basePathFor(s) + '.webp'))
      const missingNormals = SURFACES.filter(
        (s) => existsSync(basePathFor(s) + '.webp') && !existsSync(basePathFor(s) + '-normal.webp'),
      )

      if (dryRun) {
        console.log(
          `[dry-run] ${id} (${show.title}): ${missingAlbedos.length} paid calls, ${missingNormals.length} local normal rebuilds`,
        )
        continue
      }

      const lease = archive.claimMigration(id)
      if (!lease) throw new Error(`Migration lease already held for ${id}`)

      try {
        let exteriorTint = '#4a4640'
        for (const surface of SURFACES) {
          const base = basePathFor(surface)
          const albedoPath = base + '.webp'
          const normalPath = base + '-normal.webp'
          let tint: string

          if (existsSync(albedoPath)) {
            if (aiNormals) {
              if (!client) {
                throw new Error(
                  `Missing OPENROUTER_API_KEY (or HYPEREAL_OFFLINE=1) while generating AI normal for ${id}/${surface}`,
                )
              }
              archive.renew(lease)
              const account = await client.balance()
              if (Math.min(account.limit_remaining ?? Infinity, USD_LIMIT - account.usage) < RESERVATION) {
                throw new Error('OpenRouter provider budget reached')
              }
              const reservation = archive.reserve(lease, `port-normal-${surface}`, budget, RESERVATION)
              const jpg = await sharp(albedoPath).jpeg({ quality: 94 }).toBuffer()
              const ref = 'data:image/jpeg;base64,' + jpg.toString('base64')
              console.log(`[ai-normal] ${id}/${surface}`)
              const result = await client.image(normalBrief(surface), '1:1', '1K', ref)
              archive.settle(reservation, result.cost)
              paidCalls++
              await printAiNormal(result.bytes, base)
              tint = await tintOf(albedoPath)
            } else if (normalsOnly || !existsSync(normalPath)) {
              console.log(`[normal] ${id}/${surface}: rebuilding normal locally`)
              tint = (await restoreMaterialNormal(base)).tint
              rebuiltNormals++
            } else {
              tint = await tintOf(albedoPath)
              reused++
            }
          } else {
            if (!client) {
              throw new Error(
                `Missing OPENROUTER_API_KEY (or HYPEREAL_OFFLINE=1) while generating ${id}/${surface}`,
              )
            }
            archive.renew(lease)
            const account = await client.balance()
            if (Math.min(account.limit_remaining ?? Infinity, USD_LIMIT - account.usage) < RESERVATION) {
              throw new Error('OpenRouter provider budget reached')
            }
            const reservation = archive.reserve(lease, `port-material-${surface}`, budget, RESERVATION)
            console.log(`[generate] ${id}/${surface} (${brief[surface]})`)
            const result = await client.image(materialBrief(brief[surface], surface), '1:1', '1K')
            archive.settle(reservation, result.cost)
            paidCalls++
            tint = (await printMaterial(result.bytes, base)).tint
          }

          if (surface === 'exterior') exteriorTint = tint
          if (preview) {
            await writePreview(albedoPath, resolve(`.local/material-previews/${id}-${surface}.webp`))
          }
        }

        const materials: Materials = {
          wall: {
            map: urlFor('wall', '.webp'),
            normal: urlFor('wall', '-normal.webp'),
            ...MATERIAL_DEFAULTS.wall,
          },
          floor: {
            map: urlFor('floor', '.webp'),
            normal: urlFor('floor', '-normal.webp'),
            ...MATERIAL_DEFAULTS.floor,
          },
          exterior: {
            map: urlFor('exterior', '.webp'),
            normal: urlFor('exterior', '-normal.webp'),
            ...MATERIAL_DEFAULTS.exterior,
          },
          exteriorTint,
          lamp: brief.lamp,
          inlay: brief.inlay,
          trim: brief.trim,
          ceiling: brief.ceiling,
        }

        if (isOpening) {
          openingMaterials[id] = materials
          await writeOpeningAssetsFile(openingMaterials)
          console.log(`[manifest] Updated server/opening-assets.ts for ${id}`)
        } else {
          archive.updateExhibition(id, { ...show, materials })
          console.log(`[sqlite] Enriched ${id} in data/archive.sqlite (revision bumped)`)
        }
      } finally {
        archive.release(lease)
      }
    }

    if (!dryRun) {
      console.log(
        `Done. Paid calls: ${paidCalls} · Rebuilt normals: ${rebuiltNormals} · Reused: ${reused} · Archive spend: $${archive.spend().toFixed(4)}`,
      )
    }
  } finally {
    archive.close()
  }
}

main().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
