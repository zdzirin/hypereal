import { z } from 'zod'
import { WORK_COUNT, type Surface } from '../shared/museum'
import { randomSource } from '../shared/rooms'

export const TEXT_MODEL = 'google/gemini-3.8-flash'

const copy = (max: number) => z.string().trim().min(1).max(max)
const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/)

export const architecturePlan = z.object({
  wall: copy(140),
  floor: copy(140),
  exterior: copy(140),
  sky: copy(180).optional(),
  lamp: colour,
  inlay: colour,
  trim: colour,
  ceiling: z.enum(['drum', 'radial', 'lattice', 'ribs', 'eclipse']),
})
export type ArchitecturePlan = z.infer<typeof architecturePlan>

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
  architecture: architecturePlan.optional(),
  materialsSkipped: z.boolean().optional(),
  skySkipped: z.boolean().optional(),
})
export const strictExhibitionPlan = exhibitionPlan
  .omit({ materialsSkipped: true, skySkipped: true })
  .extend({
    architecture: architecturePlan.extend({ sky: copy(180) }),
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
Design a pavilion sympathetic to the exhibition in the architecture field. Describe wall, floor, and exterior each in 8 to 16 words naming substance, colour, grain and fabrication: quiet dark-leaning museum walls that let paintings breathe, finely detailed honed floors, and weather-resistant exterior masonry or timber. Describe sky in 12 to 24 words naming the surrounding open ocean horizon, mist, cloud light, and atmospheric palette sympathetic to the work. Choose hex colours for lamp (skylight), inlay (floor/wall metal trim), and trim (architectural moulding), and pick a ceiling suited to the work.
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

export const MATERIAL_DEFAULTS: Record<Surface, { repeat: number; strength: number }> = {
  wall: { repeat: 4.2, strength: 0.72 },
  floor: { repeat: 3.6, strength: 0.58 },
  exterior: { repeat: 4.8, strength: 0.85 },
}

export function materialBrief(description: string, surface: Surface) {
  const role =
    surface === 'wall'
      ? 'Quiet architectural interior gallery wall surface'
      : surface === 'floor'
        ? 'Finely finished architectural museum floor surface'
        : 'Weather-resistant exterior museum pavilion facade surface'
  return [
    `${role}: ${description}.`,
    'Flat orthographic straight-on photographic material texture sample, edge to edge, uniformly and softly illuminated.',
    'Fine homogeneous repeating grain suitable for seamless tiling.',
    'No perspective, no cast shadows, no vignette, no horizon, no room interior, no frames, no isolated objects, no text or borders.',
  ].join(' ')
}

export function normalBrief(surface: Surface) {
  const detail =
    surface === 'floor'
      ? 'stone slab bevels, recessed mortar joints, mineral cleavage, and surface micro-grain'
      : surface === 'exterior'
        ? 'masonry joints, architectural formwork grooves, pitted stone pores, and weathered ridges'
        : 'plaster trowel relief, wood grain grooves, panel seams, and fine mineral pores'
  return [
    'Generate the exact pixel-aligned OpenGL tangent-space normal map (standard RGB encoding: flat surface #8080FF, +X right in red, +Y up in green, +Z outward in blue)',
    `corresponding 1:1 to every physical height feature (${detail}) of the supplied reference texture.`,
    'Ignore flat colour stains or painted variations that have no physical height; encode true recessed joints and raised surface relief.',
    'Exact same pixel layout and 1:1 framing as the reference image, no zoom, no shift, no borders, no vignette, no text.',
  ].join(' ')
}

export function skyBrief(description: string) {
  return [
    `Atmospheric wide equirectangular panoramic skybox over a vast open sea: ${description}.`,
    'Clean low distant ocean water and soft sea mist horizon in the lower third (~32% of frame), expansive museum-grade atmospheric sky, clouds, and horizon light in the upper two-thirds (~68% of frame).',
    'Painterly photographic fine-art light with continuous calm horizon height and matching luminance and colour tone at the left and right edges so the panorama wraps seamlessly across 360 degrees.',
    'No foreground land, no islands, no buildings, no boats, no people, no birds, no hard vertical pillars, no borders, no vignette, no text or watermarks.',
  ].join(' ')
}
