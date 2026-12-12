/**
 * The picture index is a single shelf of 2^256 consecutive rooms. Its leading
 * bit is a sentinel, followed by the pattern read across, then down. Leading
 * empty rows survive the round trip through an ordinary decimal room number.
 */
export const SIDE = 16
const base = 1n << BigInt(SIDE * SIDE)

export const stitch = (position: number) => 1n << BigInt(SIDE * SIDE - 1 - position)

export function pictureRoom(pattern: bigint) {
  if (pattern < 0n || pattern >= base) throw new RangeError('Invalid pattern')
  return 'r' + (base + pattern)
}

export function patternOf(id?: string | null) {
  if (!id || !/^r[12]\d{77}$/.test(id)) return
  const pattern = BigInt(id.slice(1)) - base
  if (pattern < 0n || pattern >= base) return
  return pattern
}

export function trace(pattern: bigint, start: number, end: number, mark: boolean) {
  const x = start % SIDE
  const y = Math.floor(start / SIDE)
  const dx = (end % SIDE) - x
  const dy = Math.floor(end / SIDE) - y
  // A quick diagonal finger stroke may skip several events.
  const count = Math.max(Math.abs(dx), Math.abs(dy), 1)
  for (let i = 0; i <= count; i++) {
    const bit = stitch(Math.round(y + (dy * i) / count) * SIDE + Math.round(x + (dx * i) / count))
    pattern = mark ? pattern | bit : pattern & ~bit
  }
  return pattern
}
