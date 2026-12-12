import { prettyDate, type Exhibition } from '../../shared/museum'
import { randomSource } from '../../shared/rooms'

// Make a photographic print on uncoated stock. Only the 3D scene reaches
// the paper. No interface, other browser content or external service is involved.
export function postcard(scene: HTMLCanvasElement, exhibit: Exhibition) {
  const paper = document.createElement('canvas')
  const wide = scene.width > scene.height
  const unit = Math.min(scene.width, scene.height) / 1000
  const edge = Math.round(41 * unit)
  const foot = Math.round((wide ? 142 : 164) * unit)
  paper.width = scene.width + edge * 2
  paper.height = scene.height + edge + foot
  const g = paper.getContext('2d', { willReadFrequently: true })
  if (!g) throw new Error('No print surface')
  const { width, height } = paper
  const rng = randomSource(exhibit.id + '/paper')
  g.fillStyle = '#f3eddf'
  g.fillRect(0, 0, width, height)
  // Fine grain on the margins only.
  for (const [x, y, w, h] of [
    [0, 0, width, edge],
    [0, edge, edge, scene.height],
    [width - edge, edge, edge, scene.height],
    [0, height - foot, width, foot],
  ]) {
    const strip = g.getImageData(x, y, w, h)
    for (let i = 0; i < strip.data.length; i += 4) {
      const dust = (rng() + rng() - 1) * 12
      for (let j = 0; j < 3; j++) strip.data[i + j] += dust
    }
    g.putImageData(strip, x, y)
  }
  g.drawImage(scene, edge, edge)
  g.translate(edge, edge + scene.height)
  g.scale(unit, unit)
  const measure = scene.width / unit
  const mid = foot / unit / 2
  const right = measure - 2
  // The wordmark is drawn as paths and live type so it stays sharp at phone scale.
  g.fillStyle = g.strokeStyle = '#28231c'
  g.textAlign = 'right'
  g.textBaseline = 'middle'
  g.font = '410 45px "Newsreader Variable",Georgia,serif'
  g.fillText('Hypereal', right, mid + 6)
  const mark = right - g.measureText('Hypereal').width - 57
  g.lineWidth = 1.65
  for (let i = 0; i < 4; i++) {
    g.beginPath()
    g.ellipse(mark + (i - 1.5) * 8.1, mid, 18.7, 28.5, 0, 0, Math.PI * 2)
    g.stroke()
  }
  g.textAlign = 'left'
  const max = mark - 95
  g.font = 'italic 410 ' + (wide ? 45 : 51) + 'px "Newsreader Variable",Georgia,serif'
  const title = g.measureText(exhibit.title).width
  if (title > max)
    g.font =
      'italic 410 ' +
      Math.max(22, Math.floor(((wide ? 45 : 51) * max) / title)) +
      'px "Newsreader Variable",Georgia,serif'
  g.fillText(exhibit.title, 0, mid - 12, max)
  g.font = '500 ' + (wide ? 17 : 19) + 'px "DM Sans Variable",sans-serif'
  g.fillStyle = '#71634d'
  const reference = prettyDate(exhibit.id).toLocaleUpperCase()
  // Keep the entire address on unusually long room numbers.
  const lines = reference.match(/.{1,47}/g) ?? []
  const size = lines.length === 1 ? 0 : Math.min(15, Math.floor(max / 30))
  if (size) g.font = '500 ' + size + 'px "DM Sans Variable",sans-serif'
  for (let i = 0; i < Math.min(3, lines.length); i++) {
    let x = 1
    const label = i === 2 && lines.length > 3 ? lines[i].slice(0, 42) + '…' : lines[i]
    for (const letter of label) {
      g.fillText(letter, x, mid + (lines.length > 1 ? 18 : 32) + i * 17)
      x += g.measureText(letter).width + (size ? 1.5 : 2.7)
    }
  }
  return paper
}
