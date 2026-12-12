import { Viewer } from './ui/Viewer'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, Route, Routes, useLocation, useParams } from 'react-router-dom'
import { MuseumContext, readSaved, useCollection, useMuseum, write, type Theme } from './state'
import { Mark, Header } from './ui/Chrome'
import { getExhibition } from '../shared/rooms'
import { Collection, Edition, Exhibitions } from './ui/Catalogue'
import { About, Rooms } from './views/Stories'
import { Picture } from './views/Picture'
import { Gallery } from './views/Gallery'
import { Threshold } from './views/Threshold'
import { setSound } from './sound'

export function App() {
  const { data, error } = useCollection()
  const location = useLocation()
  const [theme, setTheme] = useState<Theme>(
    document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
  )
  const [sound, enableSound] = useState(false)
  const [saved, setSaved] = useState(readSaved)
  const [crossing, setCrossing] = useState(false)
  const [toast, setToast] = useState('')
  const timer = useRef<number>(undefined)
  const notify = useCallback((message: string) => {
    clearTimeout(timer.current)
    setToast(message)
    timer.current = window.setTimeout(() => setToast(''), 2500)
  }, [])
  function toggleSaved(key: string) {
    const adding = !saved.includes(key)
    const next = adding ? [key, ...saved] : saved.filter((k) => k !== key)
    setSaved(next)
    if (write('saved', JSON.stringify(next)))
      notify(adding ? 'Saved to your collection' : 'Removed from saved works')
    else notify('Saved for this visit only')
  }
  function toggleTheme() {
    const next = theme === 'dark' ? 'light' : 'dark'
    setTheme(next)
    write('theme', next)
  }
  function toggleSound() {
    enableSound(!sound)
    void setSound(!sound).catch(() => {
      enableSound(false)
      notify('Audio is unavailable on this device')
    })
  }
  const mode = location.pathname.startsWith('/museum/') ? 'dark' : theme
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = mode
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', mode === 'dark' ? '#121311' : '#f4f1eb')
  }, [mode])
  useEffect(() => {
    const onStorage = () => setSaved(readSaved())
    const onVisible = () => {
      if (sound) void setSound(!document.hidden)
    }
    document.addEventListener('visibilitychange', onVisible)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener('storage', onStorage)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [sound])
  useEffect(() => {
    if (!location.pathname.startsWith('/museum/')) setCrossing(false)
    window.scrollTo(0, 0)
  }, [location.pathname])
  useEffect(() => {
    if (location.pathname.startsWith('/museum/')) return
    const [section, id] = location.pathname.slice(1).split('/')
    const headings: Record<string, string> = {
      rooms: 'Find a room',
      about: 'About',
      collection: 'Collection',
      exhibitions: 'Exhibitions',
    }
    const pageTitle =
      section === 'rooms' && id === 'picture'
        ? 'The picture index'
        : (id && data && getExhibition(data.catalog, id)?.title) || headings[section]
    document.title = pageTitle ? pageTitle + ' · Hypereal' : 'Hypereal — The Infinite Museum'
  }, [location.pathname, data])
  if (!data)
    return (
      <div className="loading">
        <Mark size={62} />
        {error && (
          <>
            <p>The galleries could not be reached.</p>
            <button className="button" onClick={() => window.location.reload()}>
              Try again
            </button>
          </>
        )}
      </div>
    )
  return (
    <MuseumContext.Provider
      value={{ ...data, theme, toggleTheme, sound, toggleSound, saved, toggleSaved, notify }}
    >
      {!location.pathname.startsWith('/museum/') && <Header />}
      {(location.pathname === '/' || crossing) && (
        <Threshold crossing={crossing} onCrossing={setCrossing} />
      )}
      <Routes>
        <Route path="/" element={null} />
        <Route path="/exhibitions" element={<Exhibitions />} />
        <Route path="/exhibitions/:id" element={<ExhibitionRoute />} />
        <Route path="/collection" element={<Collection />} />
        <Route path="/rooms" element={<Rooms />} />
        <Route path="/rooms/picture" element={<Picture />} />
        <Route path="/about" element={<About />} />
        <Route path="/museum/:id" element={<Gallery />} />
        <Route path="*" element={<Missing />} />
      </Routes>
      <Viewer />
      <div role="status" aria-live="polite" className={'toast' + (toast ? ' shown' : '')}>
        {toast}
      </div>
    </MuseumContext.Provider>
  )
}

export function Missing() {
  return (
    <main className="loading">
      <p>That room is missing from the plans.</p>
      <Link to="/" className="button">
        Back to the entrance
      </Link>
    </main>
  )
}

function ExhibitionRoute() {
  const { catalog } = useMuseum()
  const { id } = useParams()
  const entry = getExhibition(catalog, id)
  return entry ? <Edition entry={entry} /> : <Missing />
}
