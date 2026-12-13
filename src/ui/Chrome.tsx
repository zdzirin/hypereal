import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { ArrowUpRight, Bookmark, Moon, Sun, X } from 'lucide-react'
import { useMuseum } from '../state'

export function Mark({ size = 40 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 44 44"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      aria-hidden="true"
    >
      {[14.3, 19.45, 24.55, 29.7].map((x) => (
        <ellipse key={x} cx={x} cy="22" rx="12.4" ry="18.5" />
      ))}
    </svg>
  )
}

export function Wordmark({ onClick }: { onClick?: () => void }) {
  return (
    <Link className="wordmark" to="/" aria-label="Hypereal home" onClick={onClick}>
      <Mark />
      Hypereal
    </Link>
  )
}

export function LongArrow({ back = false }: { back?: boolean }) {
  return (
    <svg
      width="29"
      height="17"
      viewBox="0 0 29 17"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.35"
      aria-hidden="true"
      style={{ transform: back ? 'rotate(180deg)' : undefined }}
    >
      <path d="M0 8.5h27m-7.5-7 7.5 7-7.5 7" />
    </svg>
  )
}

export function SoundSwitch({ compact = false }: { compact?: boolean }) {
  const { sound, toggleSound } = useMuseum()
  return (
    <button
      className={'sound-switch' + (compact ? ' icon-button' : '')}
      aria-pressed={sound}
      aria-label={compact ? 'Sound' : undefined}
      title={sound ? 'Mute ambience' : 'Play ambience'}
      onClick={toggleSound}
    >
      <span className="audio-bars" aria-hidden="true">
        {[5, 11, 17, 9, 14, 6].map((h, i) => (
          <i key={i} style={{ height: h, animationDelay: -0.21 * i + 's' }} />
        ))}
      </span>
      {!compact && <span>Sound {sound ? 'on' : 'off'}</span>}
    </button>
  )
}

export function LightSwitch({
  mode,
  onToggle,
}: { mode?: 'light' | 'dark'; onToggle?: () => void } = {}) {
  const museum = useMuseum()
  const theme = mode ?? museum.theme
  const toggleTheme = onToggle ?? museum.toggleTheme
  const name = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
  return (
    <button className="icon-button light-switch" aria-label={name} title={name} onClick={toggleTheme}>
      {theme === 'dark' ? <Sun size={21} /> : <Moon size={20} />}
    </button>
  )
}

const links = [
  ['/', 'Museum'],
  ['/exhibitions', 'Exhibitions'],
  ['/collection', 'Collection'],
  ['/about', 'About'],
]
export function Header() {
  const [open, setOpen] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const { pathname } = useLocation()
  const { saved } = useMuseum()
  useEffect(() => {
    setOpen(false)
  }, [pathname])
  useEffect(() => {
    if (open) dialog.current?.showModal()
    else dialog.current?.close()
  }, [open])
  const nav = links.map(([url, text]) => (
    <NavLink key={url} end={url === '/'} to={url} onClick={() => setOpen(false)}>
      {text}
    </NavLink>
  ))
  return (
    <header className={'masthead' + (pathname === '/' ? ' masthead-home' : '')}>
      <Wordmark />
      <nav className="top-links" aria-label="Main">
        {nav}
      </nav>
      <div className="utilities">
        <SoundSwitch />
        <span className="divider" />
        <LightSwitch />
        <button className="icon-button menu-toggle" aria-label="Open menu" onClick={() => setOpen(true)}>
          <svg
            width="23"
            height="15"
            viewBox="0 0 23 15"
            aria-hidden="true"
            stroke="currentColor"
            strokeWidth="1.4"
          >
            <path d="M0 4h23M0 11h23" />
          </svg>
        </button>
      </div>
      <dialog className="menu" ref={dialog} onClose={() => setOpen(false)} aria-label="Menu">
        <div className="menu-head">
          <Wordmark onClick={() => setOpen(false)} />
          <button aria-label="Close menu" className="icon-button" onClick={() => setOpen(false)}>
            <X />
          </button>
        </div>
        <nav>
          {nav}
          <Link to="/collection?saved=1" onClick={() => setOpen(false)}>
            <Bookmark size={28} />
            Saved works <sup>{saved.length}</sup>
          </Link>
        </nav>
        <div className="menu-foot">
          <SoundSwitch />
          <Link className="text-link" to="/rooms" onClick={() => setOpen(false)}>
            Find a room <ArrowUpRight size={17} />
          </Link>
        </div>
      </dialog>
    </header>
  )
}
