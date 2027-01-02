import { useGLTF } from '@react-three/drei'
import { Mesh, SkinnedMesh, type Group, type MeshStandardMaterial } from 'three'
import { shapeMannequin } from './mannequinLook'
import { finish, type Coat } from './beastFinish'
import { burden } from './holdGrowths'
import type { MonsterKind } from './monster'

/**
 * What lives in the hold, each of them loaded once for everybody. Their arms get about a good deal more than they do, so anything
 * that draws one has the very same model the rest of it is walking about in, in the very same skin.
 */
export const modelOf = (kind: MonsterKind) => `/models/${kind}.glb`
export const fetchModel = (kind: MonsterKind) => useGLTF.preload(modelOf(kind), false, false)
export const useHoldModel = (kind: MonsterKind): Group => useGLTF(modelOf(kind), false, false).scene
/** Plastic only has a bit of a sweat on. The one with no skin has a good deal more than that. */
const COATS: Record<MonsterKind, Coat> = {
  robot: { wet: 0.7, torn: [0.5, '#4a2210', '#9a5a30'] }, creature: { wet: 0.9, rim: 1.2, torn: [0.24, '#5a0c0c', '#a87a66'] },
  mannequin: { wet: 0.4, rim: 0.7, torn: [0.4, '#1c1310', '#e8dfca'] }, mimic: { wet: 1, rim: 1.2, torn: [0.27, '#7a1210', '#b88c76'] },
}
/** What is done to one of them before anybody sees it, which is once, whoever gets here first */
export function dress(kind: MonsterKind, scene: Group) {
  if (scene.userData.dressed) return scene
  if (kind === 'mannequin') shapeMannequin(scene)
  scene.traverse(node => {
    if (!(node instanceof Mesh)) return
    node.frustumCulled = false; node.raycast = () => {}
    const skin = node.material as MeshStandardMaterial
    if (skin.isMeshStandardMaterial) finish(skin, COATS[kind])
    if (kind !== 'robot' || !(node instanceof SkinnedMesh)) return // Its plating, not its eyes
    skin.color.set('#8d8f92'); skin.roughness = 0.75; skin.metalness = 0.85 // Dulled by years in the dark
    skin.emissiveIntensity = 1.6
  })
  burden(kind, scene)
  scene.userData.dressed = true; return scene
}
