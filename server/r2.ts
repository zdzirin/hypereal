import { createHash } from 'node:crypto'
import { AwsClient } from 'aws4fetch'

export type Storage = {
  get(key: string): Promise<Buffer | undefined>
  put(key: string, bytes: Buffer): Promise<'copied' | 'unchanged'>
}

export const objectKey = /^\/(?:art|editions)\/(?:[a-z0-9-]+\/)*[a-z0-9-]+\.(?:webp|glb)$/

export function contentType(key: string) {
  return key.endsWith('.glb') ? 'model/gltf-binary' : 'image/webp'
}

type Send = (request: Request) => Promise<Response>

/** Only a private, bucket-scoped client lives here. Nothing in the public
 * catalogue depends on an account name, hostname, signing key or URL expiry. */
export function privateBucket(env: NodeJS.ProcessEnv = process.env, send: Send = fetch): Storage {
  const {
    R2_ACCOUNT_ID: account,
    R2_BUCKET: bucket,
    R2_ACCESS_KEY_ID: accessKeyId,
    R2_PREFIX: prefix = 'hypereal/v1',
  } = env
  const secretAccessKey = env.R2_SECRET_ACCESS_KEY || env.R2_SECRET_ACCESS_KEY_ID
  if (!account || !bucket || !accessKeyId || !secretAccessKey) {
    throw Error('Configure R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID and R2_SECRET_ACCESS_KEY')
  }
  if (accessKeyId === secretAccessKey) {
    throw Error(
      'R2 needs the two distinct S3 values from Cloudflare, Access Key ID and Secret Access Key',
    )
  }
  if (
    !/^[a-z0-9]{32}$/i.test(account) ||
    !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket) ||
    !/^[a-z0-9_-]+(\/[a-z0-9_-]+)*$/i.test(prefix)
  ) {
    throw Error('Invalid R2 account, bucket or prefix')
  }
  const endpoints = ['', '.eu', '.us', '.fedramp'].map(
    (region) => 'https://' + account + region + '.r2.cloudflarestorage.com',
  )
  const endpoint = env.R2_ENDPOINT?.trim().replace(/\/$/, '') || endpoints[0]
  if (!endpoints.includes(endpoint))
    throw Error('The R2 endpoint must match the configured account and jurisdiction')
  const origin = endpoint + '/' + bucket + '/' + prefix
  const client = new AwsClient({ service: 's3', region: 'auto', accessKeyId, secretAccessKey })
  async function request(key: string, init: RequestInit) {
    if (!objectKey.test(key)) throw Error('Unexpected object name')
    const signed = await client.sign(origin + key, {
      ...init,
      redirect: 'error',
      signal: AbortSignal.timeout(20_000),
    })
    return send(signed)
  }
  async function get(key: string) {
    const response = await request(key, { method: 'GET' })
    if (!response.ok) {
      await response.body?.cancel()
      if (response.status === 404) return
      throw Error(`R2 read failed (${response.status})`)
    }
    return Buffer.from(await response.arrayBuffer())
  }
  return {
    get,
    async put(key, bytes) {
      // A concurrent transfer, a previous attempt with a lost response, and a
      // conflicting collection all get the same atomic no-overwrite guarantee.
      const response = await request(key, {
        method: 'PUT',
        headers: {
          'if-none-match': '*',
          'content-type': contentType(key),
          'cache-control': 'public, max-age=31536000, immutable',
          'content-md5': createHash('md5').update(bytes).digest('base64'),
          'x-amz-content-sha256': createHash('sha256').update(bytes).digest('hex'),
        },
        body: new Uint8Array(bytes),
      })
      await response.body?.cancel()
      if (!response.ok && response.status !== 412) throw Error(`R2 write failed (${response.status})`)
      // Check the exact bytes, even on a retry. An ETag alone is insufficient.
      if (!(await get(key))?.equals(bytes)) throw Error('R2 content mismatch at ' + key)
      return response.ok ? 'copied' : 'unchanged'
    },
  }
}
