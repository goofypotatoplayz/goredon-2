import { BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, Matrix4, Quaternion, SphereGeometry, TorusGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

type Place = [x: number, y: number, z: number]
/** Collects simple painted shapes and hands them back as one mesh, so a whole ship of furniture costs one draw call. */
export class Kit {
  private parts: BufferGeometry[] = []
  private base = new Matrix4()

  /** Everything added next stands here */
  stand(x: number, z: number, yaw = 0, y = 0) { this.base.compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(0, yaw, 0)), new Vector3(1, 1, 1)); return this }
  shape(geometry: BufferGeometry, colour: string, at: Place, turn: Place = [0, 0, 0]) {
    const paint = new Color(colour), count = geometry.getAttribute('position').count, colours = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) paint.toArray(colours, i * 3)
    geometry.setAttribute('color', new BufferAttribute(colours, 3))
    geometry.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1)).premultiply(this.base))
    this.parts.push(geometry)
    return this
  }
  /** One that already knows what colour every part of it is */
  painted(geometry: BufferGeometry, at: Place = [0, 0, 0], turn: Place = [0, 0, 0]) {
    geometry.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1)).premultiply(this.base)); this.parts.push(geometry); return this
  }
  box(size: Place, colour: string, at: Place, turn?: Place) { return this.shape(new BoxGeometry(...size), colour, at, turn) }
  /** An upright cylinder: radius at the top, at the bottom, and height */
  tube(size: [number, number, number], colour: string, at: Place, turn?: Place, sides = 16) { return this.shape(new CylinderGeometry(...size, sides), colour, at, turn) }
  cone(radius: number, height: number, colour: string, at: Place, turn?: Place, sides = 16) { return this.shape(new ConeGeometry(radius, height, sides), colour, at, turn) }
  ball(radius: number, colour: string, at: Place) { return this.shape(new SphereGeometry(radius, 16, 12), colour, at) }
  ring(radius: number, thick: number, colour: string, at: Place, turn?: Place) { return this.shape(new TorusGeometry(radius, thick, 8, 36), colour, at, turn) }
  get empty() { return !this.parts.length }
  build() {
    // Cut plates come without an index and turned tubes with one; a mesh has to be all of a kind
    const mixed = this.parts.some(part => !part.index)
    const merged = mergeGeometries(mixed ? this.parts.map(part => part.index ? part.toNonIndexed() : part) : this.parts)
    this.parts.forEach(part => part.dispose()); this.parts = []
    return merged
  }
}
