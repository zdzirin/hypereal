import sharp from 'sharp'
import { randomUUID } from 'node:crypto'
import { mkdir, rename, rm, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

const MATERIAL_SIZE = 1024
const SKY_WIDTH = 2048
const SKY_HEIGHT = 878
const SKY_SEAM = 96
const MAX_GLB_BYTES = 12 * 1024 * 1024

async function encode(image: ReturnType<typeof sharp>, path: string, size: number, quality: number) {
  // Never treat a half-written file as a completed order after a restart.
  const temporary = path + '.' + randomUUID() + '.tmp'
  try {
    const metadata = await image
      .clone()
      .resize(size, size, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .webp({ quality, effort: 5 })
      .toFile(temporary)
    await rename(temporary, path)
    return metadata
  } finally {
    await rm(temporary, { force: true })
  }
}

async function writeRawLossless(raw: Uint8Array, width: number, height: number, path: string) {
  const temporary = path + '.' + randomUUID() + '.tmp'
  try {
    await sharp(raw, { raw: { width, height, channels: 3 } })
      .webp({ lossless: true, effort: 4 })
      .toFile(temporary)
    await rename(temporary, path)
  } finally {
    await rm(temporary, { force: true })
  }
}

async function copies(image: ReturnType<typeof sharp>, base: string) {
  await Promise.all([
    encode(image, base + '-gallery.webp', 1024, 87),
    encode(image, base + '-sm.webp', 560, 82),
  ])
}

export async function restoreCopies(base: string) {
  return copies(sharp(base + '.webp'), base)
}

/** Write the full work first so that smaller copies are recoverable without a second purchase. */
export async function printImage(input: string | Buffer, base: string) {
  const original = sharp(input, { limitInputPixels: 32_000_000, failOn: 'warning' }).autoOrient()
  const { width, height, format } = await original.metadata()
  if (
    !['jpeg', 'png', 'webp'].includes(format) ||
    Math.min(width, height) < 512 ||
    Math.max(width, height) > Math.min(width, height) * 2
  ) {
    throw new Error('Unexpected image format or size')
  }
  await mkdir(dirname(base), { recursive: true })
  const full = await encode(original, base + '.webp', 2560, 92)
  await copies(original, base)
  return full.width / full.height
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)))
  return t * t * (3 - 2 * t)
}

/** Separable periodic cross-blend across X then Y so opposing edges tile seamlessly. */
export function makeSeamlessRgb(input: Uint8Array, size: number) {
  const half = size >> 1
  const mid = new Uint8Array(input.length)
  const out = new Uint8Array(input.length)
  const bandMin = Math.max(4, Math.round((8 * size) / 1024))
  const bandMax = Math.max(bandMin + 4, Math.round((96 * size) / 1024))

  for (let y = 0; y < size; y++) {
    const row = y * size * 3
    for (let x = 0; x < size; x++) {
      const dist = Math.min(x, size - 1 - x)
      const t = smoothstep(bandMin, bandMax, dist)
      const sx = (x + half) % size
      const dst = row + x * 3
      const src = row + sx * 3
      for (let c = 0; c < 3; c++) {
        mid[dst + c] = Math.round(input[src + c] * (1 - t) + input[dst + c] * t)
      }
    }
  }

  for (let y = 0; y < size; y++) {
    const dist = Math.min(y, size - 1 - y)
    const t = smoothstep(bandMin, bandMax, dist)
    const sy = (y + half) % size
    const dstRow = y * size * 3
    const srcRow = sy * size * 3
    for (let x = 0; x < size * 3; x++) {
      out[dstRow + x] = Math.round(mid[srcRow + x] * (1 - t) + mid[dstRow + x] * t)
    }
  }
  return out
}

function blurWrap(src: Float32Array, size: number, radius: number) {
  const weights = [1 / 16, 4 / 16, 6 / 16, 4 / 16, 1 / 16]
  const tmp = new Float32Array(size * size)
  const out = new Float32Array(size * size)
  for (let y = 0; y < size; y++) {
    const row = y * size
    for (let x = 0; x < size; x++) {
      let acc = 0
      for (let k = -2; k <= 2; k++) {
        acc += src[row + ((x + k * radius + size * 8) % size)] * weights[k + 2]
      }
      tmp[row + x] = acc
    }
  }
  for (let y = 0; y < size; y++) {
    const row = y * size
    for (let x = 0; x < size; x++) {
      let acc = 0
      for (let k = -2; k <= 2; k++) {
        acc += tmp[((y + k * radius + size * 8) % size) * size + x] * weights[k + 2]
      }
      out[row + x] = acc
    }
  }
  return out
}

function sobelAt(height: Float32Array, size: number, x: number, y: number, step: number) {
  const ym = ((y - step + size * 8) % size) * size
  const y0 = y * size
  const yp = ((y + step) % size) * size
  const xm = (x - step + size * 8) % size
  const xp = (x + step) % size
  const dx =
    (height[ym + xp] +
      2 * height[y0 + xp] +
      height[yp + xp] -
      (height[ym + xm] + 2 * height[y0 + xm] + height[yp + xm])) *
    0.25
  const dy =
    (height[yp + xm] +
      2 * height[yp + x] +
      height[yp + xp] -
      (height[ym + xm] + 2 * height[ym + x] + height[ym + xp])) *
    0.25
  return [dx, dy] as const
}

/** Derive a rich multi-scale wrap-aware tangent-space normal map and representative tint from an RGB buffer. */
export function deriveNormalFromRgb(rgb: Uint8Array, size: number, gain = 5.4) {
  const count = size * size
  const lum = new Float32Array(count)
  let rSum = 0
  let gSum = 0
  let bSum = 0
  let lumSum = 0
  for (let i = 0; i < count; i++) {
    const r = rgb[i * 3]
    const g = rgb[i * 3 + 1]
    const b = rgb[i * 3 + 2]
    rSum += r
    gSum += g
    bSum += b
    // Perceptual sRGB luma preserves detail in dark walnut, basalt, and slate
    const l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255
    lum[i] = l
    lumSum += l
  }

  // Normalize contrast around mean so dark materials get the same tactile relief as light stone
  const mean = lumSum / count
  let variance = 0
  for (let i = 0; i < count; i++) {
    const d = lum[i] - mean
    variance += d * d
  }
  const std = Math.sqrt(variance / count)
  const scale = std > 1e-4 ? Math.min(2.6, 0.14 / std) : 1
  const normLum = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    normLum[i] = Math.max(0, Math.min(1, 0.5 + (lum[i] - mean) * scale))
  }

  // Multi-scale height octaves: fine grain + medium joints/planks + broad masonry bevels
  const fine = blurWrap(normLum, size, 1)
  const medium = blurWrap(fine, size, 2)
  const broad = blurWrap(medium, size, 4)

  const normal = new Uint8Array(count * 3)
  for (let y = 0; y < size; y++) {
    const y0 = y * size
    for (let x = 0; x < size; x++) {
      const [dx1, dy1] = sobelAt(fine, size, x, y, 1)
      const [dx2, dy2] = sobelAt(medium, size, x, y, 2)
      const [dx4, dy4] = sobelAt(broad, size, x, y, 4)
      const dx = dx1 * 0.55 + dx2 * 0.35 + dx4 * 0.25
      const dy = dy1 * 0.55 + dy2 * 0.35 + dy4 * 0.25
      const nx = -dx * gain
      const ny = dy * gain
      const nz = 1
      const inv = 1 / Math.hypot(nx, ny, nz)
      const idx = (y0 + x) * 3
      normal[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255)
      normal[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255)
      normal[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255)
    }
  }

  const hex = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')
  const tint = '#' + hex(rSum / count) + hex(gSum / count) + hex(bSum / count)
  return { normal, tint }
}

/** Rebuild the tangent-space normal map from an already persisted seamless albedo without re-buying. */
export async function restoreMaterialNormal(base: string) {
  const { data, info } = await sharp(base + '.webp')
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })
  if (info.width !== info.height) throw new Error('Expected square material texture')
  const { normal, tint } = deriveNormalFromRgb(data, info.width)
  await writeRawLossless(normal, info.width, info.height, base + '-normal.webp')
  return { tint }
}

/** Normalize an AI-generated tangent-space normal map, feather a narrow cyclic border
 * so tile seams disappear without shifting interior pixels, and save atomically as lossless WebP. */
export async function printAiNormal(input: string | Buffer, base: string) {
  const raw = await sharp(input, { limitInputPixels: 32_000_000, failOn: 'warning' })
    .autoOrient()
    .resize(MATERIAL_SIZE, MATERIAL_SIZE, { fit: 'fill' })
    .removeAlpha()
    .raw()
    .toBuffer()

  const size = MATERIAL_SIZE
  const out = new Uint8Array(raw.length)
  // Unit-length re-normalization (clamping Z >= 0.15 so inverted/corrupt normals never appear)
  for (let i = 0; i < size * size; i++) {
    const idx = i * 3
    const nx = (raw[idx] / 255) * 2 - 1
    const ny = (raw[idx + 1] / 255) * 2 - 1
    const nz = Math.max(0.15, (raw[idx + 2] / 255) * 2 - 1)
    const inv = 1 / Math.hypot(nx, ny, nz)
    out[idx] = Math.round((nx * inv * 0.5 + 0.5) * 255)
    out[idx + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255)
    out[idx + 2] = Math.round((nz * inv * 0.5 + 0.5) * 255)
  }

  // Narrow 8px periodic edge blend so AI border artifacts vanish while keeping 98%+ interior 1:1 locked
  const band = 8
  const mid = new Uint8Array(out)
  for (let y = 0; y < size; y++) {
    const row = y * size * 3
    for (let x = 0; x < band; x++) {
      const t = smoothstep(0, band, x)
      const lx = row + x * 3
      const rx = row + (size - 1 - x) * 3
      for (let c = 0; c < 3; c++) {
        const avg = (out[lx + c] + out[rx + c]) * 0.5
        mid[lx + c] = Math.round(avg * (1 - t) + out[lx + c] * t)
        mid[rx + c] = Math.round(avg * (1 - t) + out[rx + c] * t)
      }
    }
  }
  const final = new Uint8Array(mid)
  for (let y = 0; y < band; y++) {
    const t = smoothstep(0, band, y)
    const top = y * size * 3
    const bot = (size - 1 - y) * size * 3
    for (let x = 0; x < size * 3; x++) {
      const avg = (mid[top + x] + mid[bot + x]) * 0.5
      final[top + x] = Math.round(avg * (1 - t) + mid[top + x] * t)
      final[bot + x] = Math.round(avg * (1 - t) + mid[bot + x] * t)
    }
  }

  await mkdir(dirname(base), { recursive: true })
  await writeRawLossless(final, size, size, base + '-normal.webp')
}

/** Process a raw generated surface image into seamless albedo + normal WebPs.
 * Saves the seamless albedo atomically first so interrupted runs rebuild normals locally. */
export async function printMaterial(input: string | Buffer, base: string) {
  const original = sharp(input, { limitInputPixels: 32_000_000, failOn: 'warning' }).autoOrient()
  const { width, height, format } = await original.metadata()
  if (
    !['jpeg', 'png', 'webp'].includes(format) ||
    Math.min(width, height) < 512 ||
    Math.max(width, height) > Math.min(width, height) * 2
  ) {
    throw new Error('Unexpected material image format or size')
  }
  await mkdir(dirname(base), { recursive: true })
  const raw = await original
    .resize(MATERIAL_SIZE, MATERIAL_SIZE, { fit: 'cover', position: 'centre' })
    .removeAlpha()
    .raw()
    .toBuffer()
  const seamless = makeSeamlessRgb(raw, MATERIAL_SIZE)
  await writeRawLossless(seamless, MATERIAL_SIZE, MATERIAL_SIZE, base + '.webp')
  const { normal, tint } = deriveNormalFromRgb(seamless, MATERIAL_SIZE)
  await writeRawLossless(normal, MATERIAL_SIZE, MATERIAL_SIZE, base + '-normal.webp')
  return { tint }
}

/** Cyclic horizontal cosine crossfade across a seam overlap so u=0 and u=1 wrap seamlessly 360°.
 * Input buffer must have dimensions (width + seam) × height, 3 channels (RGB). */
export function makeSeamlessHorizontalRgb(
  input: Uint8Array,
  width: number,
  height: number,
  seam = SKY_SEAM,
) {
  const srcWidth = width + seam
  const out = new Uint8Array(width * height * 3)
  const weights = new Float32Array(seam)
  for (let x = 0; x < seam; x++) {
    weights[x] = 0.5 - 0.5 * Math.cos((Math.PI * (x + 0.5)) / seam)
  }

  for (let y = 0; y < height; y++) {
    const srcRow = y * srcWidth * 3
    const dstRow = y * width * 3
    for (let x = 0; x < seam; x++) {
      const t = weights[x]
      const inv = 1 - t
      const leftIdx = srcRow + x * 3
      const rightIdx = srcRow + (width + x) * 3
      const dstIdx = dstRow + x * 3
      out[dstIdx] = Math.round(input[rightIdx] * inv + input[leftIdx] * t)
      out[dstIdx + 1] = Math.round(input[rightIdx + 1] * inv + input[leftIdx + 1] * t)
      out[dstIdx + 2] = Math.round(input[rightIdx + 2] * inv + input[leftIdx + 2] * t)
    }
    const copyStart = srcRow + seam * 3
    const copyEnd = srcRow + width * 3
    out.set(input.subarray(copyStart, copyEnd), dstRow + seam * 3)
  }
  return out
}

/** Process a panoramic skybox image into a 2048×878 horizontally seamless WebP (q86) atomically. */
export async function printSky(input: string | Buffer, base: string) {
  const original = sharp(input, { limitInputPixels: 32_000_000, failOn: 'warning' }).autoOrient()
  const { width, height, format } = await original.metadata()
  if (!['jpeg', 'png', 'webp'].includes(format) || width < 512 || height < 256) {
    throw new Error('Unexpected skybox image format or size')
  }
  await mkdir(dirname(base), { recursive: true })
  const raw = await original
    .resize(SKY_WIDTH + SKY_SEAM, SKY_HEIGHT, { fit: 'cover', position: 'centre' })
    .removeAlpha()
    .raw()
    .toBuffer()
  const seamless = makeSeamlessHorizontalRgb(raw, SKY_WIDTH, SKY_HEIGHT, SKY_SEAM)
  const path = base + '.webp'
  const temporary = path + '.' + randomUUID() + '.tmp'
  try {
    await sharp(seamless, { raw: { width: SKY_WIDTH, height: SKY_HEIGHT, channels: 3 } })
      .webp({ quality: 86, effort: 5 })
      .toFile(temporary)
    await rename(temporary, path)
  } finally {
    await rm(temporary, { force: true })
  }
}

/** Validate a binary glTF 2.0 (.glb) buffer for safe embedded self-contained geometry. */
export function validateGlb(bytes: Buffer) {
  if (bytes.length < 28 || bytes.length > MAX_GLB_BYTES) {
    throw new Error(`GLB size out of bounds (${bytes.length} bytes)`)
  }
  const magic = bytes.readUInt32LE(0)
  const version = bytes.readUInt32LE(4)
  const declaredLength = bytes.readUInt32LE(8)
  if (magic !== 0x46546c67 || version !== 2 || declaredLength > bytes.length || declaredLength < 28) {
    throw new Error('Invalid GLB v2 header')
  }
  const jsonLength = bytes.readUInt32LE(12)
  const jsonType = bytes.readUInt32LE(16)
  if (jsonType !== 0x4e4f534a || 20 + jsonLength > declaredLength) {
    throw new Error('Missing or invalid GLB JSON chunk')
  }
  let manifest: {
    asset?: { version?: string }
    meshes?: unknown[]
    buffers?: { uri?: string }[]
    images?: { uri?: string }[]
  }
  try {
    manifest = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8'))
  } catch {
    throw new Error('Malformed GLB JSON manifest')
  }
  if (!manifest.asset?.version?.startsWith('2.')) {
    throw new Error('Unsupported glTF asset version')
  }
  if (!Array.isArray(manifest.meshes) || manifest.meshes.length === 0) {
    throw new Error('GLB contains no meshes')
  }
  for (const buf of manifest.buffers ?? []) {
    if (buf.uri && !buf.uri.startsWith('data:')) {
      throw new Error('External GLB buffer URIs are not allowed')
    }
  }
  for (const img of manifest.images ?? []) {
    if (img.uri && !img.uri.startsWith('data:')) {
      throw new Error('External GLB image URIs are not allowed')
    }
  }
}

export async function saveGlb(bytes: Buffer, filePath: string) {
  validateGlb(bytes)
  await mkdir(dirname(filePath), { recursive: true })
  const temporary = filePath + '.' + randomUUID() + '.tmp'
  try {
    await writeFile(temporary, bytes)
    await rename(temporary, filePath)
  } finally {
    await rm(temporary, { force: true })
  }
}
