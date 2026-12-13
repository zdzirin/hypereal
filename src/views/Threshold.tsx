import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent, type PointerEvent } from 'react'
import { useStage } from './MuseumStage'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowUpRight, Move3d, Mouse, Telescope, Eclipse } from 'lucide-react'
import { useMuseum } from '../state'
import { Art } from '../ui/Art'
import { LightSwitch, LongArrow, SoundSwitch } from '../ui/Chrome'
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

export function Threshold() {
  const { visitor, canvas, controls, ready, failed, mouseMode: locked, tour, skyMode } = useStage()
  const exploreButton = useRef<HTMLButtonElement>(null)
  const location = useLocation()
  const [crossing, setCrossing] = useState(false)
  const live = !failed && new URLSearchParams(location.search).get('explore') === '1'
  const [vista, setVista] = useState(false)
  const [moved, setMoved] = useState(false)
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
  const { catalog, theme, toggleTheme } = useMuseum()
  const current = catalog[0]
  const navigate = useNavigate()
  const destinations = [
    { label: 'Today · ' + current.title, gate: -2 },
    { label: 'Opening gallery', gate: 1 },
    { label: 'Archive', gate: -1 },
    { label: 'Infinite wing', gate: 2 },
  ] as const
  const visit = (index: number) => visitor.current?.exit(destinations[index].gate)
  const showTitle = () => {
    navigate('/', { replace: true })
    setPrompt(-1)
    setMoved(false)
    requestAnimationFrame(() => exploreButton.current?.focus({ preventScroll: true }))
  }
  const toggleSky = () => {
    if (skyMode === theme) toggleTheme()
    navigate('/?explore=1', { replace: true })
  }
  const explore = () => navigate('/?explore=1' + (skyMode !== theme ? '&sky=' + skyMode : ''))
  useEffect(() => {
    if (!crossing) return
    if (failed) navigate('/museum/' + current.id, { state: { north: true } })
    else if (ready) visitor.current?.enter()
  }, [crossing, failed, ready, current.id, navigate, visitor])
  useLayoutEffect(() => {
    controls.current = { vista: setVista, prompt: updatePrompt, moved: () => setMoved(true) }
    return () => {
      controls.current = {}
    }
  })
  useEffect(() => () => clearTimeout(dismiss.current), [])
  useEffect(() => {
    if (!live || !ready) return
    canvas.current?.focus({ preventScroll: true })
  }, [live, ready])
  useLayoutEffect(() => {
    if (!live || crossing) return
    const key = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Escape' && !visitor.current?.descend() && !visitor.current?.consumeMouseEscape())
        showTitle()
      if (e.code === 'KeyV') visitor.current?.vista()
      if (e.code === 'KeyO') visitor.current?.contemplate()
      if (e.code === 'KeyF') visitor.current?.setMouseMode(!locked)
      if (e.code === 'KeyL') toggleSky()
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  const enter = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || failed)
      return
    event.preventDefault()
    setCrossing(true)
  }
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
    visitor.current?.highlightEntrance(true)
  }
  const unhighlight = () => visitor.current?.highlightEntrance(false)
  return (
    <main
      className={'threshold' + (live ? ' atrium-live' : '') + (crossing ? ' crossing' : '')}
      inert={crossing}
      onPointerMove={live ? undefined : aim}
    >
      <div className={'panorama' + (ready ? ' loaded' : '')} />
      <div className="atrium-title" inert={live}>
        <Link
          className="portal-link"
          aria-label="Walk through the arch"
          to={'/museum/' + current.id}
          state={{ north: true }}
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
              to={'/museum/' + current.id}
              state={{ north: true }}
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
                className="atrium-view"
                aria-label="Upper loggia"
                aria-pressed={vista}
                title="Upper loggia (V)"
                onClick={() => visitor.current?.vista()}
              >
                <Telescope size={17} />
                <kbd>V</kbd>
              </button>
              <button
                className="atrium-view"
                aria-label="View oculus"
                title="View oculus (O)"
                onClick={() => visitor.current?.contemplate()}
              >
                <Eclipse size={17} />
                <kbd>O</kbd>
              </button>
              <button
                className="atrium-mouse"
                aria-label="Mouse mode"
                aria-pressed={locked}
                onClick={() => visitor.current?.setMouseMode(!locked)}
              >
                <Mouse size={17} /> <span>Mouse mode</span> <kbd>F</kbd>
              </button>
              <LightSwitch mode={skyMode} onToggle={toggleSky} />
              <SoundSwitch compact />
            </div>
          </div>
          {locked && <span className="atrium-reticle" />}
          <nav className="atrium-directory" aria-label="Atrium doors">
            {destinations.map(({ label, gate }, index) => (
              <Link
                key={gate}
                to={'/museum/' + tour!.neighbours[gate]?.id}
                onClick={(event) => {
                  if (!event.metaKey && !event.ctrlKey) {
                    event.preventDefault()
                    visit(index)
                  }
                }}
              >
                {label}
              </Link>
            ))}
            <Link to="/exhibitions">Exhibitions</Link>
            <Link to="/collection">Collection</Link>
            <Link to="/rooms">Find a room</Link>
          </nav>
          <div className="atrium-guide">
            <div
              aria-live="polite"
              ref={pill}
              onPointerLeave={() => updatePrompt(target.current)}
              onBlur={() => updatePrompt(target.current)}
            >
              {vista ? (
                <button onClick={() => visitor.current?.descend()}>
                  Return to atrium <kbd>V</kbd>
                </button>
              ) : prompt === destinations.length ? (
                <button onClick={() => visitor.current?.contemplate()}>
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
                WASD move · V vista · O oculus ·{' '}
                {locked ? 'Esc release mouse' : 'Drag or F look · Esc title'}
              </span>
              <span>Drag to look · Tap to walk · Tap outer rim to look up</span>
            </p>
          </div>
        </div>
      )}
    </main>
  )
}
