import { WORK_COUNT, type Exhibition, type Work } from './museum'
import { patternOf } from './picture'
import { otherRecord } from './register'
export { roomAddress } from './address'

export function randomRoom() {
  const [value] = crypto.getRandomValues(new Uint32Array(1))
  return 'r' + value
}

export function randomSource(seed: string) {
  let state = 2166136261
  for (let i = 0; i < seed.length; i++) state = Math.imul(state ^ seed.charCodeAt(i), 16777619)
  return () => {
    state = (state + 0x6d2b79f5) | 0
    let n = Math.imul(state ^ (state >>> 15), 1 | state)
    n = (n + Math.imul(n ^ (n >>> 7), 61 | n)) ^ n
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296
  }
}

const adjectives = [
  'Borrowed',
  'Split',
  'Fugitive',
  'Folded',
  'Second',
  'Latent',
  'Distant',
  'Counterfeit',
  'Apparent',
  'Absent',
  'Residual',
  'Floating',
  'Porous',
  'Parallel',
  'Tidal',
  'Soft',
]
const nouns = [
  'Horizons',
  'Intervals',
  'Tides',
  'Signs',
  'Distances',
  'Seasons',
  'Chords',
  'Territories',
  'Climates',
  'Arguments',
  'Suns',
  'Apparitions',
  'Parallels',
  'Constellations',
  'Letters',
  'Instruments',
  'Silences',
]
const origins = [
  'Six proofs pulled from a press that was dismantled before it was built.',
  'The diagrams of a language that can only be read in passing.',
  'Six attempts to recover the view from a window since bricked shut.',
  'A sequence of small experiments in how far a line can travel from its starting point.',
  'A folder of studies, found behind a painting that belonged to a different museum.',
  'A record of the slow movement of six shadows across an observatory floor.',
  'The six prints arrived inside a rolled map. The map itself was blank.',
  'Studies for the walls of a train that runs overnight between two identical cities.',
  'Six plates from a book owned by a lighthouse keeper. The rest of the volume was given over to the weather.',
  'Documents of a country that survived in the memories of its emigrants for exactly one generation.',
  'A set of impressions found under the blotter of the museum’s first director.',
  'The illustrations from a handbook for apprentice forgers. Each copy of the handbook differs slightly.',
  'A travel diary in six impressions. Only the impressions made it home.',
  'A proof for each of the six days that went missing from a printer’s calendar.',
]
const studies = [
  [
    'Shore',
    'A succession of ridges outlined in fine ink.',
    'Each line describes the place the water reached on a different morning.',
    'The nearest coast lies eight hundred miles away.',
  ],
  [
    'Meridian',
    'Circles trace a shifting, curved path through a field of colour.',
    'The centre moves by a fraction at every turn. After a hundred turns the eye begins to see a solid form.',
    'One revolution too many. See the missing plate.',
  ],
  [
    'Score',
    'A grid of interrupted black and coloured marks.',
    'The columns give the order of the notes. Their lengths were left to the player.',
    'The last row can be heard only by an empty room.',
  ],
  [
    'Transit',
    'A geometric composition of discs, bars and intersecting arcs.',
    'These objects occupy the same space at slightly different times. The paper remembers every position.',
    'The curator’s tracing shows an additional circle.',
  ],
  [
    'Drift',
    'A current made of thousands of fine strokes.',
    'A small disturbance travels through a field of short marks. No two marks follow quite the same course.',
    'The direction of the current changes when the book is closed.',
  ],
  [
    'Occultation',
    'A dark sun descends over a broken reflection.',
    'A sequence of narrow strokes holds the light still just above the water.',
    'The original sun was sold separately.',
  ],
  [
    'Ephemeris',
    'Stars, fine concentric arcs and a new constellation on a dark field.',
    'This chart was devised for a voyage through the southern sea. The stars joined by the thinnest lines appear together only once in a lifetime.',
    'All the sightings were made indoors.',
  ],
  [
    'Undergrowth',
    'Pale stems divide into delicate pairs of leaves on a deep blue ground.',
    'The printer pinned the first cutting under glass at dawn. In the time it took to make the exposure, the plant had grown another pair of leaves.',
    'The gardener denies that this species ever flowered.',
  ],
  [
    'Loggia',
    'An arched doorway, a flight of steps and an unusually long shadow.',
    'After the house was demolished, the shadow of the arch continued to fall across the square. The print records the shadow at four in the afternoon.',
    'Architect’s proposal, unbuilt.',
  ],
  [
    'Quarter',
    'An intricately divided city seen from directly above.',
    'The plate was cut by a postman. He worked from the order of the houses on his morning round, fitting the streets into the space left over.',
    'Return to sender. No such street.',
  ],
  [
    'Interference',
    'Long threads of coloured ink overlap in a fluttering band.',
    'One set of lines follows the threads of a curtain. The other follows their reflection in the window. A third pattern hangs between them.',
    'Cut for a window on the opposite side of the house.',
  ],
  [
    'Afterlight',
    'Bands of distant hills coloured with countless stippled dots.',
    'The printer used a separate pin for every shade. Over the course of the winter the pins wore down and the distant hills grew soft.',
    'First state. All later impressions are sharper.',
  ],
  [
    'Geode',
    'An irregular oval vein of colour built from looping contours.',
    'A surveyor tracing a fault in a stone kept finding smaller faults inside it. This is the point at which the pencil became too thick to proceed.',
    'Actual size of the island.',
  ],
  [
    'Selvedge',
    'Angular pieces of printed cloth arranged in a geometric quilt.',
    'Offcuts from the binding of an atlas have been stitched into a new world. One corner still carries the slope of the northern coast.',
    'No two pieces come from the same book.',
  ],
  [
    'Assembly',
    'A flock of tiny birds twists above a still strip of water.',
    'Once each autumn the birds describe a dark figure above the salt pans. Six people watched from the bank and produced six different outlines.',
    'All six depositions are in the same hand.',
  ],
  [
    'Counterweight',
    'Rounded ink shapes balance on a very small point of contact.',
    'The lowest stone came from the printer’s pocket. Each of the others was added to the stack after the preceding impression had dried.',
    'The stones were suspended from above.',
  ],
  [
    'Chamber',
    'A shell with a spiral of fine ridged chambers drawn in ink.',
    'The smallest chamber holds a single grain of sand. Each following chamber holds the memory of its predecessor at a slightly larger scale.',
    'Section through the stairwell of the former museum.',
  ],
  [
    'Alluvium',
    'A river threads through a pale field of tiny marks and hatch lines.',
    'Traces of an earlier course can still be seen on either bank. The printer cut the bends of the river anew after every flood.',
    'The original plate has been dry for three hundred years.',
  ],
] as const

// One impression from each group. The sequence, pigments and marks all
// derive from the address, so revisiting a room needs no stored pixels.
const groups = [
  [0, 11, 14],
  [1, 10, 16],
  [2, 9, 13],
  [3, 8, 15],
  [4, 7, 17],
  [5, 6, 12],
]
export const studyAspect = (index: number) => [1.5, 0.8, 1, 1.25, 0.75, 1.5][index]

export function studyNumber(id: string, index: number) {
  const random = randomSource(id + '/order')
  const order = groups.map((family) => family[Math.floor(random() * family.length)])
  for (let i = order.length - 1; i >= 1; i--) {
    const j = Math.floor(random() * (i + 1))
    const swap = order[i]
    order[i] = order[j]
    order[j] = swap
  }
  return order[index]
}

/** Also supplies a local daily edition if the image service is unavailable. */
export function studiesFor(id: string): Exhibition {
  const random = randomSource(id)
  const pick = (items: string[]) => items[Math.floor(random() * items.length)]
  const title = pick(adjectives) + ' ' + pick(nouns)
  const intro = pick(origins)
  const exhibition: Exhibition = {
    id,
    title,
    intro,
    source: 'algorithm',
    works: Array.from({ length: WORK_COUNT }, (_, index): Work => {
      const [name, alt, label, reverse] = studies[studyNumber(id, index)]
      return {
        title: name + ' ' + Math.floor(random() * 9999 + 1),
        artist: 'The Hypereal Press',
        year: id.startsWith('r') ? 'Undated' : id.slice(0, 4),
        medium: 'Generative print',
        ratio: studyAspect(index),
        image: `seed:${id}/${index}`,
        alt,
        label,
        reverse,
      }
    }),
  }
  // The print studio only knows about the numbered rooms. Seven already
  // have an object hanging in the first place on the wall.
  const record = otherRecord(id)
  if (record) {
    exhibition.title = record.roomTitle
    exhibition.intro = record.intro
    exhibition.works[0] = record.work
  }
  const pattern = patternOf(id)
  if (pattern !== undefined) {
    const count = pattern.toString(2).replaceAll('0', '').length
    exhibition.title = 'The Pattern Room'
    exhibition.intro =
      'The looms in this wing have been still for centuries. A visitor traced the pattern of the first textile just now.'
    exhibition.works[0] = {
      ...exhibition.works[0],
      title: 'A Cloth for the Next Visitor',
      artist: 'Workshop of the Night Weavers',
      medium: 'Indigo, silk and gilt thread on linen',
      ratio: 1,
      alt:
        'A square of deep blue cloth with ' +
        count +
        (count === 1 ? ' square' : ' squares') +
        ' of gold thread and a fine woven border.',
      label:
        'The weavers left one length of cloth for every pattern that could be tied on a loom sixteen knots wide and sixteen deep. The room number describes the position of every gold thread.',
      reverse: 'On loan from the visitor. Received one day before their arrival.',
    }
  }
  return exhibition
}

export function getExhibition(catalog: Exhibition[], id?: string) {
  if (!id) return catalog[0]
  return /^r[NEW]?(0|[1-9]\d*)$/.test(id) ? studiesFor(id) : catalog.find((entry) => entry.id === id)
}

export const ENTRANCE = '2026-12-11'
export const TENANT = '2026-12-04'
export const PROCESSION = '2026-12-03'

// Catalogue pagination is chronological. The permanent wings keep their
// coordinates when a new daily edition arrives at the north entrance.
export function wings(catalog: Exhibition[]) {
  const north = catalog.filter((show) => show.id > ENTRANCE)
  return {
    [-2]: north.length ? north : catalog.slice(0, 1),
    1: catalog.filter((show) => show.id <= ENTRANCE && show.id > TENANT),
    [-1]: catalog.filter((show) => show.id <= TENANT),
  }
}

// Numbered studies beyond the commissioned rooms have their own namespaces.
// The original unbounded r0, r1, ... path and picture addresses never move.
export const studyPrefix = { 1: 'rE', '-1': 'rW', '-2': 'rN', 2: 'r' } as const
export function studyWing(id: string) {
  return id[1] === 'E' ? 1 : id[1] === 'W' ? -1 : id[1] === 'N' ? -2 : 2
}

// Follow the given order through the archive and on into numbered rooms.
export function adjacent(catalog: Exhibition[], id: string, direction: -1 | 1): Exhibition | undefined {
  if (id.startsWith('r')) {
    const wing = studyWing(id)
    const prefix = wing === 2 ? 'r' : id.slice(0, 2)
    const n = BigInt(id.slice(prefix.length)) + BigInt(direction)
    if (n < 0n) return wing === 2 ? catalog.at(-1) : wings(catalog)[wing].at(-1)
    return studiesFor(prefix + n)
  }
  const index = catalog.findIndex((entry) => entry.id === id) + direction
  return index === catalog.length ? studiesFor('r0') : catalog[index]
}
