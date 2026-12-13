import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { ArrowRight, Check, Link2, Map as MapIcon, Scan } from 'lucide-react'
import { Link } from 'react-router-dom'
import { prettyDate } from '../../shared/museum'
import { DELTA, HUB, type Gate, type Tour } from '../museum/labyrinth'
import {
  APOTHEM,
  architecture,
  OCTANT,
  SPAN,
  along,
  axisOf,
  bridgeView,
  lateral,
  mount,
  origin,
  wrap,
  type Pose,
} from '../museum/plan'
import { copyLink } from './copy'
import './plan.css'

type Props = {
  tour: Tour
  viewpoint?: Pose & { field: number }
  focused: number | null
  face: (index: number) => void
  cross: (step: Gate) => void
}

// Match the fixed compass in the world. The visitor rotates within it.
const unit = 8.1
const radius = APOTHEM * unit
const half = (SPAN * unit) / 2
const angleFor = (gate: Gate) => ({ 1: 0, [-1]: 180, 2: 90, [-2]: -90 })[gate]
const compass = { 1: 'East', [-1]: 'West', 2: 'South', [-2]: 'North' }

const line = (r: number) => {
  const corner = r * Math.tan(OCTANT / 2)
  return `M ${r} ${corner} L ${corner} ${r} H ${-corner} L ${-r} ${corner} V ${-corner} L ${-corner} ${-r} H ${corner} L ${r} ${-corner}Z`
}

function Pavilion({ gates }: { gates: Gate[] }) {
  return (
    <g>
      <rect
        x="-62"
        y="-62"
        width="124"
        height="124"
        rx="1"
        strokeWidth=".65"
        opacity=".45"
        fill="var(--paper)"
      />
      <path d={line(radius)} fill="none" />
      <circle r={2.35 * unit} strokeWidth={0.55} fill="none" opacity=".61" />
      <circle r={3.65 * unit} strokeWidth={0.65} strokeDasharray="1.2 2.1" fill="none" opacity=".67" />
      {gates.map((gate) => (
        <g key={gate} transform={'rotate(' + angleFor(gate) + ')'}>
          <rect x={radius} y={-half} width={3.15 * unit} height={half * 2} fill="var(--paper)" />
          <path d={'M' + (radius - 2) + ' -10h29v20h-29'} stroke="none" fill="var(--paper)" />
          {[0, 3].map((n) => (
            <path key={n} d={'M' + (radius + 1.05 * n * unit) + ' -23v13m0 20v13'} />
          ))}
          <path d={'M' + radius + ' -10h25m0 20h-25'} strokeWidth={1.6} />
        </g>
      ))}
    </g>
  )
}

function Atlas({ tour, scale }: { tour: Tour; scale: number }) {
  return (
    <g strokeWidth="1.3">
      {tour.tiles.map(({ u, v, rank, gates, hubGate, exhibit }) => (
        <g
          key={rank.toString()}
          transform={'translate(' + u * scale + ' ' + v * scale + ')'}
          opacity={rank === tour.center.rank ? 1 : Math.abs(u) + Math.abs(v) === 1 ? 0.85 : 0.47}
        >
          {gates.map((gate) => (
            <g key={gate} transform={'rotate(' + angleFor(gate) + ')'}>
              <path
                d={
                  'M 0 -3 H ' +
                  scale * (exhibit === HUB || gate === hubGate ? 1 : 0.5) +
                  'M 0 3 H ' +
                  scale * (exhibit === HUB || gate === hubGate ? 1 : 0.5)
                }
              />
            </g>
          ))}
          {exhibit === HUB ? (
            <circle r="28" fill="var(--paper)" />
          ) : (
            <rect x="-15" y="-15" width="30" height="30" rx="1" fill="var(--paper)" />
          )}
          <circle r="9" strokeWidth=".7" fill="none" />
          {rank === tour.center.rank && <circle r="5" fill="var(--gold)" />}
        </g>
      ))}
    </g>
  )
}

export function FloorPlan({ tour, viewpoint, focused, face, cross }: Props) {
  const {
    exhibit,
    center: { gates },
  } = tour
  const [wide, setWide] = useState(false)
  const mounted = exhibit.works.map((work, i) => mount(i, work.ratio, gates, architecture(exhibit)))
  const visitor = viewpoint ?? { ...origin(false), field: 1.45 }
  const [copied, setCopied] = useState(false)
  const [manual, setManual] = useState('')
  const [hint, setHint] = useState('')
  const timer = useRef(0)
  useEffect(() => () => clearTimeout(timer.current), [])
  async function copy(event: MouseEvent<HTMLButtonElement>) {
    const site = tour.outlook
    const onBridge =
      site &&
      along(site.side, visitor) > 10.5 &&
      Math.abs(wrap(visitor.yaw - bridgeView(site.side, 1, site.view).yaw)) < 0.66
    const room = onBridge ? site.owner : exhibit.id
    const url = new URL('/museum/' + room + (onBridge ? '?view=bridge' : ''), location.origin).href
    if (!(await copyLink(url, event.currentTarget))) {
      setManual(url)
      return
    }
    setCopied(true)
    setManual('')
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setCopied(false), 2500)
  }
  const dx = Math.cos(visitor.field * 0.5) * 28,
    dy = Math.sin(visitor.field * 0.5) * 28
  const station =
    'translate(' +
    axisOf(visitor) * unit +
    ' ' +
    lateral(visitor) * unit +
    ') rotate(' +
    ((visitor.yaw - OCTANT) * 180) / Math.PI +
    ')'
  const scale = tour.center.hubGate ? 60 : 78
  return (
    <section className="floor-plan" aria-label="Floor plan">
      <div className="drawing">
        <svg
          viewBox="-200 -154 400 308"
          aria-hidden="true"
          stroke="currentColor"
          strokeWidth=".85"
          fill="none"
        >
          {wide ? (
            <Atlas tour={tour} scale={scale} />
          ) : (
            <>
              {gates.map((gate) => (
                <g key={gate} transform={'rotate(' + angleFor(gate) + ')'}>
                  <path d="M 59 -10 H 200 M 59 10 H 200" opacity=".55" />
                  <path d="M 0 0 H 200" strokeDasharray="1 3" opacity=".6" />
                  {Array.from({ length: 11 }, (_, i) => (
                    <path key={i} d={'M' + (88 + i * 10) + ' -10v20'} opacity=".19" />
                  ))}
                </g>
              ))}
              <Pavilion gates={gates} />
              {mounted.map(({ angle, width, offset }, i) => (
                <path
                  key={i}
                  strokeWidth="3"
                  transform={'rotate(' + ((angle - OCTANT) * 180) / Math.PI + ')'}
                  stroke={focused === i ? 'var(--gold)' : 'currentColor'}
                  d={'M' + (radius - 4) + ' ' + (offset - width * 0.5) * unit + 'v' + width * unit}
                />
              ))}
              <g transform={station} stroke="var(--gold)">
                <path
                  d={'M0 0 L' + dx + ' ' + -dy + ' A28 28 0 0 1 ' + dx + ' ' + dy + ' Z'}
                  fill="var(--gold)"
                  fillOpacity=".23"
                  strokeWidth={0.7}
                />
                <circle r="6" stroke="var(--paper)" strokeWidth="2" fill="var(--gold)" />
              </g>
            </>
          )}
        </svg>
        {!wide &&
          exhibit.works.map((work, i) => {
            const angle = mounted[i].angle - OCTANT + Math.sign(mounted[i].offset) * 0.305
            return (
              <button
                className="plan-index"
                key={i}
                aria-label={String(i + 1).padStart(2, '0') + ' · Face ' + work.title}
                aria-pressed={focused === i}
                onClick={() => face(i)}
                onPointerEnter={() => setHint(work.title)}
                onPointerLeave={() => setHint('')}
                onFocus={() => setHint(work.title)}
                onBlur={() => setHint('')}
                style={{
                  left: 50 + 23.6 * Math.cos(angle) + '%',
                  top: 50 + 30.65 * Math.sin(angle) + '%',
                }}
              >
                {String(i + 1).padStart(2, '0')}
              </button>
            )
          })}
        {gates.map((gate) => {
          const title = tour.neighbours[gate]?.title || 'Entrance'
          const [u, v] = DELTA[gate]
          const length = gate === tour.center.hubGate ? scale * 2 : scale
          return (
            <button
              key={gate}
              className={
                'plan-cross ' +
                (gate === tour.back ? 'back' : gate === tour.onward ? 'onward' : 'branch')
              }
              aria-label={'Walk to ' + title}
              style={{
                left: 50 + u * (wide ? length / 4 : 39) + '%',
                top: 50 + v * (wide ? length / 3.08 : 40) + '%',
              }}
              onPointerEnter={() => setHint(title)}
              onPointerLeave={() => setHint('')}
              onFocus={() => setHint(title)}
              onBlur={() => setHint('')}
              onClick={() => cross(gate)}
            >
              <ArrowRight size={18} style={{ transform: 'rotate(' + angleFor(gate) + 'deg)' }} />
            </button>
          )
        })}
        {hint && <div className="plan-hint">{hint}</div>}
      </div>
      <button
        className="map-scale text-link"
        onClick={() => {
          setHint('')
          setWide(!wide)
        }}
      >
        {wide ? (
          <>
            <Scan size={16} /> This room
          </>
        ) : (
          <>
            <MapIcon size={16} /> Surrounding rooms
          </>
        )}
      </button>
      <div className="plan-row">
        <Link to={'/exhibitions/' + exhibit.id}>
          <div className="eyebrow">
            <span className="spark" />
            <span>You are here</span> <span className="plan-id">{prettyDate(exhibit.id, 'short')}</span>
          </div>
          <h3>{exhibit.title}</h3>
        </Link>
        <button
          className="icon-button"
          aria-label={copied ? 'Room link copied' : 'Copy room link'}
          title="Copy room link"
          onClick={copy}
        >
          {copied ? <Check /> : <Link2 />}
        </button>
        {copied && <p role="status">Room link copied</p>}
      </div>
      {manual && (
        <input
          readOnly
          aria-label="Room link"
          value={manual}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
      <div className="destinations">
        {gates
          .filter((gate) => tour.neighbours[gate])
          .map((gate) => {
            const title = tour.neighbours[gate]!.title
            return (
              <button
                key={gate}
                aria-label={compass[gate] + ' bridge to ' + title}
                onClick={() => cross(gate)}
              >
                <ArrowRight size={16} style={{ transform: 'rotate(' + angleFor(gate) + 'deg)' }} />
                <span>{compass[gate]}</span>
                <span>{title}</span>
              </button>
            )
          })}
      </div>
    </section>
  )
}
