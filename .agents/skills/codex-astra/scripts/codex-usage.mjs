#!/usr/bin/env node
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const codexHome = process.env.CODEX_HOME || path.join(os.homedir(), '.codex')
const sessionsDir = path.join(codexHome, 'sessions')

function collectJsonlFiles(dir, out = []) {
  let entries
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true })
  } catch {
    return out
  }
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      collectJsonlFiles(full, out)
    } else if (entry.isFile() && entry.name.endsWith('.jsonl')) {
      try {
        const stat = fs.statSync(full)
        out.push({ path: full, mtimeMs: stat.mtimeMs })
      } catch {
        // ignore disappearing files
      }
    }
  }
  return out
}

function extractRateLimits(obj) {
  if (!obj || typeof obj !== 'object') return null
  if (obj.rate_limits && (obj.rate_limits.primary || obj.rate_limits.secondary)) {
    return {
      rateLimits: obj.rate_limits,
      timestamp: obj.timestamp ?? obj.created_at ?? null,
    }
  }
  if (obj.payload && typeof obj.payload === 'object') {
    const nested = extractRateLimits(obj.payload)
    if (nested) {
      return {
        rateLimits: nested.rateLimits,
        timestamp: obj.timestamp ?? nested.timestamp ?? null,
      }
    }
  }
  if (obj.msg && typeof obj.msg === 'object') {
    const nested = extractRateLimits(obj.msg)
    if (nested) {
      return {
        rateLimits: nested.rateLimits,
        timestamp: obj.timestamp ?? nested.timestamp ?? null,
      }
    }
  }
  return null
}

function formatReset(raw) {
  if (raw == null) return null
  let date
  if (typeof raw === 'number') {
    // Handle unix seconds vs milliseconds
    date = new Date(raw > 1e12 ? raw : raw * 1000)
  } else if (typeof raw === 'string') {
    const num = Number(raw)
    if (Number.isFinite(num) && /^\d+(\.\d+)?$/.test(raw.trim())) {
      date = new Date(num > 1e12 ? num : num * 1000)
    } else {
      date = new Date(raw)
    }
  }
  if (!date || Number.isNaN(date.getTime())) return String(raw)
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function formatWindow(label, win) {
  if (!win || typeof win !== 'object') return `${label}: unavailable`
  const used =
    typeof win.used_percent === 'number'
      ? win.used_percent
      : typeof win.usedPercent === 'number'
        ? win.usedPercent
        : null
  const remaining = used !== null ? Math.max(0, 100 - used) : null
  const reset = formatReset(win.resets_at ?? win.reset_at ?? win.resetsAt ?? win.resetAt)
  const pctText =
    used !== null ? `${used.toFixed(1)}% used (${remaining.toFixed(1)}% left)` : 'unknown'
  return reset ? `${label}: ${pctText} · resets ${reset}` : `${label}: ${pctText}`
}

function windowLabel(win, fallback) {
  const mins = win?.window_minutes ?? win?.windowMinutes
  if (mins === 300) return '5h'
  if (mins === 10080) return 'Weekly'
  if (typeof mins === 'number' && mins > 0) {
    if (mins % 1440 === 0) return `${mins / 1440}d`
    if (mins % 60 === 0) return `${mins / 60}h`
    return `${mins}m`
  }
  return fallback
}

const files = collectJsonlFiles(sessionsDir).sort((a, b) => b.mtimeMs - a.mtimeMs)

let latest = null
for (const file of files.slice(0, 25)) {
  let content
  try {
    content = fs.readFileSync(file.path, 'utf8')
  } catch {
    continue
  }
  const lines = content.split('\n')
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim()
    if (!line || !line.includes('rate_limits')) continue
    try {
      const parsed = JSON.parse(line)
      const found = extractRateLimits(parsed)
      if (found) {
        latest = { ...found, file: file.path, mtimeMs: file.mtimeMs }
        break
      }
    } catch {
      // ignore malformed line
    }
  }
  if (latest) break
}

if (!latest) {
  console.log('[codex-usage] No rate_limits telemetry found in ~/.codex/sessions')
  process.exit(0)
}

const { rateLimits, timestamp } = latest
const parts = []
if (rateLimits.primary) {
  parts.push(formatWindow(windowLabel(rateLimits.primary, '5h'), rateLimits.primary))
}
if (rateLimits.secondary) {
  parts.push(formatWindow(windowLabel(rateLimits.secondary, 'Weekly'), rateLimits.secondary))
}
const asOf = formatReset(timestamp ?? latest.mtimeMs)
console.log(`[codex-usage] ${parts.join(' | ')}${asOf ? ` (as of ${asOf})` : ''}`)
