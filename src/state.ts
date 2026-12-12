import { createContext, useContext, useEffect, useState } from 'react'
import type { Exhibition } from '../shared/museum'

export type Theme = 'dark' | 'light'
export type Catalog = { catalog: Exhibition[]; today: string }
type Museum = Catalog & {
  theme: Theme
  toggleTheme: () => void
  sound: boolean
  toggleSound: () => void
  saved: string[]
  toggleSaved: (key: string) => void
  notify: (message: string) => void
}

export const MuseumContext = createContext<Museum | null>(null)

export function useMuseum() {
  const value = useContext(MuseumContext)
  if (!value) throw new Error('Missing museum context')
  return value
}

export function useCollection() {
  const [data, setData] = useState<Catalog>()
  const [error, setError] = useState(false)
  useEffect(() => {
    const controller = new AbortController()
    let validator: string | null = null
    let inFlight = false
    const refresh = async () => {
      if (document.hidden || inFlight) return
      inFlight = true
      try {
        // A visitor can leave this tab open for days. Skip even JSON parsing
        // on an unchanged response as the collection grows.
        const res = await fetch('/api/museum', {
          signal: controller.signal,
          cache: 'no-store',
          headers: validator ? { 'If-None-Match': validator } : undefined,
        })
        if (res.status === 304 && validator) {
          setError(false)
          return
        }
        if (!res.ok) throw new Error()
        const next: Catalog = await res.json()
        if (!next.catalog.length) throw new Error()
        validator = res.headers.get('ETag')
        setData((current) =>
          current &&
          current.today === next.today &&
          current.catalog.length === next.catalog.length &&
          current.catalog[0].id === next.catalog[0].id
            ? current
            : next,
        )
        setError(false)
      } catch {
        if (!controller.signal.aborted) setError(true)
      } finally {
        inFlight = false
      }
    }
    void refresh()
    const timer = setInterval(refresh, 60_000)
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('online', refresh)
    return () => {
      controller.abort()
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('online', refresh)
    }
  }, [])
  return { data, error }
}

export function read(key: string) {
  try {
    return localStorage.getItem('hypereal.' + key)
  } catch {
    return null
  }
}
export function write(key: string, value: string) {
  try {
    localStorage.setItem('hypereal.' + key, value)
    return true
  } catch {
    return false
  }
}
export function readSaved(): string[] {
  try {
    const list = JSON.parse(read('saved') ?? '[]')
    return Array.isArray(list) ? list.filter((value) => typeof value === 'string') : []
  } catch {
    return []
  }
}
