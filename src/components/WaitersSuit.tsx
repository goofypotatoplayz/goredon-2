import { bodyReach, FULL } from '@/lib/cloth'
import { HangingNapkin, linen, napkinCloth, ragged, satin, sheet, tuxedo } from './TuxedoCloth'
import { MathUtils, type Vector3 } from 'three'

/**
 * His other suit. Cut for the avatar's body, which faces +Z with its feet on the origin, and not looked after since. Jerry says it was
 * like that when he got it.
 */
const nothing = () => {}, TOP = 1.31
/** How far round the front it stops: done up at the waist, cut away under that, and all shirt at the top */
const open = (y: number) => 0.055 + MathUtils.smoothstep(y, 0.6, 1.2) * 0.5 + MathUtils.smoothstep(0.54 - y, 0, 0.22) * 0.72
const around = (out: { set: (x: number, y: number, z: number) => unknown }, a: number, y: number, loose: number) => { const r = bodyReach(a, y) + loose; out.set(Math.sin(a) * r, y, Math.cos(a) * r) }
const coat = () => sheet('suit-coat', 96, 34, (u, v, out) => { const y = MathUtils.lerp(0.33 - ragged(u) * 0.075, TOP, v), o = open(y); around(out, o + u * (FULL - o * 2), y, 0.046 + Math.sin(u * 44) * 0.006 * (1 - v)) })
const shirt = () => sheet('suit-shirt', 28, 24, (u, v, out) => around(out, (u - 0.5) * 1.9, 0.3 + v * 1.03, 0.022))
const tail = (side: 1 | -1) => sheet(`suit-tail${side}`, 22, 20, (u, v, out) => { const d = 1 - v, a = Math.PI + side * (0.04 + u * (1.15 - d * 0.42)), y = 0.44 - d * (0.42 - ragged(u + (side > 0 ? 0.37 : 0)) * 0.13), r = bodyReach(a, Math.max(0.42, y)) + 0.052 + d * 0.1 + Math.sin(u * 9 + d * 5) * 0.018 * d; out.set(Math.sin(a) * r, y, Math.cos(a) * r) })
const lapel = (side: 1 | -1) => sheet(`suit-lapel${side}`, 10, 22, (u, v, out) => { const y = 0.58 + v * 0.68, wide = 0.34 * Math.sin(Math.min(1, v * 1.12) * Math.PI) ** 0.75 * (v > 0.6 ? 1.2 : 0.92) + 0.03; around(out, side * (open(y) - 0.02 + u * wide), y, 0.06 + 0.02 * Math.sin(u * Math.PI)) })
/** Where it has been caught on something, or by something */
const rip = (n: number, angle: number, y: number, wide: number, tall: number) => sheet(`suit-rip${n}`, 14, 8, (u, v, out) => { const edge = Math.sin(u * Math.PI) ** 0.6 * (0.78 + 0.22 * Math.sin(u * 27 + n * 2)); around(out, angle + (u - 0.5) * wide, y + (v - 0.5) * tall * edge + (u - 0.5) * tall * 0.9, 0.056) })
const RIPS = [[1.02, 0.94, 0.42, 0.12], [-1.2, 0.6, 0.46, 0.1], [Math.PI - 0.5, 0.86, 0.55, 0.12], [Math.PI + 0.62, 0.6, 0.36, 0.09]] as const

export function WaiterSuit() {
  return <group>
    <mesh geometry={shirt()} material={linen()} dispose={null} raycast={nothing} />
    <mesh geometry={coat()} material={tuxedo()} dispose={null} castShadow raycast={nothing} />
    {([1, -1] as const).map(side => <group key={side}>
      <mesh geometry={lapel(side)} material={satin()} dispose={null} raycast={nothing} />
      <mesh geometry={tail(side)} material={tuxedo()} dispose={null} castShadow raycast={nothing} />
      {/* A wing collar, one side of which has given up */}
      <mesh geometry={sheet(`suit-wing${side}`, 8, 4, (u, v, out) => around(out, side * (0.1 + u * 1.1), 1.27 + v * (side > 0 ? 0.13 : 0.1), 0.035 + v * 0.1 + (1 - u) * v * (side > 0 ? 0.02 : 0.08)))} material={linen()} dispose={null} raycast={nothing} />
    </group>)}
    <mesh geometry={sheet('suit-neck', 40, 4, (u, v, out) => around(out, 0.9 + u * (FULL - 1.8), 1.24 + v * 0.16, 0.05 + v * 0.09))} material={satin()} dispose={null} raycast={nothing} />
    {RIPS.map(([a, y, w, h], i) => <mesh key={a} geometry={rip(i, a, y, w, h)} material={linen()} dispose={null} raycast={nothing} />)}
    {[0.68, 0.82, 0.96].map(y => <mesh key={y} position={[0, y, bodyReach(0, y) + 0.03]} raycast={nothing}><sphereGeometry args={[0.018, 12, 8]} /><meshStandardMaterial color="#0c0c10" roughness={0.2} /></mesh>)}
    {/* One button left out of two */}
    <mesh position={[0.05, 0.56, bodyReach(0.12, 0.56) + 0.052]} scale={[1, 1, 0.5]} raycast={nothing}><sphereGeometry args={[0.024, 12, 8]} /><meshStandardMaterial color="#0c0c10" roughness={0.25} /></mesh>
    <group position={[0, 1.2, bodyReach(0, 1.2) + 0.075]} rotation={[-0.35, 0, 0.13]}>
      {[1, -1].map(x => <mesh key={x} position={[x * 0.075, 0, 0]} rotation={[0, 0, x * Math.PI / 2]} scale={[1, 1, 0.42]} raycast={nothing}><coneGeometry args={[0.072, 0.15, 4]} /><primitive object={satin()} attach="material" /></mesh>)}
      <mesh raycast={nothing}><sphereGeometry args={[0.032, 12, 8]} /><primitive object={satin()} attach="material" /></mesh>
    </group>
    {/* A handkerchief, folded by somebody with a lot of time */}
    <mesh position={[Math.sin(0.62) * (bodyReach(0.62, 0.98) + 0.055), 1, Math.cos(0.62) * (bodyReach(0.62, 0.98) + 0.055)]} rotation={[-0.2, 0.62, 0.1]} raycast={nothing}><coneGeometry args={[0.045, 0.07, 3]} /><primitive object={napkinCloth()} attach="material" /></mesh>
  </group>
}

/** Round a limb that is a metre long and stretched to fit. The narrower end of a forearm is the wrist, where the shirt sticks out. */
export function WaiterLimb({ part, top, bottom }: { part: 'upper' | 'fore'; top: number; bottom: number }) {
  const wrist = top < bottom ? 1 : -1, name = `suit-limb-${part}-${top}-${bottom}`
  const tube = sheet(name, 20, 10, (u, v, out) => { const a = u * FULL, r = MathUtils.lerp(bottom, top, v) * 1.36 + Math.sin(v * 30 + u * 6) * 0.002, torn = part === 'fore' ? ragged(u) * 0.05 : 0; let y = v - 0.5; if (part === 'fore') y = wrist > 0 ? Math.min(y, 0.4 - torn) : Math.max(y, -0.4 + torn); out.set(Math.sin(a) * r, y * 1.02, Math.cos(a) * r) })
  return <group><mesh geometry={tube} material={tuxedo()} dispose={null} castShadow raycast={nothing} />
    {part === 'fore' && <mesh position={[0, wrist * 0.41, 0]} raycast={nothing}><cylinderGeometry args={[Math.min(top, bottom) * 1.26, Math.min(top, bottom) * 1.26, 0.13, 18, 1, true]} /><primitive object={linen()} attach="material" /></mesh>}
  </group>
}
/** The same for the avatar and for a flat screen, whose arms hang down -Y in two pieces. The origin is the shoulder, or the elbow. */
export function WaiterSleeve({ part, long = 0.4, r = 0.155 }: { part: 'upper' | 'fore'; long?: number; r?: number }) {
  return <group>
    <mesh raycast={nothing}><sphereGeometry args={[r * (part === 'upper' ? 1.13 : 1.02), 18, 12]} /><primitive object={tuxedo()} attach="material" /></mesh>
    <mesh geometry={sheet(`suit-sleeve-${part}-${long}-${r}`, 20, 10, (u, v, out) => { const a = u * FULL, d = 1 - v, w = r * (1.02 - d * 0.1) + Math.sin(d * 22 + u * 6) * 0.004; out.set(Math.sin(a) * w, -d * (long - (part === 'fore' ? ragged(u) * 0.045 : 0)), Math.cos(a) * w) })} material={tuxedo()} dispose={null} castShadow raycast={nothing} />
    {part === 'fore' && <mesh position={[0, -long, 0]} raycast={nothing}><cylinderGeometry args={[r * 0.88, r * 0.88, 0.09, 18, 1, true]} /><primitive object={linen()} attach="material" /></mesh>}
  </group>
}
const ALONG = (elbow: Vector3, wrist: Vector3) => { elbow.set(0, 0, 0); wrist.set(0, -0.34, 0); return true }
/** The cloth over the forearm of either of those, which runs down -Y from the elbow */
export const SleeveNapkin = ({ r = 0.152 }: { r?: number }) => <HangingNapkin along={ALONG} r={r} wide={0.28} long={0.42} />
