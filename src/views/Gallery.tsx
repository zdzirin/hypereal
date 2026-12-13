import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Camera as CameraIcon,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  CircleHelp,
  Compass,
  Grid2x2,
  Hand,
  Moon,
  Mouse,
  Move,
  RotateCcw,
  Scan,
  Sun,
  Wind,
  X,
} from 'lucide-react'
import { useMuseum } from '../state'
import { DELTA, explore, type Gate } from '../museum/labyrinth'
import { ENTRANCE, getExhibition, walkOrder } from '../../shared/rooms'
import { prettyDate, isSeries, type Exhibition } from '../../shared/museum'
import { Mark, SoundSwitch } from '../ui/Chrome'
import { Art } from '../ui/Art'
import { Sheet } from '../ui/Sheet'
import { FloorPlan } from '../ui/FloorPlan'
import { Camera } from '../ui/Camera'
import type { Visitor } from '../museum/visitor'
import type { Subject } from '../museum/chamber'
import './gallery.css'

type Panel = 'guide' | 'works' | 'rooms'
const bearing = (yaw: number) => 'rotate(' + ((yaw * 180) / Math.PI - 45) + ')'

export function Gallery() {
  const { catalog } = useMuseum()
  const { id } = useParams()
  const exhibit = useMemo(() => getExhibition(catalog, id), [catalog, id])
  return exhibit ? (
    <Walk exhibit={exhibit} />
  ) : (
    <main className="loading">
      <Link to="/exhibitions">Return to exhibitions</Link>
    </main>
  )
}

function Walk({ exhibit }: { exhibit: Exhibition }) {
  const { catalog: chronology, today } = useMuseum()
  const catalog = useMemo(() => walkOrder(chronology), [chronology])
  const navigate = useNavigate()
  const { state } = useLocation()
  const entrance = useRef(Boolean(state?.entry))
  const initialWork = useRef<number | undefined>(undefined)
  initialWork.current = state?.face
  const currentId = useRef<string>(undefined)
  const lastSeen = useRef<{ id: string; index: number } | undefined>(undefined)
  const [search, setSearch] = useSearchParams()
  const skyMode = search.get('sky') === 'light' ? 'light' : 'dark'
  const skyQuery = skyMode === 'light' ? '?sky=light' : ''
  const toggleSky = useCallback(() => {
    const params = new URLSearchParams(search)
    params.set('sky', skyMode === 'dark' ? 'light' : 'dark')
    setSearch(params, { replace: true, state })
  }, [search, setSearch, skyMode, state])
  const initialBridge = useRef(search.get('view') === 'bridge')
  initialBridge.current = search.get('view') === 'bridge'
  const canvas = useRef<HTMLCanvasElement>(null)
  const visitor = useRef<Visitor>(undefined)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [teaching, setTeaching] = useState(true)
  const [focused, setFocused] = useState<number | null>(null)
  const [hover, setHover] = useState<Subject | null>(null)
  const [facing, setFacing] = useState<Gate>()
  const direction = useRef<Gate>(undefined)
  const needle = useRef<SVGGElement>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [visibleRooms, setVisibleRooms] = useState(12)
  const [camera, setCamera] = useState(false)
  const [mouseMode, setMouseMode] = useState(false)
  const mouseModeRef = useRef(mouseMode)
  mouseModeRef.current = mouseMode
  const supportsMouseMode =
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.requestPointerLock === 'function' &&
    typeof document !== 'undefined' &&
    typeof document.exitPointerLock === 'function'
  const composing = useRef(false)
  composing.current = camera
  const tour = useMemo(() => explore(exhibit, catalog), [catalog, exhibit])
  const paused = !!panel || !!search.get('work')
  const pausedRef = useRef(paused)
  pausedRef.current = paused
  const actions = useRef({
    inspect: (_index: number) => {},
    gate: (_side: Gate) => {},
  })
  const inspect = (index: number) => {
    visitor.current?.suspendMouseForViewer()
    const params = new URLSearchParams(search)
    params.set('work', exhibit.id + '.' + (index + 1))
    setSearch(params, { state: { fromArt: true } })
  }
  actions.current = {
    inspect,
    gate: (side) => {
      const destination = tour.neighbours[side]
      navigate(destination ? '/museum/' + destination.id + skyQuery : '/?explore=1')
    },
  }
  useEffect(() => {
    let ignore = false
    document.title = exhibit.title + ' — Walk · Hypereal'
    if (!visitor.current) setReady(false)
    if (currentId.current !== exhibit.id) {
      setPanel(null)
      setHover(null)
      setFacing(undefined)
      direction.current = undefined
    }
    import('../museum/visitor')
      .then(({ Visitor }) => {
        if (ignore || !canvas.current) return
        if (visitor.current) visitor.current.replace(tour)
        else {
          visitor.current = new Visitor(
            canvas.current,
            tour,
            {
              ready: () => setReady(true),
              composing: () => composing.current,
              focus: setFocused,
              hover: setHover,
              mouseMode: setMouseMode,
              orient: (yaw, gate) => {
                needle.current?.setAttribute('transform', bearing(yaw))
                if (direction.current === gate) return
                direction.current = gate
                setFacing(gate)
              },
              lost: () => {
                setPanel(null)
                setCamera(false)
                setMouseMode(false)
                setFailed(true)
              },
              inspect: (index) => actions.current.inspect(index),
              gate: (side) => actions.current.gate(side),
            },
            entrance.current,
          )
          visitor.current.setSkyMode(skyMode, true)
        }
        const initial = initialWork.current
        if (!currentId.current && initialBridge.current) {
          visitor.current.overlook(true)
          setTeaching(false)
        } else if (
          currentId.current !== exhibit.id &&
          typeof initial === 'number' &&
          Number.isInteger(initial) &&
          exhibit.works[initial]
        )
          visitor.current.focus(initial, true)
        currentId.current = exhibit.id
        visitor.current.setPaused(pausedRef.current)
      })
      .catch((error) => {
        console.warn('Could not open the WebGL gallery', error)
        if (!ignore) setFailed(true)
      })
    return () => {
      ignore = true
    }
  }, [tour, exhibit])
  useEffect(
    () => () => {
      visitor.current?.dispose()
      visitor.current = undefined
      currentId.current = undefined
    },
    [],
  )
  useEffect(() => {
    visitor.current?.setSkyMode(skyMode)
  }, [skyMode])
  useEffect(() => {
    visitor.current?.setPaused(paused)
    if (!paused) visitor.current?.resumeMouseMode()
  }, [paused])
  useEffect(() => {
    const onViewerClose = () => visitor.current?.resumeMouseMode()
    window.addEventListener('hypereal:viewer-close', onViewerClose)
    return () => window.removeEventListener('hypereal:viewer-close', onViewerClose)
  }, [])
  useEffect(() => {
    if (camera) visitor.current?.setMouseMode(false)
  }, [camera])
  // The wall should match the last piece seen in the viewer, even after
  // paging or swiping to a different piece with the room paused.
  useEffect(() => {
    const id = search.get('work')
    if (id) {
      const [room, number] = id.split('.')
      const index = Number(number) - 1
      if (room === exhibit.id && exhibit.works[index]) lastSeen.current = { id: room, index }
    } else if (lastSeen.current) {
      const last = lastSeen.current
      lastSeen.current = undefined
      if (state?.outside && search.get('view') === 'bridge') visitor.current?.overlook()
      else if (last.id === exhibit.id && last.index !== focused) visitor.current?.focus(last.index)
    }
  }, [search, exhibit, focused, state])
  const focus = useCallback(
    (index: number) => {
      setPanel(null)
      visitor.current?.focus((index + exhibit.works.length) % exhibit.works.length)
    },
    [exhibit],
  )
  const steer = useCallback((x: number, y: number) => visitor.current?.steer(x, y), [])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (paused || !ready || failed || camera || e.isComposing || e.altKey || e.metaKey || e.ctrlKey)
        return
      const target = e.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      )
        return
      if (e.key === 'Escape') {
        if (visitor.current?.consumeMouseEscape() || e.repeat) {
          e.preventDefault()
          return
        }
        if (focused !== null) visitor.current?.home()
        else navigate('/')
      }
      if (e.key === '?') setPanel('guide')
      if (e.key.toLowerCase() === 'f' && supportsMouseMode && !e.repeat) {
        e.preventDefault()
        visitor.current?.setMouseMode(!mouseModeRef.current)
      }
      if (e.key.toLowerCase() === 'l' && !e.repeat) {
        e.preventDefault()
        toggleSky()
      }
      if (e.key.toLowerCase() === 'c') {
        visitor.current?.setMouseMode(false)
        setCamera(true)
      }
      if (e.key.toLowerCase() === 'm') setPanel('rooms')
      if (e.key >= '1' && e.key <= '6') focus(Number(e.key) - 1)
      if (
        e.key === 'Enter' &&
        focused !== null &&
        (document.activeElement === canvas.current || document.activeElement === document.body)
      )
        actions.current.inspect(focused)
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [paused, ready, focused, focus, navigate, camera, failed, supportsMouseMode, toggleSky])
  const work = focused !== null ? exhibit.works[focused] : undefined
  const passage =
    facing && !work && !teaching ? tour.neighbours[facing]?.title || 'Return to entrance' : undefined
  const label =
    hover &&
    ('work' in hover
      ? exhibit.works[hover.work].title
      : 'gate' in hover
        ? tour.neighbours[hover.gate]?.title || 'Return to entrance'
        : '')
  const reticleTarget = Boolean(hover && ('work' in hover || 'gate' in hover))
  return (
    <main
      className={'walk' + (ready && !failed ? ' is-ready' : '') + (mouseMode ? ' is-mouse-mode' : '')}
      onPointerDownCapture={() => setTeaching(false)}
      onKeyDownCapture={() => setTeaching(false)}
    >
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label="3D museum. Drag to look around, tap the floor to walk or use W A S D. Press 1 to 6 to face a work."
      />
      {!ready && !failed && (
        <div className="loading" role="status">
          <Mark size={55} />
          <span className="eyebrow">Entering gallery</span>
        </div>
      )}
      {!camera && (
        <header className="walk-head">
          <Link className="icon-button ring" to="/" title="Leave museum" aria-label="Leave museum">
            <ArrowLeft />
          </Link>
          <Link className="room-title" to={'/exhibitions/' + exhibit.id}>
            <span className="eyebrow">
              {exhibit.id === ENTRANCE
                ? 'Entrance gallery'
                : exhibit.id === today
                  ? 'On view today'
                  : prettyDate(exhibit.id)}
            </span>
            <h1>{exhibit.title}</h1>
          </Link>
          <div className="walk-tools">
            <SoundSwitch compact />

            {ready && !failed && (
              <button
                className="icon-button sky-mode"
                aria-label="Light void skybox"
                aria-pressed={skyMode === 'light'}
                aria-keyshortcuts="L"
                title={skyMode === 'light' ? 'Switch to dark sky (L)' : 'Switch to light sky (L)'}
                onClick={toggleSky}
              >
                {skyMode === 'light' ? <Moon /> : <Sun />}
              </button>
            )}
            {ready && !failed && supportsMouseMode && (
              <button
                className="icon-button mouse-mode"
                aria-label="Mouse mode"
                aria-pressed={mouseMode}
                title={mouseMode ? 'Exit mouse mode (Esc)' : 'Mouse mode (F)'}
                onClick={() => visitor.current?.setMouseMode(!mouseMode)}
              >
                <Mouse />
              </button>
            )}

            {!failed && (
              <button
                className="icon-button"
                aria-label="How to explore"
                title="How to explore"
                onClick={() => setPanel('guide')}
              >
                <CircleHelp />
              </button>
            )}
            {!failed && (
              <button
                className="rooms-button"
                onClick={() => setPanel('rooms')}
                aria-label="Rooms"
                title="Rooms"
              >
                <svg
                  className="pocket-compass"
                  viewBox="-15 -15 30 30"
                  fill="none"
                  stroke="currentColor"
                  aria-hidden="true"
                >
                  <circle r="11" opacity=".65" />
                  {tour.center.gates.map((gate) => (
                    <circle
                      key={gate}
                      cx={DELTA[gate][0] * 11}
                      cy={DELTA[gate][1] * 11}
                      r={gate === facing ? 2.5 : 1.8}
                      fill="var(--gold)"
                      stroke="none"
                    />
                  ))}
                  <g ref={needle} transform={bearing(visitor.current?.viewpoint.yaw ?? 0)}>
                    <path d="M8 0 0 -2.6 -8 0 0 2.6Z" />
                    <path d="M8 0 0 -2.6V2.6Z" fill="currentColor" />
                  </g>
                </svg>
                <span>Rooms</span>
              </button>
            )}
          </div>
        </header>
      )}
      {failed ? (
        <section className="loading">
          <Mark size={50} />
          <h2>Visit the exhibition</h2>
          <p>3D is unavailable in this browser. All six works are on view in the catalogue.</p>
          <Link className="button primary" to={'/exhibitions/' + exhibit.id}>
            View the works <ArrowRight size={18} />
          </Link>
        </section>
      ) : (
        ready &&
        !camera && (
          <>
            {mouseMode && !paused && !camera && (
              <span
                className={'walk-reticle' + (reticleTarget ? ' is-target' : '')}
                aria-hidden="true"
              />
            )}
            {(label || passage) && (
              <div className="pointed" key={label || passage}>
                {label || passage}
                <ArrowUpRight size={15} />
              </div>
            )}
            {teaching && !work && (
              <div className="walk-hint" onAnimationEnd={() => setTeaching(false)}>
                <Hand size={16} />
                Drag to look · Tap to move
              </div>
            )}
            {work && (
              <span className="walk-caption" aria-live="polite">
                {work.title}
              </span>
            )}
            <footer className="walk-foot">
              <button className="walk-tip" onClick={() => setPanel('guide')}>
                {mouseMode ? (
                  <>
                    <Mouse size={17} />
                    WASD to walk · Esc to exit
                  </>
                ) : (
                  <>
                    <Hand size={17} />
                    Drag to look · Click to move
                  </>
                )}
              </button>
              <Joystick steer={steer} />
              <div className="walk-nav">
                <button
                  className="icon-button"
                  aria-label="Previous artwork"
                  title="Previous artwork"
                  onClick={() => focus((focused ?? 0) - 1)}
                >
                  <ChevronLeft />
                </button>
                <button
                  className="walk-select"
                  aria-label={work ? 'Inspect ' + work.title : 'Artworks'}
                  onClick={() => (focused === null ? setPanel('works') : inspect(focused))}
                >
                  {work ? (
                    <>
                      <span className="full-title">{work.title}</span>
                      <span className="inspect">Inspect</span>
                      <Scan size={18} />
                    </>
                  ) : (
                    <>
                      <Grid2x2 size={17} />
                      <span>Artworks</span>
                    </>
                  )}
                </button>
                <button
                  className="icon-button"
                  aria-label="Next artwork"
                  title="Next artwork"
                  onClick={() => focus((focused ?? -1) + 1)}
                >
                  <ChevronRight />
                </button>
              </div>
              {work ? (
                <button
                  className="text-link reset"
                  onClick={() => visitor.current?.home()}
                  aria-label="Reset view"
                >
                  <RotateCcw size={17} />
                  <span>Reset view</span>
                </button>
              ) : (
                <button
                  className="text-link onward"
                  onClick={() => visitor.current?.exit(facing ?? tour.onward)}
                  aria-label={passage ? 'Cross to ' + passage : 'Next room'}
                >
                  <span>{passage ? 'Cross bridge' : 'Next room'}</span> <ArrowRight size={20} />
                </button>
              )}
            </footer>
          </>
        )
      )}
      {camera && !failed && visitor.current && (
        <Camera
          visitor={visitor.current}
          close={() => {
            setCamera(false)
            canvas.current?.focus({ preventScroll: true })
          }}
        />
      )}
      {panel === 'guide' && (
        <Sheet title="How to explore" onClose={() => setPanel(null)}>
          <div className="guide">
            <p>
              <Hand />
              Drag to look around. Tap the floor to walk, or use the movement pad on a touch screen.
            </p>
            <p>
              <Scan />
              Select a work to face it. Select it again to read the label, zoom in or turn it over.
            </p>
            <p>
              <Compass />
              Circular doors lead to nearby rooms. Some paths turn back on themselves. Open the compass
              to see the plan. Each gold dot marks a bridge. Face a door to see where it leads.
            </p>
            <p>
              <Move />
              Use W A S D to walk (hold Shift to sprint, Space to jump), the arrow keys to look, M for
              the map and keys 1–6 to face an artwork.
            </p>
            <p>
              <Sun />
              <span>
                Press <kbd>L</kbd> or use the sun or moon in the top bar to switch between dark and light
                skies.
              </span>
            </p>
            {supportsMouseMode && (
              <p>
                <Mouse />
                Press <kbd>F</kbd> or use Mouse mode in the top bar to look around without dragging and
                walk with W A S D. Aim at a work or doorway and click to select it. Press Esc to release
                the mouse.
              </p>
            )}
            {ready && !failed && (
              <button
                className="camera-link text-link"
                onClick={() => {
                  setPanel(null)
                  setCamera(true)
                }}
              >
                <CameraIcon size={19} />
                Make a postcard <kbd>C</kbd>
              </button>
            )}
            <button className="button primary" onClick={() => setPanel(null)}>
              Continue
            </button>
          </div>
        </Sheet>
      )}
      {panel === 'works' && (
        <Sheet title="Artworks" onClose={() => setPanel(null)}>
          {isSeries(exhibit) && (
            <div className="series-intro">
              <span className="eyebrow">{exhibit.works[0].artist}</span>
              <p>{exhibit.intro}</p>
              <button
                className="text-link"
                onClick={() => {
                  setPanel(null)
                  inspect(0)
                }}
              >
                Begin the series <ArrowRight size={16} />
              </button>
            </div>
          )}
          <div className="worklist">
            {exhibit.works.map((w, i) => (
              <button key={i} onClick={() => focus(i)}>
                <div>
                  <Art work={w} />
                </div>
                {w.title}
              </button>
            ))}
          </div>
        </Sheet>
      )}
      {panel === 'rooms' && (
        <Sheet title="Rooms" onClose={() => setPanel(null)}>
          <FloorPlan
            tour={tour}
            viewpoint={visitor.current?.viewpoint}
            focused={focused}
            face={focus}
            cross={(direction) => {
              setPanel(null)
              visitor.current?.exit(direction)
            }}
          />
          <div className="room-list">
            {tour.outlook && ready && (
              <button
                className="text-link viewpoint"
                onClick={() => {
                  setPanel(null)
                  visitor.current?.overlook()
                }}
              >
                <Wind size={18} /> Look out from the bridge <ArrowUpRight size={16} />
              </button>
            )}
            <Link className="text-link" to="/rooms">
              <Compass size={18} />
              Find a numbered room <ArrowUpRight size={16} />
            </Link>
            {catalog.slice(0, visibleRooms).map((entry) => (
              <Link key={entry.id} to={'/museum/' + entry.id + skyQuery} onClick={() => setPanel(null)}>
                <Art work={entry.works[0]} />
                <div>
                  <span className="eyebrow">
                    {entry.id === ENTRANCE
                      ? 'Entrance gallery'
                      : entry.id === today
                        ? 'On view today'
                        : prettyDate(entry.id, 'short')}
                  </span>
                  <h3>{entry.title}</h3>
                </div>
                {entry.id === exhibit.id ? <span className="spark" /> : <ArrowRight size={17} />}
              </Link>
            ))}
            {visibleRooms < catalog.length && (
              <button className="text-link" onClick={() => setVisibleRooms((count) => count + 12)}>
                <ChevronDown size={17} /> Earlier exhibitions
              </button>
            )}
            <Link className="text-link" to="/">
              <X size={17} />
              Leave museum
            </Link>
          </div>
        </Sheet>
      )}
    </main>
  )
}

function Joystick({ steer }: { steer: (x: number, y: number) => void }) {
  const pad = useRef<HTMLDivElement>(null)
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
    const { x, y, width, height } = e.currentTarget.getBoundingClientRect()
    const dx = e.clientX - x - width / 2,
      dy = e.clientY - y - height / 2
    const dist = Math.max(26, Math.hypot(dx, dy))
    pad.current!.style.transform = `translate(${(dx * 23) / dist}px,${(dy * 23) / dist}px)`
    steer(dx / dist, dy / dist)
  }
  function reset() {
    steer(0, 0)
    pad.current!.style.transform = ''
  }
  return (
    <div
      className="joystick"
      aria-hidden="true"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={move}
      onLostPointerCapture={reset}
      onPointerCancel={reset}
      onPointerUp={reset}
    >
      <div ref={pad} />
    </div>
  )
}
