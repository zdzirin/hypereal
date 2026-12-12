import type { Exhibition } from '../shared/museum'
import { PROCESSION, TENANT } from '../shared/rooms'
import { OPENING_ARTIFACTS, OPENING_MATERIALS } from './opening-assets'

type Plate = [title: string, ratio: number, alt: string, label: string, reverse: string]

function cycle(
  id: string,
  key: string,
  title: string,
  intro: string,
  artist: string,
  year: string,
  medium: string,
  plates: Plate[],
): Exhibition {
  const exhibit: Exhibition = {
    id,
    title,
    intro,
    source: 'commission',
    works: plates.map(([title, ratio, alt, label, reverse], index) => ({
      title,
      artist,
      year,
      medium,
      ratio,
      alt,
      label,
      reverse,
      image: '/art/' + key + '-' + (index + 1),
    })),
  }
  if (OPENING_MATERIALS[id]) exhibit.materials = OPENING_MATERIALS[id]
  if (OPENING_ARTIFACTS[id]) exhibit.artifact = OPENING_ARTIFACTS[id]
  return exhibit
}

export const series = [
  cycle(
    TENANT,
    'tidehouse',
    'The Last Tenant',
    'In January 1911 Alda Fial paid six months in advance for a room at 14 Rua da Dobra. On the surveyor’s chart the address lies three hundred yards out to sea.',
    'Alda Fial',
    '1911',
    'Oil on linen',
    [
      [
        'January, the Front Room',
        1.5,
        'A red wooden chair stands just beyond the reach of a wave breaking through a sunlit door. A lace curtain lifts in the breeze.',
        'These are the only six canvases Fial ever stretched herself. The first is exactly the width of the door. She had brought a chair from home and a box of winter clothes.',
        '14 Rua da Dobra. January paid in full. Please leave your key in the door.',
      ],
      [
        'The Lodgers',
        0.75,
        'One black shoe floats in a long flooded corridor. A red chair is just visible through the first of three open doors.',
        'Fial worked on this floor for most of February. Under the black shoe the paint rises in a little ridge. A second shoe was there until the day she handed the picture over.',
        'February paid. The gentleman opposite has gone home on foot.',
      ],
      [
        'The Landing',
        1,
        'A curving marble stair descends into green water. A red chair lies on its side beneath the dark wooden banister.',
        'A carpenter in the next street recognised his repair to the banister. He had cut the curve from a single length of pear, four years after the house was said to have been lost.',
        'March paid. The lower stairs are to be used at the tenant’s own risk.',
      ],
      [
        'Linen Day',
        4 / 3,
        'A white sheet slips from an unmade iron bed onto the water. A red thread trails away to the right.',
        'On Thursdays the landlady changed the linen. She marked each sheet with a room number in red cotton. By April the number could be read only by following the thread back to the bed.',
        'April paid. One sheet short. The sea is to be charged for washing.',
      ],
      [
        'The Attic',
        0.8,
        'Below a small triangular attic window, a red slatted chair rises through luminous blue-green waves.',
        'The window measures a handspan across. Its light falls on the top rail of the chair, where Fial has left a strip of bare linen no wider than the edge of a coin.',
        'May paid. Miss Fial has requested a room one floor higher.',
      ],
      [
        'Vacant Possession',
        1.5,
        'A red chair faces the horizon from a small raft of broken floor tiles. Low headlands frame the distant sea.',
        'The six paintings came to the museum rolled together inside a length of stained curtain. The landlady’s receipts are still attached. A forwarding address has been pencilled in under the last.',
        'June paid. Forward all correspondence to the chair.',
      ],
    ],
  ),
  cycle(
    PROCESSION,
    'festival',
    'How to Carry the Sun',
    'The village of Rovan first held its eclipse procession in 1932. Six years earlier, Nela Vey had printed a set of instructions for a ceremony she thought she remembered from childhood.',
    'Nela Vey',
    '1926',
    'Four-colour woodcut on mulberry paper',
    [
      [
        'The Ascent',
        1.5,
        'A procession in long black coats carries three enormous yellow discs uphill against blue mountains. A small black circle hangs in the sky.',
        'The road out of Rovan passes below the ridge. The marchers took a longer route in order to cast the shadows Vey had cut into the paper.',
        'I. Set out before the sun goes dark. Take three spares.',
      ],
      [
        'Bearer',
        0.8,
        'An older woman in a blue headscarf grips a pole. A yellow circle fills the sky behind her.',
        'The sitter has been identified eleven times. Each nomination is supported by a photograph of a different woman, always in this scarf, always taken on the day of the procession.',
        'II. Choose the person who can remember the most winters.',
      ],
      [
        'The Stone Bridge',
        1.5,
        'The marchers cross a single black arch. Their yellow standards break into ripples on the river below.',
        'Vey cut the water with the edge of a broken comb. The three reflections touch the bottom of the sheet. In the village copy, years of folding have worn a white line straight through them.',
        'III. Cross by the high bridge. Count the suns again on the other side.',
      ],
      [
        'Proof of Direction',
        1,
        'Three pole shadows fall at different angles over a field of white snow. The rim of a yellow disc cuts across the corner.',
        'In the first rehearsal the bearers spent an hour moving about on the snow. They could get two shadows to agree with the print. The third was eventually supplied in coal dust.',
        'IV. Each bearer is responsible for the position of her own shadow.',
      ],
      [
        'Three Minutes',
        0.75,
        'A huge black eclipse ringed in yellow hangs over a row of dark figures. Three paper suns lie on the snow, weighted with rocks.',
        'For the black of the eclipse Vey printed the same block seven times. The slightest slip would have closed the narrow rim of yellow. On two surviving impressions it has.',
        'V. Lay the discs face down. Keep a stone on each until the birds begin again.',
      ],
      [
        'The Exchange',
        1.5,
        'A lone black disc on a tilting pole stands before a pale sky. A tiny yellow sun hangs above a distant ridge.',
        'The first procession ended here. The following morning a party of volunteers climbed the pass to collect the black disc. It has been necessary to send a party every year since.',
        'VI. Leave one behind. It will be needed for the next eclipse.',
      ],
    ],
  ),
]
