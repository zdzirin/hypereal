import compression from 'compression'
import express from 'express'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { museumDate } from '../shared/museum'
import { configure } from './config'
import { runDaily } from './publisher'
import { serveArt } from './media'

const { archive, publisher, bucket } = configure()
const dev = process.argv.includes('--dev')
const host = process.env.HOST || '127.0.0.1'
const port = Number(process.env.PORT || 4173)
const app = express()
const server = createServer(app)
app.disable('x-powered-by')
app.use(compression())
app.use((_req, res, next) => {
  res.set('X-Content-Type-Options', 'nosniff')
  res.set('Referrer-Policy', 'same-origin')
  next()
})
app.get('/api/museum', (req, res) => {
  const { body, compressed, tag } = archive.snapshot(museumDate())
  res.type('json').vary('Accept-Encoding').set({ 'Cache-Control': 'no-cache', ETag: tag })
  if (req.get('If-None-Match') === tag) return res.status(304).end()
  if (req.acceptsEncodings('gzip', 'identity') === 'gzip')
    return res.set('Content-Encoding', 'gzip').send(compressed)
  return res.send(body)
})
app.use('/api', (_req, res) => {
  res.sendStatus(404)
})
app.use(['/art', '/editions'], serveArt(archive, museumDate, bucket, dev))

if (dev) {
  const { createServer: createVite } = await import('vite')
  const vite = await createVite({
    server: {
      middlewareMode: true,
      ws: { server },
      fs: {
        deny: [
          '.env',
          '.env.*',
          '**/*.{crt,pem}',
          '**/.git/**',
          '**/data/**',
          '**/collection/art/**',
          '**/.local/**',
          '**/server/**',
        ],
      },
    },
    appType: 'spa',
  })
  app.use(vite.middlewares)
} else {
  app.use('/assets', express.static('dist/assets', { immutable: true, maxAge: '1y' }))
  app.use(express.static('dist', { maxAge: '1h', index: false }))
  app.get('/{*path}', (req, res) => {
    if (!req.accepts('html') || /\.[a-z0-9]{1,8}$/i.test(req.path)) {
      res.sendStatus(404)
      return
    }
    res.set('Cache-Control', 'no-cache')
    res.sendFile(resolve('dist', 'index.html'))
  })
}

server.listen(port, host, () => {
  console.log(`Hypereal · http://${host}:${port} · ${dev ? 'development' : 'museum'}`)
  if (process.env.HYPEREAL_SCHEDULER !== 'off') runDaily(archive, publisher)
})
