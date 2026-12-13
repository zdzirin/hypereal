// Browser-only fixture. Render the actual world at precise, repeatable eye
// positions without exposing a camera control API in the shipped museum.
import { PerspectiveCamera, WebGLRenderer } from 'three'
import type { Exhibition } from '../../shared/museum'
import { ENTRANCE } from '../../shared/rooms'
import { explore } from '../../src/museum/labyrinth'
import { APOTHEM, EYE, PORTAL, gatePoint, heading } from '../../src/museum/plan'
import { World } from '../../src/museum/world'

export async function checkPortals() {
  const { catalog }: { catalog: Exhibition[] } = await (await fetch('/api/museum')).json()
  const tour = explore(
    catalog.find((room) => room.id === ENTRANCE)!,
    catalog,
  )
  const width = 512,
    height = 320
  const camera = new PerspectiveCamera(70, width / height, 0.052, 320)
  const renderer = new WebGLRenderer({ stencil: true, antialias: true })
  renderer.setSize(width, height)
  const gl = renderer.getContext()
  const world = new World(tour, () => {}, renderer)
  try {
    await world.ready
    const frame = (distance: number, facingIn: boolean, exteriorOnly = false) => {
      const yaw = heading(facingIn ? 1 : -1)
      const pose = { ...gatePoint(-1, distance), yaw, pitch: 0 }
      camera.position.set(pose.x, EYE, pose.z)
      camera.rotation.set(0, -yaw, 0, 'YXZ')
      camera.updateMatrixWorld()
      world.setPose(pose, tour, camera)
      if (exteriorOnly) renderer.render(world.scene, camera)
      else world.render(renderer, camera, pose)
      const pixels = new Uint8Array(width * height * 4)
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      return pixels
    }
    // Compare the complete framebuffer (including water and skyline) with
    // the same frame drawn without any portal passes.
    const distance = 16
    const before = frame(distance, true, true)
    const after = frame(distance, true)
    let leaked = 0,
      changed = 0
    const scale = height / (2 * Math.tan((camera.fov * Math.PI) / 360) * (distance - APOTHEM))
    for (let i = 0; i < before.length; i += 4) {
      const x = ((i / 4) % width) - width / 2
      const y = Math.floor(i / 4 / width) - height / 2
      if (Math.abs(before[i + 1] - after[i + 1]) <= 2) continue
      if (
        Math.abs(x) > (PORTAL + 0.05) * scale + 2 ||
        y > (5.17 - EYE) * scale + 2 ||
        y < -EYE * scale - 2
      )
        leaked++
      else changed++
    }

    let maxDelta = 0,
      dimmest = 255
    for (const inward of [true, false]) {
      let previous: Uint8Array | undefined
      for (const step of [-0.001, 0.001, -0.001]) {
        const pixels = frame(APOTHEM + 1.2 + step, inward)
        let delta = 0,
          intensity = 0
        for (let i = 0; i < pixels.length; i += 4) {
          intensity += pixels[i + 1]
          if (previous) delta += Math.abs(previous[i + 1] - pixels[i + 1])
        }
        maxDelta = Math.max(maxDelta, delta / (width * height))
        dimmest = Math.min(dimmest, intensity / (width * height))
        previous = pixels
      }
    }
    return {
      changed,
      leaked,
      maxDelta,
      dimmest,
      error: gl.getError(),
      bits: gl.getParameter(gl.STENCIL_BITS),
    }
  } finally {
    world.dispose()
    renderer.dispose()
  }
}
