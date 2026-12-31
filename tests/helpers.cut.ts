import { Bone, BufferGeometry, Float32BufferAttribute, Group, Matrix4, MeshStandardMaterial, Object3D, Skeleton, SkinnedMesh, Uint16BufferAttribute } from 'three'
import { openGlb } from '../scripts/lib/glb.mjs'

/** One of the hold's, the way the game loads it, without a browser to load it in */
export function modelOf(kind: string) {
  const { gltf, read } = openGlb(`public/models/${kind}.glb`) as { gltf: any; read: (i: number) => number[][] }, { primitives: [p] } = gltf.meshes[0], skin = gltf.skins[0], shape = new BufferGeometry()
  shape.setAttribute('position', new Float32BufferAttribute(read(p.attributes.POSITION).flat(), 3)); shape.setAttribute('normal', new Float32BufferAttribute(read(p.attributes.NORMAL).flat(), 3)); shape.setAttribute('skinIndex', new Uint16BufferAttribute(read(p.attributes.JOINTS_0).flat(), 4))
  const top = { 5121: 255, 5123: 65535, 5126: 1 }[gltf.accessors[p.attributes.WEIGHTS_0].componentType as 5121]!, weights = read(p.attributes.WEIGHTS_0).flat().map(n => n / top); shape.setAttribute('skinWeight', new Float32BufferAttribute(weights, 4)); shape.setIndex(read(p.indices).flat())
  const nodes = gltf.nodes.map((n: any, i: number) => { const b = skin.joints.includes(i) ? new Bone() : new Object3D(); b.name = n.name; if (n.translation) b.position.set(...n.translation as [number, number, number]); return b }) as Object3D[]; gltf.nodes.forEach((n: any, i: number) => n.children?.forEach((c: number) => nodes[i].add(nodes[c])))
  const model = new Group(); for (const i of gltf.scenes[0].nodes) model.add(nodes[i]); model.updateMatrixWorld(true)
  const mesh = new SkinnedMesh(shape, new MeshStandardMaterial()); mesh.bind(new Skeleton(skin.joints.map((i: number) => nodes[i] as Bone), read(skin.inverseBindMatrices).map(a => new Matrix4().fromArray(a))), new Matrix4()); model.add(mesh); return { model, mesh }
}
