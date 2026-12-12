import { roomAddress } from './address'
import { accession, type Work } from './museum'

function entry(day: string, roomTitle: string, intro: string, work: Work) {
  const number = accession(day, 0)
  return { day, roomTitle, intro, number, room: roomAddress(number), work }
}

// The same number in the opening ledger and the room behind it. Neither
// version is privileged as the original. An address is always reproducible.
const records = [
  entry(
    '2026-12-11',
    'The Surveyors',
    'Five proofs for the survey of a valley, and a photograph of the day it had to be measured again.',
    {
      title: 'Three Miles, Laid Flat',
      artist: 'Silas Orre',
      year: '1868',
      medium: 'Hand-coloured albumen print',
      ratio: 1.5,
      image: '/art/second-fold',
      alt: 'A river of scarlet cloth lies across a monochrome valley. Two men stand beside a fold.',
      label:
        'The men are holding the end of a measuring tape. Its brass tip turned up in a field three miles away, still attached to a little piece of silk.',
      reverse:
        '“After Elisabet Venn, 1874” is scratched into the glass. The plate was sealed with Orre’s effects in 1870.',
    },
  ),
  entry(
    '2026-12-10',
    'Goods Received',
    'A packing case arrived at the eastern gate in the middle of the night. These are the contents as the night porter inventoried them.',
    {
      title: 'The Second Consignment',
      artist: 'Nao Ume',
      year: '1857',
      medium: 'Hand-tinted photograph',
      ratio: 1.5,
      image: '/art/second-satellite',
      alt: 'A glowing miniature moon nestled in straw in a wooden box beside a scrap of paper printed with blue waves.',
      label:
        'Ume made the exposure by the light of the contents. A torn corner of a print by Kiyo Arase had been folded under the moon to stop it rolling about in transit.',
      reverse: 'Received in good order. Please retain the case until the tide turns.',
    },
  ),
  entry(
    '2026-12-09',
    'Late Checkout',
    'The hotel has long since gone. These six things are still waiting in the room behind reception.',
    {
      title: 'The Permanent Guest',
      artist: 'Hotel Mirador, night desk',
      year: '1959',
      medium: 'Colour transparency',
      ratio: 1.5,
      image: '/art/second-tenant',
      alt: 'A tiger rests on a small red stool in a sunlit hotel lounge. A black cat sits at its feet.',
      label:
        'The desk clerk took one photograph at the end of each shift. On clear mornings, shortly before the sun reached the red stool, the two animals changed places.',
      reverse: 'There was only one key. The smaller guest carried it.',
    },
  ),
  entry(
    '2026-12-08',
    'A Natural History of Hunger',
    'The classifications in this drawer predate the separation of the orchard from the insect collection.',
    {
      title: 'The Pomegranate Moth',
      artist: 'Esther Voss',
      year: '1665',
      medium: 'Hand-coloured copperplate engraving',
      ratio: 4 / 3,
      image: '/art/second-imago',
      alt: 'A white moth has pomegranate seeds for wing markings. A second specimen folds its wings beside a loose red seed.',
      label:
        'Voss placed the specimen on a plate overnight. By morning it had lost a single seed, the one engraved at the foot of the sheet. She sent both to Hester Claes.',
      reverse: 'The orchard was planted from the contents of this envelope.',
    },
  ),
  entry(
    '2026-12-07',
    'Eight Fathoms',
    'On the ship’s return the draughtsman was asked to account for a quantity of sand in the sounding lead.',
    {
      title: 'The Passage Below',
      artist: 'Benoît Marais',
      year: '1862',
      medium: 'Oil on copper',
      ratio: 1.5,
      image: '/art/second-soundings',
      alt: 'A wooden ship floats high above a caravan of camels crossing sunlit dunes on the seabed.',
      label:
        'The ship rode at anchor for a week while the caravan passed beneath her. The mate kept a tally from the deck, losing count each time a cloud crossed the sun.',
      reverse: 'The shipwright identifies the vessel as one that never left the yard.',
    },
  ),
  entry(
    '2026-12-06',
    'An Interval of Silence',
    'A small instrument and the five sheets of music supplied with it. No two performances have lasted the same length of time.',
    {
      title: 'Practice Instrument',
      artist: 'Oskar Velde',
      year: '1924',
      medium: 'Enamel, brass, ebony and onyx',
      ratio: 1.5,
      image: '/art/second-instrument',
      alt: 'A scarlet wheel, two blue arcs and a series of black orbs are suspended in a delicate brass structure.',
      label:
        'The six smallest spheres can be moved along their wires. Anja Velde’s brother arranged them each evening to show her how far the pianist next door had got through his exercises.',
      reverse: 'The conservator found the entire mechanism folded inside a single sheet of music.',
    },
  ),
  entry(
    '2026-12-05',
    'The Upper Pasture',
    'Every object here was recovered from a field whose boundaries had moved in the night.',
    {
      title: 'Clover at High Water',
      artist: 'Eleanor Vane',
      year: '1884',
      medium: 'Oil on sailcloth',
      ratio: 1.5,
      image: '/art/second-moor',
      alt: 'A wave curls into a grassy hillside. Tiny white flowers trail from its crest across the turf.',
      label:
        'In a letter to her sister, Vane describes the difficulty of painting the same hill twice. On her second morning the path had shifted several yards and the sheep had moved to higher ground.',
      reverse: 'The salt returned each time the picture was cleaned.',
    },
  ),
]

export function otherRecord(id: string) {
  return records.find((entry) => entry.room === id)
}
export function pairedEntry(id: string, index: number) {
  if (index !== 0) return
  const entry = records.find((record) => record.day === id || record.room === id)
  if (!entry) return
  return { number: entry.number, destination: id === entry.day ? entry.room : entry.day }
}
