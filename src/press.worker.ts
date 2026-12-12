import { paint } from './press'

self.onmessage = async ({ data }) => {
  const { seed, width, height, raw } = data
  try {
    const canvas = new OffscreenCanvas(width, height)
    const context = canvas.getContext('2d', { willReadFrequently: true })!
    const image = paint(context, seed, width, height)
    if (raw) {
      // Hand ownership of the bytes to the renderer. No intermediate PNG or data URL.
      self.postMessage({ pixels: image.data }, { transfer: [image.data.buffer] })
    } else {
      context.putImageData(image, 0, 0)
      const file = await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.95 })
      self.postMessage({ file })
    }
    canvas.width = canvas.height = 0
  } catch {
    self.postMessage({})
  }
}
