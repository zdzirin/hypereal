import * as T from 'three'

export type SkyMode = 'dark' | 'light'

// 64 cells, each 32 x 64. The shader samples the middle 48 rows so mipmapped
// descenders and punctuation always have a little breathing room.
function glyphAtlas() {
  const chars = '0123456789ABCDEFabcdefghijklmnopqrstuvwxyz:/.+-|[]{}<>=*_#;?%&()'
  const canvas = document.createElement('canvas')
  canvas.width = chars.length * 32
  canvas.height = 64
  const ctx = canvas.getContext('2d')!
  ctx.font = '42px Menlo, Consolas, monospace'
  ctx.textAlign = 'center'
  ctx.fillStyle = 'white'
  for (let i = 0; i < chars.length; i++) ctx.fillText(chars[i], i * 32 + 16, 44)
  return new T.CanvasTexture(canvas)
}

// Match the shaders' display-space grading, including during a transition.
const dark = new T.Color(0x0e1412).convertLinearToSRGB()
const light = new T.Color(0xe3e8e6).convertLinearToSRGB()

export class VoidSky {
  readonly background = new T.Color().copy(dark).convertSRGBToLinear()
  readonly uniforms = {
    glyphs: { value: glyphAtlas() },
    hub: { value: new T.Vector2(1000, 1000) },
    time: { value: 0 },
    voidLight: { value: 0 },
    voidHorizon: { value: dark.clone() },
    skyA: { value: null as T.Texture | null },
    skyB: { value: null as T.Texture | null },
    hasSkyA: { value: 0 },
    hasSkyB: { value: 0 },
    bridgeMix: { value: 0 },
    bridgeDir: { value: new T.Vector2() },
  }
  private target = 0
  private progress = 0

  get transitioning() {
    return this.progress !== this.target
  }

  setMode(mode: SkyMode, immediate = false) {
    this.target = mode === 'light' ? 1 : 0
    if (immediate) this.blend(this.target)
  }

  setTime(seconds: number) {
    const { time } = this.uniforms
    if (this.transitioning) {
      const step = Math.max(0, seconds - time.value) / 0.4
      this.blend(T.MathUtils.clamp(this.progress + (this.target ? step : -step), 0, 1))
    }
    time.value = seconds
  }

  private blend(progress: number) {
    this.progress = progress
    const { voidLight, voidHorizon } = this.uniforms
    voidLight.value = T.MathUtils.smoothstep(progress, 0, 1)
    voidHorizon.value.lerpColors(dark, light, voidLight.value)
    this.background.copy(voidHorizon.value).convertSRGBToLinear()
  }

  dispose() {
    this.uniforms.glyphs.value.dispose()
  }
}
