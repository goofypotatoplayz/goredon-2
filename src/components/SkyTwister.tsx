import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3, type Group } from 'three'
import { smoke, sparks } from '@/lib/burstsOf'
import { jolt } from '@/lib/cameraFeel'
import { skyLook } from '@/lib/cloudKit'
import { SEA } from '@/lib/clouds'
import { from, playCanvasSound, playFallSound, playFarThunderSound, playShellBreakSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { limbs } from '@/lib/limbs'
import { vrMultiplayer } from '@/lib/multiplayer'
import type { Play } from '@/lib/playNews'
import { storm } from '@/lib/skyDragon'
import { CRATES, forceAt, fromHouse, girthAt, HOUSES, leanAt, mountTwister, TWIST, twister } from '@/lib/skyTwister'
import { crateShapes, FLYING, funnelShape, funnelStuff, houseShape, looseShapes, type Funnel } from '@/lib/twisterKit'

const UP = new Vector3(0, 1, 0), nothing = () => {}, LAYERS = [0.62, 0.84, 1.06] as const
/** The big wind, and everything in it. lib/skyTwister.ts says where it is and what it does to anybody; this is what it looks like, and the crates. */
export function SkyTwister({ active, feet, eyes, onEarn }: { active: boolean; feet: Vector3; eyes: Vector3; onEarn: (dna: number, why: string, quiet?: boolean) => void }) {
  const { gl, scene, camera } = useThree(), root = useRef<Group>(null), homes = useRef<Array<Group | null>>([]), crates = useRef<Array<Group | null>>([]), bits = useRef<Array<Mesh | null>>([]), sleeves = useRef<Group>(null), earn = useRef(onEarn), on = useRef(active); useEffect(() => { earn.current = onEarn; on.current = active })
  const made = useMemo(() => { const by: Funnel = { uTime: { value: 0 }, uForce: { value: 0 }, uDark: skyLook.uStorm }; return { by, sleeves: LAYERS.map((more, i) => ({ shape: funnelShape(more), stuff: funnelStuff(by, i) })), houses: HOUSES.map((_, i) => houseShape(i)), crate: crateShapes(), loose: looseShapes(), stuff: new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.02, emissive: '#ffffff', emissiveIntensity: 0 }), glow: new MeshBasicMaterial({ color: '#7dff9a', fog: false }) } }, [])
  const s = useRef({ dust: 0, roar: 0, bolts: 0 }), v = useMemo(() => ({ at: new Vector3(), w: new Vector3(), lean: new Vector3() }), [])
  useEffect(() => mountTwister(), [])
  useEffect(() => {
    const g = root.current; if (g) { g.visible = true; gl.compile(scene, camera); g.visible = false }
    return () => { for (const l of made.sleeves) { l.shape.dispose(); l.stuff.dispose() } for (const shape of [...made.houses, made.crate.box, made.crate.glow, ...Object.values(made.loose)]) shape.dispose(); made.stuff.dispose(); made.glow.dispose() }
  }, [made, gl, scene, camera])
  const start = useMemo(() => () => { const seed = 1 + Math.floor(Math.random() * 99999); twister.begin(performance.now(), seed); vrMultiplayer.play({ kind: 'sky', what: 'twister', age: 0, seed, got: 0 }) }, [])
  /** Somebody has had one, and this is everybody finding out */
  const crack = useMemo(() => (i: number, mine: boolean) => {
    const dna = twister.take(i); if (!dna) return; const [x, z] = CRATES[i % CRATES.length]; fromHouse(twister.houses[Math.floor(i / CRATES.length)], x, 0.35, z, v.at);
    smoke(v.at, UP, { many: 8, size: 0.1, grows: 0.4, life: 1.1, colour: [0.2, 0.6, 0.3], alpha: 0.5, wide: 0.3 }); sparks(v.at, UP, 14, 3.4); from(v.at, near => playShellBreakSound(near * 0.7), 30); if (mine) { vrMultiplayer.play({ kind: 'sky', what: 'crate', which: i }); buzz('both', 0.8, 160); earn.current(dna, 'out of somebody’s front room', true) }
  }, [v])
  useEffect(() => {
    const hear = (who: string, play: Play) => {
      if (play.kind === 'hello') { if (twister.on && vrMultiplayer.eldest('clouds', who) === vrMultiplayer.localId) vrMultiplayer.play({ kind: 'sky', what: 'twister', age: Math.min(TWIST.lasts, twister.age(performance.now())), seed: twister.seed, got: twister.got }, who); return }
      if (play.kind !== 'sky') return; if (play.what === 'twister') twister.begin(performance.now(), play.seed, play.age, play.got); else if (play.what === 'crate') crack(play.which, false)
    }
    // J, for anybody who cannot wait five minutes to find out whether it works
    const key = (event: KeyboardEvent) => { if (event.key.toLowerCase() !== 'j' || event.repeat || !on.current || twister.on || event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return; start() }
    vrMultiplayer.onPlay.add(hear); window.addEventListener('keydown', key); return () => { vrMultiplayer.onPlay.delete(hear); window.removeEventListener('keydown', key) }
  }, [crack, start])

  useFrame((_, delta) => {
    const now = performance.now(), dt = Math.min(delta, 0.05), x = s.current, g = root.current
    // One thing at a time, near enough. Whoever has been here longest decides, and the rest wait to be told.
    if (active && !twister.on && now > twister.next) { if (storm.on) twister.next = now + 20_000; else if (vrMultiplayer.eldest('clouds') === vrMultiplayer.localId) start(); else twister.next = now + 60_000 }
    const said = twister.step(now); if (said === 'comes') { playFarThunderSound(0.9); setTimeout(() => playFallSound(0.5), 1400); buzz('both', 0.3, 800) } else if (said === 'over') twister.next = Math.max(twister.next, now + 60_000)
    if (g) g.visible = twister.on; if (!twister.on) return
    const t = twister.age(now), force = forceAt(t), { foot } = twister; made.by.uTime.value = t; made.by.uForce.value = force; if (sleeves.current) sleeves.current.position.set(foot.x, 0, foot.z)
    twister.houses.forEach((h, i) => { const node = homes.current[i]; if (!node) return; node.position.copy(h.at); node.rotation.y = h.yaw; node.scale.setScalar(Math.max(0.001, MathUtils.smoothstep(force, 0.05, 0.6))) })
    FLYING.forEach((f, i) => { const m = bits.current[i]; if (!m) return; const a = f.from + t * f.quick, y = f.y + Math.sin(t * 0.6 + i) * 1.8; leanAt(y, t, v.lean); m.position.set(foot.x + v.lean.x + Math.sin(a) * f.r, y, foot.z + v.lean.z + Math.cos(a) * f.r); m.rotation.set(f.spin[0] * t + i, a + f.spin[1] * t, f.spin[2] * t); m.scale.setScalar(f.size * Math.max(0.001, MathUtils.smoothstep(force, 0.1, 0.8))) })

    // ---- Crates: a hand on one of them is enough, and so is walking into it
    for (let i = 0; i < HOUSES.length * CRATES.length; i++) {
      const node = crates.current[i], had = !!(twister.got & 1 << i); if (node) { node.visible = !had; node.position.y = 0.02 + Math.abs(Math.sin(t * 2.2 + i)) * 0.05 } if (had || !active) continue
      const [cx, cz] = CRATES[i % CRATES.length]; fromHouse(twister.houses[Math.floor(i / CRATES.length)], cx, 0.3, cz, v.at); if (Math.hypot(v.at.x - feet.x, v.at.z - feet.z) < 0.8 && Math.abs(v.at.y - feet.y) < 1.6 || gl.xr.isPresenting && limbs.hands.some(hand => hand.distanceTo(v.at) < 0.5)) crack(i, true)
    }
    // ---- What it sounds like, and what it does to the floor
    const near = Math.hypot(foot.x - eyes.x, foot.z - eyes.z); if (now > x.roar) { x.roar = now + 1300 + Math.random() * 500; const k = force * Math.max(0, 1 - near / 120); if (k > 0.02) { from(v.at.set(foot.x, eyes.y, foot.z), () => playFallSound(k * 0.9), 400); if (near < 34) { playCanvasSound(0.3 + k * 0.4); jolt(0.06 + k * 0.1); buzz('both', k * 0.35, 260) } } }
    if ((x.dust -= dt) <= 0) { x.dust = 0.09; const a = Math.random() * 6.28, y = Math.random() < 0.6 ? SEA + 3 : SEA + Math.random() * 60, r = girthAt(y) + 2 + Math.random() * 5; leanAt(y, t, v.lean); smoke(v.at.set(foot.x + v.lean.x + Math.sin(a) * r, y, foot.z + v.lean.z + Math.cos(a) * r), v.w.set(Math.cos(a) * 12, 3, -Math.sin(a) * 12), { many: 2, size: 1.1, grows: 2.2, life: 1.8, colour: [0.42, 0.38, 0.32], alpha: 0.35 * force, wide: 1.5 }) }
  })
  return <group ref={root} name="sky-twister" visible={false}>
    <group ref={sleeves}>{made.sleeves.map((l, i) => <mesh key={i} geometry={l.shape} material={l.stuff} renderOrder={3 + i} frustumCulled={false} raycast={nothing} dispose={null} />)}</group>
    {HOUSES.map((_, i) => <group key={i} ref={node => { homes.current[i] = node }}><mesh geometry={made.houses[i]} material={made.stuff} frustumCulled={false} raycast={nothing} dispose={null} />
      {CRATES.map(([x, z, yaw], k) => <group key={k} ref={node => { crates.current[i * CRATES.length + k] = node }} position={[x, 0, z]} rotation={[0, yaw, 0]}><mesh geometry={made.crate.box} material={made.stuff} raycast={nothing} dispose={null} /><mesh geometry={made.crate.glow} material={made.glow} raycast={nothing} dispose={null} /></group>)}</group>)}
    {FLYING.map((f, i) => <mesh key={i} ref={node => { bits.current[i] = node }} geometry={made.loose[f.kind]} material={made.stuff} raycast={nothing} dispose={null} />)}
  </group>
}
