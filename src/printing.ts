type Instruction = { seed: string; width: number; height: number; raw: boolean }
type Impression = { pixels?: Uint8ClampedArray; file?: Blob }
type Order = {
  job: Instruction
  priority: number
  signal?: AbortSignal
  done: (result: Impression) => void
}

const orders: Order[] = []
const slots: Array<{ worker: Worker; order?: Order }> = []
let unavailable = false

function makeSlot() {
  const worker = new Worker(new URL('./press.worker.ts', import.meta.url), { type: 'module' })
  const slot: (typeof slots)[number] = { worker }
  worker.onmessage = ({ data }) => {
    slot.order?.done(data)
    slot.order = undefined
    schedule()
  }
  worker.onerror = () => {
    unavailable = true
    slot.order?.done({})
    worker.terminate()
    slots.splice(slots.indexOf(slot), 1)
    schedule()
  }
  slots.push(slot)
  return slot
}

// Prefer the active room to distant paintings. Never have more than two large
// canvases in progress, even if the visitor jumps rapidly between rooms.
function schedule() {
  while (orders.length) {
    const order = orders[0]
    if (unavailable || order.signal?.aborted) {
      orders.shift()
      order.done({})
      continue
    }
    let slot = slots.find((s) => !s.order)
    if (!slot && slots.length >= Math.min(2, navigator.hardwareConcurrency || 1)) return
    try {
      slot ??= makeSlot()
      slot.worker.postMessage(order.job)
      slot.order = order
      orders.shift()
    } catch {
      unavailable = true
    }
  }
}

function submit(job: Instruction, priority: number, signal?: AbortSignal): Promise<Impression> {
  if (!window.Worker || !window.OffscreenCanvas || unavailable) return Promise.resolve({})
  return new Promise((done) => {
    orders.push({ job, priority, signal, done })
    orders.sort((a, b) => a.priority - b.priority)
    schedule()
  })
}

function instruction(seed: string, ratio: number, size: number, raw: boolean) {
  const width = Math.round(Math.min(1, ratio) * size)
  const height = Math.round(Math.min(1, 1 / ratio) * size)
  return { seed, width, height, raw }
}

// Older browsers still get the same drawings when OffscreenCanvas isn't available.
async function local(job: Instruction) {
  const { paint } = await import('./press')
  const { seed, width, height } = job
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })!
  const image = paint(context, seed, width, height)
  return { canvas, context, image }
}

export async function pixelsForWall(seed: string, ratio: number, near: boolean, signal: AbortSignal) {
  const job = instruction(seed, ratio, near ? 1024 : 384, true)
  let { pixels } = await submit(job, near ? 1 : 3, signal)
  if (signal.aborted) return
  if (!pixels) {
    const { canvas, image } = await local(job)
    pixels = image.data
    canvas.width = canvas.height = 0
  }
  return {
    data: new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength),
    width: job.width,
    height: job.height,
  }
}

export async function develop(seed: string, ratio: number, size: number) {
  const job = instruction(seed, ratio, size, false)
  const { file } = await submit(job, size > 1000 ? 0 : 2)
  if (file)
    return new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result as string)
      reader.onerror = () => reject(reader.error)
      reader.readAsDataURL(file)
    })
  const { canvas, context, image } = await local(job)
  context.putImageData(image, 0, 0)
  const url = canvas.toDataURL('image/jpeg', 0.95)
  canvas.width = canvas.height = 0
  return url
}
