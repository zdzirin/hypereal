import { SIDE, stitch } from '../../shared/picture'
import type { Studio } from './studio'

/** Silk laid over indigo warp. All distances are in the plane of the original
 * cloth, including the slip between picks, so different resolutions register. */
export function weave(ctx: Studio['ctx'], pattern: bigint, between: Studio['range']) {
  const origin = 116
  const pitch = 48
  const rowCount = 432
  const indigo = ['#172234', '#172838', '#192939', '#203047', '#1e3545']
  const silk = ['#a77c41', '#e2bd7b', '#efd794', '#dcaf62', '#cf9e58', '#f3dfa6']
  const colour = (palette: string[]) => palette[Math.floor(between(0, palette.length))]
  const wave = (x: number) => Math.sin(x * 0.027) + Math.sin(x * 0.055) * 0.55
  const thread = (x: number, y: number, w: number, h: number, ink: string) => {
    ctx.fillStyle = ink
    ctx.fillRect(x, y, w, h)
  }
  // Exposed ends, including a few lengths of uncut thread.
  thread(0, 0, 1000, 1000, '#bda77e')
  for (let i = 0; i < 4650; i++) {
    const x = between(0, 1000),
      y = between(0, 1000)
    if (x > 70 && x < 930 && y > 75 && y < 925) continue
    ctx.globalAlpha = between(0.08, 0.32)
    thread(x, y, between(3, 48), between(0.25, 1), i % 3 ? '#f4e7c2' : '#785a3c')
  }
  ctx.globalAlpha = 1
  thread(40, 52, 920, 900, '#171e29')
  for (let k = 0; k < 460; k++) {
    const x = 40 + k * 2
    const overhang = between(9, 24) + wave(x) * 3 + (k % 63 === 7 ? 10 : 0)
    thread(x, 52 - overhang, between(0.5, 2), 898 + overhang * 2, k % 7 ? colour(indigo) : '#766746')
    thread(x, 47 + wave(x), 1.9, 906 + wave(x + 9), '#172732')
  }
  const nodes = Array.from({ length: SIDE * SIDE }, (_, p) => (pattern & stitch(p)) !== 0n)
  // Each coloured square spans 24 picks. Adjacent squares share their
  // outside contour. A few ends protrude at the change of a shuttle.
  for (let row = 0; row < rowCount; row++) {
    const y = 68 + row * 2
    const j = Math.floor((y - origin) / pitch)
    const fall = wave(y) * 1.2
    const base = colour(indigo)
    let left = 39 + fall + between(-1, 1)
    for (let col = -1; col <= SIDE; col++) {
      const x = col === SIDE ? 960 + fall : origin + (col + 1) * pitch
      const dx = col === SIDE ? between(-1, 1) : wave(y + col * 5) * 1.2 + between(-1.8, 1.8)
      const right = x + dx
      const gilt = j >= 0 && j < SIDE && col >= 0 && col < SIDE && nodes[j * SIDE + col]
      const pick = gilt ? colour(silk) : base
      const py = y + wave(left) * 0.65 + between(-0.42, 0.42)
      thread(left, py, right - left + 1.3, 2.42, pick)
      ctx.globalAlpha = between(0.15, 0.68)
      thread(left, py, right - left, between(0.42, 0.94), gilt ? '#ffefac' : '#344960')
      ctx.globalAlpha = between(0.12, 0.48)
      thread(left, py + 1.68, right - left, 0.65, gilt ? '#6f4a1e' : '#0c121d')
      ctx.globalAlpha = 1
      left = right
    }
  }
  // Narrow guard stripes and a border of knots woven on the bias.
  for (let face = 0; face < 4; face++) {
    ctx.save()
    ctx.translate(500, 500)
    ctx.rotate(face * Math.PI * 0.5)
    ctx.translate(-500, -500)
    for (const [y, w, c] of [
      [57, 5, '#996037'],
      [65, 1, '#e4c67b'],
      [70, 3, '#b29656'],
      [93, 4, '#996037'],
      [102, 1.5, '#e7c587'],
    ] as const) {
      for (let x = y; x < 1000 - y; x += 3) thread(x, y + wave(x) * 0.8, 3.5, w + between(-0.2, 0.3), c)
    }
    for (let i = 0; i < 35; i++) {
      const x = 92 + i * 24
      for (let n = -5; n <= 5; n++) {
        const y = 82 + wave(x) * 0.65
        const k = 10 - Math.abs(n) * 2
        thread(x + n * 2, y - 0.76 * k, 2.3, 2.2, colour(silk))
        thread(x + n * 2, y + 0.76 * k, 2.2, 2.1, colour(silk))
      }
      thread(x - 1, 81 + wave(x), 3, 3, i % 3 === 1 ? '#b86234' : '#dec47c')
    }
    ctx.restore()
  }
  // Light catches on the raised warp, with a slanted patch of old wear.
  for (let k = 0; k < 457; k++) {
    const x = 42 + k * 2
    ctx.globalAlpha = between(0.045, 0.22)
    thread(x, 49, 0.85, 902, '#080d19')
    ctx.globalAlpha = between(0.027, 0.14)
    thread(x + 0.88, 49, 0.55, 903, '#fff1c1')
  }
  for (let k = 0; k < 15800; k++) {
    const x = between(45, 952),
      y = between(50, 946)
    ctx.globalAlpha = between(0.04, 0.28)
    thread(x, y, between(1, 8), between(0.3, 1.28), k % 3 ? '#eed7a3' : '#160e0a')
  }
  ctx.globalAlpha = 1
  const glaze = ctx.createLinearGradient(0, 0, 925, 230)
  for (const [pos, c] of [
    [0, '#01081840'],
    [0.17, '#0304111f'],
    [0.29, '#fff1b90c'],
    [0.4, '#0b193012'],
    [0.62, '#eabc7214'],
    [0.74, '#ecd89e02'],
    [0.91, '#02081427'],
    [1, '#03072115'],
  ] as const)
    glaze.addColorStop(pos, c)
  ctx.fillStyle = glaze
  ctx.fillRect(0, 0, 1000, 1000)
}
