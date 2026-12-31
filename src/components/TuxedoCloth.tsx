import { useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3 } from 'three'
import type { Group, Object3D } from 'three'
import { shape } from '@/lib/cloth'
import { firstPersonOnly } from '@/lib/filming'
import { handOf } from '@/lib/haptics'

const nothing = () => {}
const rolls = (seed: number) => () => { seed = seed * 16807 % 2147483647; return seed / 2147483647 }
const paint = (size: number, draw: (pen: CanvasRenderingContext2D, roll: () => number) => void, seed: number) => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = size; draw(canvas.getContext('2d')!, rolls(seed)); const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 4; return map }
/** It was a good suit. That was some time ago, and there was no call for all of this. */
const blots = (pen: CanvasRenderingContext2D, roll: () => number, size: number, many: number, tint: string) => { for (let i = 0; i < many; i++) { const x = roll() * size, y = roll() * size, r = size * (0.015 + roll() ** 2 * 0.09); pen.globalAlpha = 0.2 + roll() * 0.45; pen.fillStyle = tint; pen.beginPath(); for (let a = 0; a < 6.3; a += 0.4) pen.lineTo(x + Math.cos(a) * r * (0.7 + roll() * 0.5), y + Math.sin(a) * r * (0.7 + roll() * 0.5)); pen.fill(); if (roll() < 0.4) pen.fillRect(x - r * 0.12, y, r * 0.24, r * (1.5 + roll() * 2.5)) } pen.globalAlpha = 1 }

const made: Record<string, MeshStandardMaterial> = {}
const once = (name: string, build: () => MeshStandardMaterial) => made[name] ??= build()
/** Black, or it was. Threadbare where it bends. */
export const tuxedo = () => once('tuxedo', () => new MeshStandardMaterial({ roughness: 0.74, side: DoubleSide, map: paint(256, (pen, roll) => {
  pen.fillStyle = '#1d1e25'; pen.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 256; i += 2) { pen.fillStyle = `rgba(${i % 4 ? '64,66,78' : '4,4,6'},0.16)`; pen.fillRect(0, i, 256, 1) }
  for (let i = 0; i < 26; i++) { pen.fillStyle = `rgba(120,116,112,${0.03 + roll() * 0.09})`; pen.beginPath(); pen.ellipse(roll() * 256, roll() * 256, 8 + roll() * 26, 5 + roll() * 12, roll() * 3, 0, 7); pen.fill() }
  blots(pen, roll, 256, 9, '#2f120f')
}, 41) }))
export const satin = () => once('satin', () => new MeshStandardMaterial({ color: '#26272f', roughness: 0.32, side: DoubleSide }))
export const linen = () => once('linen', () => new MeshStandardMaterial({ roughness: 0.86, side: DoubleSide, map: paint(512, (pen, roll) => {
  pen.fillStyle = '#e4dccb'; pen.fillRect(0, 0, 512, 512)
  for (let i = 0; i < 512; i += 32) { pen.fillStyle = 'rgba(90,74,54,0.16)'; pen.fillRect(i, 0, 2, 512) }
  blots(pen, roll, 512, 12, '#a78c5c'); blots(pen, roll, 512, 14, '#5c1512')
}, 97) }))
/** What goes over an arm has been kept clean, which is worse */
export const napkinCloth = () => once('napkin', () => new MeshStandardMaterial({ color: '#f3efe6', roughness: 0.9, side: DoubleSide }))

/** Cloth on a grid, with a ragged edge wherever `hem` says. `at` is handed 0 to 1 across and 0 to 1 up. */
export function sheet(name: string, columns: number, rows: number, at: (u: number, v: number, out: Vector3, roll: () => number) => void) {
  return shape(name, () => {
    const positions: number[] = [], uv: number[] = [], index: number[] = [], p = new Vector3(), roll = rolls(name.length * 7919 + 13)
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= columns; c++) { at(c / columns, r / rows, p, roll); positions.push(p.x, p.y, p.z); uv.push(c / columns, r / rows); if (r < rows && c < columns) { const i = r * (columns + 1) + c; index.push(i, i + 1, i + columns + 1, i + 1, i + columns + 2, i + columns + 1) } }
    const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(positions, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(index); g.computeVertexNormals(); return g
  })
}
/** Torn along the bottom: long bits, short bits, and one that somebody pulled */
export const ragged = (u: number) => Math.abs(Math.sin(u * 23 + 1)) * 0.5 + Math.abs(Math.sin(u * 61)) * 0.3 + Math.max(0, Math.sin(u * 9.5 + 4)) * 0.4

/** Folded once and laid over a forearm. The arm runs along X through the origin, `r` thick, and down is down. */
export const Napkin = ({ r = 0.085, wide = 0.2, long = 0.3 }: { r?: number; wide?: number; long?: number }) => {
  const cloth = sheet(`napkin-${r}-${wide}-${long}`, 14, 44, (u, v, out) => {
    // Up the back, over the top, and a bit further down the front
    const x = (u - 0.5) * wide, arc = Math.PI * r, back = long * 0.72, all = back + arc + long, s = v * all, fold = Math.sin(u * 13 + 0.6) * 0.011
    if (s < back) { const d = back - s; out.set(x * (1 + d * 0.35), -d, -r - fold * Math.min(1, d * 6) - d * 0.06) }
    else if (s < back + arc) { const a = (s - back) / r; out.set(x, Math.sin(a) * r, -Math.cos(a) * r) }
    else { const d = s - back - arc; out.set(x * (1 + d * 0.45), -d - (u > 0.78 ? (u - 0.78) * 0.12 : 0) * (d / long), r + fold * Math.min(1, d * 6) + d * 0.07) }
  })
  return <group><mesh geometry={cloth} material={napkinCloth()} dispose={null} castShadow receiveShadow raycast={nothing} />
    <mesh geometry={cloth} material={napkinCloth()} dispose={null} position={[0.012, -0.006, 0]} scale={[0.93, 0.95, 1.05]} castShadow raycast={nothing} /></group>
}
const DOWN = new Vector3(0, -1, 0)
/** The same, on an arm that moves about. `along` says where both ends of the forearm are, in the space this is in, and whether there is one. */
export function HangingNapkin({ along, r, wide, long }: { along: (elbow: Vector3, wrist: Vector3) => boolean; r?: number; wide?: number; long?: number }) {
  const node = useRef<Group>(null), s = useMemo(() => ({ a: new Vector3(), b: new Vector3(), x: new Vector3(), y: new Vector3(), z: new Vector3(), turn: new Quaternion(), parent: new Quaternion(), basis: null as null | Object3D }), [])
  useFrame((_, delta) => {
    const n = node.current; if (!n) return
    n.visible = along(s.a, s.b); if (!n.visible) return
    s.x.copy(s.b).sub(s.a).normalize()
    // Down, in whatever space this is, and squarely off the arm. An arm that is hanging straight down has it slung round it instead.
    s.y.copy(DOWN); if (n.parent) s.y.applyQuaternion(n.parent.getWorldQuaternion(s.parent).invert()); s.y.negate(); s.y.addScaledVector(s.x, -s.y.dot(s.x))
    if (s.y.lengthSq() < 0.03) s.y.set(0, 0, -1).addScaledVector(s.x, s.x.z)
    s.y.normalize(); s.z.crossVectors(s.x, s.y)
    const m = n.matrix.makeBasis(s.x, s.y, s.z); s.turn.setFromRotationMatrix(m)
    n.quaternion.slerp(s.turn, 1 - Math.exp(-14 * delta)); n.position.copy(s.a).lerp(s.b, 0.56)
  })
  return <group ref={node} visible={false}><Napkin r={r} wide={wide} long={long} /></group>
}
/** Over this player's own left arm, in a headset */
export const OwnNapkin = ({ controllers, elbows }: { controllers: Group[]; elbows: RefObject<Array<Object3D | null>> }) => <group ref={firstPersonOnly.ref}><HangingNapkin r={0.112} wide={0.2} long={0.32} along={(elbow, wrist) => {
  const left = controllers.findIndex(c => c.visible && handOf(c) === 'left'), node = elbows.current[left]
  if (!node?.visible) return false
  node.getWorldPosition(elbow); controllers[left].getWorldPosition(wrist); return true
}} /></group>
