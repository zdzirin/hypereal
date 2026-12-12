import { type Studio, TAU } from './studio'

/** Two nets of engraved lines cross at different frequencies. */
export function interference({ ctx, w, h, range, pigment, black, accent }: Studio) {
  const freq = range(1.12, 2.7)
  const twist = range(0.62, 1.4)
  const phase = range(-1.2, 1.2)
  const a = range(0.24, 0.38)
  ctx.globalCompositeOperation = 'multiply'
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 178; i++) {
      const t = i / 178
      ctx.strokeStyle = j === 0 ? black : t < 0.84 ? pigment : accent
      ctx.lineWidth = 1.23 + Math.sin(t * Math.PI) * 0.46
      ctx.globalAlpha = 0.72
      ctx.beginPath()
      for (let x = -1; x < w + 3; x += 3) {
        const q = x / w
        const k = q * freq * TAU + phase
        const y =
          h *
          (0.49 +
            0.181 * Math.sin(k * 0.74 + j * 0.6) +
            a * Math.sin(t * 3.33 + k * twist * 0.5 + j * 0.73) * (0.42 + 0.32 * Math.cos(k)) +
            (t - 0.5) * 0.167)
        ctx.lineTo(x, y)
      }
      ctx.stroke()
    }
}

export function geode({ ctx, w, h, paper, soft, black, pigment, accent, range, rnd }: Studio) {
  const r = Math.min(w, h) * 0.489
  ctx.translate(w * 0.5, h * 0.5)
  const shift = range(0, TAU)
  const facets = [2, 3, 5, 8, 17, 26].map((k) => ({
    k,
    p: range(-1, 1),
    drift: range(-2.35, 2.35),
    a: range(0.23, 0.6) / k,
  }))
  const colours = [black, pigment, soft, accent, black, paper, soft, paper, pigment]
  const thickness = range(1.2, 4.4)
  ctx.rotate(shift)
  for (let i = 220; i >= 1; i--) {
    const p = i / 220
    const x0 = (1 - p) * Math.cos(shift * 2) * 0.12 * r,
      y0 = (1 - p) * Math.sin(shift) * 0.18 * r
    ctx.beginPath()
    for (let k = 0; k <= 520; k++) {
      const a = (TAU * k) / 520
      let warp = 0.81
      for (const f of facets) warp += Math.sin(f.k * a + f.p + f.drift * p) * f.a
      const d = p * (1 + rnd() * 0.005) * r * warp
      ctx.lineTo(x0 + Math.cos(a) * d, y0 + Math.sin(a) * d)
    }
    const band = Math.floor(Math.sin(p * 7) * 1.27 + 4 + p * 9 * thickness) % colours.length
    ctx.closePath()
    ctx.globalAlpha = 1
    ctx.fillStyle = colours[band]
    ctx.fill()
    ctx.globalAlpha = range(0.11, 0.69)
    ctx.lineWidth = range(0.38, 2.43)
    ctx.strokeStyle = i % 5 ? paper : black
    ctx.stroke()
  }
}

/** Layered monotypes, each made with a slightly moving block. */
export function counterweight({
  ctx,
  w,
  h,
  black,
  soft,
  pigment,
  accent,
  paper,
  rnd,
  range,
  stroke,
}: Studio) {
  const n = Math.floor(range(3, 6))
  const stoneHeight = (h * 0.85) / n
  const offset = range(-0.1, 0.1) * w
  stroke(w * 0.15, h * 0.921, w * 0.85, h * 0.921, 0.94, black)
  ctx.globalCompositeOperation = 'multiply'
  for (let i = 0; i < n; i++) {
    const radius = range(0.19, 0.41) * w
    ctx.save()
    ctx.translate(w * 0.5 + offset * (i / n - 0.5) + range(-42, 42), h * 0.92 - (i + 0.5) * stoneHeight)
    ctx.rotate(range(-0.13, 0.13))
    const squareness = range(0.38, 0.99)
    const scale = range(0.91, 1.19) * stoneHeight * 0.57
    const phase = range(-1, 1)
    const colour = [black, pigment, soft, black, accent][i]
    ctx.beginPath()
    for (let a = 0; a <= TAU + 0.035; a += 0.024) {
      const signedPower = (k: number) => Math.sign(k) * Math.pow(Math.abs(k), squareness)
      const r = 1 + 0.036 * Math.sin(a * 3 + phase) + 0.013 * rnd()
      ctx.lineTo(radius * r * signedPower(Math.cos(a)), scale * r * signedPower(Math.sin(a)))
    }
    ctx.closePath()
    ctx.globalAlpha = range(0.87, 0.99)
    ctx.fillStyle = colour
    ctx.fill()
    ctx.strokeStyle = black
    ctx.lineWidth = range(0.6, 2.58)
    ctx.stroke()
    ctx.clip()
    ctx.globalCompositeOperation = 'source-over'
    for (let j = 0; j < 1900; j++) {
      const x = range(-radius, radius),
        y = range(-scale, scale)
      ctx.globalAlpha = range(0.05, 0.26)
      stroke(x, y, x + range(1, 49), y + range(-3, 1), range(0.26, 1.61), rnd() < 0.7 ? black : paper)
    }
    ctx.restore()
  }
}
