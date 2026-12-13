import { useEffect, useEffectEvent, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import type { Atrium } from '../museum/atrium'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUpRight, Move3d, Mouse } from 'lucide-react'
import { useMuseum } from '../state'
import { Art } from '../ui/Art'
import { LightSwitch, LongArrow, SoundSwitch } from '../ui/Chrome'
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

type EntryProps = { crossing: boolean; onCrossing: (active: boolean) => void }
export function Threshold({ crossing, onCrossing }: EntryProps) {
  const sceneRef = useRef<Atrium>(undefined)
  const canvas = useRef<HTMLCanvasElement>(null)
  const exploreButton = useRef<HTMLButtonElement>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const location = useLocation()
  const returning = new URLSearchParams(location.search).get('explore') === '1'
  const [live, setLive] = useState(returning)
  const [moved, setMoved] = useState(false)
  const [locked, setLocked] = useState(false)
  const [prompt, setPrompt] = useState(-1)
  const pill = useRef<HTMLDivElement>(null)
  const target = useRef(-1)
  const dismiss = useRef<number>(undefined)
  // Give the pointer time to travel from a 3D target to its HUD action.
  const updatePrompt = (index: number) => {
    target.current = index
    clearTimeout(dismiss.current)
    if (index >= 0) setPrompt(index)
    else {
      dismiss.current = window.setTimeout(() => {
        if (!pill.current?.matches(':hover, :focus-within')) setPrompt(-1)
      }, 350)
    }
  }
  const { catalog, theme, today, notify } = useMuseum()
  const current = catalog.find((show) => show.id === today) ?? catalog[0]
  const first = walkOrder(catalog)[0]
  const navigate = useNavigate()
  const destinations = [
    { label: 'Today · ' + current.title, path: '/museum/' + current.id },
    { label: 'Opening gallery · ' + first.title, path: '/museum/' + first.id },
    { label: 'Exhibitions', path: '/exhibitions' },
    { label: 'Collection', path: '/collection' },
    { label: 'Archive & rooms', path: '/rooms' },
  ]
  const visit = (index: number) => {
    navigate(destinations[index].path, index === 1 ? { state: { entry: true } } : undefined)
  }
  const showTitle = () => {
    if (returning) navigate('/', { replace: true })
    sceneRef.current?.explore(false)
    setLive(false)
    setLocked(false)
    setPrompt(-1)
  }
  const explore = () => {
    if (!ready) return
    setMoved(false)
    setLive(true)
    sceneRef.current?.explore(true)
  }
  const initial = useEffectEvent(() => ({ light: theme === 'light', title: current.title }))
  const onTitle = useEffectEvent(showTitle)
  const onVisit = useEffectEvent(visit)
  const onLockError = useEffectEvent(() => notify('Mouse mode unavailable. Drag to look around.'))
  useEffect(() => {
    let active = true
    function failed() {
      if (!active) return
      sceneRef.current?.dispose()
      sceneRef.current = undefined
      setReady(false)
      setFailed(true)
      setLive(false)
    }
    void import('../museum/atrium')
      .then(({ Atrium }) => {
        if (!active || !canvas.current) return
        const { light, title } = initial()
        sceneRef.current = new Atrium(
          canvas.current,
          light,
          title,
          {
            ready: () => setReady(true),
            failed,
            title: () => onTitle(),
            moved: () => setMoved(true),
            locked: setLocked,
            prompt: updatePrompt,
            visit: (index) => onVisit(index),
            lockError: () => onLockError(),
          },
          first,
          returning,
        )
      })
      .catch(failed)
    return () => {
      active = false
      clearTimeout(dismiss.current)
      sceneRef.current?.dispose()
      sceneRef.current = undefined
    }
  }, [])
  useEffect(() => sceneRef.current?.setLight(theme === 'light'), [theme])
  useEffect(() => sceneRef.current?.setTitle(current.title), [current.title])
  const restoreFocus = useRef(false)
  useEffect(() => {
    if (live) canvas.current?.focus({ preventScroll: true })
    else if (restoreFocus.current) exploreButton.current?.focus({ preventScroll: true })
    restoreFocus.current = live
  }, [live])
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
    sceneRef.current?.highlightEntrance(true)
    void import('../museum/visitor').catch(() => {})
  }
  const unhighlight = () => sceneRef.current?.highlightEntrance(false)
  return (
    <main
      className={'threshold' + (live ? ' atrium-live' : '') + (crossing ? ' crossing' : '')}
      inert={crossing}
      onPointerMove={live ? undefined : aim}
    >
      <div className="panorama">
        <canvas
          ref={canvas}
          tabIndex={-1}
          aria-hidden={!live}
          aria-label="Grand Atrium. Walk with the arrow keys or WASD. Drag to look, click to move, O to view the oculus, Escape to return."
          className={'approach' + (ready ? ' visible' : '')}
        />
      </div>
      <div className="atrium-title" inert={live}>
        <Link
          className="portal-link"
          aria-label="Walk through the arch"
          to={'/museum/' + first.id}
          state={{ entry: true }}
          onClick={enter}
          onFocus={prepare}
          onBlur={unhighlight}
          onPointerEnter={prepare}
          onPointerLeave={unhighlight}
        >
          <span>
            <LongArrow />
          </span>
        </Link>
        <section className="frontispiece">
          <h1>
            A museum
            <br />
            without end.
          </h1>
          <p>
            An infinite collection of imagined art.
            <br />A new exhibition opens every day.
          </p>
          <div className="entrance-actions">
            <Link
              className="button primary"
              to={'/museum/' + first.id}
              state={{ entry: true }}
              onFocus={prepare}
              onClick={enter}
              onPointerEnter={prepare}
              onPointerLeave={unhighlight}
              onBlur={unhighlight}
            >
              Enter museum <LongArrow />
            </Link>
            <button className="button" ref={exploreButton} disabled={!ready} onClick={explore}>
              Explore atrium <Move3d size={19} aria-hidden="true" />
            </button>
          </div>
          {failed && <small role="status">3D exploration requires WebGL 2.</small>}
        </section>
        <div className="threshold-foot">
          <Link to={'/exhibitions/' + current.id} className="daily-link">
            <div className="daily-print">
              <Art work={current.works[0]} eager />
            </div>
            <div>
              <p className="eyebrow">
                <span className="spark" />
                On view today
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
      </div>
      {live && (
        <div className="atrium-hud">
          <div className="atrium-tools">
            <button className="title-return" onClick={showTitle}>
              <LongArrow back /> Title
            </button>
            <div>
              <button
                className="atrium-mouse"
                aria-label="Mouse mode"
                aria-pressed={locked}
                onClick={() => sceneRef.current?.toggleMouse()}
              >
                <Mouse size={17} /> Mouse mode <kbd>F</kbd>
              </button>
              <LightSwitch />
              <SoundSwitch compact />
            </div>
          </div>
          {locked && <span className="atrium-reticle" />}
          <nav className="atrium-directory" aria-label="Atrium doors">
            {destinations.map(({ label, path }, index) => (
              <Link key={label} to={path} state={index === 1 ? { entry: true } : undefined}>
                {label}
              </Link>
            ))}
          </nav>
          <div className="atrium-guide">
            <div
              aria-live="polite"
              ref={pill}
              onPointerLeave={() => updatePrompt(target.current)}
              onBlur={() => updatePrompt(target.current)}
            >
              {prompt === destinations.length ? (
                <button onClick={() => sceneRef.current?.contemplate()}>
                  Look up through the oculus <kbd>O</kbd>
                </button>
              ) : (
                prompt >= 0 && (
                  <button onClick={() => visit(prompt)}>
                    Enter {destinations[prompt].label} <LongArrow />
                  </button>
                )
              )}
            </div>
            <p className={moved ? 'dismissed' : ''}>
              <span>
                WASD move · O oculus · {locked ? 'Esc release mouse' : 'Drag or F look · Esc title'}
              </span>
              <span>Drag to look · Tap to walk · Tap pool rim to look up</span>
            </p>
          </div>
        </div>
      )}
    </main>
  )
}
