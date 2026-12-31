import { useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CapsuleGeometry, Color, Object3D, SphereGeometry, Vector3 } from 'three'
import type { BufferGeometry, InstancedMesh } from 'three'
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js'
import { Mesh } from 'three'

const PINKS = ['#ff4fb4', '#ff8fd0', '#ffd1ec', '#ff2f9e'].map(color => new Color(color))
const ignoreRaycast = () => {}
const dummy = new Object3D()

// Slightly larger than the training dummy's shells so the glitter sits on the surface.
export const BODY_COAT = new CapsuleGeometry(0.167, 0.26, 8, 20)
export const HEAD_COAT = new SphereGeometry(0.205, 20, 16)
export const ARM_COAT = new CapsuleGeometry(0.058, 0.143, 6, 14)

function paint(mesh: InstancedMesh, count: number) {
  for (let i = 0; i < count; i++) mesh.setColorAt(i, PINKS[i % PINKS.length])
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
}

/** Glitter stuck to a surface; render it as a child of the mesh it covers. */
export function GlitterCoat({ geometry, count = 60 }: { geometry: BufferGeometry; count?: number }) {
  const ref = useRef<InstancedMesh>(null)
  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const sampler = new MeshSurfaceSampler(new Mesh(geometry)).build()
    const normal = new Vector3()
    for (let i = 0; i < count; i++) {
      sampler.sample(dummy.position, normal)
      dummy.position.addScaledVector(normal, 0.003)
      dummy.rotation.set(Math.random() * 3, Math.random() * 3, 0)
      dummy.scale.setScalar(0.004 + Math.random() * 0.005)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
    paint(mesh, count)
  }, [geometry, count])
  return <instancedMesh ref={ref} args={[undefined, undefined, count]} raycast={ignoreRaycast} frustumCulled={false}>
    <octahedronGeometry args={[1]} />
    <meshBasicMaterial toneMapped={false} />
  </instancedMesh>
}

const BURST = 160
/** A pink burst in world space that falls, settles on the floor and keeps twinkling. */
export function GlitterBurst({ origin }: { origin: Vector3 }) {
  const ref = useRef<InstancedMesh>(null)
  const flakes = useMemo(() => Array.from({ length: BURST }, () => {
    const angle = Math.random() * Math.PI * 2, speed = 0.3 + Math.random() * 1.6
    return {
      position: origin.clone(),
      velocity: new Vector3(Math.cos(angle) * speed, 1 + Math.random() * 2.4, Math.sin(angle) * speed),
      size: 0.006 + Math.random() * 0.009,
      phase: Math.random() * 6,
    }
  }), [origin])
  useLayoutEffect(() => { if (ref.current) paint(ref.current, BURST) }, [])
  useFrame(({ clock }, delta) => {
    const mesh = ref.current
    if (!mesh) return
    const dt = Math.min(delta, 0.033)
    flakes.forEach((flake, i) => {
      if (flake.position.y > 0.012) {
        // Light flakes: gravity with enough drag to flutter down
        flake.velocity.y -= 5 * dt
        flake.velocity.multiplyScalar(Math.exp(-1.6 * dt))
        flake.position.addScaledVector(flake.velocity, dt)
        if (flake.position.y < 0.012) flake.position.y = 0.012
      }
      dummy.position.copy(flake.position)
      dummy.rotation.set(flake.phase + clock.elapsedTime * 2, flake.phase, 0)
      dummy.scale.setScalar(flake.size * (0.65 + 0.45 * Math.sin(clock.elapsedTime * 5 + flake.phase * 4)))
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={ref} name="kill-glitter" args={[undefined, undefined, BURST]} raycast={ignoreRaycast} frustumCulled={false}>
    <octahedronGeometry args={[1]} />
    <meshBasicMaterial toneMapped={false} />
  </instancedMesh>
}
