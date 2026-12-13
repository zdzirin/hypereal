import { z } from 'zod'
import { WORK_COUNT, archetype, type Archetype, type Surface } from '../shared/museum'
import { randomSource } from '../shared/rooms'

export const TEXT_MODEL = 'google/gemini-3.8-flash'

const copy = (max: number) => z.string().trim().min(1).max(max)
const colour = z.string().regex(/^#[0-9a-fA-F]{6}$/)

export const architecturePlan = z.object({
  archetype: archetype.optional(),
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
    architecture: architecturePlan.extend({
      archetype,
      sky: copy(180),
    }),
  })
export type Plan = z.infer<typeof exhibitionPlan>

const provocations = [
  'three industrially standardized colour batches that fail to match under natural daylight',
  'a contested architectural survey of an unregistered municipal corridor',
  'acoustic decay inside an empty hydroelectric turbine hall',
  'thermal stress fractures across kiln-cast optical glass',
  'sediment cores lifted from a drained shipping canal',
  'the swept negative space of a rigid mass turning through a narrow stairwell',
  'solar bleaching across forty-two days of continuous marine exposure',
  'two incompatible coastal boundary surveys of the same tidal spit',
  'electromagnetic interference recorded inside a copper-lined Faraday vault',
  'structural sag across heavy unprimed linen loaded with wet mineral pigment',
  'specular divergence between matte iron oxide, slumped glass, and brushed alloy',
  'load-bearing laser calibration marks remaining after industrial demolition',
  'salt crystallization fronts rising up a submerged basalt seawall',
  'radiometric overexposure across a decommissioned concrete test apron',
  'the exact displaced rock mass excised to bore a tunnel through granite',
  'optical refraction shifts across stacked plates of annealed marine glass',
  'weathering streaks left by rainwater runoff over exposed oxidized copper',
  'a modular structural grid warped by three millimetres of thermal expansion',
]

const contexts = [
  'an international coastal pavilion built for a single tidal season',
  'a stripped post-industrial concrete Kunsthalle',
  'a municipal materials-testing laboratory facing closure',
  'an unheated maritime dry-dock converted into a fabrication floor',
  'a high-altitude solar observatory during partial decommissioning',
  'a subterranean basalt cistern lit by one zenithal slot',
  'a land-art perimeter survey at the edge of an alluvial salt flat',
  'an anechoic acoustic chamber stripped to raw concrete baffles',
  'a contested port-authority warehouse scheduled for demolition',
  'a minimalist light-and-space sanctuary carved from vein-cut travertine',
  'a former industrial weaving mill housing monumental looms',
  'an offshore telemetry station during winter squalls',
]

const treatments = [
  'industrial cadmium red, unprimed flax, and dense graphite black',
  'titanium white, sodium-vapor amber, and scorched anodized aluminum',
  'oxidized copper verdigris, raw umber, and kiln-cast cobalt glass',
  'charcoal basalt, bone ash white, and saturated ultramarine',
  'iron-oxide rust, cold zinc grey, and optical water-clear green',
  'bleached travertine, blackened bronze patina, and warm ochre',
  'deep petrol blue, lead grey, and single razor-thin vermilion',
  'raw beeswax cream, burnt sienna, and matte carbon black',
  'selenium-toned silver, baryta ivory, and high-voltage cobalt',
]

const studios: readonly { practice: string; keywords: readonly string[] }[] = [
  {
    practice:
      'monumental oil and raw mineral pigment pushed onto unprimed Belgian linen with steel blades and solvent washes',
    keywords: ['oil', 'linen'],
  },
  {
    practice:
      'large-format 8x10 architectural and conceptual colour photographs exposed at civil twilight with clinical optical clarity',
    keywords: ['photograph', 'chromogenic', 'c-print', '8x10'],
  },
  {
    practice:
      'hand-coated ferric cyanotypes and selenium-toned silver gelatin contact prints on heavy baryta cotton rag',
    keywords: ['cyanotype', 'silver gelatin', 'gelatin silver'],
  },
  {
    practice:
      'cast blackened bronze and patinated brass architectural bas-reliefs photographed under sharp raking light',
    keywords: ['bronze', 'brass', 'cast'],
  },
  {
    practice:
      'slumped optical kiln-glass and honed Roman travertine wall reliefs with recessed shadow joints',
    keywords: ['glass', 'travertine', 'relief'],
  },
  {
    practice:
      'heavy hand-loomed undyed wool, horsehair, and raw flax architectural tapestries with structural warp tension',
    keywords: ['tapestry', 'wool', 'woven', 'textile'],
  },
  {
    practice:
      'minimal monochrome colour-field and light-space panels built from forty translucent acrylic and lacquer glazes on birch',
    keywords: ['colour-field', 'color-field', 'acrylic', 'monochrome'],
  },
  {
    practice:
      'hot-iron encaustic beeswax, red iron oxide, and crushed slate dust troweled onto steel plates',
    keywords: ['encaustic', 'wax', 'iron oxide', 'slate'],
  },
  {
    practice:
      'high-gloss industrial automotive lacquer and brushed anodized aluminum geometric panels',
    keywords: ['lacquer', 'aluminum', 'aluminium'],
  },
  {
    practice:
      'dense oil and marble-dust impasto monochromes scraped back between sittings until ridges catch side light',
    keywords: ['impasto', 'marble', 'oil'],
  },
  {
    practice:
      'high-fired stoneware and salt-glazed ceramic architectural wall slabs mounted on blackened steel brackets',
    keywords: ['ceramic', 'stoneware', 'glazed'],
  },
  {
    practice:
      'matte casein, powdered charcoal, and graphite architectural elevations drawn at 1:1 scale on jointed cotton duck',
    keywords: ['casein', 'graphite', 'charcoal'],
  },
  {
    practice:
      'bone-ash hydrocal plaster casts and mineral lapis seams pressed directly against industrial formwork',
    keywords: ['plaster', 'hydrocal', 'cast'],
  },
  {
    practice:
      'cameraless silver-gelatin photograms exposed beneath suspended water tanks and refracting glass prisms',
    keywords: ['photogram', 'silver', 'gelatin'],
  },
]

const RELIEF_PRINT_PATTERN =
  /\b(woodcuts?|woodblocks?|linocuts?|lino\s*cuts?|relief\s*prints?|block\s*prints?|etchings?|engravings?|aquatints?|drypoints?|mezzotints?|intaglio|xylographs?)\b/i

const ARCHETYPE_NOTES: Record<Archetype, string> = {
  nave: 'soaring 16 x 32 x 24 m cathedral light-well with raking clerestory daylight (built for monumental canvases, diptychs/triptychs, and towering colour-field panels)',
  enfilade:
    'deep 35 m three-room axial suite with chamfered stone portals, quiet side alcoves, and shifting bay light (built for 8x10 photography, sequential investigations, and spatial counterpoints)',
  rotunda:
    '21 m wide by 25 m tall cylindrical sanctuary beneath a suspended oculus ring (built for panoramic sweeps, woven tapestries, and light-and-space works)',
  chamber:
    'intimate stone-and-plaster gallery with taut proportions and grazing top-slit light (built for dense bronze/glass/travertine reliefs, encaustic slabs, and close forensic inspection)',
}

function serialDay(id: string) {
  return Math.floor(Date.parse(id) / 86400000)
}
export function formatFor(id: string) {
  return serialDay(id) % 8 === 5 ? 'survey' : 'cycle'
}

function pickStudio(id: string, recentMediums: string[]) {
  const joined = recentMediums.join(' ').toLowerCase()
  const start = serialDay(id) % studios.length
  for (let offset = 0; offset < studios.length; offset++) {
    const candidate = studios[(start + offset) % studios.length]
    if (!candidate.keywords.some((kw) => joined.includes(kw))) {
      return candidate.practice
    }
  }
  return studios[start].practice
}

export function curatorialBrief(
  id: string,
  recentTitles: string[],
  recentMediums: string[] = [],
  recentArchetypes: Archetype[] = [],
) {
  const random = randomSource(id)
  const pick = (options: string[]) => options[Math.floor(random() * options.length)]
  const cycle = formatFor(id) === 'cycle'
  const distinctMediums = [...new Set(recentMediums.map((m) => m.trim()).filter(Boolean))]
  const recentReliefPrints = distinctMediums.filter((m) => RELIEF_PRINT_PATTERN.test(m))
  const reliefPrintBanned = recentReliefPrints.length > 0
  const method = pickStudio(id, distinctMediums)
  const previousArchetype = recentArchetypes[0]
  const allowedArchetypes = previousArchetype
    ? archetype.options.filter((a) => a !== previousArchetype)
    : [...archetype.options]

  const mediumGuard = [
    reliefPrintBanned
      ? `STRICT MEDIUM BAN: Woodcut, linocut, etching, or relief printmaking already appeared in the last 12 exhibitions (${recentReliefPrints.join(', ')}). Woodcuts, woodblock prints, linocuts, etchings, engravings, aquatints, drypoints, and relief prints are STRICTLY FORBIDDEN for this exhibition—do not propose them or mulberry-paper print aesthetics.`
      : 'MEDIUM BIAS GUARD: Never default to woodcuts, linocuts, engravings, or nostalgic printmaking. Prioritize physically commanding contemporary gallery practices.',
    distinctMediums.length > 0
      ? `Recent mediums from the last 12 exhibitions (do NOT repeat these; pick fresh material territory): ${distinctMediums.join('; ')}.`
      : '',
  ]
    .filter(Boolean)
    .join('\n')

  const archetypeGuide = [
    'Interior spatial archetypes available (each pavilion shares a 14 x 14 m stone exterior and opens via portal into a radical non-Euclidean interior):',
    ...archetype.options.map((a) => `- ${a}: ${ARCHETYPE_NOTES[a]}`),
    previousArchetype
      ? `ARCHETYPE ROTATION (STRICT): Recent exhibitions used [${recentArchetypes.join(' -> ')}]. Do NOT choose "${previousArchetype}" (the immediately preceding archetype). Select from [${allowedArchetypes.join(', ')}], favouring whichever archetype appeared least recently and best amplifies the physical scale of the works.`
      : 'Select whichever archetype best amplifies the physical scale and viewing rhythm of the works.',
  ].join('\n')

  return `You are Chief Curator of Hypereal, commissioning exhibitions at MoMA, Dia:Beacon, and Venice Biennale caliber. Conceive one exhibition of six original works for ${id}.

CURATORIAL MANDATE & SELF-CRITIQUE (CRITICAL):
- Reject 19th-century storybook fables, whimsical curiosities, cozy domestic inventories, Victorian/folkloric nostalgia, fairy-tale props, and generic poetic clichés.
- Demand bold contemporary conceptualism, surprising structural or perceptual juxtapositions, and rigorous material specificity across rich museum mediums: monumental oil or raw pigment on unprimed linen, large-format 8x10 architectural & conceptual photography, silver gelatin or toned cyanotype, cast bronze / slumped glass / travertine sculptural reliefs, heavy woven wool or linen tapestries, minimal monochrome colour-field & light-space panels, encaustic / iron-oxide / mineral pigment slabs, or industrial lacquer on aluminum.
- SILENT 3-CANDIDATE SELF-CRITIQUE (perform mentally before emitting JSON; output ONLY the single winning exhibition): Draft 3 radically distinct exhibition concepts across different artistic stakes and material traditions. Ruthlessly discard any candidate that feels safe, decorative, illustrated, nostalgic, or derivative. Commit 100% to the single sharpest, most arresting concept.

CONCEPTUAL SEED:
Begin from ${pick(provocations)} within ${pick(contexts)}. Establish high-stakes material, optical, architectural, or evidentiary tension—something a visitor discovers physically by moving through the gallery rather than reading a fable. Avoid recent exhibition titles: ${recentTitles.join(', ') || 'none'}.

${
  cycle
    ? `EXHIBITION FORMAT (SOLO CYCLE): Build one sustained investigation by a single invented contemporary or post-war artist working in ${method}. Give all six works the exact same artist name and exact same medium, created within a plausible recent period. Vary scale, proximity, and composition dramatically across the six pieces (from a monumental wall-filling span to an intimate forensic detail or architectural elevation) so they never look like clones of work 0. A concrete material or structural shift must register across the sequence.`
    : `EXHIBITION FORMAT (SURVEY GROUP SHOW): Commission a tight three-way investigative group show. Three invented contemporary or post-war artists contribute a pair of works each in response to the same physical or spatial dispute (works 1-2 share artist/medium, 3-4 share artist/medium, 5-6 share artist/medium). Assign three genuinely distinct medium families across the three pairs (for example: Pair 1 monumental painting or monochrome colour-field; Pair 2 large-format 8x10 photography or cyanotype/silver gelatin; Pair 3 cast metal/glass/travertine relief or heavy woven tapestry) so their incompatible claims become physically visible across the room.`
}

${mediumGuard}

VISUAL LANGUAGE (language field, 60 to 95 words):
Write a unified material and optical brief shared across all six plates. Specify exact physical marks, substrate grain, scale, raking or ambient gallery lighting, structural geometry, and precise palette anchored in ${pick(treatments)}. Omit narrative story, artist names, and dates.

SPATIAL ARCHITECTURE & MATERIAL HARMONY (architecture field):
${archetypeGuide}
Ensure explicit architectural harmony across the chosen archetype, bespoke PBR materials, and sky:
- wall, floor, exterior (8 to 16 words each): specify exact substance, colour, surface grain, and fabrication (e.g., board-formed architectural concrete, vein-cut travertine, honed basalt, lime plaster, oxidized copper) tuned to the artworks and chosen archetype.
- sky (12 to 24 words): surrounding open-ocean horizon, sea mist, cloud architecture, and directional light temperature matching the interior lamp glow and material palette.
- lamp (skylight hex), inlay (metal trim hex), trim (architectural moulding hex), and ceiling (drum | radial | lattice | ribs | eclipse) calibrated cleanly to the archetype and patina.

CATALOGUE COPY & SEQUENCE:
- Title: sharp, memorable contemporary exhibition title (no clichéd "The [Noun] of [Abstract Noun]" formula).
- Intro: two incisive sentences under 45 words framing the material or spatial stakes.
- Each work: individual title, plausible modern/contemporary year, exact concise medium (<= 80 chars), crisp visual alt text.
- Label (under 46 words): a precise forensic or perceptual note tied to an observable physical detail, surface angle, or fabrication discrepancy—no sentimental backstories, no vague rhetoric about time or memory, no colons, semicolons, slogans, or famous names.
- Reverse (6 consecutive fragments, under 20 words each): choose one documentary evidence format native to the inquiry (e.g., foundry pour logs, photometric readings, municipal boundary coordinates, mill weave tickets, conservation condition entries) whose sequence quietly calls the front catalogue into question. Write in English.

IMAGE PROMPTS (70 to 115 words per work):
Each prompt pairs with the language field. Precisely compose the artwork alone: dominant formal geometry, spatial relationships, physical surface relief, optical depth, and this work's distinct scale or progression. Work 1 must be a striking 3:2 landscape composition; vary the remaining ratios freely. Complete standalone works only—no gallery mockups, room walls, borders, frames, plaques, lettering, real artist names, identifiable people, or existing artworks. Family friendly, fully clothed adults only, no nudity, violence, or weapons.`
}

export function referenceIndex(day: string, index: number) {
  if (index === 0) return
  if (formatFor(day) === 'cycle') return 0
  return index % 2 === 1 ? index - 1 : undefined
}

export function printBrief(plan: Plan, index: number, reference: boolean) {
  const work = plan.works[index]
  return [
    `Museum-grade archival fine-art plate of a physical ${work.medium} work (${work.title}).`,
    reference
      ? 'The supplied image is an earlier piece in the same exhibition cycle. Preserve the same material palette, pigment chemistry, surface craft, and artist discipline, while executing a genuinely distinct composition, scale, and spatial framing per the brief below.'
      : '',
    plan.language,
    work.prompt,
    'Render authentic tactile physical reality under crisp gallery illumination: palpable brushwork, impasto edges, raw linen warp/weft, deep mineral pigment density, true optical lens clarity and silver/film grain, or crisp raking shadows across cast metal, glass, stone, and woven fibre. Zero digital airbrush, zero CGI plastic gloss, zero generic AI illustration sheen.',
    'Reproduce the artwork alone, straight on, filling the frame edge to edge like a MoMA or Kunsthalle monograph plate. No room mockup, gallery walls, borders, mat, or frame. No text, lettering, signatures, or watermarks. Family friendly, no nudity.',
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
