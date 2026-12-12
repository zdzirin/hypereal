import { useEffect, useRef, useState } from 'react'
import { Download, RotateCcw, X } from 'lucide-react'
import type { Visitor } from '../museum/visitor'
import './camera.css'

type Props = { visitor: Visitor; close: () => void }
export function Camera({ visitor, close }: Props) {
  const [print, setPrint] = useState<{ url: string; id: string; title: string }>()
  const [error, setError] = useState(false)
  const [busy, setBusy] = useState(false)
  const shutter = useRef<HTMLButtonElement>(null)
  const dismiss = useRef<HTMLButtonElement>(null)
  const active = useRef(true)
  useEffect(() => {
    const button = shutter.current
    if (print) dismiss.current?.focus({ preventScroll: true })
    else button?.focus({ preventScroll: true })
    return () => {
      if (print) URL.revokeObjectURL(print.url)
    }
  }, [print])
  useEffect(() => {
    active.current = true
    return () => {
      active.current = false
      visitor.setPaused(false)
    }
  }, [visitor])
  async function take() {
    if (busy) return
    setBusy(true)
    setError(false)
    visitor.setPaused(true)
    try {
      const { blob, id, title } = await visitor.photograph()
      if (active.current) setPrint({ url: URL.createObjectURL(blob), id, title })
    } catch {
      if (!active.current) return
      setError(true)
      visitor.setPaused(false)
    } finally {
      if (active.current) setBusy(false)
    }
  }
  function retake() {
    setPrint(undefined)
    visitor.setPaused(false)
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.metaKey || e.altKey || e.ctrlKey) return
      if (e.key === 'Escape' || e.key.toLowerCase() === 'c') {
        if (print) retake()
        else close()
      }
      if (
        !print &&
        document.activeElement !== dismiss.current &&
        (e.key === 'Enter' || e.code === 'Space')
      ) {
        e.preventDefault()
        void take()
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  return (
    <section className={'camera' + (print ? ' printed' : '')} aria-label="Visitor camera">
      <button
        ref={dismiss}
        className="icon-button ring camera-close"
        onClick={close}
        aria-label="Close camera"
      >
        <X />
      </button>
      {print ? (
        <div className="postcard">
          <img src={print.url} alt={'A postcard from ' + print.title} />
          <div className="print-tools">
            <button className="text-link" onClick={retake}>
              <RotateCcw size={16} /> Retake
            </button>
            <a className="button primary" href={print.url} download={'Hypereal-' + print.id + '.jpg'}>
              <Download size={17} />
              Save postcard
            </a>
          </div>
        </div>
      ) : (
        <>
          <div className="camera-brackets" aria-hidden="true" />
          <span className="camera-tip" role="status">
            {error ? 'Please try another view.' : busy ? 'Printing…' : 'Drag to frame a postcard'}
          </span>
          <button
            ref={shutter}
            className="shutter"
            aria-label="Take photograph"
            disabled={busy}
            onClick={take}
          />
        </>
      )}
    </section>
  )
}
