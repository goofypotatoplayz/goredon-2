import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { toast } from 'sonner'
import { AdditiveBlending, Color, Mesh, MeshBasicMaterial, MeshStandardMaterial, Vector3, type Group } from 'three'
import { BLUEPRINTS, TITLES } from '@/lib/blueprints'
import { smoke, sparks, specks } from '@/lib/burstsOf'
import { jolt } from '@/lib/cameraFeel'
import { colossal } from '@/lib/colossal'
import { extras, rigs } from '@/lib/colossalAll'
import { drives, PITCH, PLANS, RISE, type BrickKind } from '@/lib/colossalBricks'
import { breadAt } from '@/lib/colossalExtras'
import { FANS, GARAGE, GARAGE_BUTTONS, PLAN_BUTTONS, PLANS_BOARD, POWER, TACKS, TOASTER, TOASTS, TOWER } from '@/lib/extraRoom'
import { from } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { playPcPower, playPin, playToasterDown, playToasterUp, playUnroll, playUpdraught } from '@/lib/rigSounds'
import { garageShape, HUB, PART_OF, plansShape, tackShape, tinShape, toasterShape, toastStairs, towerShape, vehicleFittings, vehicleParts } from '@/lib/vehicleModels'
import { keyOf } from './BrickVehicles'
import { FONTS, Text } from './GameText'
import { daylight, knobs, plastic, Press, shapeOf, type Knob } from './ColossalRoom'

/** THE THIRD MACHINE, THE BLUEPRINTS, THE TOASTER, THE PC AND THE DRAWING PINS. What they do is in lib/colossalExtras.ts. */
const nothing = () => {}, v = new Vector3(), w = new Vector3(), spread = (n: number) => (Math.random() - 0.5) * 2 * n, FACE = GARAGE.hz + 0.03
const inkOf: Record<string, string> = { driver: 'DRIVER', seat: 'SEAT', wheel: 'WHEEL', rotor: 'ROTOR', jet: 'JET', turret: 'DARTS', tnt: 'TNT' }
/** Something to sit in, something to roll on, and something to regret */
export function Garage({ onMake, tint }: { onMake: (kind: BrickKind) => void; tint: () => string }) {
  const parts = useMemo(garageShape, []), skin = useMemo(() => plastic({ roughness: 0.4, metalness: 0.1 }), []), white = useMemo(() => plastic(), []), models = useMemo(() => { const parts = vehicleParts(); return GARAGE_BUTTONS.map(({ kind }) => { const part = PART_OF[kind]; return { still: vehicleFittings(kind), mover: part && part !== 'flame' ? parts[part] : null, part } }) }, []), minis = useRef<Array<Group | null>>([]), spots = useMemo(() => GARAGE_BUTTONS.map(({ x, y }) => new Vector3(GARAGE.x + x, y, GARAGE.z + FACE)), [])
  useEffect(() => () => { for (const g of [parts.solid, parts.glow, ...models.flatMap(m => m.mover ? [m.still, m.mover] : [m.still])]) g.dispose(); skin.dispose(); white.dispose() }, [parts, models, skin, white])
  useFrame(({ clock }, dt) => { white.color.set(tint()); minis.current.forEach((m, i) => { if (!m) return; m.rotation.y = 0.6 + Math.sin(clock.elapsedTime * 0.7 + i) * 0.5; const mover = m.getObjectByName('mover'); if (mover && models[i].part === 'tyre') mover.rotation.x -= dt * 2; if (mover && models[i].part === 'blades') mover.rotation.y += dt * 5 }) })
  return <group position={[GARAGE.x, 0, GARAGE.z]} name="garage-machine">
    <mesh geometry={parts.solid} material={skin} castShadow receiveShadow raycast={nothing} /><mesh geometry={parts.glow} raycast={nothing}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
    {([['THINGS\nTHAT GO', -0.62, 0.24], ['YOU PUT\nTHEM ON', 0.62, 0.24]] as const).map(([words, x, y]) => <Text key={x} raycast={nothing} font={FONTS.stencil} position={[x, y, FACE - 0.026]} fontSize={0.085} lineHeight={1} textAlign="center" color="#f1ead8" anchorX="center" anchorY="middle">{words}</Text>)}
    <Text raycast={nothing} position={[-0.55, 0.645, FACE - 0.008]} fontSize={0.021} lineHeight={1.4} maxWidth={0.5} color="#cfe3ee" anchorX="center" anchorY="middle" textAlign="center">{'A SEAT, AND WHATEVER IT IS JOINED TO.\nFOUR WHEELS UNDER IT, OR A ROTOR ON TOP.\nTHE FRONT IS WHERE THE SEAT LOOKS.'}</Text>
    {GARAGE_BUTTONS.map(({ kind, x, y }, i) => { const p = PLANS[kind], wide = kind === 'rotor' ? 0.5 : Math.max(p.wide * PITCH, p.deep * PITCH, p.tall * RISE * 1.1), scale = 0.098 / wide, { still, mover, part } = models[i]; return <group key={kind} position={[x, y, FACE]}><Press id={`make-${kind}`} at={spots[i]} size={0.17} text={`for a ${p.name.replace(/^TNT/, 'tnt').toLowerCase().replace('tnt', 'TNT')}`} press={() => onMake(kind)}>{cap => <group ref={cap}>
      <mesh rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.068, 0.071, 0.02, 30]} /><meshStandardMaterial color={kind === 'tnt' ? '#f2c32c' : '#f7f4ec'} roughness={0.3} envMap={daylight()} envMapIntensity={0.5} /></mesh>
      <group ref={m => { minis.current[i] = m }} position={[0, 0, 0.052]} rotation={[0.35, 0.6, 0]} scale={scale}><mesh geometry={shapeOf(kind)} material={white} raycast={nothing} /><mesh geometry={still} material={skin} raycast={nothing} />{mover && drives(kind) && <mesh name="mover" geometry={mover} material={skin} position={part === 'cap' ? [0.05, 0.03, -0.088] : HUB[part as 'tyre'] as unknown as [number, number, number]} rotation={part === 'cap' ? [0.75, 0, 0] : [0, 0, 0]} raycast={nothing} />}</group>
      <Text raycast={nothing} position={[0, -0.089, -0.012]} fontSize={0.027} color="#ffe2a8" anchorX="center" anchorY="middle">{inkOf[kind]}</Text></group>}</Press></group> })}
  </group>
}
/** The button on every dashboard there is, for somebody big with a mouse. They move about, so where each of them is gets looked up. */
function Dashboards() {
  const mine = useRef(new Map<string, Knob>()); useEffect(() => { const all = mine.current; return () => { for (const id of all.keys()) knobs.delete(id); all.clear() } }, [])
  useFrame(() => {
    const all = mine.current, now = new Set<string>(), add = (brick: string) => { const id = `key-${brick}`; if (all.size > 24 && !all.has(id)) return; let k = all.get(id); if (!k) { k = { id, at: new Vector3(), text: '', tiny: false, pushed: 0, press: () => { rigs.key(brick, performance.now()) } }; all.set(id, k); knobs.set(id, k) } if (keyOf(rigs, brick, k.at)) { k.text = rigs.all.get(brick)?.on ? 'to turn it off' : 'to start it, and everything it is joined to'; now.add(id) } }
    for (const b of colossal.bricks.all.values()) if (b.kind === 'driver' && b.set) add(b.id); for (const id of rigs.all.keys()) add(id); for (const id of all.keys()) if (!now.has(id)) { all.delete(id); knobs.delete(id) }
  }); return null
}
const onPlans = (x: number, y: number) => new Vector3(PLANS_BOARD.x + PLANS_BOARD.hx + 0.02, y, PLANS_BOARD.z - x)
/** White lines on blue paper: a few of them, going round the outside of what it will be */
const SKETCH: Record<(typeof BLUEPRINTS)[number], readonly (readonly [x: number, y: number, wide: number, high: number, turn?: number])[]> = {
  castle: [[-0.095, 0, 0.05, 0.13], [0.095, 0, 0.05, 0.13], [0, -0.02, 0.14, 0.09], ...[-0.04, 0, 0.04].map(x => [x, 0.035, 0.022, 0.02] as const), [0, -0.035, 0.05, 0.06]], ramp: [[0.02, -0.005, 0.24, 0.003, 0.42], [0.128, -0.008, 0.003, 0.108], [0.018, -0.062, 0.222, 0.003], [0.06, -0.036, 0.13, 0.003], [0.092, -0.01, 0.07, 0.003]], bunker: [[0, -0.02, 0.22, 0.08], [0, 0.026, 0.25, 0.014], [-0.06, -0.012, 0.05, 0.024], [0.06, -0.012, 0.05, 0.024], [0, -0.03, 0.036, 0.058]],
}
export function Blueprints({ onPlan }: { onPlan: (which: (typeof BLUEPRINTS)[number]) => void }) {
  const post = useMemo(plansShape, []), skin = useMemo(() => plastic({ roughness: 0.6, envMapIntensity: 0.25 }), []), at = useMemo(() => PLAN_BUTTONS.map(b => onPlans(b.x, b.y)), []), lamp = useRef<Array<Mesh | null>>([]); useEffect(() => () => { post.dispose(); skin.dispose() }, [post, skin])
  useFrame(({ clock }) => lamp.current.forEach((m, i) => { if (m) (m.material as MeshStandardMaterial).emissiveIntensity = extras.builder.busy && extras.builder.which === BLUEPRINTS[i] ? 0.8 + Math.sin(clock.elapsedTime * 22) * 0.6 : 0.18 }))
  return <group position={[PLANS_BOARD.x, 0, PLANS_BOARD.z]} rotation={[0, PLANS_BOARD.yaw, 0]} name="blueprints"><mesh geometry={post} material={skin} castShadow receiveShadow raycast={nothing} />
    {BLUEPRINTS.map((which, i) => { const { x, y } = PLAN_BUTTONS[i], z = PLANS_BOARD.hx - 0.012; return <group key={which} position={[0, y, z]}>
      <group position={[-0.105, 0.012, 0]} scale={0.82}>{SKETCH[which].map(([a, b, wide, high, turn = 0], n) => Math.min(wide, high) < 0.005 ? <mesh key={n} position={[a, b, 0.001]} rotation={[0, 0, turn]} raycast={nothing}><planeGeometry args={[wide, high]} /><meshBasicMaterial color="#e6f0ff" /></mesh> : [[0, high / 2, wide, 0.003], [0, -high / 2, wide, 0.003], [-wide / 2, 0, 0.003, high], [wide / 2, 0, 0.003, high]].map(([c, d, e, f], k) => <mesh key={`${n}${k}`} position={[a + c, b + d, 0.001]} raycast={nothing}><planeGeometry args={[e, f]} /><meshBasicMaterial color="#e6f0ff" /></mesh>))}</group>
      <Text raycast={nothing} font={FONTS.stencil} position={[-0.1, 0.112, 0.002]} fontSize={0.03} color="#ffffff" anchorX="center" anchorY="middle">{TITLES[which].toUpperCase()}</Text>
      <group position={[x, 0, 0.012]}><Press id={`plan-${which}`} at={at[i]} size={0.17} text={`for a ${TITLES[which]}. It builds itself`} press={() => onPlan(which)}>{cap => <group ref={cap}><mesh ref={m => { lamp.current[i] = m }} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.052, 0.056, 0.024, 30]} /><meshStandardMaterial color={['#d3261a', '#f2851d', '#4c9a3f'][i]} emissive={['#ff4a2a', '#ffa040', '#7dff62'][i]} emissiveIntensity={0.18} roughness={0.3} envMap={daylight()} envMapIntensity={0.5} /></mesh></group>}</Press></group></group> })}
    <Text raycast={nothing} position={[0, 0.215, PLANS_BOARD.hx - 0.01]} fontSize={0.021} lineHeight={1.35} maxWidth={0.5} color="#cfe0ff" anchorX="center" anchorY="middle" textAlign="center">IT FINDS ITS OWN ROOM ON THE BOARD. STAND CLEAR, OR DO NOT.</Text></group>
}
/** Chrome, bread, and a good deal of enthusiasm */
function Toaster() {
  const parts = useMemo(() => ({ ...toasterShape(), stairs: toastStairs() }), []), chrome = useMemo(() => plastic({ roughness: 0.12, metalness: 0.75, envMapIntensity: 1.3 }), []), plain = useMemo(() => plastic({ roughness: 0.6 }), []), bread = useMemo(() => plastic({ roughness: 0.9, envMapIntensity: 0.12 }), []), hot = useMemo(() => new MeshBasicMaterial({ color: '#4a3a34' }), []), slices = useRef<Array<Mesh | null>>([]), lever = useRef<Group>(null), smokes = useRef(0), [lx, ly, lz] = TOASTER.lever, at = useMemo(() => new Vector3(TOASTER.x + lx, ly, TOASTER.z + lz), [lx, ly, lz])
  useEffect(() => () => { for (const g of Object.values(parts)) g.dispose(); for (const m of [chrome, plain, bread, hot]) m.dispose() }, [parts, chrome, plain, bread, hot])
  useFrame((_, dt) => {
    const now = performance.now(), { K } = colossal; let glow = 0, low = 0; for (const i of [0, 1]) { const since = now - extras.since[i], y = breadAt(since), slice = slices.current[i]; if (slice) slice.position.y = y - TOASTER.thick / 2; const k = since < TOASTS.down + TOASTS.cooks ? Math.min(1, Math.max(0, since - 200) / 700) : Math.max(0, 1 - (since - TOASTS.down - TOASTS.cooks) / 1400); glow = Math.max(glow, k); low = Math.max(low, (TOASTER.sits - Math.min(TOASTER.sits, y)) / (TOASTER.sits - TOASTER.sinks)) }
    hot.color.setRGB(0.12 + glow * 2.4, 0.07 + glow * 0.5, 0.05 + glow * 0.06); if (lever.current) lever.current.position.y = ly + 0.055 - low * 0.12
    if (glow > 0.5 && (smokes.current -= dt) <= 0) { smokes.current = 0.12; const x = TOASTER.slots[now - extras.since[1] < 2200 ? 1 : 0]; smoke(v.set(TOASTER.x + x, TOASTER.top, TOASTER.z + spread(0.2)).multiplyScalar(K), w.set(0, 0.12 * K, 0), { size: 0.02 * K, grows: 0.05 * K, life: 1.3, colour: [0.72, 0.72, 0.72], alpha: 0.18, wide: 0.02 * K }) }
  })
  return <><group position={[TOASTER.x, 0, TOASTER.z]} name="toaster"><mesh geometry={parts.chrome} material={chrome} castShadow receiveShadow raycast={nothing} /><mesh geometry={parts.plain} material={plain} castShadow receiveShadow raycast={nothing} /><mesh geometry={parts.coils} material={hot} raycast={nothing} />
    {TOASTER.slots.map((x, i) => <mesh key={x} ref={m => { slices.current[i] = m }} geometry={parts.bread} material={bread} position={[x, TOASTER.sits, 0]} castShadow receiveShadow raycast={nothing} />)}
    <group position={[lx, ly, lz]}><Press id="toaster" at={at} size={0.14} text="to push the toaster down. Mind who is on it" press={() => extras.toast(2, performance.now())}>{cap => <group ref={cap} />}</Press></group><group ref={lever} position={[lx, ly, lz - 0.02]}><mesh castShadow raycast={nothing}><boxGeometry args={[0.07, 0.02, 0.03]} /><meshStandardMaterial color="#2a2320" roughness={0.5} /></mesh></group>
    <Text raycast={nothing} font={FONTS.stencil} position={[-TOASTER.hx - 0.0012, 0.21, 0]} rotation={[0, -Math.PI / 2, 0]} fontSize={0.05} color="#b3261a" anchorX="center" anchorY="middle">WARM FRIEND</Text></group>
    <group position={[2.13, 0, 0]}><mesh geometry={parts.stairs} material={bread} castShadow receiveShadow raycast={nothing} /></group></>
}
const HUES = [null, 0.94, 0.55, 0.33, 0.1] as const
/** Nine hundred pounds' worth of lights. It has a spreadsheet open. */
function Tower() {
  const parts = useMemo(towerShape, []), skin = useMemo(() => plastic({ roughness: 0.5, metalness: 0.2 }), []), strips = useMemo(() => new MeshBasicMaterial({ toneMapped: false }), []), haze = useMemo(() => new MeshBasicMaterial({ transparent: true, opacity: 0.1, blending: AdditiveBlending, depthWrite: false, side: 2, toneMapped: false }), []), fans = useRef<Array<Group | null>>([]), x = useRef({ spin: 1, air: 0 }), tint = useMemo(() => new Color(), []), at = useMemo(() => new Vector3(POWER.x, POWER.y, POWER.z), [])
  useEffect(() => () => { for (const g of Object.values(parts)) g.dispose(); for (const m of [skin, strips, haze]) m.dispose() }, [parts, skin, strips, haze])
  useFrame(({ clock }, dt) => {
    const { on, hue } = extras.pc, s = x.current; s.spin += ((on ? 1 : 0) - s.spin) * Math.min(1, dt * 1.6); fans.current.forEach((f, i) => { if (f) f.rotation.y += dt * s.spin * (15 + i * 2) }); const h = HUES[hue]; if (on) tint.setHSL(h ?? clock.elapsedTime * 0.09 % 1, 1, 0.55).multiplyScalar(1.5 + (h === null ? 0 : Math.sin(clock.elapsedTime * 1.6) * 0.3)); else tint.setRGB(0.07, 0.07, 0.08); strips.color.copy(tint); haze.color.copy(tint); haze.opacity = on ? 0.09 : 0
    // Dust, going up. It is the only way anybody can see which way the air is going.
    if (s.spin > 0.5 && (s.air -= dt) <= 0 && colossal.at.distanceTo(at) < 3) { s.air = 0.05; const f = FANS[Math.floor(Math.random() * FANS.length)], a = Math.random() * 6.28, r = Math.random() * f.r, { K } = colossal; specks.add(v.set(TOWER.x + f.x + Math.cos(a) * r, f.y + 0.02, TOWER.z + f.z + Math.sin(a) * r).multiplyScalar(K), w.set(spread(0.03), 0.65 + Math.random() * 0.3, spread(0.03)).multiplyScalar(K), { life: 0.55, size: 0.0035 * K, drag: 0.7, colour: [0.8, 0.86, 0.95], alpha: 0.4 }) }
  })
  return <group position={[TOWER.x, 0, TOWER.z]} name="tower"><mesh geometry={parts.solid} material={skin} castShadow receiveShadow raycast={nothing} /><mesh geometry={parts.strips} material={strips} raycast={nothing} />
    {FANS.map((f, i) => <group key={i} position={[f.x, f.y - 0.012, f.z]}><group ref={g => { fans.current[i] = g }} scale={[f.r - 0.01, 0.16, f.r - 0.01]}><mesh geometry={parts.blades} material={skin} raycast={nothing} /></group><mesh position={[0, 0.13, 0]} material={haze} raycast={nothing}><cylinderGeometry args={[f.r * 1.05, f.r * 0.9, 0.22, 26, 1, true]} /></mesh></group>)}
    <mesh geometry={parts.glass} raycast={nothing} renderOrder={3}><meshStandardMaterial vertexColors transparent opacity={0.16} roughness={0.05} envMap={daylight()} envMapIntensity={1.4} depthWrite={false} side={2} /></mesh>
    <group position={[POWER.x - TOWER.x, POWER.y, POWER.z - TOWER.z]} rotation={[-Math.PI / 2, 0, 0]}><Press id="pc" at={at} size={0.14} text="for another colour, and then off" press={extras.power}>{cap => <group ref={cap}><mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0.004]} raycast={nothing}><cylinderGeometry args={[0.032, 0.034, 0.014, 28]} /><meshStandardMaterial color="#3a4148" roughness={0.35} metalness={0.4} envMap={daylight()} /></mesh><mesh position={[0, 0, 0.0115]} material={strips} raycast={nothing}><ringGeometry args={[0.014, 0.019, 28, 1, Math.PI / 2 + 0.4, Math.PI * 2 - 0.8]} /></mesh><mesh position={[0, 0.015, 0.0115]} material={strips} raycast={nothing}><planeGeometry args={[0.004, 0.016]} /></mesh></group>}</Press><Press id="pc-tiny" at={at} tiny size={0.06} units={0.1} text="" press={extras.power}>{() => null}</Press></group>
    <Text raycast={nothing} font={FONTS.stencil} position={[0, 0.7, TOWER.hz + 0.002]} fontSize={0.085} color="#5d6a74" anchorX="center" anchorY="middle">GORETEX 9000</Text><Text raycast={nothing} position={[0, 0.62, TOWER.hz + 0.002]} fontSize={0.024} color="#5d6a74" anchorX="center" anchorY="middle">RUNS AT NEARLY ALL TIMES</Text></group>
}
function Tins() { const shape = useMemo(tinShape, []), skin = useMemo(() => plastic({ roughness: 0.35, metalness: 0.2 }), []); useEffect(() => () => { shape.dispose(); skin.dispose() }, [shape, skin]); return <>{TACKS.map(({ x, y, z }, i) => <group key={i} position={[x, y, z]} name="tacks"><mesh geometry={shape} material={skin} castShadow receiveShadow raycast={nothing} /><Text raycast={nothing} font={FONTS.stencil} position={[0, 0.013, (i === 0 ? -1 : 1) * 0.0325]} rotation={[0, i === 0 ? Math.PI : 0, 0]} fontSize={0.0105} color="#f1ead8" anchorX="center" anchorY="middle">PINS</Text></group>)}</> }
let pin: ReturnType<typeof tackShape> | null = null
/** One of them, in a hand. Shared by everybody who has one. */
export const tack = () => pin ??= tackShape()

/** All of it, and what it sounds like. `head` is where the ears are, in room metres. */
export function ColossalExtras({ onMake, tint, head }: { onMake: (kind: BrickKind) => void; tint: () => string; head: RefObject<Vector3> }) {
  useEffect(() => {
    const quick = (at: Vector3, sound: (loud: number) => void, loud: number) => { if (colossal.gut) return; const metres = at.distanceTo(head.current) * (colossal.tiny ? 1.6 : 1), k = Math.min(1, 1.15 / (0.8 + metres * 0.5)), { K } = colossal; from({ x: at.x * K, y: at.y * K, z: at.z * K }, () => sound(loud * k)) }, slot = (i: number) => new Vector3(TOASTER.x + TOASTER.slots[i], TOASTER.top, TOASTER.z), tower = new Vector3(TOWER.x, TOWER.top, TOWER.z), board = new Vector3(PLANS_BOARD.x, 0.9, PLANS_BOARD.z), quiet = extras.show
    extras.show = {
      toast: (what, i) => { quick(slot(i), what === 'down' ? playToasterDown : playToasterUp, 0.95); if (what === 'up' && !colossal.gut) { const { K } = colossal; sparks(slot(i).multiplyScalar(K), w.set(0, 1, 0), 18, 0.8 * K); for (let n = 0; n < 24; n++) specks.add(slot(i).add(v.set(spread(0.05), 0, spread(0.2))).multiplyScalar(K), w.set(spread(0.5), 1 + Math.random() * 1.6, spread(0.5)).multiplyScalar(K), { life: 0.9, size: 0.006 * K, falls: 3 * K, colour: [0.42, 0.24, 0.1] }) } },
      launched: () => { jolt(1); buzz('both', 1, 420); toast('Done on both sides.', { description: 'Steer while you are up there. It never picks the same way twice.', duration: 2800 }) },
      fan: (i, own) => { const f = FANS[i]; quick(v.set(TOWER.x + f.x, f.y, TOWER.z + f.z).clone(), playUpdraught, 0.9); if (own) { jolt(0.35); buzz('both', 0.9, 160) } }, power: on => quick(tower, loud => playPcPower(loud, on), 0.9),
      plan: (which, own) => { quick(board, playUnroll, 0.9); if (own) toast(`${TITLES[which]}.`, { description: 'Mind the board. It does not look where it is putting them.', duration: 2600, id: 'plan' }) },
      full: why => { toast(why === 'busy' ? 'One at a time.' : why === 'room' ? 'There is nowhere big enough for that.' : 'That is all the bricks there are.', { description: why === 'busy' ? 'It is still on the last one.' : 'Knock something down first.', duration: 2600, id: 'plan' }) }, pin: at => { quick(at, playPin, 0.8); buzz('both', 0.5, 40); sparks(v.copy(at).multiplyScalar(colossal.K), w.set(0, 0.4, 0), 3, 0.12 * colossal.K) },
    }
    return () => { extras.show = quiet }
  }, [head])
  return <><Garage onMake={onMake} tint={tint} /><Dashboards /><Blueprints onPlan={which => { if (!colossal.tiny) extras.build(which, performance.now()) }} /><Toaster /><Tower /><Tins /></>
}
