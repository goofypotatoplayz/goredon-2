import { CanvasTexture, Group, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import type { Vector3 } from 'three'
import { FEEL } from './tuning'

let soft: CanvasTexture | null = null, plane: PlaneGeometry | null = null
/** White, solid in the middle and gone at the rim, with no edge anywhere. Takes the colour of whatever it is put on. */
export function softBlob() {
  if (soft) return soft
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128
  const pen = canvas.getContext('2d')!, fade = pen.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (let i = 0; i <= 8; i++) { const t = i / 8; fade.addColorStop(t, `rgba(255,255,255,${(1 - MathUtils.smoothstep(t, 0, 1)).toFixed(3)})`) }
  pen.fillStyle = fade; pen.fillRect(0, 0, 128, 128)
  return soft = new CanvasTexture(canvas)
}

/** How dark a foot's shadow is once it is this many metres off the deck, from 1 down to 0 */
export const contact = (lift: number, clear = 0.45) => 1 - MathUtils.smoothstep(lift, 0, clear)

/**
 * The dark patch where something heavy meets the deck: a tight one under every foot, which fades as the foot lifts, and a wide
 * one under the body. They cost next to nothing, so they work in the cargo hold too, where no lamp throws a real shadow.
 */
export class ContactShadows extends Group {
  private feet: Mesh<PlaneGeometry, MeshBasicMaterial>[]
  private body: Mesh<PlaneGeometry, MeshBasicMaterial>
  /** The lowest each foot has been: where it is when it is standing on something */
  private rest: number[]

  /** `foot` and `spread` are the radius of one foot's shadow and of the body's, in metres */
  constructor(feet: number, private foot: number, private spread: number) {
    super()
    plane ??= new PlaneGeometry(2, 2)
    const patch = () => {
      const mesh = new Mesh(plane!, new MeshBasicMaterial({ map: softBlob(), color: '#000000', transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }))
      mesh.rotation.x = -Math.PI / 2; mesh.renderOrder = 2; mesh.raycast = () => {}
      this.add(mesh)
      return mesh
    }
    this.body = patch(); this.feet = Array.from({ length: feet }, patch); this.rest = Array.from({ length: feet }, () => Infinity)
  }

  /** `at` is the body's place on the deck. `lying` stretches the wide one out under something that has fallen over. */
  settle(at: { x: number; z: number }, feet: readonly Vector3[], { shown = 1, lying = 0, yaw = 0, ground = 0 }: { shown?: number; lying?: number; yaw?: number; ground?: number } = {}) {
    const { footShadow, bodyShadow } = FEEL.look
    this.visible = shown > 0.01
    if (!this.visible) return
    this.body.position.set(at.x + Math.sin(yaw) * lying * 0.8, ground + 0.018, at.z + Math.cos(yaw) * lying * 0.8)
    this.body.rotation.z = yaw; this.body.scale.set(this.spread, this.spread * (1 + lying * 0.9), 1)
    this.body.material.opacity = Math.min(1, bodyShadow * (1 + lying * 0.35)) * shown
    this.feet.forEach((mesh, i) => {
      const foot = feet[i]
      if (!foot || lying > 0.5) { mesh.visible = false; return }
      const height = foot.y - ground
      if (height > -0.05) this.rest[i] = Math.min(this.rest[i], Math.max(0, height))
      const lift = Math.max(0, height - this.rest[i]), touching = contact(lift)
      mesh.visible = touching > 0.02
      mesh.position.set(foot.x, ground + 0.022 + i * 0.0006, foot.z)
      // Wider and weaker as it comes away
      mesh.scale.setScalar(this.foot * (1 + lift * 1.1)); mesh.material.opacity = Math.min(1, footShadow) * touching * shown * (1 - lying)
    })
  }
  dispose() { for (const mesh of [this.body, ...this.feet]) mesh.material.dispose() }
}
