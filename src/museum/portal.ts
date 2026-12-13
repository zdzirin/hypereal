import * as T from 'three'
import type { Chamber } from './chamber'
import { APOTHEM, THROAT, PORTAL_RANGE, along, depth, gatePoint, heading, type Pose } from './plan'

// Hand over in the middle of the common bronze lining. Even when stepping
// backwards the mask is always at least half a sleeve beyond the eye.
const { sleeve, halfWidth, height: head } = THROAT
export const isInsideRoom = (pose: Pose) => depth(pose) < APOTHEM + sleeve / 2

// The rectangular bronze throat surrounds the circular cut in the plaster.
// The plaster itself depth-tests the outward mask down to that exact cut.
const read = {
  stencilWrite: true, // Three switches off the *test* if this is false.
  stencilWriteMask: 0,
  stencilFunc: T.EqualStencilFunc,
  stencilRef: 1,
  colorWrite: false,
  depthFunc: T.AlwaysDepth,
}

export class Portals {
  private opening = new T.PlaneGeometry(2 * halfWidth, head)
  private write = new T.MeshBasicMaterial({
    colorWrite: false,
    depthWrite: false,
    side: T.DoubleSide,
    stencilWrite: true,
    stencilZPass: T.ReplaceStencilOp,
  })
  private restore = new T.MeshBasicMaterial({ ...read, side: T.DoubleSide })
  private doors = Array.from({ length: 4 }, () => new T.Mesh(this.opening, this.write))
  private masks = new T.Group().add(...this.doors)
  private reset = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      ...read,
      vertexShader: 'void main(){ gl_Position=vec4(position.xy,1.,1.); }',
      fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }',
    }),
  )
  private view = new T.Matrix4()
  private frustum = new T.Frustum()
  private bounds = new T.Box3()

  constructor() {
    this.reset.frustumCulled = false
    this.opening.computeBoundingBox()
  }

  begin(camera: T.PerspectiveCamera) {
    this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    this.frustum.setFromProjectionMatrix(this.view)
  }

  private aim(room: Chamber, camera: T.Camera, outward: boolean) {
    const center = room.scene.position
    const relative = { x: camera.position.x - center.x, z: camera.position.z - center.z }
    if (!outward && Math.hypot(relative.x, relative.z) >= PORTAL_RANGE) return false
    let count = 0
    for (const gate of room.gates) {
      if (!outward && along(gate, relative) <= APOTHEM) continue
      const p = gatePoint(gate, APOTHEM + (outward ? sleeve : 0))
      const door = this.doors[count]
      door.position.set(center.x + p.x, head / 2, center.z + p.z)
      door.rotation.y = -heading(gate)
      door.updateMatrix()
      this.bounds.copy(this.opening.boundingBox!).applyMatrix4(door.matrix)
      if (this.frustum.intersectsBox(this.bounds)) count++
    }
    this.doors.forEach((door, i) => {
      door.visible = i < count
      door.material = this.write
    })
    return count > 0
  }

  // Bit zero is the first crossing. Reserve bit one for a neighbour seen
  // through that opening, so its mask can never escape the parent's pixels.
  through(
    renderer: T.WebGLRenderer,
    camera: T.Camera,
    room: Chamber,
    direction: 'out' | 'in' | 'neighbour',
    draw: () => void,
  ) {
    const outward = direction === 'out'
    if (!this.aim(room, camera, outward)) return false
    const nested = direction === 'neighbour'
    const stencil = renderer.state.buffers.stencil
    const gl = renderer.getContext()
    const ref = nested ? 3 : 1
    stencil.setMask(nested ? 2 : 0xff)
    gl.clear(gl.STENCIL_BUFFER_BIT)
    this.write.stencilRef = ref
    this.write.stencilFuncMask = 1
    this.write.stencilFunc = nested ? T.EqualStencilFunc : T.AlwaysStencilFunc
    renderer.render(this.masks, camera)
    this.reset.material.stencilRef = ref
    renderer.render(this.reset, camera)

    // Keep the reset's read-only EQUAL test for every material, including
    // streamed GLTFs. Reflectors have their own stencil-less framebuffer.
    stencil.setLocked(true)
    try {
      draw()
    } finally {
      stencil.setLocked(false)
    }
    if (!outward) {
      this.restore.stencilRef = ref
      for (const door of this.doors) door.material = this.restore
      renderer.render(this.masks, camera)
    }
    return true
  }

  dispose() {
    this.opening.dispose()
    this.write.dispose()
    this.restore.dispose()
    this.reset.geometry.dispose()
    this.reset.material.dispose()
  }
}
