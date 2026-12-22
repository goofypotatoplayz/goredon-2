import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { Mesh, Vector3 } from 'three'
import interiorImage from '@/assets/synthetic-interior-original.png'

/** Actual supplied image; luminance preserves its folds while removing every red hue. */
export function BlueInteriorMaterial({ attach }: { attach?: string }) {
  const texture = useTexture(interiorImage)
  return <meshStandardMaterial attach={attach} map={texture} roughness={0.48} onBeforeCompile={shader => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float fold = dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      diffuseColor.rgb = mix(vec3(0.008, 0.035, 0.19), vec3(0.12, 0.66, 1.0), clamp(fold * 2.4, 0.0, 1.0));
    `)
  }} customProgramCacheKey={() => 'synthetic-blue-v1'} />
}

/** Fixed 18-segment synthetic conduit. World-space gravity, floor and max tether; no spawning. */
export function SyntheticGuts({ open, origin }: { open: boolean; origin: () => Vector3 }) {
  const nodes = useRef<Array<Mesh | null>>([])
  const points = useRef(Array.from({ length: 19 }, () => new Vector3()))
  const velocities = useRef(Array.from({ length: 19 }, () => new Vector3()))
  const wasOpen = useRef(false)
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.025)
    const anchor = origin()
    if (open && !wasOpen.current) points.current.forEach((point, i) => { point.copy(anchor).add(new Vector3(Math.sin(i * 1.4) * 0.04, -i * 0.015, 0.05 + i * 0.014)); velocities.current[i].set(0, 0, 0.4) })
    wasOpen.current = open
    if (open) {
      points.current[0].copy(anchor)
      for (let i = 1; i < 19; i++) { const p = points.current[i], v = velocities.current[i]; v.y -= 9.81 * dt; v.multiplyScalar(Math.exp(-3 * dt)); p.addScaledVector(v, dt) }
      for (let pass = 0; pass < 6; pass++) {
        points.current[0].copy(anchor)
        for (let i = 1; i < 19; i++) {
          const p = points.current[i], previous = points.current[i - 1], offset = p.clone().sub(previous)
          if (offset.length() > 0.065) p.copy(previous).add(offset.setLength(0.065))
          p.y = Math.max(0.035, p.y)
        }
      }
    }
    nodes.current.forEach((mesh, i) => {
      if (!mesh) return
      mesh.visible = open
      if (!open) return
      const a = points.current[i], b = points.current[i + 1], direction = b.clone().sub(a)
      mesh.position.copy(a).add(b).multiplyScalar(0.5)
      mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction.clone().normalize())
      mesh.scale.set(0.028, Math.max(0.001, direction.length()), 0.028)
    })
  })
  return <>{Array.from({ length: 18 }, (_, i) => <mesh key={i} ref={node => { nodes.current[i] = node }} visible={false} raycast={() => {}}><cylinderGeometry args={[1, 1, 1, 8]} /><BlueInteriorMaterial /></mesh>)}</>
}
