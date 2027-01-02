import { BufferAttribute, BufferGeometry, Color, type Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, type Object3D, SkinnedMesh, type Material } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

/**
 * Forty hats is forty times twenty bits of hat, and a headset has to be told about every one of them, twice, every frame.
 * This takes anything that is standing still, saws it all up and glues it into as few lumps as it can: one for everything
 * that is only paint, whatever colour, however shiny, and one each for whatever has a picture on it or can be seen through.
 * What was there before is still there, and still does as it is told. It is only that nobody draws it.
 */
const plain = new Color(1, 1, 1), ink = new Color(), glow = new Color(), to = new Matrix4(), back = new Matrix4()
type Lit = MeshStandardMaterial & { transmission?: number }
/** What the one that has been done has over an ordinary material: how rough, how much like metal, and how lit up, all kept in the corners */
function everything(like: Lit) {
  const m = new MeshStandardMaterial({ vertexColors: true, map: like.map, alphaTest: like.alphaTest, normalMap: like.normalMap, roughnessMap: like.roughnessMap, envMap: like.envMap, envMapIntensity: like.envMapIntensity, transparent: like.transparent, opacity: like.opacity, side: like.side, depthWrite: like.depthWrite, blending: like.blending, flatShading: like.flatShading, toneMapped: like.toneMapped, polygonOffset: like.polygonOffset, polygonOffsetFactor: like.polygonOffsetFactor, polygonOffsetUnits: like.polygonOffsetUnits })
  m.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aFeel; attribute vec3 aGlow; varying vec2 vFeel; varying vec3 vGlow;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvFeel = aFeel; vGlow = aGlow;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vFeel; varying vec3 vGlow;').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor *= vFeel.x;').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vFeel.y;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vGlow;')
  }
  m.customProgramCacheKey = () => 'baked'
  return m
}
const unlit = (like: MeshBasicMaterial) => new MeshBasicMaterial({ vertexColors: true, map: like.map, alphaTest: like.alphaTest, transparent: like.transparent, opacity: like.opacity, side: like.side, depthWrite: like.depthWrite, blending: like.blending, toneMapped: like.toneMapped })

const tampered = (m: Material) => m.onBeforeCompile !== MeshStandardMaterial.prototype.onBeforeCompile && m.onBeforeCompile !== (MeshBasicMaterial.prototype as Material).onBeforeCompile
/** Which lump it goes in. The same answer twice means the same lump, and nothing at all means leave it alone. */
export function lumpOf(material: Material): string | null {
  const m = material as Lit
  // Somebody has been at how it is drawn. Only ever with others that are exactly the same thing.
  if (tampered(m)) return `own|${m.uuid}`
  const look = [m.map?.uuid, m.alphaTest, m.transparent, m.transparent ? m.opacity.toFixed(2) : 1, m.side, m.depthWrite, m.blending, m.toneMapped].join()
  if ((m as unknown as MeshBasicMaterial).isMeshBasicMaterial) return (m as unknown as MeshBasicMaterial).alphaMap ? null : `basic|${look}`
  if (!m.isMeshStandardMaterial || m.emissiveMap || m.metalnessMap || m.bumpMap || m.aoMap || m.alphaMap || m.lightMap || (m.transmission ?? 0) > 0) return null
  return `lit|${look},${m.normalMap?.uuid},${m.roughnessMap?.uuid},${m.flatShading},${m.polygonOffset},${m.envMap?.uuid},${m.envMap ? m.envMapIntensity : ''}`
}
const clicked = (o: Object3D) => ((o as unknown as { __r3f?: { eventCount?: number } }).__r3f?.eventCount ?? 0) > 0
/** Everything under here that could be glued down. Anything called `live` is not, and nor is anything in it. */
export function loose(root: Object3D, out: Mesh[] = []) {
  for (const o of root.children) {
    if (!o.visible || o.userData.live || o.userData.baked || clicked(o)) continue
    const mesh = o as Mesh
    if (mesh.isMesh && !(mesh as InstancedMesh).isInstancedMesh && !(mesh as SkinnedMesh).isSkinnedMesh && !Array.isArray(mesh.material) && mesh.geometry?.attributes.position && !(mesh as unknown as { text?: string }).text && !Object.keys(mesh.geometry.morphAttributes).length && lumpOf(mesh.material)) out.push(mesh)
    loose(o, out)
  }
  return out
}
/** Where it is and what it looks like, so that somebody can tell if it has changed */
export function sketch(root: Object3D, mesh: Mesh) {
  const m = mesh.material as Lit; to.copy(root.matrixWorld).invert().multiply(mesh.matrixWorld)
  return [...to.elements, m.opacity, m.emissiveIntensity ?? 0, m.color?.getHex() ?? 0, m.emissive?.getHex() ?? 0].map(n => Math.round(n * 2000)).join()
}
/** One piece, where it goes, with its paint on it */
function piece(mesh: Mesh, root: Object3D, own: boolean) {
  const from = mesh.geometry, m = mesh.material as Lit, n = from.attributes.position.count, g = new BufferGeometry()
  const copy = (name: string, size: number) => { const a = from.attributes[name], out = new Float32Array(n * size); if (a) for (let i = 0; i < n; i++) for (let k = 0; k < size; k++) out[i * size + k] = k < a.itemSize ? a.getComponent(i, k) : name === 'color' ? 1 : 0; g.setAttribute(name, new BufferAttribute(out, size)); return out }
  copy('position', 3); if (from.attributes.normal) copy('normal', 3); copy('uv', 2)
  g.setIndex(from.index ? Array.from(from.index.array) : Array.from({ length: n }, (_, i) => i))
  if (from.drawRange.count !== Infinity) g.setIndex(Array.from(g.index!.array).slice(from.drawRange.start, from.drawRange.start + from.drawRange.count))
  if (!from.attributes.normal) g.computeVertexNormals()
  const painted = m.vertexColors && !!from.attributes.color
  if (own) { if (painted) copy('color', 3) } else {
    const c = painted ? copy('color', 3) : new Float32Array(n * 3).fill(1); ink.copy(m.color ?? plain)
    for (let i = 0; i < n; i++) { c[i * 3] *= ink.r; c[i * 3 + 1] *= ink.g; c[i * 3 + 2] *= ink.b }
    g.setAttribute('color', new BufferAttribute(c, 3))
    if (m.isMeshStandardMaterial) {
      const feel = new Float32Array(n * 2), lit = new Float32Array(n * 3); glow.copy(m.emissive).multiplyScalar(m.emissiveIntensity)
      for (let i = 0; i < n; i++) { feel[i * 2] = m.roughness; feel[i * 2 + 1] = m.metalness; lit[i * 3] = glow.r; lit[i * 3 + 1] = glow.g; lit[i * 3 + 2] = glow.b }
      g.setAttribute('aFeel', new BufferAttribute(feel, 2)); g.setAttribute('aGlow', new BufferAttribute(lit, 3))
    }
  }
  to.copy(back.copy(root.matrixWorld).invert()).multiply(mesh.matrixWorld); g.applyMatrix4(to)
  // Something that has been made by turning it inside out is the wrong way round once it has been put down
  if (to.determinant() < 0) { const a = g.index!.array; for (let i = 0; i < a.length; i += 3) { const was = a[i]; a[i] = a[i + 2]; a[i + 2] = was } }
  return g
}
/** Glues it. Gives back something that undoes it. */
export function bake(root: Group, meshes: readonly Mesh[]): { lumps: Mesh[]; undo: () => void } {
  const piles = new Map<string, Mesh[]>(), lumps: Mesh[] = [], put: Array<[Mesh, number]> = []
  for (const mesh of meshes) { const key = `${lumpOf(mesh.material as Material)}|${mesh.renderOrder}|${(mesh.material as Lit).vertexColors && tampered(mesh.material as Material) && !!mesh.geometry.attributes.color}`, pile = piles.get(key); if (pile) pile.push(mesh); else piles.set(key, [mesh]) }
  for (const pile of piles.values()) {
    if (pile.length < 2) continue
    const first = pile[0].material as Lit, own = tampered(first), merged = mergeGeometries(pile.map(m => piece(m, root, own)))
    if (!merged) continue
    const lump = new Mesh(merged, own ? first : first.isMeshStandardMaterial ? everything(first) : unlit(first as unknown as MeshBasicMaterial))
    lump.userData.baked = true; lump.userData.own = own; lump.castShadow = pile.some(m => m.castShadow); lump.receiveShadow = pile.some(m => m.receiveShadow); lump.renderOrder = pile[0].renderOrder; lump.raycast = () => {}
    merged.computeBoundingSphere(); root.add(lump); lumps.push(lump)
    // Not `visible`, which whatever is hanging off it would go along with
    for (const m of pile) { put.push([m, m.layers.mask]); m.layers.disableAll() }
  }
  return { lumps, undo: () => { for (const [m, mask] of put) m.layers.mask = mask; for (const l of lumps) { root.remove(l); l.geometry.dispose(); if (!l.userData.own) (l.material as Material).dispose() } } }
}
