import { readFile, stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import { existsSync } from 'node:fs'
import { Archive } from './archive'
import { inventory, localFile } from './media'
import { privateBucket } from './r2'

if (existsSync('.env')) process.loadEnvFile()
const mode = process.argv[2] ?? '--inventory'
if (!['--inventory', '--copy', '--verify'].includes(mode))
  throw Error('Use --inventory, --copy or --verify')
const archive = new Archive(resolve(process.env.HYPEREAL_DATA || 'data'))
try {
  const keys = inventory(archive)
  // Validate the full source inventory before the first remote write.
  let bytes = 0
  let webps = 0
  let glbs = 0
  for (const key of keys) {
    bytes += (await stat(localFile(archive, key))).size
    if (key.endsWith('.glb')) glbs++
    else webps++
  }
  console.log(`${webps} WebPs · ${glbs} GLBs · ${bytes} bytes · ${keys.length} objects`)
  if (mode === '--inventory') {
    console.log('Local inventory only. No network requests.')
  } else {
    const bucket = privateBucket()
    let copied = 0
    for (const [index, key] of keys.entries()) {
      const bytes = await readFile(localFile(archive, key))
      if (mode === '--copy') {
        if ((await bucket.put(key, bytes)) === 'copied') copied++
      } else if (!(await bucket.get(key))?.equals(bytes)) {
        throw Error('Missing or different object at ' + key)
      }
      if ((index + 1) % 30 === 0) console.log('Verified', index + 1, 'of', keys.length)
    }
    console.log(`${copied} copied · ${keys.length} verified byte for byte`)
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : 'Storage check failed')
  process.exitCode = 1
} finally {
  archive.close()
}
