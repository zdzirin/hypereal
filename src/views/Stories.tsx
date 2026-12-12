import { ArrowRight, Grid2x2Plus, Shuffle } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ENTRANCE, PROCESSION, TENANT, randomRoom, roomAddress, walkOrder } from '../../shared/rooms'
import { useMuseum } from '../state'
import { Footer } from '../ui/Catalogue'
import { LongArrow, Mark } from '../ui/Chrome'
import './stories.css'

export function Rooms() {
  const [term, setTerm] = useState('')
  const navigate = useNavigate()
  return (
    <main className="room-finder">
      <section>
        <span className="eyebrow">The infinite wing</span>
        <h1>
          Find a <em>room</em>
        </h1>
        <p>
          Every word, number or phrase leads to a room of six works. Use the same address to return, or
          give it to someone else.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (term.trim()) navigate('/museum/' + roomAddress(term))
          }}
        >
          <input
            type="text"
            required
            maxLength={80}
            autoComplete="off"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Enter a word or number"
            aria-label="Room address"
          />
          <button
            className="icon-button"
            disabled={!term.trim()}
            aria-label="Enter this room"
            type="submit"
          >
            <ArrowRight />
          </button>
        </form>
        <div className="room-alternatives">
          <button className="text-link" onClick={() => navigate('/museum/' + randomRoom())}>
            <Shuffle size={17} />
            Surprise me
          </button>
          <Link className="text-link" to="/rooms/picture">
            <Grid2x2Plus size={17} /> Find by drawing
          </Link>
        </div>
      </section>
      <figure>
        <img
          src="/architecture/tide.webp"
          alt="A tiny figure stands in the doorway of a concrete structure at sea."
        />
      </figure>
    </main>
  )
}

export function About() {
  const { catalog } = useMuseum()
  return (
    <main className="page about">
      <header>
        <span className="eyebrow">About Hypereal</span>
        <h1>
          What makes an artwork <em>real?</em>
        </h1>
      </header>
      <figure>
        <img
          src="/architecture/atrium.webp"
          alt="A figure contemplates a suspended gold sphere beneath a vaulted ceiling."
        />
        <figcaption>The west atrium, as described by a visitor.</figcaption>
      </figure>
      <article className="essay">
        <Mark size={55} />
        <section>
          <h2>The museum</h2>
          <p>
            Stand in front of a painting long enough and you begin to remember the place. You know the
            colour of the afternoon. You can almost hear what happened just outside the frame.
          </p>
          <p>
            Hypereal is an experiment in that feeling. The artists, dates and histories are inventions.
            The time you spend looking is yours.
          </p>
        </section>
        <section>
          <h2>Getting lost</h2>
          <p>
            Two bridges leave{' '}
            <Link to={'/museum/' + walkOrder(catalog)[0].id}>the entrance gallery</Link>. The east bridge
            leads to the newest exhibition. If you take the south bridge instead, a woman has left a red
            chair in a boarding house. Follow it through the six paintings of{' '}
            <Link to={'/museum/' + TENANT}>The Last Tenant</Link>. Keep the receipts.
          </p>
          <p>
            Across the water from the boarding house, a procession is setting out in the dark. The
            woodcuts in <Link to={'/museum/' + PROCESSION}>How to Carry the Sun</Link> give directions.
            You’ll eventually come back to the entrance. At midnight, one of the rooms you passed through
            will have moved deeper into the <Link to="/exhibitions">archive</Link>.
          </p>
          <p>
            The bridges continue into the <Link to="/rooms">infinite wing</Link>. Here a word or number
            is enough to locate a room. A set of mathematical rules draws the prints anew on every visit,
            following the same instructions each time. The <Link to="/rooms/picture">picture index</Link>{' '}
            goes a step further. Draw a pattern and its stitches give you the address of the room where
            it hangs.
          </p>
          <p>
            A small irregularity in the opening week’s register has gone uncorrected. Seven accession
            numbers appear twice. You can try one, including the full stop, as a room address.
          </p>
          <p>
            One more thing. After looking at <em>The Unmooring</em>, step onto the{' '}
            <Link to={'/museum/' + ENTRANCE + '?view=bridge'}>first bridge</Link> and turn towards the
            light.
          </p>
        </section>
        <section>
          <h2>How it’s made</h2>
          <p>
            Two writers haunt this building. Jorge Luis Borges imagined a library containing every
            possible book. Jean Baudrillard asked what becomes of reality when a copy has no original.
            Hypereal brings those questions to a gallery wall.
          </p>
          <p>
            The founding collection was composed for this museum. Each day a software curator commissions
            six new works with generative AI. Most days, a single invented artist works through one
            predicament in a single medium. Every eighth day, three artists give their own accounts of
            the same event. The images are made with Nano Banana 3. When the studio is offline, the
            Hypereal Press makes an edition of generative prints instead.
          </p>
          <p>
            You can keep <Link to="/collection?saved=1">saved works</Link> in this browser. No account is
            needed.
          </p>
        </section>
        <Link
          to={'/museum/' + walkOrder(catalog)[0].id}
          state={{ entry: true }}
          className="button primary"
        >
          Enter museum <LongArrow />
        </Link>
      </article>
      <Footer />
    </main>
  )
}
