import {
  createContext,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react'
import { useLocation, useMatch, useNavigate } from 'react-router-dom'
import { getExhibition, ENTRANCE } from '../../shared/rooms'
import { HUB, atGate, explore, type Tour, type Gate } from '../museum/labyrinth'
import type { Guide, Visitor } from '../museum/visitor'
import { useMuseum } from '../state'

type Controls = Partial<Omit<Guide, 'ready' | 'lost' | 'mouseMode' | 'gate'>>
type Stage = {
  canvas: RefObject<HTMLCanvasElement | null>
  visitor: RefObject<Visitor | undefined>
  controls: RefObject<Controls>
  ready: boolean
  failed: boolean
  mouseMode: boolean
  tour: Tour | null
  skyMode: 'light' | 'dark'
}
const Context = createContext<Stage | null>(null)
export function useStage() {
  return useContext(Context)!
}

// Only this component owns the canvas, controller and GPU lifetime. The
// current page supplies HUD callbacks, never a second rendering surface.
export function MuseumStage({ children }: { children: ReactNode }) {
  const { catalog, theme } = useMuseum()
  const location = useLocation()
  const navigate = useNavigate()
  const home = location.pathname === '/'
  const id = useMatch('/museum/:id')?.params.id
  const params = new URLSearchParams(location.search)
  const title = home && params.get('explore') !== '1'
  const skyMode = title
    ? theme
    : params.get('sky') === 'light'
      ? 'light'
      : params.get('sky') === 'dark'
        ? 'dark'
        : home
          ? theme
          : 'dark'
  const north = !!location.state?.north && id === ENTRANCE && catalog[0].id === ENTRANCE
  const tour = useMemo(() => {
    const room = home ? HUB : id && getExhibition(catalog, id)
    return room ? explore(room, catalog, north) : null
  }, [catalog, home, id, north])
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [mouseMode, setMouseMode] = useState(false)
  const visitor = useRef<Visitor>(undefined)
  const canvas = useRef<HTMLCanvasElement>(null)
  const controls = useRef<Controls>({})
  const lastTitle = useRef(title)
  const active = useRef<Tour | null>(null)
  const cross = useRef<(gate: Gate) => void>(() => {})
  const [Controller, setController] = useState<typeof Visitor>()
  const visible = !!tour && !failed
  useEffect(() => {
    if (!visible || Controller) return
    let ignore = false
    void import('../museum/visitor')
      .then(({ Visitor }) => {
        if (!ignore) setController(() => Visitor)
      })
      .catch(() => {
        if (!ignore) setFailed(true)
      })
    return () => {
      ignore = true
    }
  }, [visible, Controller])
  useLayoutEffect(() => {
    cross.current = (side) => {
      const next = tour?.neighbours[side]
      if (!next) return
      const sky = skyMode !== theme ? 'sky=' + skyMode : ''
      if (next === HUB) navigate('/?explore=1' + (sky ? '&' + sky : ''))
      else
        navigate('/museum/' + next.id + (skyMode === 'light' ? '?sky=light' : ''), {
          state: { north: !!tour && atGate(tour, side)?.key === 'north:' + ENTRANCE },
        })
    }
    if (!visible || !tour) {
      visitor.current?.setPaused(true)
      active.current = null
      return
    }
    if (!Controller || !canvas.current) return
    try {
      const first = !visitor.current
      if (!visitor.current) {
        visitor.current = new Controller(
          canvas.current,
          tour,
          {
            ready: () => setReady(true),
            lost: () => {
              setFailed(true)
              setReady(false)
            },
            mouseMode: setMouseMode,
            composing: () => controls.current.composing?.() ?? false,
            gate: (side) => cross.current(side),
            prompt: (index) => controls.current.prompt?.(index),
            moved: () => controls.current.moved?.(),
            vista: (active) => controls.current.vista?.(active),
            inspect: (index) => controls.current.inspect?.(index),
            hover: (target) => controls.current.hover?.(target),
            focus: (index) => controls.current.focus?.(index),
            orient: (yaw, gate) => controls.current.orient?.(yaw, gate),
          },
          title,
        )
      } else if (tour !== active.current) visitor.current.replace(tour)
      const rig = visitor.current
      const changed =
        tour.center.key !== active.current?.center.key || tour.exhibit.id !== active.current?.exhibit.id
      if (home && (changed || !active.current || title !== lastTitle.current)) rig.setTitle(title)
      lastTitle.current = title
      rig.setSkyMode(skyMode, first)
      if (changed && !home) {
        const index = location.state?.face
        if (params.get('view') === 'bridge') void rig.overlook(true)
        else if (Number.isInteger(index) && tour.exhibit.works[index]) rig.focus(index, true)
      }
      if (first || !active.current || changed) rig.setPaused(!!params.get('work'))
      active.current = tour
    } catch (error) {
      console.warn('Could not open the WebGL museum', error)
      setFailed(true)
    }
  }, [visible, Controller, tour, title, home, skyMode, theme, navigate, location])
  useEffect(
    () => () => {
      visitor.current?.dispose()
      visitor.current = undefined
    },
    [],
  )
  return (
    <Context.Provider value={{ visitor, canvas, controls, ready, failed, mouseMode, tour, skyMode }}>
      <canvas
        ref={canvas}
        className={'museum-stage approach' + (ready ? ' visible' : '')}
        style={{ visibility: visible ? 'visible' : 'hidden' }}
        tabIndex={title || !visible ? -1 : 0}
        aria-hidden={title || !visible}
        aria-label={
          home
            ? 'Grand Atrium. WASD to walk, drag to look, O to view the oculus, V for the upper loggia, Escape to return.'
            : '3D museum. Drag to look around, tap the floor to walk or use W A S D. Press 1 to 6 to face a work.'
        }
      />
      {children}
    </Context.Provider>
  )
}
