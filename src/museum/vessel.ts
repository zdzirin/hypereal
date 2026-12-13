import { Vector3 as V } from 'three'
import { Batch } from './atrium-landmark'
import { APOTHEM, INTERVAL, PORTAL, REVEAL, THROAT } from './plan'

export type Detail = 0 | 1 | 2

// A quadrant runs clockwise from the left mitre to the right. Four instances
// close the roof and quay, choosing a solid or pierced elevation per graph edge.
export function vessel(detail: Detail, open: boolean, passage?: Batch) {
  const shell = new Batch()
  let g = shell
  const close = detail === 0,
    far = detail === 2
  const stone = 0,
    basalt = 1,
    bronze = 2,
    lamp = 3,
    recess = 4,
    deck = 5,
    plaque = 6
  const at = (x: number, y: number, r: number) => new V(x, y, -r)
  const panel = (
    x: number,
    X: number,
    y: number,
    Y: number,
    r: number,
    R: number,
    kind: number,
    ao = 1,
    top = ao,
  ) => g.quad(at(x, y, r), at(X, y, r), at(X, Y, R), at(x, Y, R), kind, ao, top)
  const ring = (r: number, y: number, R: number, Y: number, kind: number, ao: number, top = ao) =>
    g.quad(at(-r, y, r), at(r, y, r), at(R, Y, R), at(-R, Y, R), kind, ao, top)
  const box = (x: number, y: number, r: number, w: number, h: number, d: number, kind: number, ao = 1) =>
    g.box(x, y, -r, w, h, d, kind, ao)

  // Submerged footing, salt line and three honed treads. The deck stops
  // outside the gallery so its reflective floor always wins the depth test.
  if (far) {
    ring(9.55, -1, 9.55, -0.02, basalt, 0.28, 0.8)
    ring(9.55, -0.02, 7.45, -0.02, basalt, 1, 0.56)
  } else {
    ring(8.6, -2.4, 8.6, -1, basalt, 0.25)
    for (const [r, y, R, Y] of [
      [9.6, -1, 9.16, -0.425],
      [9.16, -0.425, 8.67, -0.22],
      [8.67, -0.22, 7.46, -0.009],
    ]) {
      ring(r, y, r, Y - 0.035, basalt, 0.5, 0.85)
      ring(r, Y - 0.035, r - 0.035, Y, basalt, 1.23)
      ring(r - 0.035, Y, R, Y, basalt, 1, 0.54)
    }
  }

  // Recessed beds between the projecting ashlar courses and a darker frieze.
  // Each right-hand bevel continues onto the adjoining elevation.
  const half = 7.58
  const mouth = PORTAL + 0.37
  const lift = (r: number, y: number, R: number, Y: number, shade: number, upper = shade) => {
    const c = far ? 0 : 0.1
    if (open) {
      panel(-r + c, -mouth, y, Y, r, R, stone, shade, upper)
      panel(mouth, r - c, y, Y, r, R, stone, shade, upper)
    } else panel(-r + c, r - c, y, Y, r, R, stone, shade, upper)
    if (c)
      g.quad(at(r - c, y, r), at(r, y, r - c), at(R, Y, R - c), at(R - c, Y, R), stone, shade, upper)
  }
  if (far) lift(half, -0.03, half, 6.4, 1, 0.7)
  else if (!close) {
    lift(half, -0.025, half, 2.36, 1)
    lift(half, 2.36, half + 0.084, 2.4, 0.46, 1.1)
    lift(half + 0.084, 2.4, half + 0.084, 3.96, 1)
    lift(half + 0.084, 3.96, half - 0.095, 4, 0.42)
    lift(half - 0.095, 4, half - 0.095, 6.38, 0.72, 0.34)
  } else {
    let r = half
    for (let i = 0; i < 8; i++) {
      const y = i * 0.8
      const R = i < 3 ? half : i < 5 ? half + 0.084 : half - 0.095
      const shade = i < 5 ? 1 : 0.66
      lift(r, y - 0.025, R, y + 0.023, 0.44, shade * 1.12)
      lift(R, y + 0.023, R, y + 0.76, shade, i === 7 ? 0.24 : shade)
      lift(R, y + 0.76, R - 0.022, y + 0.775, shade, 0.52)
      r = R - 0.022
    }
  }
  // Blade, dark bearing, recessed parapet and centered screened lantern.
  if (!far) {
    ring(7.45, 6.35, 7.45, 6.46, bronze, 0.26)
    ring(7.45, 6.46, 8.47, 6.57, stone, 0.23, 0.53)
    ring(8.47, 6.57, 8.47, 6.78, stone, 1.04)
    ring(8.47, 6.78, 7.55, 6.78, stone, 0.98, 0.61)
    ring(7.55, 6.78, 7.55, 7.1, stone, 0.79, 1.06)
    if (close) {
      // Folded scupper with an open lip beyond the drip groove.
      box(-5.83, 6.79, 8.29, 0.27, 0.038, 1.04, bronze, 0.86)
      for (const x of [-5.96, -5.7]) box(x, 6.84, 8.29, 0.022, 0.11, 1.04, bronze, 0.96)
      ring(8.26, 6.535, 8.26, 6.56, bronze, 0.28)
      ring(8.46, 6.57, 8.46, 6.59, bronze, 0.56)
    }
  } else ring(8.47, 6.4, 8.47, 7.1, stone, 0.5, 1.13)
  ring(far ? 8.47 : 7.55, 7.1, 3.58, 7.1, stone, 0.84, 0.46)
  ring(3.58, 7.1, 3.58, 7.93, lamp, 0.26, 0.72)
  if (!far) {
    for (const y of [7.19, 7.44, 7.69, 7.91]) box(0, y, 3.65, 7.46, 0.085, 0.17, bronze, 0.68)
    if (close) for (let i = -7; i <= 7; i++) box(i * 0.49, 7.54, 3.61, 0.035, 0.82, 0.09, bronze, 0.63)
  }
  ring(3.81, 7.93, 3.81, 8.35, stone, 0.76, 1.02)
  g.quad(at(-3.81, 8.35, 3.81), at(3.81, 8.35, 3.81), at(0, 8.35, 0), at(0, 8.35, 0), stone, 1)
  if (!open) return g.build()
  // Furnished pavilions share this exact lining, landing and bridge between
  // the two views. Distant instances keep the entire quadrant in one draw.
  if (passage) g = passage

  // The portal projects to the original sightline plane. Keep the entire
  // inscribed circle clear right up to the inner plaster and picking target.
  // Set the end faces behind the plaster plane to avoid coplanar lintels.
  const inner = APOTHEM + 0.018
  const head = THROAT.height + 0.11
  // Set the full width of the threshold on a projecting landing, with
  // two narrower returns stepping down into the wet course.
  if (!far) {
    for (const [r, y, w] of [
      [10.98, -0.44, 6.68],
      [10.78, -0.22, 6.28],
      [10.55, -0.006, 5.92],
    ]) {
      box(0, y - 0.14, (r + APOTHEM) / 2, w, 0.28, r - APOTHEM, basalt, 0.83)
    }
  }
  for (const sign of [-1, 1]) {
    const cheek = (x: number, r: number, R: number, kind: number, shade: number) =>
      g.quad(
        at(sign * x, 0, r),
        at(sign * x, 0, R),
        at(sign * x, head, R),
        at(sign * x, head, r),
        kind,
        shade,
        shade * 0.62,
      )
    if (far) {
      panel(sign * PORTAL, sign * mouth, 0, head, REVEAL, REVEAL, stone, 0.85)
    } else {
      box(sign * (mouth - 0.13), head / 2, (inner + REVEAL) / 2, 0.26, head, REVEAL - inner, stone, 0.84)
      cheek(THROAT.halfWidth, APOTHEM, REVEAL - 0.12, bronze, 1.05)
      box(sign * (PORTAL + 0.08), head / 2, REVEAL - 0.11, 0.14, head, 0.085, bronze, 1.58)
      box(sign * (PORTAL + 0.021), head / 2, APOTHEM + 0.17, 0.032, head, 0.056, lamp, 0.87)
      if (close) {
        for (const depth of [0.26, 1.31, THROAT.sleeve]) {
          box(sign * (PORTAL + 0.034), head / 2, APOTHEM + depth, 0.027, head, 0.052, bronze, 0.57)
        }
        box(sign * (mouth - 0.035), head / 2, REVEAL + 0.01, 0.055, head, 0.045, stone, 1.04)
      }
    }
    if (far) cheek(mouth, half, REVEAL, stone, 0.66)
  }
  if (far) {
    panel(-mouth, mouth, head, 6.38, REVEAL, REVEAL, stone, 0.85)
    panel(-PORTAL, PORTAL, 0, head, REVEAL - 0.04, REVEAL - 0.04, recess)
  } else {
    box(0, 5.83, (REVEAL + inner) / 2, mouth * 2, 1.1, REVEAL - inner, stone, 0.9)
    box(0, head - 0.055, (APOTHEM + REVEAL) / 2, PORTAL * 2 + 0.22, 0.11, 3.02, bronze, 0.58)
    box(0, 5.81, REVEAL + 0.012, 4.79, 0.65, 0.036, bronze, 0.43)
    const face = REVEAL + 0.04
    g.quad(
      at(2.23, 5.554, face),
      at(-2.23, 5.554, face),
      at(-2.23, 6.066, face),
      at(2.23, 6.066, face),
      plaque,
      1,
      1,
      [0, 0, 1, 0, 1, 1, 0, 1],
    )
    if (close) {
      for (const y of [5.495, 6.125]) box(0, y, REVEAL + 0.037, 4.79, 0.018, 0.022, bronze, 1.55)
      box(0, 5.155, APOTHEM + 0.6, 4.38, 0.03, 0.042, lamp, 0.96)
    }
    panel(-PORTAL - 0.1, PORTAL + 0.1, 0, head, APOTHEM - 0.025, APOTHEM - 0.025, recess)
  }
  // The vertex shader extends the outer end to the rotunda on ceremonial spans.
  const length = INTERVAL / 2 - APOTHEM
  // Omit the hidden end faces where the two half-spans meet.
  const end = INTERVAL / 2
  panel(-1.305, 1.305, -0.01, -0.01, APOTHEM, end, deck, 0.86)
  for (const x of [-1.305, 1.305])
    g.quad(
      at(x, -0.44, APOTHEM),
      at(x, -0.44, end),
      at(x, -0.01, end),
      at(x, -0.01, APOTHEM),
      deck,
      0.56,
      0.89,
    )
  if (!far)
    for (const s of [-1, 1]) {
      box(s * 1.274, 0.012, APOTHEM + length / 2, 0.067, 0.05, length, bronze, 0.8)
      box(s * 1.274, 0.04, APOTHEM + length / 2, 0.026, 0.012, length, lamp, 1.12)
    }
  return shell.build()
}
