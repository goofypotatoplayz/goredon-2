import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, CircleGeometry, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, Quaternion, Vector3, type Mesh } from 'three'
import { dice } from '@/lib/cargoTextures'
import { BRIDGES, lift, ruin, tipped, WEST } from '@/lib/wildwest'
import { bits, left, play, POOLS, puddles, watch, type Shape } from '@/lib/westShow'
import { yardSheet } from '@/lib/yardSheets'
import type { YardSkin } from '@/lib/yard'
import { nothing } from './MallParts'

/** Out of corners and faces, a metre long, each face with its own corners and its own shade */
function shard(points: readonly (readonly [number, number, number])[], faces: readonly (readonly number[])[], shades: readonly number[]) {
  const pos: number[] = [], uv: number[] = [], tint: number[] = []; faces.forEach((f, n) => { for (let i = 1; i + 1 < f.length; i++) for (const k of [f[0], f[i], f[i + 1]]) { const [x, y, z] = points[k]; pos.push(x, y, z); uv.push(x + 0.5 + y, z * 0.8 + 0.5); tint.push(shades[n], shades[n], shades[n]) } })
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); g.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); g.setAttribute('color', new BufferAttribute(Float32Array.from(tint), 3)); return g
}
/** One of each: a board with both ends torn off it, a bit of a window, a lump, a stave, and something flat and bent */
const SHAPES: Record<Shape, { skin: YardSkin; make: () => BufferGeometry }> = {
  splinter: { skin: 'planks', make: () => shard([[-0.5, 0.5, -0.36], [0.5, 0.5, -0.42], [0.5, 0.5, 0.3], [-0.5, 0.5, 0.4], [-0.5, -0.5, -0.4], [0.5, -0.5, -0.34], [0.5, -0.5, 0.36], [-0.5, -0.5, 0.33], [-0.16, 0.1, 0.62], [0.24, 0.2, -0.6]], [[3, 2, 1, 0], [4, 5, 6, 7], [1, 2, 6, 5], [3, 0, 4, 7], [2, 3, 8], [3, 7, 8], [7, 6, 8], [6, 2, 8], [0, 1, 9], [1, 5, 9], [5, 4, 9], [4, 0, 9]], [1.05, 0.6, 0.84, 0.8, 1.2, 1.1, 0.9, 1, 1.2, 1, 0.9, 1.1]) },
  shard: { skin: 'pane', make: () => shard([[-0.5, 0.02, -0.4], [0.46, 0, -0.2], [0.1, 0.02, 0.56]], [[0, 1, 2], [2, 1, 0]], [1.4, 1.1]) },
  lump: { skin: 'adobe', make: () => { const g = new IcosahedronGeometry(0.55, 0), p = g.getAttribute('position'), k = dice(17), moved = new Map<string, number>(), tint = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const key = [p.getX(i), p.getY(i), p.getZ(i)].map(n => n.toFixed(3)).join(); let m = moved.get(key); if (m === undefined) moved.set(key, m = 0.72 + k() * 0.5); p.setXYZ(i, p.getX(i) * m, p.getY(i) * m, p.getZ(i) * m); const s = 0.74 + Math.floor(i / 3) * 7 % 5 * 0.09; tint.set([s, s, s], i * 3) } g.setAttribute('color', new BufferAttribute(tint, 3)); g.deleteAttribute('normal'); return g } },
  stave: { skin: 'planks', make: () => shard([[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.62, 0.9, 0], [-0.62, 0.9, 0], [0.5, 0, 0.5], [-0.5, 0, 0.5]], [[3, 2, 1, 0], [0, 1, 2, 3], [5, 4, 2, 3], [3, 2, 4, 5]], [1.05, 0.66, 0.92, 0.6]) },
  scrap: { skin: 'iron', make: () => shard([[-0.5, 0, -0.5], [0.42, 0.6, -0.46], [0.5, -0.4, 0.4], [-0.3, 0.8, 0.5]], [[3, 2, 1], [3, 1, 0], [1, 2, 3], [0, 1, 3]], [1.1, 0.9, 0.6, 0.55]) },
}
const m = new Matrix4(), size = new Vector3(), at = new Vector3(), next = new Vector3(), q = new Quaternion(), turn = new Quaternion(), roll = new Quaternion()
/** All the bits of everything, five drawings of them */
export function WestRubble() {
  const meshes = useRef(new Map<Shape, InstancedMesh>()), wet = useRef<(Mesh | null)[]>([]), made = useMemo(() => (Object.keys(SHAPES) as Shape[]).map(kind => { const { skin, make } = SHAPES[kind], map = yardSheet(skin).texture(true); return { kind, map, shape: make(), material: new MeshBasicMaterial({ map, vertexColors: true, ...(kind === 'shard' && { transparent: true, opacity: 0.75 }) }) } }), [])
  useEffect(() => () => made.forEach(({ map, shape, material }) => { map.dispose(); shape.dispose(); material.dispose() }), [made])
  useFrame(({ camera, clock }, dt) => {
    watch(camera.getWorldPosition(at)); play(Math.min(0.05, dt))
    for (const [kind, mesh] of meshes.current) { let n = 0; for (const o of bits[kind].all) { if (!o.on) continue; const k = left(o); mesh.setMatrixAt(n, m.compose(o.at, o.turn, size.copy(o.size).multiplyScalar(k))); mesh.setColorAt(n++, o.colour) } if (mesh.count || n) { mesh.count = n; mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true } mesh.visible = n > 0 }
    wet.current.forEach((p, i) => { if (!p) return; const o = puddles[puddles.length - 1 - i]; p.visible = !!o; if (!o) return; const t = clock.elapsedTime - (p.userData.of === o ? p.userData.since : (p.userData.of = o, p.userData.since = clock.elapsedTime)), k = 1 - Math.exp(-t * 1.6); p.position.set(o.at.x, 0.03, o.at.z); p.scale.set(1.5 + k * 4.4, 1.2 + k * 3.8, 1); (p.material as MeshBasicMaterial).opacity = 0.62 * Math.max(0.35, 1 - t / 90) })
  })
  return <>{made.map(({ kind, shape, material }) => <instancedMesh key={kind} name={`west-${kind}`} args={[shape, material, POOLS[kind]]} frustumCulled={false} raycast={nothing} ref={mesh => { if (mesh) { mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.count = 0; meshes.current.set(kind, mesh) } else meshes.current.delete(kind) }} />)}
    {[0, 1].map(i => <mesh key={i} ref={p => { wet.current[i] = p }} rotation={[-Math.PI / 2, 0, i]} visible={false} raycast={nothing} renderOrder={3}><circleGeometry args={[1, 26]} onUpdate={g => { if (g.userData.ragged) return; g.userData.ragged = true; const p = (g as CircleGeometry).getAttribute('position'), k = dice(41 + i); for (let n = 1; n < p.count - 1; n++) { const f = 0.8 + k() * 0.24; p.setXY(n, p.getX(n) * f, p.getY(n) * f) } p.setXY(p.count - 1, p.getX(1), p.getY(1)); p.needsUpdate = true }} /><meshBasicMaterial color="#5a4230" transparent opacity={0.6} depthWrite={false} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>)}</>
}

// ---- Chains --------------------------------------------------------------------------------------
const LINK = 0.17, MANY = 340
/** One link, and it is a proper one with a hole in it */
function link() {
  const N = 8, ring = Array.from({ length: N }, (_, i) => { const a = i / N * 6.2832; return [Math.cos(a) * 0.055, Math.sin(a) * 0.105 ] }), pos: number[] = [], tint: number[] = [], T = 0.021
  for (let i = 0; i < N; i++) { const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % N], P = (x: number, z: number, o: number, y: number) => { const l = Math.hypot(x / 0.055, z / 0.105); return [x * (1 + o * T / 0.07 / l), y, z * (1 + o * T / 0.09 / l)] }; for (const [o, y, o2, y2, s] of [[-1, 0, 0, T, 1.2], [0, T, 1, 0, 1], [1, 0, 0, -T, 0.6], [0, -T, -1, 0, 0.7]]) { const a = P(ax, az, o, y), b = P(bx, bz, o, y), c = P(bx, bz, o2, y2), d = P(ax, az, o2, y2); pos.push(...a, ...c, ...b, ...a, ...d, ...c); for (let k = 0; k < 6; k++) tint.push(s, s * 0.97, s * 0.92) } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); g.setAttribute('color', new BufferAttribute(Float32Array.from(tint), 3)); return g
}
/** What the bridges hang from. Only worked out again while one of them is going up or down. */
export function Chains() {
  const mesh = useRef<InstancedMesh>(null), was = useRef(''), shape = useMemo(link, []); useEffect(() => () => shape.dispose(), [shape])
  useFrame(() => {
    const it = mesh.current; if (!it) return; const now = performance.now(), ups = BRIDGES.map((b, i) => ruin.stands(b.part) ? lift(i, now) : -1), key = ups.join(); if (key === was.current) return; was.current = key; let n = 0
    BRIDGES.forEach((b, i) => {
      const up = ups[i]; if (up < 0) return; const a = tipped(up), { hinge: [x, y, z], way: [wx, wz], long, wide, pulley: [side, high] } = b, out = long - 0.5, lx = wz, lz = wx
      for (const s of [-1, 1]) {
        const ax = x + lx * s * side, ay = y + high, az = z + lz * s * side, d = out * Math.cos(a) - 0.3 * Math.sin(a), h = out * Math.sin(a) + 0.3 * Math.cos(a), bx = x + lx * s * (wide / 2 - 0.08) + wx * d, by = y + h, bz = z + lz * s * (wide / 2 - 0.08) + wz * d, span = Math.hypot(bx - ax, by - ay, bz - az), many = Math.max(2, Math.round(span / LINK)), sag = Math.min(0.34, span * 0.03)
        const P = (t: number, o: Vector3) => o.set(ax + (bx - ax) * t, ay + (by - ay) * t - Math.sin(t * Math.PI) * sag, az + (bz - az) * t)
        for (let k = 0; k < many && n < MANY; k++) { P((k + 0.5) / many, at); P((k + 1) / many, next).sub(at).normalize(); q.setFromUnitVectors(size.set(0, 0, 1), next); roll.setFromAxisAngle(size.set(0, 0, 1), k % 2 ? Math.PI / 2 : 0); it.setMatrixAt(n++, m.compose(at, turn.copy(q).multiply(roll), size.setScalar(1))) }
      }
    }); it.count = n; it.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[shape, undefined, MANY]} position={[WEST.x, 0, WEST.z]} frustumCulled={false} raycast={nothing} name="west-chains"><meshBasicMaterial vertexColors color="#8a7e72" side={2} /></instancedMesh>
}
