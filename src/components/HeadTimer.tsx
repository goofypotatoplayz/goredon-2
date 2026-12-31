import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, ClampToEdgeWrapping, MathUtils, type Group, type Mesh, type MeshBasicMaterial, type PerspectiveCamera } from 'three'
import { firstPersonOnly } from '@/lib/filming'
import { headClock } from '@/lib/headClock'
import { VisorText } from './PromptBadge'

const nothing = () => {}
/** Clear in the middle and black at the edge, and the edge goes on for ever */
function edges() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256; const pen = canvas.getContext('2d')!, g = pen.createRadialGradient(128, 128, 30, 128, 128, 127)
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.45, 'rgba(2,4,14,0.3)'); g.addColorStop(0.78, 'rgba(1,2,8,0.85)'); g.addColorStop(1, 'rgba(0,0,0,1)'); pen.fillStyle = g; pen.fillRect(0, 0, 256, 256)
  const map = new CanvasTexture(canvas); map.wrapS = map.wrapT = ClampToEdgeWrapping; map.center.set(0.5, 0.5); return map
}
/** What six seconds without a head looks like from inside it. It hangs off the view, so a headset gets the same as a flat screen. */
export function HeadTimer() {
  const root = useRef<Group>(null), ring = useRef<Mesh>(null), dark = useRef<Mesh>(null), map = useMemo(edges, []), [left, setLeft] = useState(0), shown = useRef(0)
  useEffect(() => () => map.dispose(), [map])
  useFrame(({ camera, gl }, delta) => {
    const node = root.current, r = ring.current, d = dark.current; if (!node || !r || !d) return
    const { running } = headClock, count = running ? Math.ceil(headClock.left) : 0; if (count !== left) setLeft(count)
    headClock.pulse *= Math.exp(-5 * delta); shown.current = MathUtils.damp(shown.current, headClock.dark, running ? 7 : 11, Math.min(delta, 0.05))
    node.visible = shown.current > 0.01 || headClock.black > 0.01; if (!node.visible) return
    camera.getWorldPosition(node.position); camera.getWorldQuaternion(node.quaternion)
    // Every beat pulls it in a bit further than it lets it back out
    const lens = camera as PerspectiveCamera, tall = Math.tan(MathUtils.degToRad(lens.fov / 2)), inside = gl.xr.isPresenting, near = shown.current * 1.15 + headClock.pulse * 0.16
    r.scale.set(inside ? 2.6 : 0.62 * tall * lens.aspect, inside ? 2.6 : 0.62 * tall, 1); map.repeat.setScalar((0.62 + near) * (inside ? 2.4 : 1)); r.visible = shown.current > 0.01
    ;(r.material as MeshBasicMaterial).opacity = Math.min(1, 0.4 + near); d.visible = headClock.black > 0.01; (d.material as MeshBasicMaterial).opacity = headClock.black
  })
  return <group ref={firstPersonOnly.ref}><group ref={root} name="head-timer" visible={false}>
    <mesh ref={ring} position={[0, 0, -0.3]} renderOrder={9400} raycast={nothing} frustumCulled={false}><planeGeometry args={[1, 1]} /><meshBasicMaterial map={map} transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} /></mesh>
    <mesh ref={dark} position={[0, 0, -0.2]} visible={false} renderOrder={9500} raycast={nothing} frustumCulled={false}><planeGeometry args={[8, 8]} /><meshBasicMaterial color="#000000" transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} /></mesh>
    {left > 0 && <group position={[0, -0.22, -1]}><VisorText y={0} size={0.13} color={left > 2 ? '#bfe0ff' : '#ff6a5a'}>{String(left)}</VisorText><VisorText y={-0.1} size={0.032} color="#e8f1ff">PUT YOUR HEAD BACK ON</VisorText></group>}
  </group></group>
}
