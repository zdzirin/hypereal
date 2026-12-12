import sharp from 'sharp'
import { randomUUID } from 'node:crypto'
import { mkdir, rename, rm } from 'node:fs/promises'
import { dirname } from 'node:path'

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
