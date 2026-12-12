import { develop } from './printing'
import { useEffect, useState } from 'react'
import type { Work } from '../shared/museum'

export type Quality = 'small' | 'gallery' | 'full'

const waiting = new Map<string, Promise<string>>()
const prints = new Map<string, string>()

function imagePath(source: string, quality: Quality) {
  return source + { small: '-sm', gallery: '-gallery', full: '' }[quality] + '.webp'
}

export function artwork({ image, ratio }: Pick<Work, 'image' | 'ratio'>, quality: Quality) {
  if (!image.startsWith('seed:')) return Promise.resolve(imagePath(image, quality))
  const key = image + quality
  const cached = prints.get(key)
  if (cached) {
    prints.delete(key)
    prints.set(key, cached)
    return Promise.resolve(cached)
  }
  const pending = waiting.get(key)
  if (pending) return pending
  // Only evict finished images. Dropping an outstanding job could leave a
  // room waiting forever if another request for the same print followed it.
  const print = develop(image.slice(5), ratio, { small: 520, gallery: 1024, full: 2100 }[quality])
    .then((url) => {
      prints.set(key, url)
      if (prints.size > 32) prints.delete(prints.keys().next().value!)
      return url
    })
    .finally(() => waiting.delete(key))
  waiting.set(key, print)
  return print
}

export function useImage({ image, ratio }: Work, quality: Quality) {
  const path = image.startsWith('seed:') ? null : imagePath(image, quality)
  const [print, setPrint] = useState<{ name: string; url: string }>()
  useEffect(() => {
    if (path) return
    let active = true
    artwork({ image, ratio }, quality)
      .then((url) => {
        if (active) setPrint({ name: image + quality, url })
      })
      .catch(() => {
        if (active) console.warn('This print could not be drawn.')
      })
    return () => {
      active = false
    }
  }, [path, image, ratio, quality])
  return path ?? (print?.name === image + quality ? print.url : undefined)
}
