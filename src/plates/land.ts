import { drawV, type Studio, TAU } from './studio'

function skyline(w: number, h: number, base: number, amplitude: number, range: Studio['range']) {
  const profile = new Float32Array(w + 1)
  profile[0] = (base + range(-0.05, 0.05)) * h
  profile[w] = (base + range(-0.05, 0.05)) * h
  function ridge(a: number, b: number, size: number) {
    if (b - a < 2) return
    const c = (a + b) >> 1
    profile[c] = (profile[a] + profile[b]) * 0.5 + range(-size, size)
    ridge(a, c, size * 0.62)
    ridge(c, b, size * 0.62)
  }
  ridge(0, w, amplitude * h)
  return profile
}

/** Stippled valley with colour leaking from the sky into the ridges. */
export function afterlight(s: Studio) {
  const { ctx, w, h, range, rnd, black, paper, pigment, soft, accent, disc } = s
  const disk = range(0.077, 0.185) * Math.min(w, h)
  const sunX = range(0.2, 0.8) * w,
    sunY = range(0.17, 0.39) * h
  const mist = ctx.createLinearGradient(0, 0, 0, h * 0.56)
  mist.addColorStop(0, soft)
  mist.addColorStop(0.6, paper)
  mist.addColorStop(1, accent)
  ctx.fillStyle = mist
  ctx.fillRect(0, 0, w, h)
  disc(sunX, sunY, disk, paper)
  disc(sunX, sunY, disk * 0.95, accent)
  const layers = Array.from({ length: 8 }, (_, i) => skyline(w, h, 0.345 + i * 0.082, 0.108, range))
  for (let i = 0; i < layers.length; i++) {
    const row = layers[i]
    const color = [soft, pigment, paper, soft, black, pigment, soft, black][i]
    ctx.globalAlpha = 0.57
    ctx.beginPath()
    ctx.moveTo(0, h)
    for (let x = 0; x <= w; x += 2) ctx.lineTo(x, row[x])
    ctx.lineTo(w, h)
    ctx.fillStyle = color
    ctx.fill()
    ctx.globalAlpha = 0.44
    for (let x = 0; x < w; x += range(1.3, 3.8)) {
      const y = row[Math.floor(x)]
      s.stroke(x, y, x - 18, h, 1.1, color)
    }
  }
  for (let i = 0; i < 71000; i++) {
    const x = rnd() * w,
      y = rnd() * h
    const col = Math.floor(x)
    let k = 0
    while (k < layers.length && y > layers[k][col]) k++
    const color = [paper, soft, pigment, paper, soft, black, pigment, soft, black][k]
    const alt = [accent, paper, accent, soft, pigment, soft, accent, black, pigment][k]
    const daylight = y < sunY + disk && Math.hypot(x - sunX, y - sunY) < disk
    ctx.globalAlpha = range(0.16, 0.89)
    disc(x, y, range(0.54, k ? 3.42 : 2.61), daylight ? paper : rnd() < 0.29 ? alt : color)
  }
}

/** A flock gathers over a lake. Stroke density describes a twisting, travelling volume. */
export function assembly(s: Studio) {
  const { ctx, w, h, range, rnd, black, paper, soft, pigment, accent, stroke, disc } = s
  const horizon = 0.79 * h
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, soft)
  sky.addColorStop(0.36, paper)
  sky.addColorStop(0.83, accent)
  sky.addColorStop(1, paper)
  ctx.fillStyle = sky
  ctx.globalAlpha = 0.54
  ctx.fillRect(0, 0, w, h)
  ctx.globalAlpha = 0.88
  const sun = range(0.22, 0.76) * w
  disc(sun, horizon * 0.8, Math.min(w, h) * range(0.06, 0.17), pigment)
  for (let i = 0; i < 3; i++) {
    ctx.globalAlpha = 0.24 + i * 0.16
    const profile = skyline(w, h, 0.674 + i * 0.036, 0.074, range)
    for (let x = 0; x < w; x += 1.45)
      stroke(x, profile[Math.floor(x)], x, horizon, 1.58, i === 0 ? soft : black)
  }
  for (let i = 0; i < 1700; i++) {
    const x = rnd() * w,
      k = rnd(),
      y = horizon + (h - horizon) * k
    ctx.globalAlpha = range(0.1, 0.81) * (1 - k)
    stroke(
      x,
      y,
      x + range(8, 102),
      y,
      range(0.5, 3),
      Math.abs(x - sun) < 89 && rnd() < 0.67 ? accent : i % 3 ? black : soft,
    )
  }
  const phase = rnd() * TAU
  const bend = range(0.8, 1.43)
  const width = range(0.07, 0.164) * h
  for (let i = 0; i < 3700; i++) {
    const k = (rnd() + rnd() + rnd()) / 3
    const x = w * (k * 1.73 - 0.365)
    const wave = Math.sin(k * TAU * bend + phase)
    const dy = Math.cos(k * TAU * bend + phase)
    const y =
      h * 0.356 +
      wave * h * 0.126 +
      width * (rnd() + rnd() + rnd() - 1.5) * (0.21 + Math.abs(Math.cos(k * TAU)) * 0.9)
    const size = range(0.98, 5.9) * (i < 3680 ? 1 : 2.2)
    ctx.globalAlpha = range(0.4, 0.99)
    drawV(s, x, y, size, dy * 0.53 + range(-0.6, 0.6), range(0.16, 0.94))
  }
}

/** A channel changes its course repeatedly. Old banks become lines on a chart. */
export function alluvium({
  ctx,
  w,
  h,
  range,
  rnd,
  pigment,
  black,
  soft,
  accent,
  paper,
  stroke,
  disc,
}: Studio) {
  const phase = rnd() * TAU,
    drift = range(0.74, 1.4),
    fall = range(-0.14, 0.14)
  const bed = (y: number) => {
    const t = y / h
    return (
      w *
      (0.47 +
        fall * t +
        Math.sin(t * TAU * drift + phase) * 0.193 +
        Math.sin(t * 14.77 + phase * 0.5) * 0.082 +
        Math.sin(t * 33) * 0.026)
    )
  }
  ctx.globalAlpha = 0.21
  for (let j = 0; j < 11; j++) {
    stroke(0, (h * j) / 10, w, (h * j) / 10, 0.83, black)
    stroke((w * j) / 10, 0, (w * j) / 10, h, 0.83, black)
  }
  for (let i = 0; i < 34; i++) {
    const x = range(-40, w + 40),
      y = range(-20, h + 20)
    const steep = range(-1, 1)
    const radius = range(20, 235)
    const n = radius * range(2, 9)
    for (let j = 0; j < n; j++) {
      const r = Math.sqrt(rnd()) * radius,
        a = rnd() * TAU
      const px = x + r * Math.cos(a),
        py = y + r * Math.sin(a) * 0.62 + (px - x) * steep
      ctx.globalAlpha = range(0.16, 0.66)
      if (i % 4 === 1) stroke(px, py, px + range(-5, 4), py + range(6, 16), 0.94, soft)
      else disc(px, py, range(1, 4), i % 3 ? soft : black, 0.91)
    }
  }
  for (let i = 0; i < 25; i++) {
    ctx.globalAlpha = range(0.21, 0.56)
    const x = range(0, w),
      y = range(0, h),
      angle = range(-1, 1)
    stroke(x, y, bed(y), y + angle * 86, 1.24, black)
  }
  const depth = range(27, 54)
  for (let i = 40; i >= 0; i--) {
    const bank = i - 10
    ctx.beginPath()
    for (let y = 0; y <= h + 3; y += 1) {
      const x = bed(y)
      ctx.lineTo(x + bank * 6 + bank * 2.1 * Math.sin(y * 0.016) + range(-1, 1.8), y)
    }
    ctx.globalAlpha = 0.21
    ctx.strokeStyle = i % 2 ? soft : black
    ctx.lineWidth = range(0.5, 1.5)
    ctx.stroke()
  }
  for (let y = 0; y < h + 2; y += 0.92) {
    const x = bed(y)
    const a = depth * (1 + 0.44 * Math.sin(y * 0.011)) + range(0, 3.6)
    const b = depth * (0.85 + 0.22 * Math.sin(y * 0.031)) + range(1.3, 3.6)
    ctx.globalAlpha = 0.84
    stroke(x - a - 5, y, x + b + 5, y, 2, black)
    stroke(x - a - 2, y, x + b + 2, y, 2, paper)
    stroke(x - a, y, x + b, y, 1.6, pigment)
    ctx.globalAlpha = range(0.08, 0.58)
    const u = range(x - a, x + b)
    stroke(u, y, u + range(1, 17), y, 0.84, paper)
  }
  for (let i = 1; i < 6; i++) {
    const y = (h * (i + range(-0.39, 0.39))) / 6
    const x = bed(y)
    ctx.globalAlpha = 0.89
    stroke(x - 94, y, x + 96, y - 18, 8, black)
    stroke(x - 92, y, x + 94, y - 18, 4, paper)
    disc(x - 112, y + 2, 11, accent)
    disc(x - 112, y + 2, 14, black, 1.5)
    for (let k = 0; k < 38; k++) {
      ctx.fillStyle = k % 3 ? black : pigment
      ctx.fillRect(x + range(91, 146), y + range(-63, 34), range(2, 11), range(4, 15))
    }
  }
}
