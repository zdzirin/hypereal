import { type Studio, TAU } from './studio'

export function loggia({
  ctx,
  w,
  h,
  black,
  pigment,
  paper,
  soft,
  accent,
  range,
  disc,
  stroke,
  rnd,
}: Studio) {
  const floor = range(0.56, 0.71) * h
  const shift = rnd() < 0.5
  if (shift) {
    ctx.translate(w, 0)
    ctx.scale(-1, 1)
  }
  const sky = ctx.createLinearGradient(0, 0, 0, floor)
  sky.addColorStop(0, black)
  sky.addColorStop(1, soft)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, floor)
  disc(range(120, 354), range(0.14, 0.35) * h, range(47, 93), accent)
  const horizon = floor * 0.84
  ctx.fillStyle = black
  ctx.fillRect(0, horizon, w, floor - horizon)
  ctx.fillStyle = soft
  for (let i = 0; i < 130; i++) {
    const y = range(horizon, floor)
    ctx.globalAlpha = range(0.18, 0.68)
    stroke(range(-22, 401), y, range(43, 530), y, range(0.7, 3), paper)
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = accent
  ctx.fillRect(0, floor, w, h - floor)
  const x0 = range(0.368, 0.477) * w
  const top = range(0.039, 0.144) * h
  const radius = Math.min(w * 0.152, (floor - top) * 0.38)
  const vault = (cx: number, y: number, r: number) => {
    ctx.moveTo(cx - r, floor + 1)
    ctx.lineTo(cx - r, y)
    ctx.arc(cx, y, r, Math.PI, TAU)
    ctx.lineTo(cx + r, floor + 1)
    ctx.closePath()
  }
  const cx = x0 + radius * 1.61
  const arc = top + radius * 1.48
  for (let i = 3; i >= 0; i--) {
    ctx.beginPath()
    ctx.rect(x0 - 39 * i, top + 18 * i, w - x0 + 156, floor - top - 18 * i)
    vault(cx - 39 * i, arc + 18 * i, radius)
    ctx.fillStyle = [paper, pigment, black, pigment][i]
    ctx.fill('evenodd')
  }
  ctx.globalAlpha = 0.75
  ctx.fillStyle = black
  ctx.beginPath()
  ctx.moveTo(x0 - 117, floor)
  ctx.lineTo(cx - radius, floor)
  ctx.lineTo(-50, h * 0.94)
  ctx.lineTo(-50, h * 0.81)
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.fillStyle = pigment
  ctx.fillRect(x0 - 117, floor, w, h - floor)
  const steps = Math.floor(range(6, 14))
  const depth = (h - floor) / steps
  let left = x0 - 117
  for (let i = 0; i < steps; i++) {
    const y = floor + i * depth
    left -= range(9, 32)
    ctx.fillStyle = paper
    ctx.fillRect(left, y, w, depth * 0.36)
    ctx.fillStyle = i % 2 ? pigment : black
    ctx.fillRect(left, y + depth * 0.36, w, depth * 0.64)
    ctx.beginPath()
    ctx.moveTo(cx + radius, y)
    ctx.lineTo(w, y)
    ctx.lineTo(w, y + depth)
    ctx.lineTo(cx + radius - depth * 0.74, y + depth)
    ctx.fillStyle = black
    ctx.fill()
  }
  // A small figure gives scale to the otherwise unmeasured building.
  const figureX = range(80, 293),
    figureY = floor + (h - floor) * 0.18
  ctx.fillStyle = black
  disc(figureX, figureY - 23, 3.63, black)
  stroke(figureX, figureY, figureX, figureY - 19, 7.4, black)
  stroke(figureX, figureY, figureX - 66, figureY + 16, 3.2, black)
}

/** A city of courts with narrow streets cut recursively through the plate. */
export function quarter({
  ctx,
  w,
  h,
  rnd,
  range,
  ink,
  paper,
  black,
  pigment,
  accent,
  stroke,
  disc,
}: Studio) {
  const scale = range(0.75, 1.45)
  function divide(x: number, y: number, width: number, height: number, depth: number) {
    if (depth > 14 || Math.max(width, height) < range(46, 79) * scale) {
      const size = range(2.5, 5.8)
      ctx.strokeStyle = rnd() < 0.08 ? pigment : black
      ctx.lineWidth = size
      ctx.strokeRect(x + size * 0.5, y + size * 0.5, width - size, height - size)
      ctx.fillStyle = ink()
      if (rnd() < 0.61)
        ctx.fillRect(x + size, y + size, range(0.27, 0.97) * (width - size * 2), height - size * 2)
      if (rnd() < 0.24) ctx.clearRect(x - 2, y + height * 0.32, size * 1.5, size * 2.6)
      if (Math.min(width, height) > 25 && rnd() < 0.24) {
        ctx.fillStyle = paper
        ctx.fillRect(x + width * 0.25, y + height * 0.28, width * 0.43, height * 0.48)
        disc(x + width * 0.46, y + height * 0.52, range(2, 5), black)
      }
      return
    }
    const cut = range(0.38, 0.62)
    const road = depth < 4 ? range(7.4, 16) : range(2, 5)
    if (width * range(0.73, 1.33) > height) {
      divide(x, y, width * cut - road / 2, height, depth + 1)
      divide(x + width * cut + road / 2, y, width * (1 - cut) - road / 2, height, depth + 1)
    } else {
      divide(x, y, width, height * cut - road / 2, depth + 1)
      divide(x, y + height * cut + road / 2, width, height * (1 - cut) - road / 2, depth + 1)
    }
  }
  ctx.translate(w * 0.5, h * 0.5)
  ctx.rotate(range(-0.66, 0.66))
  ctx.translate(-w * 0.5, -h * 0.5)
  divide(-0.37 * w, -0.45 * h, w * 1.74, h * 1.9, 0)
  ctx.globalCompositeOperation = 'destination-over'
  ctx.fillStyle = paper
  ctx.fillRect(-w, -h, 3 * w, 3 * h)
  ctx.globalCompositeOperation = 'source-over'
  const x = range(327, 647),
    y = h * range(0.36, 0.63),
    radius = range(125, 230)
  disc(x, y, radius + 17, paper, 27)
  disc(x, y, radius + 12, black, 2)
  disc(x, y, radius, pigment)
  for (let i = 0; i < 85; i++) {
    const a = (i * TAU) / 85
    const r = i % 5 ? radius * 0.68 : radius * 0.22
    stroke(
      x + Math.cos(a) * r,
      y + Math.sin(a) * r,
      x + Math.cos(a) * (radius - 7),
      y + Math.sin(a) * (radius - 7),
      range(0.77, 4),
      black,
    )
  }
  disc(x, y, radius * 0.69, paper, 4)
  disc(x, y, radius * 0.286, black)
  disc(x, y, radius * 0.209, accent)
}

/** Flat colour blocks with frayed edges and hand-sewn seams. */
export function selvedge({ ctx, w, h, range, rnd, ink, paper, black, stroke }: Studio) {
  const n = Math.floor(range(4, 11)),
    size = w / n
  const cols = n + 1,
    rows = Math.ceil(h / size) + 1
  function patch(x: number, y: number, s: number, depth: number) {
    if (depth < 2 && rnd() < (depth === 0 ? 0.35 : 0.125)) {
      for (let i = 0; i < 4; i++) patch(x + ((i % 2) * s) / 2, y + ((i >> 1) * s) / 2, s / 2, depth + 1)
      return
    }
    ctx.save()
    ctx.translate(x + s * 0.5, y + s * 0.5)
    ctx.rotate((Math.floor(rnd() * 4) * Math.PI) / 2)
    ctx.translate(-s * 0.5, -s * 0.5)
    ctx.fillStyle = rnd() < 0.2 ? paper : ink()
    ctx.fillRect(0, 0, s, s)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(s, 0)
    if (rnd() < 0.31) ctx.arc(0, 0, s, 0, Math.PI / 2)
    else ctx.lineTo(0, s)
    ctx.closePath()
    ctx.fillStyle = rnd() < 0.32 ? paper : ink()
    ctx.fill()
    ctx.globalAlpha = range(0.18, 0.53)
    ctx.setLineDash([4, 5])
    stroke(0, s - 4, s, 0, 1.6, paper)
    ctx.setLineDash([])
    ctx.globalAlpha = 0.27
    for (let j = 0; j < s; j += 5) {
      stroke(j, 0, j + range(-2, 2), s, 0.79, black)
      stroke(0, j, s, j + range(-3, 3), 0.78, paper)
    }
    stroke(s, 0, s, s, 3.4, black)
    stroke(0, 0, 0, s, 1.41, paper)
    ctx.restore()
  }
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) patch(x * size - size * 0.23, y * size - size * 0.17, size, 0)
}
