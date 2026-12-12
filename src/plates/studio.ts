export type Studio = {
  ctx: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D
  w: number
  h: number
  paper: string
  black: string
  pigment: string
  soft: string
  accent: string
  rnd: () => number
  ink: () => string
  range: (a: number, b: number) => number
  disc: (x: number, y: number, r: number, colour: string, outline?: number) => void
  stroke: (x: number, y: number, ex: number, ey: number, t: number, color: string) => void
}
export const TAU = 2 * Math.PI

/** Draw a line with the natural variation of a pen used at different pressures. */
export function drawV(
  { ctx, black }: Studio,
  x: number,
  y: number,
  size: number,
  angle: number,
  k: number,
) {
  const dx = Math.cos(angle) * size
  const dy = Math.sin(angle) * size
  ctx.beginPath()
  ctx.moveTo(x + dx, y + dy)
  ctx.quadraticCurveTo(x + dx * 0.5 + dy * k, y + dy * 0.5 - dx * k, x, y)
  ctx.quadraticCurveTo(x - dx * 0.5 + dy * k, y - dy * 0.5 - dx * k, x - dx, y - dy)
  ctx.lineWidth = Math.max(0.5, size * 0.2)
  ctx.strokeStyle = black
  ctx.stroke()
}
