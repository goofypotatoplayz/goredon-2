import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, Group, MathUtils, Mesh, MeshBasicMaterial } from 'three'
import type { RefObject } from 'react'
import { eyelids, type Motion } from '@/lib/cameraFeel'
import { comfort } from '@/lib/comfort'
import { firstPersonOnly } from '@/lib/filming'
import { FEEL } from '@/lib/tuning'

/** Clear in the middle, dark at the rim */
function tunnelSheet() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const c = canvas.getContext('2d')!, shade = c.createRadialGradient(128, 128, 30, 128, 128, 84)
  shade.addColorStop(0, 'rgba(8,9,8,0)'); shade.addColorStop(0.55, 'rgba(8,9,8,.55)'); shade.addColorStop(1, 'rgba(8,9,8,1)')
  c.fillStyle = shade; c.fillRect(0, 0, 256, 256)
  return new CanvasTexture(canvas)
}

/** What happens right in front of the player's eyes: blinking, and in a headset the dark edges that keep fast movement comfortable. */
export function Visor({ motion }: { motion: RefObject<Motion> }) {
  const root = useRef<Group>(null), lids = useRef<Mesh>(null), tunnel = useRef<Mesh>(null), narrow = useRef(0)
  const map = useMemo(tunnelSheet, [])
  useEffect(() => () => map.dispose(), [map])
  useFrame(({ camera, gl }, delta) => {
    if (!root.current || !lids.current || !tunnel.current) return
    camera.getWorldPosition(root.current.position); camera.getWorldQuaternion(root.current.quaternion)
    const shut = eyelids()
    lids.current.visible = shut > 0.01; (lids.current.material as MeshBasicMaterial).opacity = shut
    const { speed, sliding } = motion.current, moving = gl.xr.isPresenting && comfort.get().tunnel ? MathUtils.smoothstep(speed, 1.6, 5) * FEEL.camera.tunnel * (sliding ? 1 : 0.75) : 0
    narrow.current = MathUtils.damp(narrow.current, moving, moving > narrow.current ? 7 : 3, Math.min(delta, 0.05))
    tunnel.current.visible = narrow.current > 0.02; (tunnel.current.material as MeshBasicMaterial).opacity = narrow.current
  })
  return <group ref={firstPersonOnly.ref}><group ref={root}>
    <mesh ref={tunnel} position={[0, 0, -0.3]} visible={false} renderOrder={8990} raycast={() => {}} frustumCulled={false}><planeGeometry args={[2.4, 2.4]} /><meshBasicMaterial map={map} transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} /></mesh>
    <mesh ref={lids} position={[0, 0, -0.18]} visible={false} renderOrder={9600} raycast={() => {}} frustumCulled={false}><planeGeometry args={[8, 8]} /><meshBasicMaterial color="#070807" transparent depthTest={false} depthWrite={false} toneMapped={false} fog={false} /></mesh>
  </group></group>
}
