import { useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { toast } from 'sonner'
import { AdditiveBlending, Color, CylinderGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry, type Group, type PerspectiveCamera } from 'three'
import { lifts, onRig, PACE, rolls, tilt, type Piece } from '@/lib/brickVehicle'
import type { Rig, Rigs } from '@/lib/brickRigs'
import { burst, smoke, sparks, specks } from '@/lib/burstsOf'
import { blink, jolt } from '@/lib/cameraFeel'
import type { Prompt } from '@/lib/cargoRun'
import { drives, KINDS, PLANS, RISE, seatTurn, TINTS, VEHICLE, WORKING, works, type VehicleKind } from '@/lib/colossalBricks'
import { windowGlass, workShapes } from '@/lib/colossalModels'
import { bits } from '@/lib/colossalWorks'
import { from, playBoomSound, playMiniJetSound, playRotorSound } from '@/lib/gameSounds'
import { buzz, handOf } from '@/lib/haptics'
import { pilot, pilotHud } from '@/lib/rigPilot'
import { playFoamDart, playFoamHit, playIgnition, playIgnitionOff, playLocked, playPutter, playRigScrape } from '@/lib/rigSounds'
import { HUB, KEY, PART_OF, TYRE, vehicleFittings, vehicleParts, type VehiclePart } from '@/lib/vehicleModels'
import { daylight, plastic, shapeOf } from './ColossalRoom'
import { TouchContext, type Touchable } from './VRLobbyBoard'

/**
 * THINGS MADE OF BRICKS THAT GO, to look at and to sit in. Which ones there are, and what they are doing about it, is in lib/brickRigs.ts.
 *
 * In a headset: a grip on a seat gets in and A gets out. The button on the dashboard is a button. Left stick drives and steers, right stick goes
 * up and down, the left trigger is the jets and the right one is the gun. With a mouse: F, E for the button, WASD, SPACE and C, SHIFT, click.
 */
export interface World { /** Metres to a board metre, for whoever is looking */ readonly scale: number; /** From the middle of the board to where that is, and back. Both of them move what they are given. */ out(at: Vector3): Vector3; into(at: Vector3): Vector3 }
const nothing = () => {}, UP = new Vector3(0, 1, 0), one = new Vector3(1, 1, 1), MOST = 270, FEW = 90, ON = new Color('#3dff6a').multiplyScalar(1.5), OFF = new Color('#ff3a26'), paint = new Color(), spread = (n: number) => (Math.random() - 0.5) * 2 * n
const at = new Vector3(), to = new Vector3(), size = new Vector3(), turn = new Quaternion(), q = new Quaternion(), m4 = new Matrix4(), here = new Matrix4(), v = new Vector3(), w = new Vector3()
interface Dart { from: Vector3; way: Vector3; far: number; gone: number; hit: boolean }
/** Every way there is of having one of these with something in it: on the board, on the floor, or on something that is moving */
interface Shown { kind: (typeof KINDS)[number]; tint: number; at: Vector3; turn: Quaternion; rig: Rig | null; piece: Piece | null; small: number }
const placed = (rig: Rig, piece: Piece, out: Shown) => { onRig(rig, piece.off, out.at); tilt(rig, out.turn).multiply(seatTurn(piece.quarter, q)); return out }

/** All of them. `loose` is for wherever there is nobody else to draw the bricks. */
export function BrickVehicles({ rigs, world, loose = false, litter, inHand = 1 }: { rigs: Rigs; world: World; loose?: boolean; /** Seconds a loose one gets, and how many of those it spends going */ litter?: { lasts: number; goes: number }; /** How big one is in the hand of whoever is looking, out of all of it */ inHand?: number }) {
  const made = useMemo(() => {
    const skin = plastic(), hard = plastic({ roughness: 0.42, metalness: 0.12 }), sets = (shape: BufferGeometry, material: MeshStandardMaterial | MeshBasicMaterial, most: number, shadow = true) => { const mesh = new InstancedMesh(shape, material, most); mesh.count = 0; mesh.visible = false; mesh.castShadow = shadow; mesh.receiveShadow = shadow; mesh.frustumCulled = false; mesh.raycast = nothing; return mesh }, parts = vehicleParts()
    const bodies = KINDS.map(kind => { const mesh = sets(shapeOf(kind), skin, MOST); mesh.setColorAt(0, paint.set('#fff')); return mesh }), fittings = VEHICLE.map(kind => sets(vehicleFittings(kind), hard, FEW)), glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false }), fire = new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.8, blending: AdditiveBlending, depthWrite: false, side: 2, toneMapped: false })
    const moving = Object.fromEntries(Object.entries(parts).map(([name, shape]) => [name, sets(shape, name === 'cap' ? glow : name === 'flame' ? fire : hard, FEW, name !== 'cap' && name !== 'flame')])) as unknown as Record<VehiclePart, InstancedMesh>; moving.cap.setColorAt(0, ON)
    const works = WORKING.map(kind => { const { fittings: still, mover } = workShapes(kind); return { still: sets(still!, hard, 12), mover: sets(mover!, hard, 12) } }), glass = sets(windowGlass(), new MeshStandardMaterial({ color: '#bfe4f2', transparent: true, opacity: 0.35, roughness: 0.05, side: 2, envMap: daylight(), depthWrite: false }), FEW, false), darts = sets(new CylinderGeometry(0.0055, 0.0055, 0.034, 10).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: '#ff7a1f', roughness: 0.8, emissive: '#ff5a10', emissiveIntensity: 0.35 }), 60)
    return { bodies, fittings, moving, works, glass, darts, all: [...bodies, ...fittings, ...Object.values(moving), ...works.flatMap(x => [x.still, x.mover]), glass, darts], shared: new Set<BufferGeometry>(bodies.map(b => b.geometry)), stuff: [skin, hard, glow, fire, glass.material, darts.material] as MeshStandardMaterial[] }
  }, []), flying = useRef<Dart[]>([]), spin = useRef(new Map<string, number>()), tick = useRef({ flame: 0, putter: 0, rotor: 0, jet: 0, dust: 0 }), [seats, setSeats] = useState<string[]>([]), listed = useRef(''), ears = useRef(new Vector3())
  useEffect(() => () => { for (const mesh of made.all) { if (!made.shared.has(mesh.geometry)) mesh.geometry.dispose(); mesh.dispose() } for (const one of made.stuff) one.dispose() }, [made])
  useEffect(() => { const list = flying.current, quick = (where: Vector3, sound: (loud: number) => void, loud: number) => { const { scale } = world; from(world.out(v.copy(where)), near => sound(near * loud), 5.5 * Math.max(3, scale)) }
    rigs.show = {
      start: (where, own) => { quick(where, playIgnition, 0.9); if (own) buzz('both', 0.8, 220); smoke(world.out(v.copy(where)), w.set(0, 0.06 * world.scale, 0), { many: 7, size: 0.02 * world.scale, grows: 0.05 * world.scale, life: 1.1, colour: [0.3, 0.3, 0.3], alpha: 0.4, wide: 0.05 * world.scale }) },
      stop: where => quick(where, playIgnitionOff, 0.85), locked: (where, many) => { quick(where, loud => playLocked(loud, many), 1); if (pilot.sat) buzz('both', 1, 120) },
      say: (what, more) => { toast(what, { description: more, duration: 3600, id: 'rig' }) },
      boom: (where, big, tint) => { const { scale } = world; world.out(v.copy(where)); burst(v.clone(), 0.1 * scale * big); quick(where, loud => { playBoomSound(loud); playLocked(loud * 0.8, 14) }, scale > 1 ? 1 : 0.6); const felt = 1 / (1 + (ears.current.distanceTo(where) / 0.7) ** 2); jolt(felt * (scale > 1 ? 1 : 0.35)); buzz('both', felt, 380); for (let i = 0; i < 30; i++) { const c = paint.set(TINTS[(tint + i) % TINTS.length]); specks.add(v, w.set(spread(1.6), 0.4 + Math.random() * 1.8, spread(1.6)).multiplyScalar(scale), { life: 0.8 + Math.random(), size: 0.012 * scale, falls: 3 * scale, drag: 0.5, colour: [c.r, c.g, c.b] }) } },
      crumble: (where, many) => quick(where, loud => playLocked(loud, many), 0.6), scrape: (where, hard) => { quick(where, playRigScrape, 0.35 + hard * 0.65); const mine = rigs.mine && rigs.holding(rigs.mine); if (mine && mine.rig.at === where) { jolt(0.15 + hard * 0.4); buzz('both', 0.4 + hard * 0.6, 90) } },
      dart: (a, b, hit, own) => { const way = b.clone().sub(a), far = way.length(); if (list.length >= 60) list.shift(); list.push({ from: a.clone(), way: way.multiplyScalar(1 / Math.max(far, 1e-4)), far, gone: 0, hit }); quick(a, playFoamDart, own ? 0.8 : 0.6); if (own) buzz('right', 0.6, 40) },
    }
    return () => { rigs.show = { start: nothing, stop: nothing, locked: nothing, say: nothing, boom: nothing, crumble: nothing, scrape: nothing, dart: nothing }; list.length = 0 } }, [rigs, world])
  useFrame(({ clock, camera }, delta) => {
    const dt = Math.min(delta, 0.05), { scale } = world, count = new Map<InstancedMesh, number>(), put = (mesh: InstancedMesh, matrix: Matrix4, colour?: Color) => { const n = count.get(mesh) ?? 0; if (n >= mesh.instanceMatrix.count) return; count.set(mesh, n + 1); mesh.setMatrixAt(n, matrix); if (colour) mesh.setColorAt(n, colour) }, x = tick.current, flame = (x.flame -= dt) <= 0; if (flame) x.flame = 0.028; const dust = (x.dust -= dt) <= 0; if (dust) x.dust = 0.06
    const show = (s: Shown) => {
      const { kind, rig } = s; here.compose(s.at, s.turn, s.small === 1 ? one : size.setScalar(s.small)); if (rig || loose) { put(made.bodies[KINDS.indexOf(kind)], here, paint.set(TINTS[s.tint])); if (kind === 'window') put(made.glass, here) }
      if (rig && works(kind)) { const k = WORKING.indexOf(kind), bit = bits(kind, 0), low = -PLANS[kind].tall * RISE / 2; put(made.works[k].still, m4.makeTranslation(0, low, 0).premultiply(here)); turn.identity(); if (bit.spin) turn.setFromAxisAngle(UP, bit.spin); if (bit.tilt) turn.setFromAxisAngle(v.set(1, 0, 0), -bit.tilt); put(made.works[k].mover, m4.compose(to.set(bit.at[0], bit.at[1] + low, bit.at[2]), turn, one).premultiply(here)) }
      if (!drives(kind)) return; put(made.fittings[VEHICLE.indexOf(kind)], here); const part = PART_OF[kind]; if (!part) return; turn.identity(); size.copy(one)
      if (part === 'cap') { const on = !!rig?.on; to.set(...KEY.at); turn.setFromAxisAngle(v.set(1, 0, 0), KEY.lean); to.addScaledVector(v.set(0, Math.cos(KEY.lean), Math.sin(KEY.lean)), on ? 0.003 : 0.0065); put(made.moving.cap, m4.compose(to, turn, size).premultiply(here), on ? ON : paint.copy(OFF).multiplyScalar(rig ? 0.8 : 0.75 + Math.sin(clock.elapsedTime * 3.4) * 0.35)); return }
      to.set(...HUB[part as 'tyre']); if (part === 'tyre') turn.setFromAxisAngle(v.set(1, 0, 0), rig ? -rig.rolled / TYRE * (s.piece!.quarter === 2 ? -1 : 1) : 0)
      else if (part === 'blades') { const id = s.piece?.id; let a = id ? spin.current.get(id) ?? 0 : 0.4; if (id) spin.current.set(id, a += dt * rig!.power * 31); turn.setFromAxisAngle(UP, a); if (dust && rig!==null && rig.power > 0.5 && rig.at.y < 0.6) { const b = Math.random() * 6.28; world.out(v.copy(s.at).setY(Math.max(0, rig.at.y - 0.5))); if (rig.at.y < 0.32) specks.add(v.add(w.set(Math.cos(b), 0.02, Math.sin(b)).multiplyScalar(0.12 * scale)), w.set(Math.cos(b), 0.1, Math.sin(b)).multiplyScalar(0.5 * scale), { life: 0.6, size: 0.012 * scale, grows: 0.05 * scale, drag: 2, colour: [0.72, 0.68, 0.6], alpha: 0.2 }) } }
      else if (part === 'barrel') { if (rig) { turn.setFromAxisAngle(UP, rig.aim[0] - s.piece!.quarter * Math.PI / 2).multiply(q.setFromAxisAngle(v.set(1, 0, 0), rig.aim[1])) } }
      else { const burn = rig?.burn ?? 0; if (burn < 0.05) return; size.set(0.85 + burn * 0.15, 0.85 + burn * 0.15, burn * (0.8 + Math.sin(clock.elapsedTime * 71 + s.at.x * 9) * 0.2)); if (flame) { const back = w.set(0, 0, 1).applyQuaternion(s.turn).clone(), start = world.out(v.set(0, 0, HUB.flame[2]).applyQuaternion(s.turn).add(s.at)).clone(); specks.add(start, back.clone().multiplyScalar(1.5 * scale).add(w.set(spread(0.12), spread(0.12), spread(0.12)).multiplyScalar(scale)), { life: 0.22 + Math.random() * 0.2, size: 0.028 * scale, grows: 0.07 * scale, drag: 2.4, colour: [2.2, 0.75 + Math.random() * 0.6, 0.14], alpha: 0.75, hot: true }); if (Math.random() < 0.4) specks.add(start, back.multiplyScalar(0.7 * scale).add(w.set(spread(0.1), 0.12, spread(0.1)).multiplyScalar(scale)), { life: 0.9, size: 0.02 * scale, grows: 0.09 * scale, drag: 1.6, colour: [0.32, 0.3, 0.29], alpha: 0.22 }) } }
      put(made.moving[part], m4.compose(to, turn, size).premultiply(here))
    }
    const s: Shown = { kind: 'two-four', tint: 0, at, turn: new Quaternion(), rig: null, piece: null, small: 1 }, names: string[] = []
    for (const b of rigs.yard.bricks.all.values()) { if (!loose && !drives(b.kind)) continue; s.kind = b.kind; s.tint = b.tint; at.copy(b.at); if (b.lean) at.add(b.lean.by); s.turn.copy(b.turn); s.rig = s.piece = null; s.small = b.hand !== null ? inHand : litter ? Math.max(0.02, Math.min(1, (litter.lasts - b.idle) / litter.goes)) : 1; if (b.kind === 'driver' && b.set) names.push(b.id); show(s) }
    s.small = 1; let loud: Rig | null = null, close = Infinity; camera.getWorldPosition(w); const ear = world.into(ears.current.copy(w)); for (const rig of rigs.all.values()) { names.push(rig.id); for (const piece of rig.pieces) { s.kind = piece.kind; s.tint = piece.tint; s.rig = rig; s.piece = piece; show(placed(rig, piece, s)) } const far = rig.at.distanceTo(ear); if ((rig.on || rig.power > 0.1) && far < close) { close = far; loud = rig } }
    if (spin.current.size > 200) spin.current.clear(); const key = names.slice(0, 14).join('|'); if (key !== listed.current) { listed.current = key; setSeats(names.slice(0, 14)) }
    // ---- Foam, on its way to somebody
    let kept = 0; const list = flying.current; for (const d of list) { d.gone += 5.2 * dt; if (d.gone >= d.far) { world.out(v.copy(d.from).addScaledVector(d.way, d.far)); from(v.clone(), playFoamHit, 20); for (let i = 0; i < 5; i++) specks.add(v, w.copy(d.way).multiplyScalar(-0.3 * scale).add(to.set(spread(0.3), Math.random() * 0.3, spread(0.3)).multiplyScalar(scale)), { life: 0.35, size: 0.006 * scale, falls: 1.4 * scale, colour: [1, 0.45, 0.1] }); continue } list[kept++] = d; put(made.darts, m4.compose(to.copy(d.from).addScaledVector(d.way, d.gone), turn.setFromUnitVectors(v.set(0, 0, -1), d.way), one)) } list.length = kept
    for (const mesh of made.all) { const n = count.get(mesh) ?? 0; mesh.count = n; mesh.visible = n > 0; if (n) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true } }
    // ---- One engine at a time is plenty: whichever is nearest
    if (loud) { const where = world.out(v.copy(loud.at)).clone(), reach = 5.5 * Math.max(3, scale), work = Math.min(1, Math.abs(loud.speed) * scale / PACE.wheels), big = scale > 1 ? 1 : 0.5; if (loud.on && (x.putter -= dt) <= 0) { x.putter = 0.085; from(where, near => playPutter(near * big * (0.5 + work * 0.5), work), reach) } if (loud.power > 0.12 && (x.rotor -= dt * (0.4 + loud.power * 0.6)) <= 0) { x.rotor = 0.085; from(where, near => playRotorSound(near * big * (0.3 + loud.power * 0.5)), reach) } if (loud.burn > 0.2 && (x.jet -= dt) <= 0) { x.jet = 0.17; from(where, near => playMiniJetSound(near * big * loud.burn * 0.8), reach) } }
  })
  return <group name="brick-vehicles">{made.all.map(mesh => <primitive key={mesh.uuid} object={mesh} />)}{seats.map(id => <Ignition key={id} id={id} rigs={rigs} world={world} />)}</group>
}
/** The button, for anybody with a finger */
function Ignition({ id, rigs, world }: { id: string; rigs: Rigs; world: World }) {
  const touch = useRef<Group>(null), all = useContext(TouchContext)
  useEffect(() => { const t: Touchable = { group: touch, width: 0.3, height: 0.3, press: () => { if (rigs.key(id, performance.now())) buzz('both', 0.9, 90) } }; all.add(t); return () => { all.delete(t) } }, [all, id, rigs])
  useFrame(() => { const g = touch.current; if (!g || !keyOf(rigs, id, g.position, g.quaternion)) return; g.quaternion.multiply(q.setFromAxisAngle(v.set(1, 0, 0), KEY.lean - Math.PI / 2)); g.scale.setScalar(Math.max(0.1, 1 / world.scale) * (world.scale > 1 ? 1 : 0.3)) })
  return <group ref={touch} />
}
/** Where the button on one is, and which way up. False when that is not a driver's seat, or is on its side on the floor. */
export function keyOf(rigs: Rigs, id: string, out: Vector3, tip = turn): boolean { const there = rigs.holding(id); if (there) { tilt(there.rig, tip).multiply(seatTurn(there.piece.quarter, q)); onRig(there.rig, there.piece.off, out).add(v.set(...KEY.at).applyQuaternion(tip)); return true } const b = rigs.yard.bricks.all.get(id); if (!b?.set || b.kind !== 'driver') return false; tip.copy(b.turn); out.set(...KEY.at).applyQuaternion(b.turn).add(b.at); return true }

const near = (key: string, text: string, button: Prompt['button'] = 'key'): Prompt => ({ button, key, text }), dead = (n = 0) => Math.abs(n) < 0.14 ? 0 : n
export interface PilotProps { rigs: Rigs; world: World; active: boolean; space: RefObject<Group | null>; player: RefObject<Vector3>; screen: RefObject<PerspectiveCamera | null>; controllers: Group[]; keys: RefObject<Set<string>>; pressing: () => boolean; busyHand: (index: number) => boolean; /** Called once a frame, after the hands and before anybody is moved, wherever nobody else does the sums */ sums?: (dt: number, now: number) => void }
/** Whoever is in this game, getting in, driving, and getting out */
export function RigPilot({ rigs, world, active, space, player, screen, controllers, keys, pressing, busyHand, sums }: PilotProps) {
  const gl = useThree(s => s.gl), s = useRef({ e: false, grips: [false, false], face: [false, false], pull: [false, false], was: null as string | null, scale: 1, head: new Vector3(), turn: 0, yaw: 0, buzzed: 0, drawn: false })
  useEffect(() => () => { rigs.mine = null; pilot.reset(); pilotHud.set({ prompt: null, seat: null, keys: '' }) }, [rigs])
  useFrame(({ camera }, delta) => {
    const now = performance.now(), dt = Math.min(delta, 0.05), x = s.current, vr = gl.xr.isPresenting, on = (...names: string[]) => active && names.some(name => keys.current.has(name)), pads = controllers.map(c => c.visible ? c.userData.inputSource as XRInputSource | undefined : undefined), pad = (hand: 'left' | 'right') => pads.find(p => p?.handedness === hand)?.gamepad
    const e = on('e'), pressed = e && !x.e, asked = active && pilot.asked; x.e = e; pilot.asked = false; pilot.prompt = pilot.at = pilot.stick = pilot.aim = null; pilot.wants = false
    let out = false; const taken: (0 | 1)[] = []; for (const [n, hand] of (['left', 'right'] as const).entries()) { const g = pad(hand), a = !!g?.buttons[4]?.pressed; if (a && !x.face[n]) out = true; x.face[n] = a } controllers.forEach((_, i) => { const grip = (pads[i]?.gamepad?.buttons[1]?.value ?? 0) > 0.65; if (grip && !x.grips[i] && !busyHand(i)) taken.push(i as 0 | 1); x.grips[i] = grip })
    const { mine } = rigs, there = mine ? rigs.holding(mine) : null; let row = ''
    if (mine) {
      pilot.wants = true; const wheel = there ? there.rig.id === mine : rigs.yard.bricks.all.get(mine)?.kind === 'driver', rig = there?.rig ?? null
      if (wheel) {
        if (pressed && rigs.key(mine, now)) buzz('both', 0.9, 90)
        const l = pad('left'), r = pad('right'), left = (l?.buttons[0]?.value ?? 0) > 0.5, right = (r?.buttons[0]?.value ?? 0) > 0.5, guns = !!rig?.make.guns
        if (vr) pilot.stick = { steer: dead(l?.axes[2] ?? l?.axes[0]), go: -dead(l?.axes[3] ?? l?.axes[1]), lift: -dead(r?.axes[3] ?? r?.axes[1]), boost: left || right && !guns }
        else pilot.stick = { go: Number(on('w', 'arrowup')) - Number(on('s', 'arrowdown')), steer: Number(on('d', 'arrowright')) - Number(on('a', 'arrowleft')), lift: Number(on(' ')) - Number(on('c')), boost: on('shift') || !guns && active && pressing() }
        const hand = vr ? controllers[pads.findIndex(p => p?.handedness === 'right')] : undefined; pilot.aim = hand ? v.set(0, 0, -1).applyQuaternion(hand.getWorldQuaternion(q)).clone() : camera.getWorldDirection(new Vector3())
        if (rig?.on && guns && (vr ? right : active && pressing())) rigs.shoot(rig, pilot.aim.clone().setY(Math.max(-0.34, pilot.aim.y)).normalize(), now)
        if (!rig?.on) { pilot.prompt = near(vr ? 'PRESS' : 'E', vr ? 'the red button, on the right of the dashboard' : rig ? 'to start it again' : 'to start it, and everything it is joined to', vr ? 'face' : 'key'); pilot.at = new Vector3(); if (keyOf(rigs, mine, pilot.at)) world.out(pilot.at).y += 0.035 * world.scale }
        else { const { make } = rig, flies = lifts(make) > 0; row = vr ? '' : `${rolls(make) || flies ? 'WASD drive' : ''}${flies ? '|SPACE up|C down' : ''}${make.jets ? `|SHIFT ${make.jets > 0 ? 'jets' : 'jets, backwards'}` : ''}${guns ? '|MOUSE darts' : ''}|E off|F out`; if (flies && rig.power < 0.72 && rig.at.y < 0.4) pilot.prompt = near('!', 'It is winding up. Give it a moment', 'key') }
        if (rig?.on && now - x.buzzed > 90) { x.buzzed = now; const work = Math.min(1, Math.abs(rig.speed) * world.scale / 9); if (work > 0.05 || rig.power > 0.3 || rig.burn > 0.2) buzz('both', 0.05 + work * 0.14 + rig.burn * 0.25, 60) }
      } else row = vr ? '' : 'F out'
      if (asked || vr && out) { rigs.leave(); if (vr) blink() }
    } else if (active && rigs.yard.fits()) {
      camera.getWorldPosition(v); const { scale } = world, feet = world.into(w.copy(player.current)).clone(), head = world.into(v.clone()); feet.x = head.x; feet.z = head.z; feet.y = Math.max(feet.y, head.y - 1.2 / scale); const seat = rigs.near(feet)
      if (seat) { pilot.wants = !vr; pilot.prompt = near(vr ? 'GRIP' : 'F', seat.driver ? 'to get in, behind the wheel' : 'to get in the back', vr ? 'grip' : 'key'); pilot.at = world.out(seat.at.clone()); pilot.at.y += 0.16 * scale; const reached = taken.find(i => world.into(controllers[i].getWorldPosition(new Vector3())).distanceTo(seat.at) < 0.26); if ((asked || reached !== undefined) && rigs.sit(seat.id)) { if (reached !== undefined) buzz(handOf(controllers[reached]), 0.8, 90); toast(seat.driver ? 'You have the wheel.' : 'You are a passenger.', { description: seat.driver ? vr ? 'The red button starts it. A gets out.' : 'E starts it. F gets out.' : 'Somebody else has the wheel, or nobody does.', duration: 2600, id: 'rig' }) } }
    }
    sums?.(dt, now); pilot.sat = rigs.mine; pilotHud.set({ prompt: active ? pilot.prompt : null, seat: rigs.mine, keys: row })
  }, -2.5)
  // ---- The seat goes where it goes, and they go with it. A head can still look round.
  useFrame(({ camera }) => {
    const x = s.current, rig = space.current, vr = gl.xr.isPresenting, { mine } = rigs; pilot.sat = mine; if (!rig) return
    if (!mine || !rigs.eyes(mine, at)) { if (x.was) { x.was = null; if (rig.rotation.y) { camera.getWorldPosition(v); rig.updateMatrixWorld(); rig.worldToLocal(w.copy(v)); rig.rotation.y = 0; if (x.scale === world.scale) { rig.position.copy(v).sub(w); player.current.copy(rig.position) } rig.updateMatrixWorld(true) } } return }
    const yaw = rigs.faces(mine); world.out(at); if (x.was !== mine) { if (vr) blink(); rig.updateMatrixWorld(); camera.getWorldPosition(v); rig.worldToLocal(x.head.copy(v)); camera.getWorldDirection(v); x.turn = Math.atan2(-v.x, -v.z) - rig.rotation.y; x.yaw = yaw; x.was = mine; if (!vr) screen.current?.rotation.set(-0.12, yaw, 0) }
    if (vr) { rig.rotation.y = yaw - x.turn; rig.position.copy(at).sub(v.copy(x.head).applyAxisAngle(UP, rig.rotation.y)) } else { if (screen.current) screen.current.rotation.y += Math.atan2(Math.sin(yaw - x.yaw), Math.cos(yaw - x.yaw)); rig.rotation.y = 0; rig.position.copy(at); rig.position.y -= screen.current?.position.y ?? 0.85 }
    x.yaw = yaw; x.scale = world.scale; player.current.copy(rig.position); rig.updateMatrixWorld(true)
  }, -1.5)
  return null
}
/** On the page: what every key does, for whoever has the wheel */
export function PilotKeys() { const { keys } = useSyncExternalStore(pilotHud.subscribe, pilotHud.get, pilotHud.get); return keys ? <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 bg-[#161813]/80 px-3 py-1 text-sm text-[#f1e6cf]">{keys.split('|').filter(Boolean).map(one => { const [key, ...rest] = one.split(' '); return <span key={one}><kbd className="prompt-key">{key}</kbd> {rest.join(' ')}</span> })}</p> : null }
