import { randomSource, studyNumber, studyAspect } from '../shared/rooms'
import { patternOf } from '../shared/picture'
import { weave } from './plates/loom'
import { ephemeris, undergrowth, chamber } from './plates/observatory'
import { afterlight, assembly, alluvium } from './plates/land'
import { loggia, quarter, selvedge } from './plates/construction'
import { interference, geode, counterweight } from './plates/ink'
import type { Studio } from './plates/studio'

// Dimensions below are in paper points. Keeping them independent of the raster resolution
// gives the same composition to the listing, the 3D room and the full-size print.
type Paper = Studio['ctx']
const plates = [
  ephemeris,
  undergrowth,
  loggia,
  quarter,
  interference,
  afterlight,
  geode,
  selvedge,
  assembly,
  counterweight,
  chamber,
  alluvium,
]

const inks = [
  ['#f4e8cc', '#1f2733', '#cc412d', '#727f8c', '#e29d38'],
  ['#f8efda', '#15283e', '#195896', '#668c96', '#c99369'],
  ['#d9ccb0', '#191b1c', '#af4231', '#745457', '#e6cb81'],
  ['#f4eedb', '#2f3026', '#33654f', '#899878', '#f2955a'],
  ['#e3dcd3', '#151731', '#856084', '#b2a1ba', '#f28666'],
  ['#e6d5a9', '#202322', '#a13125', '#385c58', '#e29b2d'],
  ['#fcf1dc', '#111111', '#373632', '#77736c', '#e05527'],
]

export function paint(ctx: Paper, seed: string, width: number, height: number) {
  const [id, index] = seed.split('/')
  const rnd = randomSource(seed)
  const type = studyNumber(id, +index)
  const pattern = index === '0' ? patternOf(id) : undefined
  const [paper, black, pigment, soft, accent] =
    inks[Math.floor(randomSource(id + 'ink')() * inks.length)]
  const w = 1000
  const h = pattern !== undefined ? w : 1000 / studyAspect(+index)
  const tau = 2 * Math.PI
  const range = (a: number, b: number) => a + (b - a) * rnd()
  const ink = () => [black, pigment, black, soft, accent][Math.floor(rnd() * 5)]
  ctx.scale(width / w, height / h)
  ctx.fillStyle = paper
  ctx.fillRect(0, 0, w, h)
  function disc(x: number, y: number, r: number, colour: string, outline = 0) {
    ctx.beginPath()
    ctx.arc(x, y, r, 0, tau)
    if (outline) {
      ctx.strokeStyle = colour
      ctx.lineWidth = outline
      ctx.stroke()
    } else {
      ctx.fillStyle = colour
      ctx.fill()
    }
  }
  function stroke(x: number, y: number, ex: number, ey: number, t: number, color: string) {
    ctx.strokeStyle = color
    ctx.lineWidth = t
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(ex, ey)
    ctx.stroke()
  }
  ctx.save()
  if (pattern !== undefined) {
    weave(ctx, pattern, range)
  } else if (type >= 6) {
    plates[type - 6]({ ctx, w, h, black, paper, pigment, soft, accent, rnd, range, disc, stroke, ink })
  } else if (type === 0) {
    // An atlas in successive drypoint impressions
    const a = range(1.6, 6),
      b = range(4, 10),
      d = range(12, 23)
    disc(range(170, 830), h * range(0.2, 0.4), range(65, 168), pigment)
    for (let i = 0; i < 270; i++) {
      const k = i / 270
      const y = h * (0.4 + k * 0.78)
      const phase = k * range(1.1, 1.19)
      ctx.beginPath()
      ctx.moveTo(-5, h + 10)
      for (let x = 0; x <= 1005; x += 2) {
        const u = x / w
        const v =
          Math.cos(a * u + phase) * 0.1 +
          Math.cos(u * b - 3 * phase) * 0.047 +
          Math.sin(u * d + 2 * phase) * 0.017 +
          Math.sin(u * 123 + phase) * 0.003
        ctx.lineTo(x, y + h * (v + rnd() * 0.002))
      }
      ctx.lineTo(1005, h + 10)
      ctx.fillStyle = paper
      ctx.fill()
      ctx.strokeStyle = k > 0.5 ? black : soft
      ctx.lineWidth = range(0.55, 3.6)
      ctx.stroke()
    }
  } else if (type === 1) {
    const turns = range(1.5, 4.1)
    const wind = range(0.65, 1.3)
    const phase = rnd() * tau
    const size = Math.min(w, h)
    ctx.translate(w / 2, h / 2)
    ctx.rotate(range(-0.6, 0.6))
    for (let i = 0; i < 340; i++) {
      const p = i / 340,
        theta = turns * p * tau + phase
      const x = size * 0.246 * Math.cos(theta) * Math.sin(p * Math.PI)
      const y = size * 0.24 * Math.sin(theta * wind)
      disc(
        x,
        y,
        size * (0.095 + 0.11 * Math.sin(Math.PI * p)),
        p < 0.29 ? pigment : black,
        range(0.55, 1.4),
      )
    }
    disc(0, 0, size * range(0.046, 0.105), accent)
  } else if (type === 2) {
    const cols = Math.floor(range(12, 27))
    const size = 860 / cols,
      rows = Math.floor((h - 130) / size)
    const m = range(1, 9)
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const x = 70 + (c + 0.5) * size
        const y = (h - size * rows) * 0.5 + (r + 0.5) * size
        const change = Math.sin(Math.sin(r * 0.23 + c * 0.16) * m)
        const dir = change + range(-0.2, 0.2)
        const len = size * (0.41 + rnd() * 0.22)
        const dx = Math.cos(dir) * len,
          dy = Math.sin(dir) * len
        ctx.globalAlpha = range(0.64, 0.98)
        stroke(
          x - dx,
          y - dy,
          x + dx,
          y + dy,
          size * range(0.03, 0.42),
          rnd() < 0.12 ? ink() : change < -0.43 ? pigment : black,
        )
      }
  } else if (type === 3) {
    ctx.translate(w * 0.5, h * 0.5)
    const r = Math.min(w, h)
    ctx.globalCompositeOperation = 'multiply'
    disc(range(-90, 90), range(-90, 90), r * range(0.22, 0.34), pigment)
    for (let i = 0; i < 12; i++) {
      ctx.rotate(range(-0.4, 1.5))
      const x = range(-0.32, 0.32) * r
      const y = range(-0.35, 0.35) * r
      ctx.globalAlpha = range(0.52, 0.99)
      if (i % 3 === 0) disc(x, y, range(24, r * 0.18), ink(), i > 8 ? 4 : 0)
      else stroke(x, y, range(-0.48, 0.48) * r, y, range(3, i % 2 ? 80 : 6), ink())
    }
    ctx.globalCompositeOperation = 'source-over'
    disc(0, 0, range(15, 44), paper)
  } else if (type === 4) {
    const motion = rnd() * 5,
      gravity = range(0.3, 1.5),
      b = range(0.9, 2.7)
    ctx.fillStyle = black
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 1300; i++) {
      let x = rnd() * w,
        y = rnd() * h
      const color = i % 19 === 0 ? accent : i % 3 === 0 ? soft : paper
      ctx.globalAlpha = range(0.12, 0.75)
      for (let t = 0; t < 65; t++) {
        const a =
          motion + Math.sin(x * gravity * 0.013 + y * 0.004) * b + Math.cos(y * 0.008 - x * 0.004) * 1.8
        const nx = x + Math.cos(a) * 5,
          ny = y + Math.sin(a) * 5
        if (rnd() > 0.12) stroke(x, y, nx, ny, rnd() * 1.3 + 0.3, color)
        x = nx
        y = ny
      }
    }
  } else {
    const x = range(300, 700),
      y = h * range(0.43, 0.68),
      r = Math.min(w, h) * range(0.17, 0.34)
    const centre = y - r * range(0.35, 1.07)
    disc(x, centre, r, black)
    disc(x + range(-0.35, 0.35) * r, centre - r * 0.19, r * 0.73, pigment)
    ctx.fillStyle = paper
    ctx.fillRect(0, y, w, h - y)
    stroke(0, y, w, y, 4, black)
    for (let i = 0; i < 1200; i++) {
      const p = rnd()
      const a = x + range(-r, r) * (0.5 + p * 1.4) + range(-28, 28)
      const v = y + Math.pow(p, 1.2) * (h - y)
      stroke(a, v, a + range(4, 135), v, rnd() * 4.4, ink())
    }
  }
  ctx.restore()
  // Grain is a separate sequence so increasing print size never moves an ink mark.
  const noise = randomSource('grain:' + seed)
  const pixels = ctx.getImageData(0, 0, width, height)
  for (let k = 0; k < pixels.data.length; k += 4) {
    const value = (noise() + noise() - 1) * 30
    for (let j = 0; j < 3; j++) pixels.data[k + j] += value
  }
  return pixels
}
