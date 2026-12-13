import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  FlipHorizontal2,
  Link2,
  Maximize2,
  X,
} from 'lucide-react'
import { accession, type Visit } from '../../shared/museum'
import { pairedEntry } from '../../shared/register'
import { patternOf } from '../../shared/picture'
import { useMuseum } from '../state'
import { Magnifier } from './Magnifier'
import { Art } from './Art'
import { findWork, Save, workId } from './Catalogue'
import { Mark } from './Chrome'
import { backing } from './medium'
import { PROCESSION, TENANT, randomSource } from '../../shared/rooms'
import { copyLink } from './copy'
import './viewer.css'

const receipts = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']

function VersoHeading({ room, index }: { room: string; index: number }) {
  if (room === TENANT) {
    return (
      <div className="receipt-heading">
        14 Rua da Dobra <small>Nº {String(317 + index)}</small>
      </div>
    )
  }
  if (room === PROCESSION) {
    // Six different states of the block. The narrow yellow rim survives totality.
    return (
      <div className="procession-heading">
        <svg viewBox="0 0 88 30" aria-hidden="true">
          {[15, 44, 73].map((x, i) => (
            <g key={i} transform={'translate(' + x + ',15)'}>
              <circle r="13" fill="#edb808" />
              {i === 2 && (
                <svg viewBox="-13 -13 26 26" x="-13" y="-13" width="26" height="26">
                  <circle r="12" cx={26 - 5.2 * index} fill="currentColor" />
                </svg>
              )}
            </g>
          ))}
        </svg>
        Rovan · 1926
      </div>
    )
  }
  return (
    <div>
      <Mark size={24} />
      Hypereal
    </div>
  )
}

export function Viewer() {
  const { catalog } = useMuseum()
  const [search, setSearch] = useSearchParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const id = search.get('work')
  const item = id ? findWork(catalog, id) : undefined
  if (!id) return null
  const close = () => {
    window.dispatchEvent(new CustomEvent('hypereal:viewer-close'))
    if (state?.fromArt) navigate(-1)
    else {
      const next = new URLSearchParams(search)
      next.delete('work')
      next.delete('side')
      setSearch(next, { replace: true })
    }
  }
  if (!item)
    return (
      <div className="unlisted">
        <h2>This work is off view.</h2>
        <button className="button" onClick={close}>
          Return
        </button>
      </div>
    )
  return <ObjectView item={item} close={close} />
}

function ObjectView({ item, close }: { item: Visit; close: () => void }) {
  const { exhibit, index } = item
  const [params, setParams] = useSearchParams()
  const { state, pathname } = useLocation()
  const work = exhibit.works[index]
  const key = workId(item)
  const pair = pairedEntry(exhibit.id, index)
  const documentKind = exhibit.id === TENANT ? 'rent' : exhibit.id === PROCESSION ? 'directions' : ''
  const forward =
    index === exhibit.works.length - 1 && (exhibit.id === TENANT || exhibit.id === PROCESSION)
  const cloth = index === 0 && patternOf(exhibit.id) !== undefined
  const number = pair?.number ?? accession(exhibit.id, index)
  const tilt = randomSource(key + 'tilt')() * 5.4 - 2.7
  const lightSky = params.get('sky') === 'light'
  const turned = params.get('side') === 'back'
  const [zoom, setZoom] = useState(false)
  const [copied, setCopied] = useState(false)
  const [manual, setManual] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const scroll = useRef<HTMLDivElement>(null)
  const copyTimer = useRef<number>(undefined)
  const finger = useRef<{ x: number; y: number } | undefined>(undefined)
  const { saved } = useMuseum()
  const active = saved.includes(key)
  const turn = useCallback(() => {
    const search = new URLSearchParams(params)
    if (turned) search.delete('side')
    else search.set('side', 'back')
    setParams(search, { replace: true, state })
    setCopied(false)
    setManual('')
  }, [params, setParams, state, turned])
  const change = useCallback(
    (by: number) => {
      const next = (index + by + exhibit.works.length) % exhibit.works.length
      const search = new URLSearchParams(params)
      search.set('work', workId({ exhibit, index: next }))
      search.delete('side')
      setParams(search, { replace: true, state })
      setCopied(false)
      setManual('')
      scroll.current?.scrollTo(0, 0)
    },
    [exhibit, index, params, setParams, state],
  )
  useEffect(() => {
    const node = dialog.current!
    node.showModal()
    node.focus({ preventScroll: true })
    return () => {
      clearTimeout(copyTimer.current)
      node.close()
    }
  }, [])
  useEffect(() => {
    const handle = (e: KeyboardEvent) => {
      if (zoom || e.metaKey || e.ctrlKey || e.altKey || e.target instanceof HTMLInputElement) return
      if (e.key === 'ArrowRight') change(1)
      if (e.key === 'ArrowLeft') change(-1)
      if (e.key === 'f') turn()
      if (e.key === 'z' && !turned) setZoom(true)
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [zoom, turned, turn, change])
  async function copy() {
    const url = new URL('/exhibitions/' + exhibit.id, location.origin)
    url.searchParams.set('work', key)
    if (turned) url.searchParams.set('side', 'back')
    if (await copyLink(url.href, dialog.current)) {
      setManual('')
      setCopied(true)
      clearTimeout(copyTimer.current)
      copyTimer.current = window.setTimeout(() => setCopied(false), 2300)
    } else {
      setManual(url.href)
    }
  }
  return (
    <dialog
      ref={dialog}
      className="viewer"
      aria-label={work.title}
      onCancel={(e) => {
        e.preventDefault()
        if (zoom) setZoom(false)
        else close()
      }}
    >
      <div className="viewer-frame" inert={zoom}>
        <header className="viewer-head">
          <Link to={'/exhibitions/' + exhibit.id} replace className="source-link">
            <Mark size={32} />
            <span>{exhibit.title}</span>
            <ArrowUpRight size={15} />
          </Link>
          <span aria-live="polite" className="save-note">
            {copied ? 'Link copied' : active ? 'Saved' : ''}
          </span>
          <Save item={item} />
          <button
            className="icon-button"
            onClick={copy}
            title="Copy link"
            aria-label={copied ? 'Link copied' : 'Copy link'}
          >
            {copied ? <Check /> : <Link2 />}
          </button>
          <button className="icon-button ring" onClick={close} aria-label="Close artwork">
            <X />
          </button>
        </header>
        <div className="viewer-body" ref={scroll}>
          <div className="object" key={key} style={{ '--ratio': work.ratio } as CSSProperties}>
            <div
              className="stage"
              onTouchStart={(e) => {
                finger.current =
                  e.touches.length === 1
                    ? { x: e.touches[0].clientX, y: e.touches[0].clientY }
                    : undefined
              }}
              onTouchEnd={(e) => {
                const start = finger.current
                finger.current = undefined
                if (!start) return
                const x = e.changedTouches[0].clientX - start.x,
                  y = e.changedTouches[0].clientY - start.y
                if (Math.abs(x) > 60 && Math.abs(x) > Math.abs(y) * 1.6) change(x > 0 ? -1 : 1)
              }}
            >
              <div className={'artifact' + (turned ? ' turned' : '')}>
                <button
                  aria-label="Enlarge artwork"
                  inert={turned}
                  className="obverse"
                  onClick={() => setZoom(true)}
                >
                  <Art work={work} quality="full" eager />
                </button>
                <div inert={!turned} className={'reverse ' + backing(work.medium)}>
                  <div
                    className={'docket ' + documentKind}
                    aria-hidden="true"
                    style={{ transform: 'rotate(' + tilt + 'deg)' }}
                  >
                    <VersoHeading room={exhibit.id} index={index} />
                    <p>{work.reverse}</p>
                    <span>
                      {number}
                      {exhibit.id === TENANT && (
                        <b className="paid">
                          Paid <small>{receipts[index]} 1911</small>
                        </b>
                      )}
                      {pair && <b className="imprint">Duplicate</b>}
                    </span>
                  </div>
                  <button className="return-front" aria-label="Return to front" onClick={turn} />
                </div>
              </div>
            </div>
            <div className="object-tools">
              <button onClick={turn} className="text-link">
                <FlipHorizontal2 size={17} />
                {turned ? 'View front' : 'Turn over'}
              </button>
              <span className="divider" />
              {turned && pair ? (
                <Link
                  className="text-link follow-number"
                  to={'/museum/' + pair.destination + (lightSky ? '?sky=light' : '')}
                  state={{ face: 0 }}
                  title="See the other work filed under this number"
                >
                  Follow number <ArrowUpRight size={16} />
                </Link>
              ) : turned && forward ? (
                <Link
                  className="text-link follow-number"
                  to={'/museum/' + exhibit.id + '?view=bridge' + (lightSky ? '&sky=light' : '')}
                  state={{ outside: true }}
                >
                  {exhibit.id === TENANT ? 'Follow the address' : 'Follow the procession'}{' '}
                  <ArrowUpRight size={16} />
                </Link>
              ) : turned && cloth ? (
                <Link className="text-link follow-number" to={'/rooms/picture?room=' + exhibit.id}>
                  Trace pattern <ArrowUpRight size={16} />
                </Link>
              ) : (
                <button
                  onClick={() => {
                    if (turned) turn()
                    setZoom(true)
                  }}
                  className="text-link"
                >
                  <Maximize2 size={15} />
                  Zoom
                </button>
              )}
            </div>
          </div>
          <div className="description" aria-live="polite">
            <div className="label-text" key={key}>
              <span className="eyebrow">
                {work.artist} · {work.year}
              </span>
              <h1>{work.title}</h1>
              <p className="medium">{work.medium}</p>
              <p className="story">{turned ? work.reverse : work.label}</p>
              <span className="accession">
                {turned
                  ? pair
                    ? 'Duplicate accession'
                    : exhibit.id === TENANT
                      ? 'Rent receipt'
                      : exhibit.id === PROCESSION
                        ? 'Procession notes'
                        : 'Note on reverse'
                  : 'Accession'}{' '}
                / {number}
              </span>
              {manual && (
                <input
                  readOnly
                  aria-label="Artwork link"
                  value={manual}
                  onFocus={(e) => e.currentTarget.select()}
                />
              )}
            </div>
          </div>
        </div>
        <footer className="viewer-foot">
          <div className="object-paging">
            <button className="icon-button ring" aria-label="Previous work" onClick={() => change(-1)}>
              <ArrowLeft />
            </button>
            <span>
              {String(index + 1).padStart(2, '0')} <i>/</i>{' '}
              {String(exhibit.works.length).padStart(2, '0')}
            </span>
            <button className="icon-button ring" aria-label="Next work" onClick={() => change(1)}>
              <ArrowRight />
            </button>
          </div>
          {pathname.startsWith('/museum/') ? (
            <button className="text-link" onClick={close}>
              Back to room
            </button>
          ) : (
            <Link className="text-link" to={'/museum/' + exhibit.id} state={{ face: index }}>
              Walk the gallery <ArrowUpRight size={16} />
            </Link>
          )}
        </footer>
      </div>
      {zoom && <Magnifier work={work} close={() => setZoom(false)} />}
    </dialog>
  )
}
