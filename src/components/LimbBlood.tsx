import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, DynamicDrawUsage, Matrix4, MeshStandardMaterial, PlaneGeometry, InstancedBufferAttribute, SphereGeometry, InstancedMesh, Quaternion, Vector3 } from 'three'
import { limbBlood, DRIES, MOST_DROPS, MOST_MARKS } from '@/lib/limbBlood'
import { either, gore } from '@/lib/fleshTone'
import type { Ground } from '@/lib/ground'
import { splatSheet } from './Blood'

/** The splashes are drawn dark. This lot is fresh. */
const BRIGHT = new Color(either('#ffffff', '#8fc4ff')).multiplyScalar(either(1.3, 2.1))
const nothing = () => {}, UP = new Vector3(0, 1, 0)
/** Everything a player leaves behind when a piece of them comes away. Two draws, and nothing at all while there is none. */
export function LimbBlood({ ground }: { ground: Ground }) {
  const [drops, marks] = useMemo(() => {
    const flat = new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), tiles = new InstancedBufferAttribute(new Float32Array(MOST_MARKS * 2), 2); tiles.setUsage(DynamicDrawUsage); flat.setAttribute('aMark', tiles)
    const wet = new MeshStandardMaterial({ map: splatSheet(), transparent: true, depthWrite: false, roughness: 0.3, metalness: 0.05, color: BRIGHT, emissive: gore('#0b4fe0'), emissiveIntensity: 0.34, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    wet.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aMark; varying float vDry;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (uv + vec2(mod(aMark.x, 2.0), floor(aMark.x / 2.0))) * 0.5; vDry = aMark.y;')
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vDry;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 1.0 - 0.6 * vDry; diffuseColor.a *= smoothstep(1.0, 0.8, vDry);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.22, 0.95, smoothstep(0.0, 0.6, vDry));')
    }
    const made = [new InstancedMesh(new SphereGeometry(1, 6, 5), new MeshStandardMaterial({ color: gore('#1f7dff'), roughness: 0.08, metalness: 0.05, emissive: gore('#0f56e8'), emissiveIntensity: 0.45 }), MOST_DROPS), new InstancedMesh(flat, wet, MOST_MARKS)]
    for (const m of made) { m.count = 0; m.visible = false; m.frustumCulled = false; m.raycast = nothing; m.instanceMatrix.setUsage(DynamicDrawUsage) }
    made[1].renderOrder = 1; return made
  }, [])
  const v = useRef({ at: new Vector3(), size: new Vector3(), turn: new Quaternion(), way: new Vector3(), place: new Matrix4() })
  useEffect(() => { limbBlood.ground = ground; return () => { limbBlood.ground = null; limbBlood.clear() } }, [ground])
  useEffect(() => () => { for (const m of [drops, marks]) { const { map } = m.material as MeshStandardMaterial; map?.dispose(); (m.material as MeshStandardMaterial).dispose(); m.geometry.dispose(); m.dispose() } }, [drops, marks])
  useFrame((_, delta) => {
    if (!limbBlood.drops.length && !limbBlood.marks.length && !drops.visible && !marks.visible) return
    limbBlood.step(Math.min(delta, 0.04)); const s = v.current
    limbBlood.drops.forEach((d, i) => { const fast = d.going.length(), long = 1 + Math.min(2.6, fast * 0.4); drops.setMatrixAt(i, s.place.compose(d.at, s.turn.setFromUnitVectors(UP, s.way.copy(d.going).divideScalar(fast || 1)), s.size.set(d.size, d.size * long, d.size))) })
    const tiles = marks.geometry.getAttribute('aMark') as InstancedBufferAttribute
    limbBlood.marks.forEach((m, i) => { const wide = m.size * (0.55 + 0.45 * Math.min(1, m.age * 3)); marks.setMatrixAt(i, s.place.compose(m.at, m.turn, s.size.set(wide, 1, wide))); tiles.setXY(i, m.tile, m.age / DRIES) })
    drops.count = limbBlood.drops.length; marks.count = limbBlood.marks.length; tiles.needsUpdate = true
    for (const m of [drops, marks]) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true }
  })
  return <group name="limb-blood"><primitive object={drops} /><primitive object={marks} /></group>
}
