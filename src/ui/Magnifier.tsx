import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { Minus, Plus, Scan, X } from 'lucide-react'
import type { Work } from '../../shared/museum'
import { useImage } from '../images'

type Point = { x: number; y: number }
type Transform = Point & { k: number }
const start = { x: 0, y: 0, k: 1 }
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const middle = (a: Point, b: Point) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 })

export function Magnifier({ work, close }: { work: Work; close: () => void }) {
  const src = useImage(work, 'full')
  const viewport = useRef<HTMLDivElement>(null)
  const pointers = useRef(new Map<number, Point>())
  const tap = useRef<{ time: number; pos: Point } | undefined>(undefined)
  const down = useRef<Point | undefined>(undefined)
  const [pose, change] = useState<Transform>(start)
  const move = useCallback(
    (update: (current: Transform) => Transform) => {
      const box = viewport.current
      if (!box) return
      const w = box.clientWidth,
        h = box.clientHeight
      change((current) => {
        const { x, y, k } = update(current)
        const right = Math.max(0, (Math.min(w, h * work.ratio) * k - w) / 2)
        const bottom = Math.max(0, (Math.min(h, w / work.ratio) * k - h) / 2)
        return { k, x: Math.max(-right, Math.min(x, right)), y: Math.max(-bottom, Math.min(y, bottom)) }
      })
    },
    [work.ratio],
  )
  // Keep the same point of the painting under the fingers during a pinch.
  const zoom = useCallback(
    (factor: number, from: Point = { x: 0, y: 0 }, to = from) => {
      move((p) => {
        const k = Math.max(1, Math.min(6, p.k * factor))
        return { x: to.x + ((p.x - from.x) * k) / p.k, y: to.y + ((p.y - from.y) * k) / p.k, k }
      })
    },
    [move],
  )
  const point = useCallback((e: { clientX: number; clientY: number }) => {
    const rect = viewport.current!.getBoundingClientRect()
    return { x: e.clientX - rect.left - rect.width / 2, y: e.clientY - rect.top - rect.height / 2 }
  }, [])
  useEffect(() => {
    const container = viewport.current!
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      zoom(Math.exp(-e.deltaY * 0.0025), point(e))
    }
    const onKey = (e: KeyboardEvent) => {
      if (['=', '+', '-', '0', 'ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()
        if (e.key === '0') change(start)
        else if (e.key.startsWith('Arrow'))
          move((p) => ({
            ...p,
            x: p.x + (e.key === 'ArrowLeft' ? 54 : e.key === 'ArrowRight' ? -54 : 0),
            y: p.y + (e.key === 'ArrowUp' ? 54 : e.key === 'ArrowDown' ? -54 : 0),
          }))
        else zoom(e.key === '-' ? 1 / 1.5 : 1.5)
      }
    }
    container.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKey)
    const observer = new ResizeObserver(() => move((p) => p))
    observer.observe(container)
    return () => {
      container.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKey)
      observer.disconnect()
    }
  }, [zoom, point, move])
  function onMove(e: PointerEvent<HTMLDivElement>) {
    const touches = pointers.current
    const last = touches.get(e.pointerId)
    if (!last) return
    const pos = point(e)
    touches.delete(e.pointerId)
    const other = touches.values().next().value
    touches.set(e.pointerId, pos)
    if (other)
      zoom(
        distance(other, pos) / Math.max(1, distance(other, last)),
        middle(last, other),
        middle(pos, other),
      )
    else zoom(1, last, pos)
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    const pos = point(e)
    pointers.current.delete(e.pointerId)
    if (down.current && distance(down.current, pos) < 6) {
      if (
        e.pointerType !== 'touch' ||
        (tap.current && e.timeStamp - tap.current.time < 330 && distance(tap.current.pos, pos) < 50)
      ) {
        zoom(pose.k > 1 ? 1 / pose.k : 2.5, pos)
        tap.current = undefined
      } else tap.current = { time: e.timeStamp, pos }
    }
    down.current = undefined
  }
  return (
    <div className="magnifier">
      <div
        ref={viewport}
        className="zoom-viewport"
        style={{ cursor: pose.k > 1 ? 'grab' : 'zoom-in' }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          const pos = point(e)
          pointers.current.set(e.pointerId, pos)
          down.current = pointers.current.size === 1 ? pos : undefined
        }}
        onPointerMove={onMove}
        onPointerUp={up}
        onPointerCancel={(e) => {
          pointers.current.delete(e.pointerId)
          down.current = undefined
        }}
      >
        <img
          alt={work.alt}
          src={src}
          draggable={false}
          style={{ transform: `translate3d(${pose.x}px,${pose.y}px,0) scale(${pose.k})` }}
        />
      </div>
      <button autoFocus className="icon-button zoom-close" aria-label="Close zoom" onClick={close}>
        <X />
      </button>
      <div className="zoom-bar">
        <button
          className="icon-button"
          disabled={pose.k <= 1}
          onClick={() => zoom(1 / 1.5)}
          aria-label="Zoom out"
        >
          <Minus />
        </button>
        <output>{Math.round(pose.k * 100)}%</output>
        <button
          className="icon-button"
          disabled={pose.k >= 6}
          onClick={() => zoom(1.5)}
          aria-label="Zoom in"
        >
          <Plus />
        </button>
        <button className="icon-button" onClick={() => change(start)} aria-label="Reset zoom">
          <Scan />
        </button>
      </div>
    </div>
  )
}
