import { expect, test } from '@playwright/test'
import { build } from 'vite'

test('doorway confines the nave and stays continuous crossing in both directions', async ({ page }) => {
  const result = await build({
    configFile: false,
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
    logLevel: 'error',
    build: {
      write: false,
      rolldownOptions: { output: { codeSplitting: false } },
      lib: { entry: 'tests/e2e/portal-view.ts', formats: ['es'] },
    },
  })
  const bundle = Array.isArray(result) ? result[0] : result
  if (!('output' in bundle)) throw Error('Expected an in-memory portal fixture')
  const entry = bundle.output.find((item) => item.type === 'chunk' && item.isEntry)
  if (!entry || entry.type !== 'chunk') throw Error('Missing portal fixture')
  await page.route('**/portal-test', (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }),
  )
  await page.route('**/portal-test.js', (route) =>
    route.fulfill({ contentType: 'text/javascript', body: entry.code }),
  )
  await page.goto('/portal-test')
  const stats = await page.evaluate(async (url) => {
    const fixture: typeof import('./portal-view') = await import(url)
    return fixture.checkPortals()
  }, '/portal-test.js')
  expect(stats.bits).toBeGreaterThanOrEqual(2)
  expect(stats.error).toBe(0)
  expect(stats.changed).toBeGreaterThan(1000)
  expect(stats.leaked).toBe(0)
  expect(stats.dimmest).toBeGreaterThan(15)
  expect(stats.maxDelta).toBeLessThan(2)
})
