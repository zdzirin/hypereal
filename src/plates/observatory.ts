import { type Studio, TAU } from './studio'

/** A star atlas. A winding band of faint stars joins the constellations. */
export function ephemeris({
  ctx,
  w,
  h,
  rnd,
  range,
  paper,
  black,
  soft,
  accent,
  pigment,
  disc,
  stroke,
}: Studio) {
  const l = Math.min(w, h)
  const ox = range(0.18, 0.76) * w,
    oy = range(0.29, 0.71) * h
  const sky = ctx.createRadialGradient(ox, oy, 7, w / 2, h / 2, 0.85 * Math.max(w, h))
  sky.addColorStop(0, soft)
  sky.addColorStop(0.49, black)
  sky.addColorStop(1, '#0b1424')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#061628'
  ctx.globalAlpha = 0.47
  ctx.fillRect(0, 0, w, h)
  const drift = range(0.12, 1.2)
  for (let i = 0; i < 19500; i++) {
    const x = rnd() * w
    const y =
      i % 4 === 0
        ? rnd() * h
        : oy +
          (x - ox) * drift +
          h * 0.103 * Math.sin(x * 0.007) +
          (rnd() + rnd() + rnd() - 1.5) * l * 0.28
    ctx.globalAlpha = range(0.09, 0.82)
    disc(x, y, 0.24 + Math.pow(rnd(), 4) * 1.29, i % 5 ? paper : '#fdecbd')
  }
  ctx.translate(ox, oy)
  ctx.rotate(range(-1.1, 0.9))
  ctx.globalAlpha = 0.42
  for (let i = 1; i <= 23; i++) {
    const r = (i * 0.054 + 0.02) * l
    disc(0, 0, r, '#e7c186', i % 4 === 0 ? 1.4 : 0.5)
    if (i % 4) continue
    for (let j = 0; j < 360; j++) {
      const a = (j * TAU) / 360,
        dx = Math.cos(a),
        dy = Math.sin(a)
      const line = j % 10 === 0 ? 14 : j % 5 === 0 ? 8 : 4
      stroke(dx * r, dy * r, dx * (r + line), dy * (r + line), 0.8, paper)
    }
  }
  ctx.globalAlpha = 0.23
  for (let i = 0; i < 36; i++) {
    const a = (i * TAU) / 36
    stroke(0, 0, 2200 * Math.cos(a), 2200 * Math.sin(a), 0.72, paper)
  }
  ctx.globalAlpha = 0.86
  for (let i = 0; i < 8; i++) {
    let x = range(-0.43, 0.43) * l,
      y = range(-0.4, 0.4) * l
    for (let j = 0; j < 8; j++) {
      const u = x + range(-94, 94),
        v = y + range(-91, 91)
      stroke(x, y, u, v, 0.81, '#f6daa8')
      const r = j % 4 === 0 ? range(3.2, 9.3) : range(0.98, 4.1)
      if (r > 6) disc(u, v, r * 1.88, accent, 1.25)
      disc(u, v, r, j % 4 ? paper : '#ffcc76')
      x = u
      y = v
    }
  }
  // A moon and a smaller companion. Colour is printed through the white rim.
  const radius = range(0.099, 0.192) * l
  disc(0, 0, radius, black)
  disc(0, 0, radius, paper, 2.5)
  disc(0, 0, radius - 3, pigment)
  disc(radius * 0.26, -radius * 0.17, radius * 0.84, '#101726')
  ctx.globalAlpha = 0.35
  for (let i = 0; i < 1900; i++) {
    const angle = rnd() * TAU,
      distance = Math.sqrt(rnd()) * (radius - 2)
    disc(
      Math.sin(angle) * distance,
      Math.cos(angle) * distance,
      range(0.38, 2),
      rnd() < 0.88 ? black : paper,
    )
  }
  ctx.globalAlpha = 0.92
  disc(radius * 1.48, radius * 0.55, range(8, 21), '#fae3a0')
}

/** A deep blue contact print of several small branches. */
export function undergrowth({ ctx, w, h, range, paper, soft, disc, stroke }: Studio) {
  const blue = ctx.createRadialGradient(w * 0.62, h * 0.47, 0, w * 0.5, h * 0.48, h * 0.96)
  blue.addColorStop(0, '#2e648a')
  blue.addColorStop(0.5, '#0c3468')
  blue.addColorStop(1, '#07192f')
  ctx.fillStyle = blue
  ctx.fillRect(0, 0, w, h)
  for (let i = 0; i < 7200; i++) {
    ctx.globalAlpha = range(0.01, 0.16)
    disc(range(0, w), range(0, h), range(0.22, 2.3), i % 6 ? paper : soft)
  }
  function blade(x: number, y: number, u: number, v: number, width: number, opacity: number) {
    const dx = u - x,
      dy = v - y
    const f = width / Math.hypot(dx, dy)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.bezierCurveTo(
      x + dx * 0.14 - dy * f,
      y + dy * 0.14 + dx * f,
      x + dx * 0.71 - dy * f * 0.72,
      y + dy * 0.71 + dx * f * 0.72,
      u,
      v,
    )
    ctx.bezierCurveTo(
      x + dx * 0.64 + dy * f * 0.79,
      y + dy * 0.64 - dx * f * 0.79,
      x + dx * 0.27 + dy * f,
      y + dy * 0.27 - dx * f,
      x,
      y,
    )
    ctx.globalAlpha = opacity
    ctx.fillStyle = paper
    ctx.fill()
    ctx.globalAlpha = 0.24
    stroke(x, y, u, v, 0.84, '#124976')
    for (let i = 0; i < 7; i++) {
      const q = (i + 1) * 0.1
      const a = x + dx * q,
        b = y + dy * q
      const t = 0.51 * f * Math.sin(Math.PI * q)
      stroke(a, b, a + dx * 0.15 + dy * t, b + dy * 0.15 - dx * t, 0.57, '#1b477a')
      stroke(a, b, a + dx * 0.13 - dy * t, b + dy * 0.13 + dx * t, 0.63, '#1b477a')
    }
  }
  const count = Math.floor(range(5, 12))
  const origin = range(0.22, 0.86) * w
  for (let j = 0; j < count; j++) {
    const depth = (j + 1) / count
    const x0 = origin + range(-70, 70),
      y0 = h * 1.13
    const x1 = (0.08 + ((j * 1.62) % 1) * 0.89) * w,
      y1 = h * range(0.02, 0.48)
    const bow = range(-172, 172)
    const n = Math.floor(range(28, 52))
    let px = x0,
      py = y0
    const opacity = 0.12 + 0.78 * depth
    for (let i = 1; i <= n; i++) {
      const f = i / n
      const x = x0 + (x1 - x0) * f + bow * Math.sin(f * 3.14)
      const y = y0 + (y1 - y0) * f
      ctx.globalAlpha = opacity
      stroke(px, py, x, y, (1.13 - f) * 4.7, paper)
      const angle = Math.atan2(y - py, x - px)
      for (const side of [-1, 1]) {
        const reach = (32 + Math.sin(f * 3.14) * 96) * range(0.55, 1.08)
        const a = angle + side * (1.35 - 0.69 * f + range(-0.15, 0.16))
        const endX = x + Math.cos(a) * reach,
          endY = y + Math.sin(a) * reach
        blade(x, y, endX, endY, reach * range(0.066, 0.15), opacity * range(0.73, 1))
      }
      px = x
      py = y
    }
  }
}

/** An engraved logarithmic spiral, subdivided by curved septa. */
export function chamber({ ctx, w, h, black, pigment, paper, accent, range, disc, stroke, rnd }: Studio) {
  const radius = Math.min(w, h) * 0.436
  const spiral = range(0.13, 0.22)
  const spin = range(-0.7, 0.42)
  const count = Math.floor(range(38, 57))
  ctx.translate(w * 0.5, h * 0.5)
  for (let i = 0; i < 3; i++) disc(0, 0, radius * (1.03 + 0.018 * i), black, i === 2 ? 1.33 : 0.52)
  for (let j = 0; j < 144; j++) {
    const a = (j * TAU) / 144,
      u = Math.cos(a),
      v = Math.sin(a)
    stroke(
      u * radius * 1.066,
      v * radius * 1.066,
      u * radius * (j % 6 ? 1.078 : 1.1),
      v * radius * (j % 6 ? 1.078 : 1.1),
      0.66,
      black,
    )
  }
  ctx.rotate(spin)
  const chamber = (q: number) => {
    const angle = -q * TAU
    const r = radius * Math.exp(angle * spiral)
    return [r * Math.cos(angle), r * Math.sin(angle)]
  }
  const steps = count * 5
  for (let j = steps - 1; j >= 0; j--) {
    const q = j / count
    const [x, y] = chamber(q)
    const [a, b] = chamber(q + 1)
    const [u, v] = chamber(q + 1 / count)
    const [s, t] = chamber(q + 1 + 1 / count)
    const light = 0.06 + 0.76 * (1 - j / steps)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(u, v)
    ctx.lineTo(s, t)
    ctx.lineTo(a, b)
    ctx.closePath()
    ctx.globalAlpha = light
    ctx.fillStyle = j % 7 ? paper : accent
    ctx.fill()
    const edge = Math.hypot(x - a, y - b)
    const hatches = Math.max(6, Math.floor(edge * 0.137))
    for (let i = 0; i < hatches; i++) {
      const k = i / hatches
      const X = x * (1 - k) + u * k,
        Y = y * (1 - k) + v * k
      const A = a * (1 - k) + s * k,
        B = b * (1 - k) + t * k
      const bend = range(0.145, 0.215)
      ctx.globalAlpha = i === 0 ? 1 : range(0.3, 0.84) * Math.pow(1 - k, 0.8)
      ctx.strokeStyle = j % 8 < 3 ? pigment : black
      ctx.lineWidth = i === 0 ? 1.75 : 0.92
      ctx.beginPath()
      ctx.moveTo(X, Y)
      ctx.bezierCurveTo(
        X * 0.75 + A * 0.25 - (Y - B) * bend,
        Y * 0.75 + B * 0.25 + (X - A) * bend,
        A * 0.68 + X * 0.32 + (Y - B) * 0.04,
        B * 0.68 + Y * 0.32 - (X - A) * 0.04,
        A,
        B,
      )
      ctx.stroke()
      ctx.globalAlpha = 0.4
      if (rnd() < 0.35) disc(X, Y, range(0.4, 2), black)
    }
    ctx.globalAlpha = 1
    stroke(x, y, u, v, 2, black)
  }
  disc(0, 0, 9, pigment)
  disc(0, 0, 3, paper)
}
