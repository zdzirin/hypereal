import { useMemo, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import { ArrowRight, ArrowUpRight, Bookmark, ChevronDown, Compass, Search, X } from 'lucide-react'
import { adjacent, getExhibition, roomAddress, walkOrder } from '../../shared/rooms'
import { accession, prettyDate, type Exhibition, type Visit } from '../../shared/museum'
import { pairedEntry } from '../../shared/register'
import { useMuseum } from '../state'
import { Art } from './Art'
import { LongArrow, Mark } from './Chrome'
import { media, matchesMedium } from './medium'
import './catalogue.css'

export function workId({ exhibit, index }: Visit) {
  return exhibit.id + '.' + (index + 1)
}

export function findWork(catalog: Exhibition[], key: string): Visit | undefined {
  const match = /^((?:r\d+)|(?:\d{4}-\d{2}-\d{2}))\.([1-6])$/.exec(key)
  if (!match) return
  const exhibit = getExhibition(catalog, match[1])
  const index = Number(match[2]) - 1
  if (exhibit?.works[index]) return { exhibit, index }
}

export function Save({ item }: { item: Visit }) {
  const { toggleSaved, saved } = useMuseum()
  const key = workId(item)
  const active = saved.includes(key)
  return (
    <button
      className="save icon-button"
      title={active ? 'Remove from saved works' : 'Save work'}
      onClick={() => toggleSaved(key)}
      aria-label={active ? 'Remove from saved works' : 'Save work'}
      aria-pressed={active}
    >
      <Bookmark size={18} fill={active ? 'currentColor' : 'none'} />
    </button>
  )
}

function Tile({ item }: { item: Visit }) {
  const [params] = useSearchParams()
  const work = item.exhibit.works[item.index]
  const target = new URLSearchParams(params)
  target.set('work', workId(item))
  return (
    <article className="tile">
      <Link className="tile-link" to={'?' + target} state={{ fromArt: true }}>
        <figure>
          <Art work={work} quality="small" />
        </figure>
        <h3>{work.title}</h3>
        <p>
          {work.artist}, {work.year}
        </p>
      </Link>
      <Save item={item} />
    </article>
  )
}

export function Works({ items }: { items: Visit[] }) {
  return (
    <div className="works">
      {items.map((item) => (
        <Tile key={workId(item)} item={item} />
      ))}
    </div>
  )
}

export function Footer() {
  return (
    <footer className="colophon">
      <Link to="/">
        <Mark size={32} />
        Hypereal
      </Link>
      <Link to="/rooms">
        Find a room <Compass size={19} />
      </Link>
      <Link to="/about">
        About the museum <ArrowUpRight size={16} />
      </Link>
    </footer>
  )
}

export function ExhibitionCard({ entry }: { entry: Exhibition }) {
  return (
    <Link className="edition-card" to={'/exhibitions/' + entry.id}>
      <figure>
        <Art work={entry.works[0]} quality="gallery" />
      </figure>
      <p className="eyebrow">{prettyDate(entry.id, 'short')}</p>
      <h3>
        {entry.title}
        <ArrowUpRight size={23} />
      </h3>
    </Link>
  )
}

export function Exhibitions() {
  const { catalog, today } = useMuseum()
  const [current, ...archive] = catalog
  const [count, setCount] = useState(12)
  return (
    <main className="page">
      <div className="page-heading">
        <h1>Exhibitions</h1>
        <p>One new room, every day.</p>
      </div>
      <section className="featured">
        <Link to={'/exhibitions/' + current.id} className="cover">
          <Art eager work={current.works[0]} quality="full" />
        </Link>
        <div className="featured-copy">
          <span className="eyebrow">
            <span className="spark" />
            {today === current.id ? 'On view today' : 'Latest exhibition'}
          </span>
          <h2>{current.title}</h2>
          <p>{current.intro}</p>
          <Link to={'/exhibitions/' + current.id} className="button primary">
            View exhibition <LongArrow />
          </Link>
        </div>
      </section>
      <div className="section-label">
        <h2>Past exhibitions</h2>
      </div>
      <div className="editions">
        {archive.slice(0, count).map((entry) => (
          <ExhibitionCard key={entry.id} entry={entry} />
        ))}
      </div>
      {count < archive.length && (
        <button className="button more" onClick={() => setCount(count + 12)}>
          Earlier exhibitions <ChevronDown size={17} />
        </button>
      )}
      <Footer />
    </main>
  )
}

export function Edition({ entry }: { entry: Exhibition }) {
  const { catalog, today } = useMuseum()
  const next = adjacent(walkOrder(catalog), entry.id, 1)!
  return (
    <main className="page edition">
      <Link className="text-link back-link" to="/exhibitions">
        <LongArrow back /> All exhibitions
      </Link>
      <div className="edition-intro">
        <div>
          <span className="eyebrow">
            <span className="spark" />
            {today === entry.id ? 'On view today · ' : ''}
            {prettyDate(entry.id)}
          </span>
          <h1>{entry.title}</h1>
        </div>
        <div className="featured-copy">
          <p>{entry.intro}</p>
          <Link className="button primary" to={'/museum/' + entry.id}>
            Walk the gallery <LongArrow />
          </Link>
        </div>
      </div>
      <div className="section-label">
        <h2>Works on view</h2>
        <span className="eyebrow">{entry.works.length} works</span>
      </div>
      <Works items={entry.works.map((_, index) => ({ exhibit: entry, index }))} />
      <div className="next-edition">
        <span className="eyebrow">Next exhibition</span>
        <Link to={'/exhibitions/' + next.id}>
          {next.title} <LongArrow />
        </Link>
      </div>
      <Footer />
    </main>
  )
}

function clean(text: string) {
  return text
    .toLocaleLowerCase('en')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '')
}

export function Collection() {
  const { saved, catalog } = useMuseum()
  const [params, setParams] = useSearchParams()
  const query = params.get('q') || ''
  const medium = params.get('medium') || ''
  const onlySaved = params.has('saved')
  const [count, setCount] = useState(30)
  const bookmarks = onlySaved ? saved : null
  const full = useMemo(
    () =>
      bookmarks
        ? bookmarks.map((key) => findWork(catalog, key)).filter((item): item is Visit => !!item)
        : catalog.flatMap((exhibit) => exhibit.works.map((_, index) => ({ exhibit, index }))),
    [catalog, bookmarks],
  )
  // Build the text index only on the first search. Reuse the normalized text
  // while someone types, and release it with the collection view.
  const indexText = useMemo(() => new WeakMap<Visit, string>(), [])
  const items = useMemo(() => {
    const words = clean(query.trim()).split(/\s+/).filter(Boolean)
    if (!words.length && !medium) return full
    return full.filter((item) => {
      const { exhibit, index } = item
      const work = exhibit.works[index]
      if (medium && matchesMedium(work.medium) !== medium) return false
      if (!words.length) return true
      let haystack = indexText.get(item)
      if (haystack === undefined) {
        haystack = clean(
          [
            exhibit.title,
            exhibit.id,
            work.title,
            work.artist,
            work.medium,
            work.alt,
            work.year,
            pairedEntry(exhibit.id, index)?.number ?? accession(exhibit.id, index),
          ].join(' '),
        )
        indexText.set(item, haystack)
      }
      return words.every((word) => haystack.includes(word))
    })
  }, [full, indexText, query, medium])
  const { pathname } = useLocation()
  function update(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    setParams(next, { replace: key === 'q' })
    setCount(30)
  }
  return (
    <main className="page collection">
      <div className="page-heading">
        <h1>Collection</h1>
        <button
          className={'button saved-toggle' + (onlySaved ? ' active' : '')}
          aria-pressed={onlySaved}
          onClick={() => update('saved', onlySaved ? '' : '1')}
        >
          <Bookmark size={17} fill={onlySaved ? 'currentColor' : 'none'} />
          Saved <span>{saved.length}</span>
        </button>
      </div>
      <div className="filter-bar">
        <div className="lookup">
          <Search size={20} />
          <input
            type="search"
            value={query}
            aria-label="Search the collection"
            autoComplete="off"
            maxLength={96}
            placeholder="Search works, artists or subjects"
            onChange={(e) => update('q', e.target.value)}
          />
          {query && (
            <button className="icon-button" aria-label="Clear search" onClick={() => update('q', '')}>
              <X size={17} />
            </button>
          )}
        </div>
        <label className="filter-select">
          <select
            aria-label="Filter by medium"
            value={medium}
            onChange={(e) => update('medium', e.target.value)}
          >
            <option value="">All media</option>
            {media.map((name) => (
              <option key={name}>{name}</option>
            ))}
          </select>
          <ChevronDown size={16} />
        </label>
      </div>
      <div className="results">
        <h2 className="eyebrow">
          <span role="status">
            {items.length} {onlySaved ? 'saved ' : ''}
            {items.length === 1 ? 'work' : 'works'}
          </span>
        </h2>
        {query.trim() ? (
          <Link to={'/museum/' + roomAddress(query)}>
            Find a room for “<b>{query}</b>” <ArrowUpRight size={16} />
          </Link>
        ) : onlySaved ? (
          <Link to={pathname}>
            All works <ArrowRight size={15} />
          </Link>
        ) : null}
      </div>
      {!!items.length ? (
        <Works items={items.slice(0, count)} />
      ) : (
        <div className="empty">
          <h2>{onlySaved && !saved.length ? 'Your own collection' : 'No works found'}</h2>
          <p>
            {onlySaved && !saved.length
              ? 'Bookmark any work to keep it here on this device.'
              : 'Try a different search or open a room named by your words.'}
          </p>
          <Link className="button" to={pathname}>
            Explore all works <LongArrow />
          </Link>
        </div>
      )}
      {items.length > count && (
        <button className="button more" onClick={() => setCount(count + 30)}>
          Show more <ChevronDown size={18} />
        </button>
      )}
      <Footer />
    </main>
  )
}
