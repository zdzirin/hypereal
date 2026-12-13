import { z } from 'zod'

export const TIME_ZONE = 'America/New_York'
export const WORK_COUNT = 6

export type Surface = 'wall' | 'floor' | 'exterior'
export type Ceiling = 'drum' | 'radial' | 'lattice' | 'ribs' | 'eclipse'
export const archetype = z.enum(['nave', 'enfilade', 'rotunda', 'chamber'])
export type Archetype = z.infer<typeof archetype>
export type Gate = 1 | -1 | 2 | -2

export type Finish = {
  map: string
  normal: string
  repeat: number // metres per tile
  strength: number
}

export type Materials = {
  wall: Finish
  floor: Finish
  exterior: Finish
  exteriorTint?: string
  lamp: string
  inlay: string
  trim: string
  ceiling: Ceiling
}

export type Model = {
  url: string
  scale?: number
  yaw?: number
}

export type Viewpoint = {
  yaw: number
  pitch: number
  setback?: number
  aspectMargin?: number
  lateralMargin?: number
}

export type Artifact = Model & {
  title: string
  alt: string
  gate: Gate
  offset: [number, number, number] // local u, height, v in metres
  shader?: 'fabric' | 'painted' | 'standard'
  motion?: 'wind' | 'float'
  view: Viewpoint
  reverseView?: Viewpoint
}

export type Work = {
  title: string
  artist: string
  year: string
  medium: string
  alt: string
  label: string
  reverse: string
  ratio: number
  image: string
  model?: Model
}

export type Exhibition = {
  id: string
  title: string
  intro: string
  source: 'commission' | 'daily' | 'algorithm'
  works: Work[]
  materials?: Materials
  artifact?: Artifact
  sky?: string
  archetype?: Archetype
}

export type Visit = { exhibit: Exhibition; index: number }

export function isSeries({ source, works }: Exhibition) {
  return source !== 'algorithm' && works.every((work) => work.artist === works[0].artist)
}

export const accession = (id: string, index: number) =>
  'H' + id.replaceAll('-', '').toUpperCase() + '.' + String(index + 1).padStart(2, '0')

export function museumDate(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: TIME_ZONE,
  }).format(now)
}

export function prettyDate(id: string, format: 'short' | 'long' = 'long') {
  if (id.startsWith('r')) return 'Room ' + id.slice(1)
  return new Date(id + 'T12:00:00Z').toLocaleDateString('en-GB', {
    day: 'numeric',
    month: format,
    year: 'numeric',
    timeZone: TIME_ZONE,
  })
}

export function validDate(date: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    Number.isFinite(Date.parse(date)) &&
    new Date(date).toISOString().slice(0, 10) === date
  )
}
