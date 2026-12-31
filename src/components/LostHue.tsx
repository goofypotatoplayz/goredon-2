import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, MathUtils, type Group, type Mesh, type MeshBasicMaterial, type PerspectiveCamera } from 'three'
import { firstPersonOnly } from '@/lib/filming'
import { HUE, missing } from '@/lib/lostHue'

const nothing = () => {}, SIZE = 256
/** Nothing in the middle, and more and more red towards the outside, in a ragged sort of way */
function edges() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE; const pen = canvas.getContext('2d')!, mid = SIZE / 2, g = pen.createRadialGradient(mid, mid, 34, mid, mid, mid)
  g.addColorStop(0, 'rgba(255,24,16,0)'); g.addColorStop(0.42, 'rgba(240,16,12,0.1)'); g.addColorStop(0.68, 'rgba(208,8,8,0.42)'); g.addColorStop(0.88, 'rgba(150,2,4,0.82)'); g.addColorStop(1, 'rgba(96,0,2,0.96)'); pen.fillStyle = g; pen.fillRect(0, 0, SIZE, SIZE)
  // Veins, from the outside in, that get nowhere near the middle
  pen.lineCap = 'round'; let seed = 7; const luck = () => (seed = seed * 16807 % 2147483647) / 2147483647
  for (let n = 0; n < 34; n++) { let way = n / 34 * Math.PI * 2 + luck() * 0.2, r = mid * 1.05; for (let k = 0; k < 7; k++) { const x = mid + Math.cos(way) * r, y = mid + Math.sin(way) * r; r -= 5 + luck() * 6; way += (luck() - 0.5) * 0.16; pen.strokeStyle = `rgba(90,0,4,${0.42 - k * 0.055})`; pen.lineWidth = 2.6 - k * 0.33; pen.beginPath(); pen.moveTo(x, y); pen.lineTo(mid + Math.cos(way) * r, mid + Math.sin(way) * r); pen.stroke() } }
  const map = new CanvasTexture(canvas); map.center.set(0.5, 0.5); return map
}
/** Red round the edges, for as long as there is an arm or a head missing. It beats, and it hangs off the view, so a headset gets the same as a flat screen. */
export function LostHue({ map: where }: { map: string }) {
  const root = useRef<Group>(null), ring = useRef<Mesh>(null), map = useMemo(edges, []), s = useRef({ shown: 0, was: 0, fresh: 0, beat: 0 })
  useEffect(() => () => map.dispose(), [map])
  useFrame(({ camera, gl }, delta) => {
    const node = root.current, r = ring.current, x = s.current, dt = Math.min(delta, 0.05); if (!node || !r) return
    const want = missing(where); if (want > x.was + 0.01) { x.fresh = 1; x.beat = 0 } x.was = want; x.fresh *= Math.exp(-HUE.fades * dt); x.shown = MathUtils.damp(x.shown, want, want > x.shown ? 6 : 2.4, dt)
    node.visible = x.shown > 0.01; if (!node.visible) return
    // Two thumps and a wait, and quicker with more of them gone
    x.beat = (x.beat + dt * (0.8 + x.shown * 0.7)) % 1; const thump = Math.exp(-x.beat * 9) + Math.exp(-Math.max(0, x.beat - 0.24) * 11) * Number(x.beat > 0.24) * 0.7
    camera.getWorldPosition(node.position); camera.getWorldQuaternion(node.quaternion)
    const lens = camera as PerspectiveCamera, tall = Math.tan(MathUtils.degToRad(lens.fov / 2)), inside = gl.xr.isPresenting, wide = inside ? 1.3 : 0.7 * tall, k = 1.12 - thump * 0.05 * x.shown - x.fresh * 0.16
    r.scale.set(wide * k * (inside ? 1 : lens.aspect), wide * k, 1); (r.material as MeshBasicMaterial).opacity = Math.min(1, x.shown * (0.78 + thump * 0.3) + x.fresh * HUE.fresh)
  })
  return <group ref={firstPersonOnly.ref}><group ref={root} name="lost-hue" visible={false}>
    <mesh ref={ring} position={[0, 0, -0.3]} renderOrder={9300} raycast={nothing} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={map} transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} /></mesh>
  </group></group>
}
