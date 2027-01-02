import { ruin, RUINS } from '@/lib/ruin'
import { placeAt } from '@/lib/mallLook'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, Color, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three'
import { Cutter } from '@/lib/arcadeKit'
import { lightIn, shaded, YARD_REPEATS, type Mood, type Yard, type YardSkin } from '@/lib/yard'
import { yardSheet } from '@/lib/yardSheets'
import { nothing } from './MallParts'

const light = new Color()
/** Works the light in a yard into the corners of something stood in it, and leaves it in its colour. `drab` is for whatever has no particular side to it, like glass. */
export function lightShape(shape: BufferGeometry, yard: Yard, mood: Mood, drab = false) {
  const at = shape.getAttribute('position'), n = shape.getAttribute('normal'), tint = shape.getAttribute('color') as BufferAttribute, indoors = !mood.bright.some(b => b > 0)
  for (let i = 0; i < at.count; i++) {
    const normal = [n.getX(i), n.getY(i), n.getZ(i)] as const, x = at.getX(i), y = at.getY(i), z = at.getZ(i)
    lightIn(yard, mood, x, y, z, drab ? null : normal, light, indoors || shaded(yard.solids, x + normal[0] * 0.06, y + normal[1] * 0.06, z + normal[2] * 0.06, mood.sun)); tint.setXYZ(i, tint.getX(i) * light.r, tint.getY(i) * light.g, tint.getZ(i) * light.b)
  }
  shape.deleteAttribute('normal'); return shape
}
/** Cuts one of the big piles up by where things are, so that whatever is behind you is not drawn. `cell` is how big a piece, across and along. */
function cutUp(shape: BufferGeometry, [cw, cd]: readonly [number, number]) {
  const at = shape.getAttribute('position'), index = shape.index!.array, cells = new Map<string, number[]>()
  for (let i = 0; i < index.length; i += 3) { const [a, b, c] = [index[i], index[i + 1], index[i + 2]], k = `${Math.floor((at.getX(a) + at.getX(b) + at.getX(c)) / 3 / cw)},${Math.floor((at.getZ(a) + at.getZ(b) + at.getZ(c)) / 3 / cd)}`; const has = cells.get(k); if (has) has.push(a, b, c); else cells.set(k, [a, b, c]) }
  return [...cells.values()].map(list => {
    const kept = new Map<number, number>(), order: number[] = [], next = list.map(n => { let m = kept.get(n); if (m === undefined) { m = order.length; kept.set(n, m); order.push(n) } return m }), piece = new BufferGeometry()
    for (const [name, attribute] of Object.entries(shape.attributes) as [string, BufferAttribute][]) { const n = attribute.itemSize, data = new Float32Array(order.length * n); order.forEach((from, i) => { for (let k = 0; k < n; k++) data[i * n + k] = attribute.array[from * n + k] }); piece.setAttribute(name, new BufferAttribute(data, n)) }
    piece.setIndex(next); return piece
  })
}
/** Puts all of a yard up at once: one draw for each thing it is made of, with the light worked into its corners as it is built */
export function YardMesh({ yard, mood, cells, far }: { yard: Yard; mood: Mood; /** Metres past which it is all fog, so there is no sense in drawing any of it */ far?: number; /** Metres. For somewhere with walls all over it, where most of it is behind you or behind something. */ cells?: readonly [number, number] }) {
  const root = useMemo(() => {
    const group = new Group(), pen = new Cutter<YardSkin>(YARD_REPEATS); for (const draw of yard.drawings) draw(pen)
    for (const { skin, shape } of pen.build()) {
      const whole = lightShape(shape, yard, mood), material = ruin(new MeshBasicMaterial({ map: yardSheet(skin).texture(true), vertexColors: true }), RUINS[placeAt(yard.z) as keyof typeof RUINS]), pieces = cells && shape.index!.count > 24000 ? cutUp(whole, cells) : [whole]; if (pieces[0] !== whole) whole.dispose()
      for (const piece of pieces) { const mesh = new Mesh(piece, material); mesh.name = skin; mesh.raycast = nothing; mesh.matrixAutoUpdate = false; group.add(mesh) }
    }
    return group
  }, [yard, mood, cells])
  useEffect(() => () => { for (const m of root.children as Mesh<never, MeshBasicMaterial>[]) { m.material.map?.dispose(); m.material.dispose(); (m.geometry as { dispose: () => void }).dispose() } }, [root])
  const look = useRef({ wait: 0, eye: new Vector3() })
  useFrame(({ camera }) => {
    const s = look.current; if (!far || --s.wait > 0) return; s.wait = 6; camera.getWorldPosition(s.eye); s.eye.x -= yard.x; s.eye.z -= yard.z
    for (const m of root.children as Mesh[]) { const ball = m.geometry.boundingSphere ?? (m.geometry.computeBoundingSphere(), m.geometry.boundingSphere!); m.visible = ball.center.distanceTo(s.eye) - ball.radius < far }
  })
  return <primitive object={root} position={[yard.x, 0, yard.z]} />
}
