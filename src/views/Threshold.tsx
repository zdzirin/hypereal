import { useEffect, useRef, useState, type MouseEvent, type PointerEvent, type RefObject } from 'react'
import type { Approach } from '../museum/approach'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { useMuseum, type Theme } from '../state'
import { Art } from '../ui/Art'
import { LongArrow } from '../ui/Chrome'
import { Flight } from './Flight'
import { walkOrder } from '../../shared/rooms'
import './threshold.css'

function Compass() {
  return (
    <svg viewBox="0 0 56 56" width="50" height="50" fill="none" stroke="currentColor" aria-hidden="true">
      <circle cx="28" cy="28" r="23" opacity=".45" />
      {Array.from({ length: 32 }, (_, i) => (
        <path
          key={i}
          transform={`rotate(${i * 11.25} 28 28)`}
          d={i % 8 === 0 ? 'M28 0v8' : i % 4 === 0 ? 'M28 5v4' : 'M28 5v2'}
          strokeWidth=".8"
        />
      ))}
      <g className="needle" transform="rotate(30 28 28)">
        <path d="m28 10 4 18-4 18-4-18Z" />
        <path d="m28 10 4 18h-8Z" fill="currentColor" />
      </g>
    </svg>
  )
}

function Panorama({ theme, sceneRef }: { theme: Theme; sceneRef: RefObject<Approach | undefined> }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [live, setLive] = useState(false)
  const light = useRef(theme === 'light')
  useEffect(() => {
    light.current = theme === 'light'
    sceneRef.current?.setLight(light.current)
  }, [sceneRef, theme])
  useEffect(() => {
    const motion = matchMedia('(prefers-reduced-motion: reduce)')
    let generation = 0
    const stop = () => {
      generation++
      sceneRef.current?.dispose()
      sceneRef.current = undefined
      setLive(false)
    }
    const load = async () => {
      stop()
      const ticket = generation
      if (motion.matches) return
      try {
        await document.fonts.ready
        const { Approach } = await import('../museum/approach')
        if (!canvas.current || ticket !== generation) return
        sceneRef.current = new Approach(canvas.current, light.current, () => setLive(true), stop)
      } catch {
        stop()
      }
    }
    void load()
    motion.addEventListener('change', load)
    return () => {
      motion.removeEventListener('change', load)
      stop()
    }
  }, [sceneRef])

  const [seen, setSeen] = useState<Theme[]>([])
  const scenes = seen.includes(theme) ? seen : [...seen, theme]
  return (
    <div className="panorama" aria-hidden="true">
      {scenes.map((light) => {
        const scene = '/architecture/gate-' + light
        return (
          <picture key={scene} className={theme === light ? 'active' : ''}>
            <source media="(max-aspect-ratio: 4/5)" srcSet={scene + '-portrait.webp'} />
            <source media="(max-aspect-ratio: 6/5)" srcSet={scene + '-square.webp'} />
            <img
              src={scene + '.webp'}
              srcSet={scene + '-sm.webp 1200w, ' + scene + '.webp 1792w'}
              sizes="100vw"
              alt=""
              fetchPriority={theme === light ? 'high' : 'low'}
              onLoad={() => setSeen((prev) => (prev.includes(light) ? prev : [...prev, light]))}
            />
          </picture>
        )
      })}
      <canvas ref={canvas} className={'approach' + (live ? ' visible' : '')} />
      <Flight light={theme === 'light'} />
    </div>
  )
}

type EntryProps = { crossing: boolean; onCrossing: (active: boolean) => void }
export function Threshold({ crossing, onCrossing }: EntryProps) {
  const sceneRef = useRef<Approach>(undefined)
  const enter = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    if (sceneRef.current?.enter(() => onCrossing(false))) onCrossing(true)
  }
  useEffect(() => {
    if (!crossing) {
      sceneRef.current?.reset()
      return
    }
    // The visitor must still get in after a lost graphics context.
    const fallback = setTimeout(() => onCrossing(false), 2450)
    return () => clearTimeout(fallback)
  }, [crossing, onCrossing])
  const { catalog, theme, today } = useMuseum()
  const current = catalog[0]
  const first = walkOrder(catalog)[0]
  const compass = useRef<HTMLAnchorElement>(null)
  const aim = (e: PointerEvent) => {
    if (!compass.current || e.pointerType !== 'mouse') return
    const box = compass.current.querySelector('svg')!.getBoundingClientRect()
    const dx = e.clientX - (box.x + box.width * 0.5)
    const dy = e.clientY - (box.y + box.height * 0.5)
    const degrees = (Math.atan2(dx, -dy) * 180) / Math.PI
    compass.current.style.setProperty('--bearing', degrees + 'deg')
  }
  const prepare = () => {
    void import('../museum/visitor').catch(() => {})
  }
  return (
    <main className={'threshold' + (crossing ? ' crossing' : '')} inert={crossing} onPointerMove={aim}>
      <Panorama theme={theme} sceneRef={sceneRef} />
      <Link
        className="portal-link"
        aria-label="Walk through the arch"
        to={'/museum/' + first.id}
        state={{ entry: true }}
        onClick={enter}
        onPointerEnter={prepare}
      >
        <span>
          <LongArrow />
        </span>
      </Link>
      <section className="frontispiece">
        <h1>
          A museum
          <br />
          <em>without end.</em>
        </h1>
        <p>
          An infinite collection of imagined art.
          <br />A new exhibition opens every day.
        </p>
        <Link
          className="button primary"
          to={'/museum/' + first.id}
          state={{ entry: true }}
          onFocus={prepare}
          onClick={enter}
          onPointerEnter={prepare}
        >
          Enter museum <LongArrow />
        </Link>
      </section>
      <div className="threshold-foot">
        <Link to={'/exhibitions/' + current.id} className="daily-link">
          <div className="daily-print">
            <Art work={current.works[0]} eager />
          </div>
          <div>
            <p className="eyebrow">
              <span className="spark" />
              {current.id === today ? 'On view today' : 'Latest exhibition'}
            </p>
            <span className="daily-title">
              {current.title} <ArrowUpRight size={18} />
            </span>
          </div>
        </Link>
        <Link className="wander-link" ref={compass} to="/rooms" aria-label="Find a room">
          <span>Find a room</span>
          <Compass />
        </Link>
      </div>
    </main>
  )
}
