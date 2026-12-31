import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, BufferGeometry, DynamicDrawUsage, Group, MathUtils, MeshBasicMaterial, PointLight, Points, PointsMaterial, Quaternion, Vector3 } from 'three'

/**
 * JACKPOT'S WIRES. Five of them out of each hand, thin, bare, and live. While he is charging they only spit at each other
 * between his fingers. When he lets go they are all the way down the corridor. Drawn again every frame, since current does
 * not go the same way twice.
 */
export interface WireAt { /** The split down the middle of his hand, and which way it is pointing */ hand: Vector3; aim: Vector3; /** 0 dead, 1 as live as it gets */ wound: number; /** None while they are still in there */ loose: { at: Vector3; aim: Vector3 } | null }
export const wireAt = (): WireAt => ({ hand: new Vector3(), aim: new Vector3(0, 0, -1), wound: 0, loose: null })
/** From the middle of his hand to where they come out, once it has been made as big as he is */
export const splitOf = (hand: Vector3, turn: Quaternion, size: number, out: WireAt) => { out.aim.set(0, 0, -1).applyQuaternion(turn); out.hand.copy(hand).addScaledVector(out.aim, 0.14 * size) }

const STRANDS = 5, KNOTS = 20, SIDES = 3, SPARKS = 54
const UP = new Vector3(0, 1, 0)

export function Wires({ arms }: { arms: (side: 0 | 1) => WireAt | null }) { return <group name="wires">{([0, 1] as const).map(i => <Handful key={i} side={i} arm={() => arms(i)} />)}</group> }

function Handful({ side, arm }: { side: 0 | 1; arm: () => WireAt | null }) {
  const root = useRef<Group>(null), light = useRef<PointLight>(null)
  const [m] = useState(() => {
    const wire = new BufferGeometry(), many = STRANDS * KNOTS * SIDES, index: number[] = []
    for (let s = 0; s < STRANDS; s++) for (let i = 1; i < KNOTS; i++) for (let j = 0; j < SIDES; j++) { const a = (s * KNOTS + i - 1) * SIDES + j, b = (s * KNOTS + i - 1) * SIDES + (j + 1) % SIDES; index.push(a, a + SIDES, b, b, a + SIDES, b + SIDES) }
    for (const [shape, names, n] of [[wire, ['position', 'color'], many]] as const) for (const name of names) { const at = new BufferAttribute(new Float32Array(n * 3), 3); at.setUsage(DynamicDrawUsage); shape.setAttribute(name, at) }
    wire.setIndex(index)
    const spit = new BufferGeometry(); for (const name of ['position', 'color']) { const at = new BufferAttribute(new Float32Array(SPARKS * 3), 3); at.setUsage(DynamicDrawUsage); spit.setAttribute(name, at) }
    return { wire, spit, copper: new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), spark: new PointsMaterial({ vertexColors: true, size: 0.045, sizeAttenuation: true, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), sparks: new Points(spit), u: new Vector3(), v: new Vector3(), end: new Vector3(), p: new Vector3(), was: new Vector3(), jump: -1, seed: 0, fly: Array.from({ length: SPARKS }, () => ({ at: new Vector3(), go: new Vector3(), left: 0 })) }
  })
  useEffect(() => { m.sparks.material = m.spark; m.sparks.frustumCulled = false; m.sparks.raycast = () => {}; return () => { m.wire.dispose(); m.spit.dispose(); m.copper.dispose(); m.spark.dispose() } }, [m])
  useFrame(({ clock }, delta) => {
    const now = arm(), busy = !!now && (!!now.loose || now.wound > 0.03), t = clock.elapsedTime, dt = Math.min(delta, 0.05)
    // It jumps to somewhere new two dozen times a second, and holds still in between
    const jump = Math.floor(t * 24); if (jump !== m.jump) { m.jump = jump; m.seed = Math.random() * 100 }
    const alight = m.fly.some(s => s.left > 0); if (root.current) root.current.visible = busy || alight
    if (light.current) light.current.intensity = busy ? (now.loose ? 2.6 : now.wound * 1.8) * (0.45 + 0.55 * Math.abs(Math.sin(m.seed * 7))) : 0
    if (!busy && !alight) return
    const P = m.wire.getAttribute('position') as BufferAttribute, C = m.wire.getAttribute('color') as BufferAttribute, p = P.array as Float32Array, c = C.array as Float32Array
    if (busy) {
      const { hand, aim, loose, wound } = now, far = loose ? hand.distanceTo(loose.at) : 0.12 + wound * 0.3
      if (light.current) light.current.position.copy(loose ? loose.at : hand)
      m.u.crossVectors(aim, UP); if (m.u.lengthSq() < 1e-3) m.u.set(1, 0, 0); m.u.normalize(); m.v.crossVectors(m.u, aim).normalize()
      for (let s = 0, o = 0; s < STRANDS; s++) {
        const a = s / STRANDS * Math.PI * 2 + 0.5 + side, spread = loose ? 0.2 + Math.min(0.22, far * 0.02) : 0.09 + wound * 0.13, ends = loose ? 0.12 : 1.25
        m.end.copy(loose ? loose.at : m.p.copy(hand).addScaledVector(aim, far)).addScaledVector(m.u, Math.cos(a) * spread * ends).addScaledVector(m.v, Math.sin(a) * spread * ends)
        // Where the current has got to along this one
        const pulse = (t * (loose ? 3.4 : 2.2) + s * 0.31) % 1
        for (let i = 0; i < KNOTS; i++) {
          const k = i / (KNOTS - 1), hump = 4 * k * (1 - k), kink = (loose ? 0.05 + Math.min(0.09, far * 0.006) : 0.028 * (0.4 + wound)) * hump
          m.p.copy(hand).lerp(m.end, k).addScaledVector(m.u, Math.cos(a + k * 2) * spread * hump * 0.8 + (rand(m.seed + s * 13.1 + i * 3.7) - 0.5) * kink * 2).addScaledVector(m.v, Math.sin(a + k * 2) * spread * hump * 0.8 + (rand(m.seed + s * 7.9 + i * 5.3) - 0.5) * kink * 2); if (loose) m.p.y -= hump * Math.min(0.3, far * 0.022)
          const thick = loose ? 0.0075 : 0.005, near = Math.max(0, 1 - Math.abs(k - pulse) * 7), hot = Math.max(near, rand(m.seed + s * 3.3 + i) > 0.9 ? 0.8 : 0) * (loose ? 1 : wound), r = 0.42 + hot * 1.5, g = 0.17 + hot * 1.35, b = 0.06 + hot * 0.95
          for (let j = 0; j < SIDES; j++, o += 3) { const w = j / SIDES * Math.PI * 2, x = Math.cos(w) * thick, y = Math.sin(w) * thick; p[o] = m.p.x + m.u.x * x + m.v.x * y; p[o + 1] = m.p.y + m.u.y * x + m.v.y * y; p[o + 2] = m.p.z + m.u.z * x + m.v.z * y; c[o] = r; c[o + 1] = g; c[o + 2] = b }
        }
      }
      P.needsUpdate = C.needsUpdate = true
      // Something always has to come off it
      let owed = dt * (loose ? 150 : 40 * wound) + Math.random()
      for (const s of m.fly) { if (owed < 1) break; if (s.left > 0) continue; owed--; s.left = 0.16 + Math.random() * 0.34; const k = loose ? Math.random() < 0.55 ? 1 : Math.random() : Math.random(); s.at.copy(hand).lerp(loose ? loose.at : m.end, k); s.go.set(Math.random() - 0.5, Math.random() * 0.9 - 0.2, Math.random() - 0.5).multiplyScalar(loose ? 4.6 : 2.4) }
    }
    m.wire.setDrawRange(0, busy ? Infinity : 0)
    const S = m.spit.getAttribute('position') as BufferAttribute, D = m.spit.getAttribute('color') as BufferAttribute
    m.fly.forEach((s, i) => { s.left -= dt; s.go.y -= 7 * dt; s.at.addScaledVector(s.go, dt); const on = s.left > 0 ? MathUtils.clamp(s.left * 5, 0, 1) : 0; S.setXYZ(i, s.at.x, s.at.y, s.at.z); D.setXYZ(i, 1.6 * on, 1.05 * on * on, 0.4 * on ** 3) })
    S.needsUpdate = D.needsUpdate = true
  })
  return <><group ref={root} visible={false}><mesh geometry={m.wire} material={m.copper} frustumCulled={false} raycast={() => {}} /><primitive object={m.sparks} /></group><pointLight ref={light} color="#ffc27a" intensity={0} distance={6} decay={1.8} /></>
}
const rand = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s) }
