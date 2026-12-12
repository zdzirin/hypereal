import { z } from 'zod'
import { WORK_COUNT } from '../shared/museum'
import { randomSource } from '../shared/rooms'

export const TEXT_MODEL = 'google/gemini-3.8-flash'

const copy = (max: number) => z.string().trim().min(1).max(max)
export const exhibitionPlan = z.object({
  title: copy(54),
  intro: copy(360),
  language: copy(780),
  works: z
    .array(
      z.object({
        title: copy(75),
        artist: copy(52),
        year: copy(24),
        medium: copy(80),
        alt: copy(260),
        label: copy(380),
        reverse: copy(260),
        ratio: z.enum(['3:2', '4:3', '3:4', '4:5', '1:1']),
        prompt: copy(1500),
      }),
    )
    .length(WORK_COUNT),
})
export type Plan = z.infer<typeof exhibitionPlan>

const objects = [
  'a glove turned inside out',
  'the last clearing in a forest',
  'a house number',
  'the heat of a coin',
  'an impossible eclipse',
  'a roll of film found in a coat',
  'a journey made twice',
  'the edge of a shadow',
  'the sound of an empty town',
  'a vanished occupation',
  'a disputed invention',
  'a bird with two names',
  'a pocket full of sand',
  'an animal that only appears in reflections',
  'a garden grown in the dark',
  'yesterday’s light',
  'the anatomy of a wave',
  'a counterfeit constellation',
  'a city built on a seam',
  'a missing organ',
  'a fold in a curtain',
  'the migrating contents of a kitchen',
  'a mountain drawn from memory',
  'an ocean that fits in one hand',
  'a dress made for someone who never arrived',
  'the mathematics of rain',
]
const settings = [
  'a provincial station',
  'the coast of a country with no name',
  'the opening night of an opera',
  'an abandoned scientific collection',
  'a bathhouse in winter',
  'a school of painters who never met',
  'a family of nomads',
  'the history of inside and outside',
  'a museum a hundred years from now',
  'a city assembled out of prints',
  'the first and last day of summer',
  'an observatory at sea',
  'a valley at the moment of discovery',
  'a fairground visited by night',
  'a clockmaker’s library',
  'a fruit stall at dawn',
  'the night shift in a factory',
  'a painter’s childhood',
]
const treatments = [
  'soft silver, the ink black of a fingerprint and one very pure red',
  'sunlit ochre against deep petrol blue',
  'worn alabaster, rose madder and the violet of a bruise',
  'smoky green and milk glass',
  'copper against deep navy and grey',
  'lemon yellow, coal and antique ivory',
  'indigo, cut grass and bone',
  'lavender shadows and persimmon',
  'umber, verdigris and fading gold',
]

// Changing the process changes the artist's problems. Return to a medium
// after seventeen days, with a different situation and formal constraint.
const studios = [
  'silver gelatin photographs made with one damaged folding camera and printed on warm fibre paper',
  'oils on gessoed linen with exposed strokes of coloured ground',
  'overdyed silk batiks in a remarkably restricted range of wax-resist forms',
  'bold hand-coloured linocuts cut from the same block in successive states',
  'monumental fresco fragments, saturated pigments freezing into damp plaster',
  'drypoint impressions, burr, plate tone and fingermarks on rag paper',
  'tempera on small poplar panels, with the clarity of an early Renaissance predella',
  'large format documentary colour photographs, consistent lens, time of year and film stock',
  'dense, near abstract paintings scraped back after each sitting',
  'antique colour aquatints with a single registered plate out of alignment',
  'paper cut-outs in extraordinary silhouette under raking light',
  'modernist gouaches on sugar paper built from flat architecture and one absurd interruption',
  'a sequence of late 19th century nocturnes in oil, light suspended in velvety shadow',
  'wet gum bichromate prints made from long exposures on glass',
  'luminous chalk pastels on tinted paper, built in short chromatic strokes',
  'a narrative tapestry seen flat, woven in two weights of wool by one pair of hands',
  'ink and mineral colour on silk, rhythmic negative space and shifts of scale',
]

function serialDay(id: string) {
  return Math.floor(Date.parse(id) / 86400000)
}
export function formatFor(id: string) {
  return serialDay(id) % 8 === 5 ? 'survey' : 'cycle'
}

export function curatorialBrief(id: string, recentTitles: string[]) {
  const random = randomSource(id)
  const pick = (options: string[]) => options[Math.floor(random() * options.length)]
  const cycle = formatFor(id) === 'cycle'
  const method = studios[serialDay(id) % studios.length]
  return `You curate Hypereal, a fictional art museum. Conceive one exhibition of six original works for ${id}. Begin with ${pick(objects)}. The setting is ${pick(settings)}. Why would one person give years of their life to this? Find a concrete predicament with human stakes. Make the six objects material evidence of something the museum might have invented. The final object should quietly change what the first meant. Avoid recent shows: ${recentTitles.join(', ')}.
${
  cycle
    ? `Build one sustained cycle by a single invented artist using ${method}. Give all six works the same artist name and the exact same medium, made in a plausible short period. In the intro tell us who made them and why. A particular thing in the first image should undergo a visible change across the cycle. It can disappear, leave a trace, or change hands. Vary scale radically, from an expansive scene to an intimate detail. Every composition must be distinct.`
    : 'Commission a rare group show. Three invented artists have made a pair each in response to the same physical event. The first two works belong together, then the next two, then the last two. Use one medium per pair. Arrange the accounts so their points of disagreement become visible across the room.'
}
Use the language field for a 60 to 95 word visual brief common to all six images. Specify marks, material surface, scale, treatment of light, a signature shape and the precise palette, including ${pick(treatments)}. Make it recognizable across the room. Omit story, artist names and dates from this field.
Give the exhibition a short memorable title, and a two-sentence intro under 45 words. Give each object an individual title, a year, an exact short medium and clear visual alt text. The label is a tiny anecdote under 46 words about an observable detail and what depends on it. Write the six backs as consecutive fragments of a single piece of evidence. Choose a form native to this story, such as marginal notes in a score, a landlord’s receipts or an exchange of directions. Under 20 words each. Each fragment means something alone. Let the sequence call the catalogue into question. No generalities about time or memory. No explanatory colons, semicolons, slogans, famous names, or generic museum rhetoric. Write in English.
Each prompt will be paired with the common visual brief. In 70 to 115 words precisely compose this image, including one large memorable form, spatial relations and the particular change at this point in the sequence. The first image will be a striking 3:2 landscape-format work. It is a style reference for its companions. Vary the remaining formats freely. Complete works only. No room mockups, labels, inscriptions, borders, or lettering. No real artist names, identifiable people or existing artworks. Family friendly, fully clothed adults only, no nudity, violence or weapons.`
}

export function referenceIndex(day: string, index: number) {
  if (index === 0) return
  if (formatFor(day) === 'cycle') return 0
  return index % 2 === 1 ? index - 1 : undefined
}

export function printBrief(plan: Plan, index: number, reference: boolean) {
  return [
    'One original, extraordinary work of fine art.',
    reference
      ? 'The supplied image is a different work in the same cycle. Retain the very same hand, pigments, period, and technique. Make a new composition following the brief.'
      : '',
    plan.language,
    plan.works[index].prompt,
    'Reproduce the artwork alone, edge to edge, straight on, as if in a printed monograph. No mockup, surrounding gallery, borders or frame. No text, lettering, signatures or watermarks. Family friendly, no nudity.',
  ]
    .filter(Boolean)
    .join(' ')
}
