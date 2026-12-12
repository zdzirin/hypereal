export const TIME_ZONE = 'America/New_York'
export const WORK_COUNT = 6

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
}

export type Exhibition = {
  id: string
  title: string
  intro: string
  source: 'commission' | 'daily' | 'algorithm'
  works: Work[]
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
