import { useRef, useState, type PointerEvent, type KeyboardEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Eraser, Shuffle, Undo2 } from 'lucide-react'
import { SIDE, stitch, patternOf, pictureRoom, trace } from '../../shared/picture'
import { LongArrow } from '../ui/Chrome'
import './picture.css'

// A swallow, a moon reflected in water and a view through the gallery doors.
// Stored as rows of sixteen stitches, from the upper left corner.
const samples = [
  [
    0, 0x0010, 0x0030, 0x0070, 0x40e0, 0x71e0, 0x3bc0, 0x1fc8, 0x0ff8, 0x03e0, 0x0780, 0x0d80, 0x1900,
    0x2100, 0x4000, 0,
  ],
  [
    0, 0x00e0, 0x0380, 0x0700, 0x0700, 0x0704, 0x03fc, 0x01f8, 0, 0x7ffe, 0x03e0, 0x0fb0, 0x01c0, 0x0780,
    0x0080, 0,
  ],
  [
    0, 0x07e0, 0x1818, 0x2004, 0x47e2, 0x4812, 0x9009, 0x93c9, 0x9429, 0x9429, 0x9429, 0x9009, 0x4812,
    0x4182, 0x03c0, 0x07e0,
  ],
].map((rows) => rows.reduce((bits, row) => (bits << 16n) | BigInt(row), 0n))

const indices = Array.from({ length: SIDE }, (_, i) => i)
type Gesture = { pointer: number; last: number; mark: boolean; bits: bigint }

function cellAt(event: PointerEvent<HTMLDivElement>) {
  const r = event.currentTarget.getBoundingClientRect()
  const x = Math.floor((SIDE * (event.clientX - r.left)) / r.width)
  const y = Math.floor((SIDE * (event.clientY - r.top)) / r.height)
  if (x < 0 || y < 0 || x >= SIDE || y >= SIDE) return -1
  return y * SIDE + x
}

export function Picture() {
  const [params, setParams] = useSearchParams()
  const first = patternOf(params.get('room')) ?? 0n
  const [pattern, setPattern] = useState(first)
  const [history, setHistory] = useState<bigint[]>([])
  const [cursor, setCursor] = useState(0)
  const sample = useRef(0)
  const gesture = useRef<Gesture>(undefined)
  const address = pictureRoom(pattern)

  function remember(next: bigint, undo = false) {
    if (first === next) return
    setHistory((values) => (undo ? values.slice(0, -1) : [...values.slice(-63), first]))
    setPattern(next)
    setParams({ room: pictureRoom(next) }, { replace: true })
  }

  function begin(event: PointerEvent<HTMLDivElement>) {
    if (gesture.current || event.button !== 0) return
    const last = cellAt(event)
    if (last === -1) return
    event.preventDefault()
    event.currentTarget.setPointerCapture(event.pointerId)
    const bits = pattern ^ stitch(last)
    gesture.current = { pointer: event.pointerId, last, mark: (bits & stitch(last)) !== 0n, bits }
    setCursor(last)
    setPattern(bits)
  }
  function move(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current
    if (!active || event.pointerId !== active.pointer) return
    const pos = cellAt(event)
    if (pos === active.last) return
    if (pos !== -1) {
      active.bits = trace(active.bits, active.last === -1 ? pos : active.last, pos, active.mark)
      setPattern(active.bits)
      setCursor(pos)
    }
    active.last = pos
  }
  function finish(event: PointerEvent<HTMLDivElement>) {
    const active = gesture.current
    if (!active || active.pointer !== event.pointerId) return
    if (event.type === 'pointerup') move(event)
    gesture.current = undefined
    remember(active.bits)
  }

  function keyboard(event: KeyboardEvent<HTMLDivElement>) {
    const arrows: Record<string, number> = {
      ArrowUp: -SIDE,
      ArrowDown: SIDE,
      ArrowLeft: -1,
      ArrowRight: 1,
    }
    const step = arrows[event.key]
    if (!step) return
    event.preventDefault()
    const pos = cursor + step
    if (pos < 0 || pos >= SIDE * SIDE) return
    setCursor(pos)
    event.currentTarget.querySelectorAll('button')[pos].focus({ preventScroll: true })
  }

  return (
    <main className="picture-index">
      <section className="picture-intro">
        <Link to="/rooms" className="text-link">
          <LongArrow back /> Find a room
        </Link>
        <h1>
          The picture <em>index</em>
        </h1>
        <p>
          Every possible pattern on this grid hangs somewhere in the museum. Draw one to find it. Trace
          over a mark to erase it.
        </p>
      </section>
      <section className="loom" aria-label="Drawing table">
        <div className="stretcher">
          <div
            role="grid"
            aria-label="Draw with gold thread"
            aria-multiselectable="true"
            className="warp"
            onPointerDown={begin}
            onPointerMove={move}
            onPointerUp={finish}
            onLostPointerCapture={finish}
            onPointerCancel={finish}
            onKeyDown={keyboard}
            onContextMenu={(e) => e.preventDefault()}
          >
            {indices.map((row) => (
              <div role="row" key={row}>
                {indices.map((column) => {
                  const i = row * SIDE + column
                  const selected = (pattern & stitch(i)) !== 0n
                  return (
                    <button
                      key={i}
                      tabIndex={cursor === i ? 0 : -1}
                      role="gridcell"
                      aria-selected={selected}
                      aria-label={'Row ' + (row + 1) + ', column ' + (column + 1)}
                      onFocus={() => setCursor(i)}
                      onClick={(e) => {
                        if (!e.detail) remember(pattern ^ stitch(i))
                      }}
                    />
                  )
                })}
              </div>
            ))}
          </div>
        </div>
        <div className="weave-controls">
          <button
            className="text-link"
            onClick={() => remember(samples[sample.current++ % samples.length])}
          >
            <Shuffle size={16} /> Try a pattern
          </button>
          <button
            className="text-link"
            disabled={!history.length}
            onClick={() => remember(history.at(-1)!, true)}
          >
            <Undo2 size={17} /> Undo
          </button>
          <button className="text-link" disabled={!pattern} onClick={() => remember(0n)}>
            <Eraser size={16} /> Clear
          </button>
        </div>
      </section>
      <section className="picture-locate">
        <Link className="button primary" to={'/museum/' + address} state={{ face: 0 }}>
          Find this work <LongArrow />
        </Link>
        <div className="address-slip">
          <span className="eyebrow">Room Nº</span>
          <output aria-live="off" aria-label="Room number">
            {address.slice(1)}
          </output>
        </div>
      </section>
    </main>
  )
}
