import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import { Archive, USD_LIMIT } from './archive'
import { OpenRouter } from './openrouter'
import { Publisher } from './publisher'
import { privateBucket } from './r2'

export function configure() {
  if (existsSync('.env')) process.loadEnvFile()
  const key = process.env.OPENROUTER_API_KEY || process.env.openrouter
  const storage = process.env.HYPEREAL_STORAGE || 'local'
  if (!['local', 'r2'].includes(storage)) throw Error('HYPEREAL_STORAGE must be local or r2')
  const bucket = storage === 'r2' ? privateBucket() : undefined
  const archive = new Archive(resolve(process.env.HYPEREAL_DATA || 'data'))
  const artist = key && process.env.HYPEREAL_OFFLINE !== '1' ? new OpenRouter(key) : undefined
  const budget = Number(process.env.HYPEREAL_BUDGET_USD ?? USD_LIMIT)
  const publisher = new Publisher(archive, artist, budget, bucket)
  return { archive, artist, publisher, bucket }
}
