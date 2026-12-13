import { test, expect, type Page } from '@playwright/test'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
test.beforeEach(({ page }) => {
  page.on('pageerror', (e) => {
    throw e
  })
  page.on('console', (message) => {
    if (message.type() === 'error') throw new Error(message.text())
  })
})
test('threshold, persisted light and sound control', async ({ page, isMobile }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('without end.')
  await button(page, 'Switch to light mode').click()
  await page.reload()
  await expect(button(page, 'Switch to dark mode')).toBeVisible()
  if (isMobile) await button(page, 'Open menu').click()
  await button(page, 'Sound off').click()
  await button(page, 'Sound on').click()
  await page.getByRole('link', { name: 'Exhibitions', exact: true }).click()
  await page.getByText('View exhibition', { exact: true }).click()
  await expect(page.locator('.tile')).toHaveCount(6)
})
test('collection, label, turn, zoom, save, reopen', async ({ page }) => {
  await page.goto('/collection')
  await page.getByRole('searchbox').fill('unmooring')
  await expect(page.locator('.tile')).toHaveCount(1)
  await page.locator('.tile-link').click()
  const dialog = page.getByRole('dialog')
  await expect(dialog).toBeVisible()
  await expect(dialog.locator('.obverse img')).toHaveJSProperty('complete', true)
  await expect(dialog.locator('.reverse')).toHaveCSS('opacity', '0')
  await button(page, 'Turn over').click()
  await expect(dialog.locator('.reverse')).toHaveCSS('opacity', '1')
  await expect(dialog.locator('.obverse')).toHaveCSS('transform', 'none')
  await expect(dialog.locator('.story')).toContainText('scarlet silk')
  await button(page, 'View front').click()
  await button(page, 'Zoom').click()
  await button(page, 'Zoom in').click()
  await expect(page.locator('.zoom-bar output')).toHaveText('150%')
  await button(page, 'Close zoom').click()
  await dialog.getByRole('button', { name: 'Save work', exact: true }).click()
  await button(page, 'Next work').click()
  await expect(dialog.locator('h1')).toContainText('Weather')
  await button(page, 'Close artwork').click()
  await expect(page.getByRole('searchbox')).toHaveValue('unmooring')
  await page.goto('/collection?saved=1')
  await expect(page.locator('.tile h3')).toHaveText('The Unmooring')
})
test('walk a 3D room and cross a bridge', async ({ page, isMobile }) => {
  await page.goto('/museum/2026-12-11')
  await expect(page.locator('.walk.is-ready')).toBeVisible({ timeout: 18000 })
  await button(page, 'How to explore').click()
  await button(page, 'Continue').click()
  const canvas = page.locator('canvas')
  if (isMobile) await canvas.tap()
  else await page.keyboard.press('Digit1')
  await page.locator('.walk-select[aria-label^="Inspect"]').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await button(page, 'Close artwork').click()
  await button(page, 'Reset view').click()
  const url = page.url()
  await button(page, 'Next room').click()
  await expect.poll(() => page.url()).not.toBe(url)
  await button(page, 'Rooms').click()
  await expect(page.getByText('You are here')).toBeVisible()
  await button(page, 'Close panel').click()
  await expect(button(page, 'Switch to light mode')).toHaveCount(0)
  await page.getByRole('link', { name: 'Leave museum', exact: true }).click()
  await expect(page.locator('.threshold')).toBeVisible()
})
test('the void sky switches over the bridge and follows the visitor', async ({ page }) => {
  const { default: sharp } = await import('sharp')
  // Sample a patch above the silk, clear of the toolbar on both viewports.
  const sky = async () => {
    const { width, height } = page.viewportSize()!
    const clip = { x: Math.floor(width / 2) - 60, y: Math.floor(height * 0.24), width: 120, height: 48 }
    const { channels } = await sharp(await page.screenshot({ clip })).stats()
    // Require visible ink as well as the correct background tone.
    return channels[1].stdev > 2 ? channels[1].mean : NaN
  }
  const toggle = button(page, 'Light void skybox')
  await page.goto('/museum/2026-12-11?view=bridge')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false', { timeout: 18000 })
  await expect.poll(sky).toBeLessThan(50)
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(sky).toBeGreaterThan(190)
  await button(page, 'How to explore').click()
  await page.keyboard.press('l')
  await button(page, 'Continue').click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true', { timeout: 18000 })
  await expect.poll(sky).toBeGreaterThan(190)
  await button(page, 'Next room').click()
  await expect(page).not.toHaveURL(/2026-12-11/)
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('l')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await expect(page).toHaveURL(/sky=dark/)
  expect(
    await page.locator('canvas').evaluate((c: HTMLCanvasElement) => c.getContext('webgl2')!.getError()),
  ).toBe(0)
})

test('both panoramas meet across the void even when the next sky arrives late', async ({ page }) => {
  const { default: sharp } = await import('sharp')
  // A landscape view includes both sides of the rift above the ocean.
  await page.setViewportSize({ width: 1360, height: 850 })
  let release!: () => void
  const pending = new Promise<void>((resolve) => {
    release = resolve
  })
  await page.route('**/air-sky.webp', async (route) => {
    await pending
    await route.continue()
  })
  const sky = async (x: number) => {
    const clip = { x, y: 340, width: 70, height: 48 }
    const { channels } = await sharp(await page.screenshot({ clip })).stats()
    return channels.map((c) => c.mean)
  }
  try {
    await page.goto('/museum/2026-12-11?view=bridge&sky=light', { waitUntil: 'domcontentloaded' })
    await expect(page.locator('.walk.is-ready')).toBeVisible({ timeout: 18000 })
    // The atrium clouds are visible on the left while live alabaster fills the right.
    await expect.poll(async () => (await sky(70))[0]).toBeLessThan(200)
    await expect.poll(async () => (await sky(1220))[0]).toBeGreaterThan(205)
  } finally {
    release()
  }
  await expect
    .poll(async () => {
      const [red, , blue] = await sky(1220)
      return blue - red
    })
    .toBeGreaterThan(10)
  await page.keyboard.press('l')
  await expect(button(page, 'Light void skybox')).toHaveAttribute('aria-pressed', 'false')
  expect((await sky(70))[0]).toBeGreaterThan(100)
  expect((await sky(1220))[2]).toBeGreaterThan(150)
})

test('addressed prints load across the archive boundary', async ({ page }) => {
  await page.goto('/rooms')
  await page.getByLabel('Room address').fill('000')
  await button(page, 'Enter this room').click()
  await expect(page).toHaveURL(/museum\/r0$/)
  await expect(page.locator('.walk.is-ready')).toBeVisible({ timeout: 18000 })
  await page.locator('.room-title').click()
  await expect(page.locator('.tile')).toHaveCount(6)
  await page.locator('.tile-link').first().click()
  await expect
    .poll(() => page.locator('.obverse img').evaluate((img) => (img as HTMLImageElement).naturalWidth), {
      timeout: 12000,
    })
    .toBeGreaterThan(1000)
})
test('no horizontal overflow on small screens', async ({ page }) => {
  for (const route of [
    '/',
    '/exhibitions',
    '/collection?q=mountain',
    '/about',
    '/rooms',
    '/rooms/picture',
    '/exhibitions/r1234567890123456789012345678901234567890',
  ]) {
    await page.setViewportSize({ width: 320, height: 568 })
    await page.goto(route)
    await page.waitForSelector('main')
    await page.evaluate(() => document.fonts.ready)
    expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBeLessThanOrEqual(
      320,
    )
  }
})

test('the floor plan locates a work and crosses either way', async ({ page }) => {
  await page.goto('/museum/r1023')
  await expect(page.locator('.walk.is-ready')).toBeVisible({ timeout: 16000 })
  await button(page, 'Rooms').click()
  await expect(page.locator('.plan-id')).toHaveText('Room 1023')
  await expect(page.locator('.plan-index')).toHaveCount(6)
  await page.locator('.plan-index').nth(3).click()
  await page.locator('.walk-select').click()
  await expect(page).toHaveURL(/work=r1023\.4/)
  await button(page, 'Next work').click()
  await expect(page.getByRole('dialog')).toHaveAccessibleName('Geode 2076')
  const title = await page.locator('dialog.viewer h1').innerText()
  await button(page, 'Close artwork').click()
  await expect(page.locator('.walk-select')).toHaveAccessibleName('Inspect ' + title)
  await page.keyboard.press('m')
  await page.locator('.plan-cross.back').click()
  await expect(page).toHaveURL(/museum\/r1022$/)
  await button(page, 'Rooms').click()
  await page.locator('.plan-cross.onward').click()
  await expect(page).toHaveURL(/museum\/r1023$/)
})
test('walk out of a catalogue label directly to that painting', async ({ page }) => {
  await page.goto('/exhibitions/2026-12-11?work=2026-12-11.4')
  const title = await page.locator('dialog.viewer h1').innerText()
  await page.getByRole('dialog').getByText('Walk the gallery').click()
  await expect(page.locator('.walk-select')).toHaveAccessibleName('Inspect ' + title, { timeout: 17000 })
})

test('a duplicated number leads to its other work and back', async ({ page }) => {
  await page.goto('/museum/2026-12-11?work=2026-12-11.1')
  await button(page, 'Turn over').click()
  await expect(page.locator('.accession')).toContainText('H20261211.01')
  await expect(page.locator('.docket .imprint')).toBeVisible()
  const reverse = page.url()
  expect(reverse).toContain('side=back')
  const follow = page.getByRole('link', { name: 'Follow number' })
  await follow.click()
  const other = page.locator('.walk-select')
  await expect(other).toHaveAccessibleName('Inspect Three Miles, Laid Flat', { timeout: 18000 })
  await page.goBack()
  await expect(page).toHaveURL(reverse)
  await expect(page.locator('.story')).toContainText('scarlet silk')
  await follow.click()
  await button(page, 'Inspect Three Miles, Laid Flat').click()
  await button(page, 'Turn over').click()
  await expect(page.locator('.accession')).toContainText('H20261211.01')
  await follow.click()
  await expect(page).toHaveURL(/museum\/2026-12-11$/)
  await expect(other).toHaveAccessibleName('Inspect The Unmooring')
})

test('number search, link to the reverse and returning to a front', async ({ page }) => {
  await page.goto('/collection')
  await page.getByRole('searchbox').fill('h20261211.01')
  await expect(page.locator('.tile h3')).toHaveText('The Unmooring')
  await expect(page.getByText('Find a room for')).toHaveAttribute('href', '/museum/r841633266329')
  await page.goto('/exhibitions/2026-12-11?work=2026-12-11.1&side=back')
  await expect(page.getByRole('link', { name: 'Follow number' })).toBeVisible()
  await button(page, 'Next work').click()
  await expect(page).not.toHaveURL(/side=back/)
  await button(page, 'Turn over').click()
  await button(page, 'Close artwork').click()
  await expect(page).toHaveURL(/exhibitions\/2026-12-11$/)
  await page.goto('/rooms')
  await page.getByLabel('Room address').fill('H20261211.01')
  await button(page, 'Enter this room').click()
  await expect(page).toHaveURL(/museum\/r841633266329$/)
  await expect(page.locator('.room-title')).toContainText('The Surveyors')
})

test('find a woven work by drawing and recover its stitches from the address', async ({
  page,
  isMobile,
}) => {
  await page.goto('/rooms')
  await page.getByText('Find by drawing').click()
  const grid = page.getByRole('grid')
  const squares = grid.getByRole('gridcell')
  const gold = grid.getByRole('gridcell', { selected: true })
  await expect(squares).toHaveCount(256)
  if (isMobile) {
    await squares.nth(255).tap()
    await expect(gold).toHaveCount(1)
  } else {
    const box = (await grid.boundingBox())!
    await page.mouse.move(box.x + 4, box.y + 4)
    await page.mouse.down()
    await page.mouse.move(box.x + box.width - 4, box.y + box.height - 4, { steps: 3 })
    await page.mouse.up()
    await expect(gold).toHaveCount(16)
  }
  await button(page, 'Undo').click()
  await expect(gold).toHaveCount(0)
  await squares.nth(254).focus()
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('Space')
  await expect(squares.last()).toHaveAttribute('aria-selected', 'true')
  const number = (2n ** 256n + 1n).toString()
  await expect(page.locator('.address-slip output')).toHaveText(number)
  await button(page, 'Clear').click()
  await button(page, 'Try a pattern').click()
  await expect(gold).toHaveCount(60)
  const target = await page.locator('.address-slip output').textContent()
  await page.getByText('Find this work').click()
  await expect(page).toHaveURL(new RegExp('museum/r' + target + '$'))
  const inspect = button(page, 'Inspect A Cloth for the Next Visitor')
  await expect(inspect).toBeVisible({ timeout: 18000 })
  await inspect.click()
  const img = page.locator('.obverse img')
  await expect
    .poll(() => img.evaluate((el) => (el as HTMLImageElement).naturalWidth), { timeout: 10000 })
    .toBeGreaterThan(1000)
  await button(page, 'Turn over').click()
  await page.getByText('Trace pattern').click()
  await expect(gold).toHaveCount(60)
  await page.reload()
  await expect(page.locator('.address-slip output')).toHaveText(target!)
  await expect(gold).toHaveCount(60)
})

test('the visitor camera photographs the gallery and exports a print', async ({ page, isMobile }) => {
  await page.goto('/museum/2026-12-11')
  await expect(page.locator('.walk.is-ready')).toBeVisible({ timeout: 16000 })
  if (isMobile) {
    await button(page, 'How to explore').tap()
    await page.getByText('Make a postcard').tap()
  } else await page.keyboard.press('c')
  await expect(page.locator('.walk-head')).toHaveCount(0)
  await button(page, 'Take photograph').click()
  await expect(page.getByRole('img', { name: 'A postcard from The Weight of Air' })).toBeVisible()
  const download = page.waitForEvent('download')
  await page.getByRole('link', { name: 'Save postcard' }).click()
  const d = await download
  expect(d.suggestedFilename()).toBe('Hypereal-2026-12-11.jpg')
  const { default: sharp } = await import('sharp')
  const file = sharp(await d.path())
  const meta = await file.metadata()
  expect(meta.format).toBe('jpeg')
  expect(Math.max(meta.width, meta.height)).toBeGreaterThan(2000)
  const centre = await file
    .resize(100, 100, { fit: 'fill' })
    .extract({ left: 15, top: 15, width: 70, height: 70 })
    .png()
    .toBuffer()
  const stats = await sharp(centre).stats()
  expect(stats.channels[0].stdev).toBeGreaterThan(12)
  await button(page, 'Retake').click()
  await button(page, 'Close camera').click()
  await expect(page.locator('.walk-head')).toBeVisible()
})

test('the complete exhibition remains available without WebGL', async ({ page }) => {
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      kind: string,
      opts?: object,
    ) {
      if (kind === 'webgl2') return null
      return get.call(this, kind, opts)
    } as typeof get
  })
  await page.goto('/museum/2026-12-11')
  await page.getByRole('link', { name: 'View the works' }).click()
  await expect(page.locator('.tile')).toHaveCount(6)
  await page.locator('.tile-link').first().click()
  await expect(page.getByRole('dialog')).toHaveAccessibleName('The Unmooring')
})

test('the daily handoff updates an open page and leaves visitors in their rooms', async ({
  page,
  request,
}) => {
  const { catalog } = await (await request.get('/api/museum')).json()
  let midnight = false
  await page.route('**/api/museum', (route) => {
    const active = midnight ? catalog : catalog.slice(1)
    return route.fulfill({ json: { today: active[0].id, catalog: active } })
  })
  const refresh = () => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  await page.goto('/')
  await expect(page.locator('.daily-title')).toContainText(catalog[1].title)
  midnight = true
  await refresh()
  await expect(page.locator('.daily-title')).toContainText(catalog[0].title)
  midnight = false
  await page.goto('/museum/' + catalog[1].id)
  await expect(page.locator('.walk.is-ready')).toBeVisible({ timeout: 16000 })
  await button(page, 'Rooms').click()
  const panel = page.getByRole('dialog')
  await expect(panel).toBeVisible()
  await expect(panel.locator('.room-list h3')).toHaveCount(catalog.length - 1)
  midnight = true
  await refresh()
  await expect(panel.locator('.room-list h3')).toHaveCount(catalog.length)
  await expect(panel.locator('.plan-row h3')).toHaveText(catalog[1].title)
  await button(page, 'Close panel').click()
  await expect(page.locator('.room-title h1')).toHaveText(catalog[1].title)
})

test('the entrance always opens onto the newest room', async ({ page, request }) => {
  const { catalog } = await (await request.get('/api/museum')).json()
  const latest = { ...catalog[0], title: 'A Room That Opened Overnight', id: '2056-08-17' }
  await page.route('**/api/museum', (r) =>
    r.fulfill({ json: { today: latest.id, catalog: [latest, ...catalog] } }),
  )
  await page.goto('/')
  await expect(page.locator('.daily-title')).toHaveText(latest.title)
  await page.getByText('Enter museum', { exact: true }).click()
  await expect(page.locator('.walk.is-ready')).toBeVisible({ timeout: 16000 })
  await expect(page.locator('.room-title h1')).toHaveText(latest.title)
  await button(page, 'Rooms').click()
  await button(page, 'Walk to Grand Atrium').click()
  await expect(page).toHaveURL('/?explore=1')
  await page.getByRole('link', { name: 'Opening gallery', exact: true }).press('Enter')
  await expect(page.locator('.room-title h1')).toHaveText('The Weight of Air')
})

test('the first bridge offers a view of the floating silk and a way onward', async ({ page }) => {
  await page.goto('/museum/2026-12-11')
  await expect(page.locator('.walk.is-ready')).toBeVisible({ timeout: 16000 })
  await button(page, 'Rooms').click()
  await button(page, 'Look out from the bridge').click()
  await page.keyboard.press('c')
  await button(page, 'Take photograph').click()
  const print = page.getByRole('img', { name: 'A postcard from The Weight of Air' })
  await expect(print).toBeVisible()
  // Ensure this is an outdoor print with scarlet cloth across the middle.
  const matches = await print.evaluate(async (img: HTMLImageElement) => {
    await img.decode()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 96
    const context = canvas.getContext('2d')!
    context.drawImage(img, 0, 0, 96, 96)
    const row = context.getImageData(0, 24, 96, 30).data
    let scarlet = 0
    for (let i = 0; i < row.length; i += 4) if (row[i] > row[i + 1] * 1.7 && row[i] > 96) scarlet++
    return scarlet
  })
  expect(matches).toBeGreaterThan(65)
  await button(page, 'Close camera').click()
  await button(page, 'Next room').click()
  await expect(page).not.toHaveURL(/museum\/2026-12-11$/)
  await button(page, 'Rooms').click()
  await expect(page.locator('.plan-row h3')).toHaveText('A History of Blue')
  await expect(button(page, 'Walk to The Weight of Air')).toBeVisible()
})

test('an unchanged catalogue check carries no response body', async ({ page, request }) => {
  await page.goto('/')
  await expect(page.locator('.daily-link')).toBeVisible()
  const poll = page.waitForResponse((r) => r.url().endsWith('/api/museum'))
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
  // WebKit's network inspector can expose the original cached 200 for a
  // validated entry. Check what the browser sent and the raw HTTP response.
  const tag = await (await poll).request().headerValue('if-none-match')
  expect(tag).toBeTruthy()
  const response = await request.get('/api/museum', { headers: { 'If-None-Match': tag! } })
  expect(response.status()).toBe(304)
  expect(await response.body()).toHaveLength(0)
  await expect(page.locator('.daily-link')).toBeVisible()
})

test('the moving entrance leads into night and restores the visitor’s theme on leaving', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.goto('/')
  await button(page, 'Switch to light mode').click()
  await expect(page.locator('.approach.visible')).toBeVisible({ timeout: 14000 })
  await page.getByRole('link', { name: 'Walk through the arch' }).click()
  await expect(page.locator('.walk.is-ready')).toBeVisible({ timeout: 18000 })
  await expect(page.locator('.threshold')).toHaveCount(0)
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('link', { name: 'Leave museum' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await expect(button(page, 'Switch to dark mode')).toBeVisible()
})

test('the west archive connects both series and returns to the atrium', async ({ page }) => {
  await page.goto('/museum/2026-12-04')
  await expect(page.locator('.walk.is-ready')).toBeVisible({ timeout: 18000 })
  await button(page, 'Rooms').click()
  await button(page, 'Surrounding rooms').click()
  await expect(page.locator('.plan-index')).toHaveCount(0)
  await button(page, 'This room').click()
  await expect(page.locator('.plan-index')).toHaveCount(6)
  await button(page, 'Close panel').click()
  await expect(page).toHaveURL(/museum\/2026-12-04$/)
  await button(page, 'Artworks').click()
  await button(page, 'Begin the series').click()
  await expect(page.getByRole('dialog')).toHaveAccessibleName('January, the Front Room')
  await button(page, 'Turn over').click()
  await expect(page.locator('.story')).toContainText('January paid')
  await button(page, 'Close artwork').click()
  await button(page, 'Rooms').click()
  await button(page, 'Walk to How to Carry the Sun').click()
  await expect(page).toHaveURL(/museum\/2026-12-03$/)
  await button(page, 'Rooms').click()
  await page.locator('.plan-cross.back').click()
  await expect(page).toHaveURL(/museum\/2026-12-04$/)
  await button(page, 'Rooms').click()
  await button(page, 'East bridge to Grand Atrium').click()
  await expect(page).toHaveURL('/?explore=1')
})

test('the two last inscriptions lead out to the installations at sea', async ({ page }) => {
  for (const [id, scene, link] of [
    ['2026-12-04', 'chair', 'Follow the address'],
    ['2026-12-03', 'suns', 'Follow the procession'],
  ] as const) {
    await page.goto('/museum/' + id + '?work=' + id + '.6&side=back')
    await expect(page.locator('.walk.is-ready')).toBeVisible({ timeout: 16000 })
    await expect(page.locator('.docket')).toBeVisible()
    const reverse = page.url()
    await page.getByRole('link', { name: link }).click()
    await expect(page).toHaveURL('/museum/' + id + '?view=bridge')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await button(page, 'How to explore').click()
    await page.getByText('Make a postcard').click()
    await button(page, 'Take photograph').click()
    const print = page.getByRole('img', { name: /^A postcard from/ })
    await expect(print).toBeVisible()
    const count = await print.evaluate(async (image: HTMLImageElement, piece) => {
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 160
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(image, 0, 0, 160, 160)
      const bytes = ctx.getImageData(10, 32, 140, 85).data
      let pixels = 0
      for (let i = 0; i < bytes.length; i += 4) {
        const red = bytes[i],
          green = bytes[i + 1],
          blue = bytes[i + 2]
        if (
          piece === 'suns'
            ? red > 190 && green > 120 && blue < green * 0.65
            : red > 100 && red > 2 * green && red > 2 * blue
        )
          pixels++
      }
      return pixels
    }, scene)
    expect(count, scene).toBeGreaterThan(scene === 'suns' ? 100 : 22)
    await button(page, 'Close camera').click()
    await page.goBack()
    await expect(page).toHaveURL(reverse)
    await expect(page.getByRole('link', { name: link })).toBeVisible()
  }
})

test('mouse mode enables first-person look and releases cleanly on Escape and overlays', async ({
  page,
  isMobile,
}) => {
  await installPointerLock(page)
  await page.goto('/museum/2026-12-11')
  await expect(page.locator('.walk.is-ready')).toBeVisible({ timeout: 18000 })

  const mouseButton = button(page, 'Mouse mode')
  if (isMobile) {
    await expect(mouseButton).toBeHidden()
    return
  }

  await expect(mouseButton).toBeVisible()
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'false')

  // Enter mouse mode
  await mouseButton.click()
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.walk.is-mouse-mode')).toBeVisible()
  await expect(page.locator('.walk-reticle')).toBeVisible()
  await expect(page.locator('.walk-tip')).toContainText('WASD to walk · Esc to exit')

  const bearing = () => page.locator('.pocket-compass g').getAttribute('transform')
  const initialBearing = await bearing()

  // First move after lock acquisition is suppressed, and extreme spikes are ignored
  await page.evaluate(() => {
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: 40, movementY: 0, bubbles: true }))
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: 500, movementY: 0, bubbles: true }))
  })
  await expect.poll(bearing).toBe(initialBearing)

  // Normal relative mouse look rotates the camera without dragging
  await page.evaluate(() => {
    document.dispatchEvent(new MouseEvent('mousemove', { movementX: 60, movementY: -12, bubbles: true }))
  })
  await expect.poll(bearing).not.toBe(initialBearing)

  // WASD walking, Shift+W sprinting, and Space jumping coexist with mouse mode
  await page.keyboard.down('KeyW')
  await page.waitForTimeout(80)
  await page.keyboard.up('KeyW')
  await page.keyboard.down('ShiftLeft')
  await page.keyboard.down('KeyW')
  await page.waitForTimeout(80)
  await page.keyboard.up('KeyW')
  await page.keyboard.up('ShiftLeft')
  await page.keyboard.press('Space')
  await page.waitForTimeout(80)
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'true')

  // Escape while locked exits mouse mode without leaving the museum
  await page.keyboard.press('Escape')
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.walk-reticle')).toHaveCount(0)
  await expect(page.locator('.walk-tip')).toContainText('Drag to look · Click to move')
  await expect(page).toHaveURL(/museum\/2026-12-11$/)

  // F shortcut enters mouse mode and Escape exits cleanly
  await page.keyboard.press('f')
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.walk-reticle')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.walk-reticle')).toHaveCount(0)

  // Native unlock before Escape keydown (plus repeat) also never navigates away
  await mouseButton.click()
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'true')
  await page.evaluate(() => (window as unknown as { __nativeUnlock: () => void }).__nativeUnlock())
  await page.evaluate(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', repeat: true, bubbles: true }))
    window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }))
  })
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'false')
  await expect(page).toHaveURL(/museum\/2026-12-11$/)

  // Focused artwork + Escape while locked exits mouse mode without resetting focus
  await mouseButton.click()
  await page.keyboard.press('Digit1')
  await expect(page.locator('.walk-select[aria-label^="Inspect"]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'false')
  await expect(page.locator('.walk-select[aria-label^="Inspect"]')).toBeVisible()
  // Second independent Escape resumes normal gallery behavior (resets view)
  await page.keyboard.press('Escape')
  await expect(page.locator('.walk-select')).toHaveAccessibleName('Artworks')

  // Overlays (Rooms, Camera) release mouse mode
  await mouseButton.click()
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('m')
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'false')
  await button(page, 'Close panel').click()

  await mouseButton.click()
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('c')
  await expect(button(page, 'Take photograph')).toBeVisible()
  await button(page, 'Close camera').click()
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'false')

  // Inspecting a painting while in mouse mode restores mouse mode when closing the viewer
  await mouseButton.click()
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Digit1')
  await expect(page.locator('.walk-select[aria-label^="Inspect"]')).toBeVisible()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'false')
  await button(page, 'Close artwork').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(mouseButton).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('Escape')
  await expect(page.locator('.walk-select')).toHaveAccessibleName('Artworks')

  // Subsequent independent Escape leaves the museum normally
  await page.keyboard.press('Escape')
  await expect(page.locator('.threshold')).toBeVisible()
})

async function installPointerLock(page: Page) {
  await page.addInitScript(() => {
    let lockedEl: Element | null = null
    Object.defineProperty(document, 'pointerLockElement', {
      configurable: true,
      get: () => lockedEl,
    })
    const setLocked = (el: Element | null) => {
      if (lockedEl === el) return
      lockedEl = el
      document.dispatchEvent(new Event('pointerlockchange'))
    }
    ;(window as unknown as Record<string, unknown>).__nativeUnlock = () => setLocked(null)
    HTMLCanvasElement.prototype.requestPointerLock = function (this: HTMLCanvasElement) {
      setLocked(this)
      return Promise.resolve()
    } as typeof HTMLCanvasElement.prototype.requestPointerLock
    document.exitPointerLock = function () {
      setLocked(null)
    }
  })
}

test('walking the north causeway both ways keeps one live canvas, document and mouse lock', async ({
  page,
}) => {
  await installPointerLock(page)
  await page.goto('/')
  const title = await page.locator('.daily-title').innerText()
  const canvas = page.locator('canvas.museum-stage')
  await expect(canvas).toHaveClass(/visible/, { timeout: 18000 })
  const original = await canvas.evaluateHandle((element: HTMLCanvasElement) => {
    const gl = element.getContext('webgl2')!
    const session = { document, element, gl, lost: false }
    element.addEventListener('webglcontextlost', () => (session.lost = true))
    return session
  })
  async function continuous() {
    await expect(page.locator('canvas')).toHaveCount(1)
    expect(
      await original.evaluate(
        ({ document: initial, element, gl, lost }) =>
          document === initial &&
          document.querySelector('canvas') === element &&
          document.pointerLockElement === element &&
          element.getContext('webgl2') === gl &&
          !lost &&
          !gl.isContextLost() &&
          gl.getError() === gl.NO_ERROR,
      ),
    ).toBe(true)
  }
  await button(page, 'Explore atrium').click()
  await expect(page).toHaveURL('/?explore=1')
  await expect(page.locator('.atrium-hud')).toBeVisible()
  await page.keyboard.press('f')
  await continuous()
  // Each wheel event advances the real collision controller by 0.9 m.
  // Stop just short of the 35.5 m midpoint, then walk across with W.
  const steps = async (n: number) =>
    canvas.evaluate((el, n) => {
      for (let i = 0; i < n; i++)
        el.dispatchEvent(new WheelEvent('wheel', { deltaY: -130, cancelable: true }))
    }, n)
  await steps(67)
  await expect(page).toHaveURL('/?explore=1')
  await page.keyboard.down('w')
  await expect(page.locator('.room-title h1')).toHaveText(title.trim(), { timeout: 12000 })
  await page.keyboard.up('w')
  await continuous()
  await steps(17)
  await page.keyboard.down('Shift')
  await page.keyboard.down('s')
  await expect(page).toHaveURL('/?explore=1', { timeout: 20000 })
  await page.keyboard.up('s')
  await page.keyboard.up('Shift')
  await continuous()
  await original.dispose()
})

test('the directory reaches all wings and the catalogue leaves the stage alive', async ({ page }) => {
  await page.goto('/')
  const canvas = page.locator('.museum-stage')
  await expect(canvas).toHaveClass(/visible/, { timeout: 18000 })
  const gl = await canvas.evaluateHandle((el: HTMLCanvasElement) => el.getContext('webgl2')!)
  await page.getByRole('link', { name: 'Find a room', exact: true }).click()
  await expect(canvas).toBeHidden()
  await page.goBack()
  await button(page, 'Explore atrium').click()
  for (const [label, id] of [
    ['Infinite wing', 'r0'],
    ['Archive', '2026-12-04'],
    ['Opening gallery', '2026-12-11'],
  ]) {
    await page.getByRole('link', { name: label, exact: true }).press('Enter')
    await expect(page).toHaveURL('/museum/' + id)
    await button(page, 'Rooms').click()
    await button(page, 'Walk to Grand Atrium').click()
    await expect(page).toHaveURL('/?explore=1')
    expect(
      await gl.evaluate(
        (context) => context.canvas === document.querySelector('canvas') && !context.isContextLost(),
      ),
    ).toBe(true)
  }
})

test('the loggia returns to live Explore by keyboard and by touch', async ({ page }) => {
  await page.goto('/?explore=1')
  const canvas = page.locator('canvas.museum-stage')
  await expect(canvas).toHaveClass(/visible/, { timeout: 18000 })
  const loggia = button(page, 'Upper loggia')
  await page.keyboard.press('KeyV')
  await expect(loggia).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Escape')
  await expect(loggia).toHaveAttribute('aria-pressed', 'false')
  await loggia.click()
  await expect(loggia).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('KeyV')
  await expect(loggia).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('KeyO')
  await expect(page).toHaveURL('/?explore=1')
  expect(await canvas.evaluate((el: HTMLCanvasElement) => el.getContext('webgl2')!.getError())).toBe(0)
})
