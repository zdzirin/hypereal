import { randomSource } from '../shared/rooms'

// The gallery score is just air and tuned sine waves. Adjacent rooms share
// a few pitches. A low swell becomes audible as the visitor steps outdoors.
const harmonies = [
  [0, 7, 12, 19, 24, 26, 31],
  [0, 7, 12, 15, 19, 26, 34],
  [-2, 5, 10, 14, 19, 22, 29],
  [3, 10, 15, 19, 24, 29, 34],
  [5, 12, 17, 21, 26, 31, 33],
  [-5, 2, 7, 14, 17, 24, 29],
]
const hz = (interval: number) => 73.4162 * 2 ** (interval / 12)
const tones = Array.from(new Set(harmonies.flat()))
function harmony(room: string) {
  if (!room) return harmonies[0]
  return harmonies[Math.floor(randomSource('score/' + room)() * harmonies.length)]
}

export function score(ctx: BaseAudioContext) {
  const volume = ctx.createGain()
  volume.gain.value = 0
  volume.connect(ctx.destination)
  const interior = ctx.createGain()
  interior.gain.value = 1
  interior.connect(volume)

  // Fixed pitches fade into one another. Offset the swells so the chord slowly
  // changes colour without restarting or sliding in pitch at a doorway.
  const voices = tones.map((note, i) => {
    const tone = ctx.createOscillator()
    tone.frequency.value = hz(note)
    const depth = ctx.createGain()
    const swell = ctx.createOscillator()
    swell.frequency.value = 0.019 + ((i * 7) % 13) * 0.0051
    depth.gain.value = 0.71
    const breath = ctx.createGain()
    breath.gain.value = 0.84
    swell.connect(depth).connect(breath.gain)
    const gain = ctx.createGain()
    gain.gain.value = 0
    const space = ctx.createStereoPanner()
    space.pan.value = Math.sin(i * 1.81) * 0.58
    tone.connect(gain).connect(breath).connect(space).connect(interior)
    swell.start()
    tone.start()
    return gain.gain
  })
  const buffer = ctx.createBuffer(2, ctx.sampleRate * 7, ctx.sampleRate)
  const air = randomSource('air')
  for (let c = 0; c < 2; c++) {
    const channel = buffer.getChannelData(c)
    for (let i = 0; i < channel.length; i++) channel[i] = air() * 2 - 1
  }
  const surf = ctx.createBufferSource()
  surf.buffer = buffer
  surf.loop = true
  const tide = ctx.createBiquadFilter()
  tide.type = 'lowpass'
  tide.frequency.value = 410
  const swell = ctx.createOscillator()
  swell.frequency.value = 0.075
  const range = ctx.createGain()
  range.gain.value = 158
  swell.connect(range).connect(tide.frequency)
  const ocean = ctx.createGain()
  ocean.gain.value = 0.11
  surf.connect(tide).connect(ocean).connect(volume)
  surf.start()
  swell.start()

  return {
    volume: volume.gain,
    tune(room: string) {
      const chord = harmony(room)
      voices.forEach((gain, i) => {
        const voice = chord.indexOf(tones[i])
        gain.setTargetAtTime(voice < 0 ? 0 : 0.057 / (1 + voice * 0.29), ctx.currentTime, 0.95)
      })
    },
    exposure(value: number) {
      const now = ctx.currentTime
      interior.gain.setTargetAtTime(1 - 0.53 * value, now, 0.44)
      tide.frequency.setTargetAtTime(338 + 620 * value, now, 0.37)
      ocean.gain.setTargetAtTime(0.045 + 0.126 * value, now, 0.54)
    },
    // A short cluster of partials, as if a separate length of glass hung
    // behind each work. The attack is slower than a tap.
    resonate(room: string, index: number) {
      const note = harmony(room)[(index * 5) % 6] + 24
      const now = ctx.currentTime
      const position = ctx.createStereoPanner()
      position.pan.value = Math.sin(index * 1.2) * 0.39
      position.connect(interior)
      const partials = [1, 2.003, 3.01, 4.09]
      partials.forEach((multiple, order) => {
        const wave = ctx.createOscillator()
        wave.frequency.value = hz(note) * multiple
        const level = ctx.createGain()
        const decay = 0.87 / (1 + order * 0.42)
        level.gain.setValueAtTime(0, now)
        level.gain.linearRampToValueAtTime(0.022 / (1 + order * 2), now + 0.19)
        level.gain.setTargetAtTime(0, now + 0.19, decay)
        wave.connect(level).connect(position)
        wave.start(now)
        wave.stop(now + decay * 8)
        if (order === 0) wave.onended = () => position.disconnect()
      })
    },
  }
}

let context: AudioContext | undefined
let audio: ReturnType<typeof score> | undefined
let pause: number | undefined
let room = ''
let exposure = 1
let audible = false

export function placeSound(id: string, outside: number) {
  if (id !== room) {
    room = id
    audio?.tune(room)
  }
  if (
    Math.abs(exposure - outside) > 0.025 ||
    ((outside === 1 || outside === 0) && outside !== exposure)
  ) {
    exposure = outside
    audio?.exposure(outside)
  }
}

export function ringWork(id: string, index: number) {
  if (audible) audio?.resonate(id, index)
}

export async function setSound(enabled: boolean) {
  clearTimeout(pause)
  audible = enabled
  if (enabled && !context) {
    context = new AudioContext()
    audio = score(context)
    audio.tune(room)
    audio.exposure(exposure)
  }
  if (!context || !audio) return
  if (enabled) await context.resume()
  if (audible !== enabled) return
  const now = context.currentTime
  audio.volume.cancelScheduledValues(now)
  audio.volume.setTargetAtTime(enabled ? 0.65 : 0, now, enabled ? 0.7 : 0.075)
  if (!enabled) pause = window.setTimeout(() => void context?.suspend(), 500)
}
