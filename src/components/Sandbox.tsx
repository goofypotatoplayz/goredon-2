import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, Color, Group, Quaternion, Vector3, type BufferGeometry } from 'three'
import { BEASTS, type Beast } from '@/lib/beasts'
import { Cutter } from '@/lib/arcadeKit'
import { blood } from '@/lib/blood'
import { BOB_STANDS } from '@/lib/bobWalk'
import { smoke, sparks } from '@/lib/burstsOf'
import { jolt } from '@/lib/cameraFeel'
import { sheet } from '@/lib/cargoTextures'
import { beating } from '@/lib/beating'
import { strike, targets, type Part } from '@/lib/duel'
import { from, playCannonSound, playFanSound, playFarBoomSound, playFleshHitSound, playKnockOf, playLeverSound, playPingSound, playPressSound, playSawSound, playSquashSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { BLAST, explodes, hollow, isClutter, loose, newId, thrown, type Thing } from '@/lib/loose'
import { goOff, hurtDummy, knock, onBoom, put } from '@/lib/looseWork'
import { mallHud, mallRun } from '@/lib/mallRun'
import { pushed } from '@/lib/moved'
import { vrMultiplayer } from '@/lib/multiplayer'
import type { Play, Switch, ThingKind, ThingNews } from '@/lib/playNews'
import { CANNON, canDie, cannonKick, FAN, GRINDER, inCannon, incoming, LANE, LANE_GORDONS, levers, makeThing, MORPHS, MUZZLE, PAD, PANELS, postYaw, PRESS, pressAt, resetLevers, SANDBOX, SANDBOX_BREAK, sawAt, SAWS, throwLever, trapAt, windAt, type Panel } from '@/lib/sandbox'
import { HALL } from '@/lib/sandHall'
import { INK, SandPen, type Pair, type V } from '@/lib/sandKit'
import { paintSheet } from '@/lib/sandSigns'
import { FONTS, Text } from './GameText'
import { Lever } from './Lever'
import { nothing } from './MallParts'
import { portraitOf } from './MonsterPicker'
import { Hangings } from './Hangings'
import { Outside, SandHall } from './SandHall'
import { SmokeBreak } from './SmokeBreak'
import { BoardButton, TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'
import { inWhite } from '@/lib/whiteRoom'
import { rinse, WhiteRoom } from './WhiteRoom'
import { WarSky, type Beam } from './WarSky'

const useLevers = () => useSyncExternalStore(levers.subscribe, () => levers.revision, () => 0)
const v = new Vector3(), w = new Vector3(), place = (x: number, y: number, z: number) => v.set(SANDBOX.x + x, y, SANDBOX.z + z)
/** Moves one, here and in everybody else's game */
function pull(which: Switch, on: boolean, at: readonly [number, number] | null, tell = true) {
  const now = performance.now(); if (which === 'hose') { rinse(); blood.wash(at => inWhite(at.x - SANDBOX.x, at.y, at.z - SANDBOX.z, 0.06)); for (const t of [...loose.things.values()]) if (!t.held && !t.up && (hollow(t.kind) || t.who) && inWhite(t.at.x - SANDBOX.x, t.at.y, t.at.z - SANDBOX.z)) loose.remove(t.id); if (tell) vrMultiplayer.play({ kind: 'switch', which, on: true }); return }
  if (which === 'press' && now - levers.since.press < 4600) return
  throwLever(which, on, now); const spot = at && place(at[0], 1.2, at[1]).clone(), said = (sound: (near: number) => void) => spot ? from(spot, sound, 26) : sound(1)
  said(near => playLeverSound(0.9 * near)); if (which === 'press') from(place(PRESS.x, 2, PRESS.z), near => playPressSound(0.9 * near), 45)
  if (which === 'free') { mallRun.free = on; playPingSound(on ? 0.6 : 0.25) }
  if (which === 'lane') for (const g of LANE_GORDONS) if (on) loose.add(g); else loose.remove(g.id)
  if (tell) vrMultiplayer.play({ kind: 'switch', which, on })
}
const LEVERS: Record<Switch, readonly [number, number] | null> = { free: null, war: null, press: PRESS.lever, saws: SAWS.lever, fan: FAN.lever, lane: LANE.lever, hose: null }

/** A panel standing on its own, and whatever is on the front of it */
function Console({ at: { x, z, yaw, tall }, title, children }: { at: Panel; title: string; children: ReactNode }) {
  return <group position={[x + Math.sin(yaw) * 0.125, tall / 2, z + Math.cos(yaw) * 0.125]} rotation={[0, yaw, 0]}><Text font={FONTS.stencil} position={[0, tall / 2 - 0.2, 0.012]} fontSize={0.21} color="#d9d0b8" anchorX="center" anchorY="middle" raycast={nothing}>{title}</Text>{children}</group>
}
function Label({ at, size = 0.05, tint = '#d9d0b8', children }: { at: readonly [number, number]; size?: number; tint?: string; children: string }) { return <Text position={[at[0], at[1], 0.012]} fontSize={size} color={tint} anchorX="center" anchorY="middle" textAlign="center" raycast={nothing}>{children}</Text> }
/** As big as they would be if they meant it. Everything in here that anybody goes under is a good deal taller than that. */
const change = (form: Beast | null) => { if (mallRun.burstUntil) return; mallRun.become(form, form ? BEASTS[form].size : 1); const me = vrMultiplayer.players.get(vrMultiplayer.localId); if (me) { v.set(...me.head.position); smoke(v, w.set(0, 0.4, 0), { many: 16, size: 0.24, grows: 1.1, life: 1.2, colour: [0.5, 0.45, 0.6], alpha: 0.5, wide: 0.5 }); sparks(v, w.set(0, 1, 0), 20, 3) } playSquashSound(0.4); buzz('both', 0.9, 260); vrMultiplayer.retune() }
/** Everybody's picture and everybody's name, on the one sheet, a square each and a strip under it. The pictures turn up when they turn up. */
function useFaces() {
  const made = useMemo(() => {
    const CELL = 128, NAME = 34, across = 4, down = Math.ceil(MORPHS.length / across), w = CELL * across, h = (CELL + NAME) * down, pictures = MORPHS.map(({ id }) => { if (!id) return null; const image = new Image(); image.src = portraitOf(id); return image }), where = (i: number): Pair => [i % across * CELL, Math.floor(i / across) * (CELL + NAME)]
    const map = sheet(w, h, pen => MORPHS.forEach(({ id }, i) => {
      const [x, y] = where(i), image = pictures[i]; pen.fillStyle = id ? '#2a1712' : '#1d2a28'; pen.fillRect(x, y, CELL, CELL)
      if (image?.complete && image.naturalWidth) { const k = Math.min(image.naturalWidth, image.naturalHeight); pen.drawImage(image, (image.naturalWidth - k) / 2, 0, k, k, x, y, CELL, CELL) }
      // You, as anybody else would describe you
      if (!id) { pen.fillStyle = '#d9d0b8'; pen.beginPath(); pen.arc(x + 64, y + 48, 24, 0, 7); pen.fill(); pen.beginPath(); pen.moveTo(x + 40, y + 78); pen.quadraticCurveTo(x + 64, y + 68, x + 88, y + 78); pen.lineTo(x + 82, y + 118); pen.lineTo(x + 46, y + 118); pen.fill(); for (const s of [-1, 1]) { pen.beginPath(); pen.ellipse(x + 64 + s * 38, y + 96, 9, 20, s * -0.3, 0, 7); pen.fill() } pen.fillStyle = '#1d2a28'; for (const s of [-1, 1]) pen.fillRect(x + 64 + s * 9 - 3, y + 44, 6, 9) }
      pen.fillStyle = '#e4dcc4'; pen.textAlign = 'center'; pen.textBaseline = 'middle'; const name = id ? BEASTS[id].name.toUpperCase() : 'YOURSELF'; pen.font = '27px "Saira Stencil", sans-serif'; const long = pen.measureText(name).width; if (long > CELL - 4) pen.font = `${27 * (CELL - 4) / long}px "Saira Stencil", sans-serif`; pen.fillText(name, x + 64, y + CELL + NAME / 2 + 1)
    }), false, true)
    const pen = new Cutter<'face'>({}); pen.stand(0, 0, 0); MORPHS.forEach(({ x, y, wide, tall }, i) => { const [u, v] = where(i), size = Math.min(wide - 0.06, (tall - 0.04) * CELL / (CELL + NAME)), long = size * NAME / CELL, top = y + (size + long) / 2; pen.sheet('face', [x - size / 2, top - size - long, 0.046], [size, 0, 0], [0, size + long, 0], '#ffffff', [u / w, (u + CELL) / w, 1 - (v + CELL + NAME) / h, 1 - v / h]) }); const shape = pen.build()[0].shape
    return { map, shape, pictures, again: () => { const pen = (map.image as HTMLCanvasElement).getContext('2d')!; pictures.forEach((image, i) => { if (!image?.naturalWidth) return; const [x, y] = where(i), k = Math.min(image.naturalWidth, image.naturalHeight); pen.drawImage(image, (image.naturalWidth - k) / 2, 0, k, k, x, y, CELL, CELL) }); map.needsUpdate = true } }
  }, [])
  useEffect(() => { for (const image of made.pictures) if (image) image.onload = made.again; made.again(); return () => { for (const image of made.pictures) if (image) image.onload = null; made.map.dispose(); made.shape.dispose() } }, [made])
  return made
}
function Morphs({ controllers }: { controllers: Group[] }) {
  useLevers(); const { form } = useSyncExternalStore(mallHud.subscribe, mallHud.get, mallHud.get), faces = useFaces()
  return <Console at={PANELS.morph} title="CHANGE">
    {MORPHS.map(({ id, x, y, wide, tall }) => <BoardButton key={id ?? 'nobody'} x={x} y={y} width={wide} height={tall} color={form === id ? '#a8842e' : id ? '#4a2219' : '#26403d'} onPress={() => change(form === id ? null : id)} />)}
    <mesh geometry={faces.shape} raycast={nothing}><meshBasicMaterial map={faces.map} /></mesh>
    <Text position={[-0.69, -0.86, 0.02]} fontSize={0.082} lineHeight={1.25} maxWidth={3.3} color={form ? '#e8c46a' : '#d9d0b8'} anchorX="center" anchorY="middle" textAlign="center" raycast={nothing}>{form ? BEASTS[form].hint : 'PICK ONE. PRESS IT AGAIN TO BE YOURSELF.\nTHEY BITE, BUT ONLY PAST THE LINE.'}</Text>
    {([['free', 1.4, 'NO COOLDOWN', '#d8a838'], ['war', 2.06, 'WAR ZONE', '#c2482f']] as const).map(([which, x, name, tint]) => <group key={which} position={[x, 0.16, 0.05]}><group rotation={[Math.PI / 2, 0, 0]} scale={0.95}><Lever on={levers.on[which]} controllers={controllers} colour={tint} onPull={on => pull(which, on, null)} /></group><Text position={[0, -0.5, 0]} fontSize={0.085} color={levers.on[which] ? tint : '#d9d0b8'} anchorX="center" anchorY="middle" raycast={nothing}>{`${name}\n${levers.on[which] ? 'ON' : 'OFF'}`}</Text></group>)}
  </Console>
}
const MAKES: readonly (readonly [label: string, kind: ThingKind | 'incoming', walks?: ThingNews['walks'], colour?: string])[] = [['LIMP BOB', 'gordon'], ['WALKING BOB', 'gordon', 'about'], ['CRATE', 'crate', undefined, '#5d4a2c'], ['BARREL', 'barrel', undefined, '#5d4a2c'], ['SHELL', 'shell', undefined, '#565b36'], ['EXPLOSIVE BARREL', 'boomer', undefined, '#8a2c1a'], ['INCOMING SHELL', 'incoming', undefined, '#565b36']]
function Maker() {
  const last = useRef(0), make = (kind: ThingKind | 'incoming', walks?: ThingNews['walks']) => { const now = performance.now(); if (now - last.current < 180) return; last.current = now; const id = newId(vrMultiplayer.localId); const t = put(kind === 'incoming' ? incoming(id) : makeThing(id, kind, walks)); if (kind === 'incoming') { from(t.at, () => playFarBoomSound(0.3)); return } smoke(t.at, w.set(0, 0.5, 0), { many: 5, size: 0.14, grows: 0.6, life: 0.7, colour: [0.8, 0.8, 0.85], alpha: 0.35, wide: 0.2 }); from(t.at, () => playKnockOf(t.sort.knock, 0.5)) }
  return <Console at={PANELS.make} title="MAKE">
    {MAKES.map(([label, kind, walks, colour = '#36504a'], i) => <BoardButton key={label} x={i % 2 ? 0.83 : -0.83} y={0.47 - Math.floor(i / 2) * 0.3} width={1.56} height={0.26} fontSize={0.1} label={label} color={colour} onPress={() => make(kind, walks)} />)}
    <BoardButton x={0.83} y={-0.43} width={1.56} height={0.26} fontSize={0.115} label="CLEAR ALL" color="#9c2a18" onPress={() => { loose.clear(); vrMultiplayer.play({ kind: 'clear' }); playSquashSound(0.7); jolt(0.2) }} />
    <Label at={[0, -0.76]} size={0.075}>IT TURNS UP ON THE PAD BEHIND THIS</Label><Label at={[0, -0.9]} size={0.054} tint="#d8a838">SHELLS AND RED BARRELS GO OFF WHEN THEY HIT SOMETHING</Label>
  </Console>
}
/** A lever on its own post */
function Post({ which, name, controllers, springs }: { which: Switch; name: string; controllers: Group[]; springs?: boolean }) {
  useLevers(); const [x, z] = LEVERS[which]!, on = which === 'press' ? false : levers.on[which]
  return <group position={[x, 0.98, z]} rotation={[0, postYaw(x), 0]}><Lever on={on} controllers={controllers} springs={springs} onPull={next => pull(which, next, [x, z])} /><Text position={[0, -0.28, 0.222]} fontSize={0.12} color="#d8a838" anchorX="center" anchorY="middle" raycast={nothing}>{name}</Text></group>
}

/** One moving thing, cut out all at once, so it costs one draw however many teeth it has */
const part = (draw: (pen: SandPen) => void): BufferGeometry => { const pen = new SandPen(); pen.stand(0, 0, 0); draw(pen); return pen.build()[0].shape }
const TEETH = 18, ACROSS: V = [0, 0, Math.PI / 2]
/** The blade, a roller going each way, the plate, and the five that push the air. All of it out of the same worn steel. */
function parts() {
  const blade = part(pen => { const r = SAWS.r; pen.turned('worn', [[0, -0.022], [r - 0.06, -0.02], [r, -0.012], [r, 0.012], [r - 0.06, 0.02], [0, 0.022]].map(([a, b]): Pair => [a, b]), [0, 0, 0], '#a39f90', 30, ACROSS).turned('worn', [[0.36, -0.03], [0.36, 0.03]], [0, 0, 0], '#6d3426', 14, ACROSS).turned('worn', [[0, -0.06], [0.2, -0.06], [0.24, -0.03], [0.24, 0.03], [0.2, 0.06], [0, 0.06]], [0, 0, 0], INK.red, 10, ACROSS); for (let i = 0; i < TEETH; i++) { const a = i / TEETH * Math.PI * 2, at = (d: number, b: number): Pair => [Math.sin(a + b) * d, Math.cos(a + b) * d], [p, q, s] = [at(r - 0.03, -0.13), at(r + 0.13, 0.1), at(r - 0.03, 0.16)]; for (const f of [-1, 1]) pen.chip('worn', i % 7 ? '#c9c4b0' : '#7a3422', [[f * 0.014, ...p], [f * 0.014, ...q], [f * 0.014, ...s]], [f, 0, 0], g => [g[1], g[2]]); pen.chip('worn', '#dcd7c4', [[-0.014, ...q], [0.014, ...q], [0.014, ...s], [-0.014, ...s]], [0, Math.sin(a + 1), Math.cos(a + 1)], g => [g[0], g[1]]) } })
  const roller = part(pen => { pen.turned('worn', [[0, -1.45], [0.4, -1.45], [0.46, -1.38], [0.46, 1.38], [0.4, 1.45], [0, 1.45]], [0, 0, 0], '#7d786a', 14, [Math.PI / 2, 0, 0]); for (let n = 0; n < 40; n++) { const a = n * 0.9, z = -1.34 + n * 0.0687, s = Math.sin(a), c = Math.cos(a); pen.rod('worn', [s * 0.42, c * 0.42, z], [s * 0.62, c * 0.62, z], 0.085, n % 6 ? '#565144' : '#5a2418', 4, 0.012, false) } })
  const plate = part(pen => { const w = PRESS.half * 2; pen.bevel('worn', [w, 0.52, w], [0, 0.28, 0], '#837c68', 0.09).bevel('worn', [w + 0.06, 0.1, w + 0.06], [0, 0.05, 0], '#8b5a34', 0.03).turned('worn', [[0.62, 0.52], [0.62, 0.64], [0.4, 0.74]], [0, 0, 0], INK.dark, 14).turned('worn', [[0.34, 0.6], [0.34, 4.7]], [0, 0, 0], '#b5b09c', 14); for (const a of [-1, 1]) for (const b of [-1, 1]) pen.turned('worn', [[0.3, 0.1], [0.3, 0.5], [0.24, 0.6]], [a * 1.5, 0, b * 1.5], INK.dark, 10).pipe('worn', [[a * 1.3, 0.35, b * 1.3], [a * 1.62, 0.35, b * 1.62]], 0.12, INK.dark, 6) })
  const fan = part(pen => { pen.turned('worn', [[0, -0.3], [0.34, -0.28], [0.44, -0.12], [0.44, 0.14], [0.28, 0.34], [0, 0.4]], [0, 0, 0], INK.red, 14, [0, 0, -Math.PI / 2]); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), row = (d: number, wide: number, pitch: number): V[] => [-1, 0, 1].map(e => { const w = e * wide, x = w * Math.sin(pitch) + (e ? 0 : 0.03), t = w * Math.cos(pitch); return [x, c * d - s * t, s * d + c * t] }), rows = [row(0.36, 0.2, 1), row(1, 0.42, 0.8), row(1.7, 0.52, 0.62), row(2.3, 0.44, 0.5)]; for (const f of [-1, 1]) pen.drape('worn', i === 3 ? '#8a7a55' : '#b9b096', rows, rows.map(() => [0, 1, 2].map((): V => [f, 0, 0])), (j, k) => [k * 0.4, j * 0.6]) } })
  return { blade, roller, plate, fan }
}
/** Everything in here that goes round, or up and down */
function Machines() {
  const plate = useRef<Group>(null), blades = useRef<(Group | null)[]>([]), rollers = useRef<(Group | null)[]>([]), fan = useRef<Group>(null), spin = useRef({ saws: 0, fan: 0, thumped: 0, sang: 0, blew: 0 }), ear = useMemo(() => new Vector3(), [])
  useFrame(({ camera }, delta) => {
    const now = performance.now(), x = spin.current, since = now - levers.since.press; camera.getWorldPosition(ear)
    x.saws += ((levers.on.saws ? 1 : 0) - x.saws) * (1 - Math.exp(-2.4 * delta)); x.fan += ((levers.on.fan ? 1 : 0) - x.fan) * (1 - Math.exp(-1.2 * delta))
    if (plate.current) plate.current.position.y = PRESS.bed + pressAt(since)
    if (since > 860 && since < 1100 && x.thumped !== levers.since.press) { x.thumped = levers.since.press; from(place(PRESS.x, 0.5, PRESS.z), near => playSquashSound(0.9 * near), 45); smoke(place(PRESS.x, 0.4, PRESS.z), w.set(0, 0.3, 0), { many: 12, size: 0.2, grows: 1, life: 1, colour: [0.6, 0.6, 0.6], alpha: 0.35, wide: 1.5 }); if (ear.distanceTo(v) < 14) { jolt(0.4); buzz('both', 0.5, 160) } }
    blades.current.forEach((b, i) => { if (!b) return; b.position.z = levers.on.saws ? sawAt(i, now) : b.position.z; b.position.y = -1.25 + 1.5 * x.saws; b.rotation.x += delta * 16 * x.saws })
    rollers.current.forEach((r, i) => { if (r) r.rotation.z += delta * 3.4 * x.saws * (i ? 1 : -1) }); if (fan.current) fan.current.rotation.x += delta * 15 * x.fan
    if (levers.on.saws && now - x.sang > 620) { x.sang = now; const near = Math.hypot(ear.x - SANDBOX.x - GRINDER.x, ear.z - SANDBOX.z - GRINDER.z) < Math.hypot(ear.x - SANDBOX.x - SAWS.blades[1].x, ear.z - SANDBOX.z - SAWS.z) ? place(GRINDER.x, 0.8, GRINDER.z) : place(SAWS.blades[1].x, 0.4, sawAt(1, now)); const far = ear.distanceTo(near); if (far < 24) from(near, () => playSawSound(1 - far / 24)) }
    if (levers.on.fan && now - x.blew > 980) { x.blew = now; const far = ear.distanceTo(place(FAN.x, FAN.y, FAN.z)); if (far < 34) from(v, () => playFanSound(1 - far / 34)) }
    if (levers.on.fan && Math.random() < delta * 20) { const a = Math.random() * 6.28, r = Math.random() * FAN.r; smoke(place(FAN.x + 0.6, FAN.y + Math.sin(a) * r, FAN.z + Math.cos(a) * r), w.set(15, 0, 0), { size: 0.05, grows: 0.35, life: 1.3, colour: [0.92, 0.94, 0.97], alpha: 0.13 }) }
  })
  const made = useMemo(() => ({ ...parts(), map: paintSheet() }), []); useEffect(() => () => { for (const m of Object.values(made)) m.dispose() }, [made])
  const steel = <meshStandardMaterial map={made.map} vertexColors roughness={0.62} metalness={0.25} />
  return <>
    <group ref={plate} position={[PRESS.x, PRESS.high, PRESS.z]}><mesh geometry={made.plate} raycast={nothing}>{steel}</mesh></group>
    {SAWS.blades.map((b, i) => <group key={b.x} position={[b.x, -1.3, SAWS.z]} ref={g => { blades.current[i] = g }}><mesh geometry={made.blade} raycast={nothing}>{steel}</mesh></group>)}
    {[-1, 1].map((s, i) => <group key={s} position={[GRINDER.x + s * 0.7, GRINDER.rollers, GRINDER.z]} ref={g => { rollers.current[i] = g }}><mesh geometry={made.roller} raycast={nothing}>{steel}</mesh></group>)}
    <group ref={fan} position={[FAN.x, FAN.y, FAN.z]}><mesh geometry={made.fan} raycast={nothing}>{steel}</mesh></group>
  </>
}
/** What the machines, the wind and the barrels do to whoever is in the way of them, and to whatever is */
function Consequences({ pressing }: { pressing: () => boolean }) {
  const s = useRef({ sat: 0, said: 0, caught: new Map<string, number>(), swept: 0, fists: [new Vector3(), new Vector3()], swung: [0, 0], before: false, hits: new Map<string, number>() }), gl = useThree(g => g.gl), head = useMemo(() => new Vector3(), []), counter = useRef<{ text: string; sync?: () => void }>(null), turn = useMemo(() => new Quaternion(), []), aim = useMemo(() => new Vector3(), [])
  useEffect(() => { const near = (at: Vector3) => { if (!canDie(head)) { if (head.distanceTo(at) < BLAST.shoves * 1.5) jolt(0.4); return } const metres = head.distanceTo(at), going = thrown(head, at); if (metres < BLAST.kills) mallRun.hurt(200, 'boom', going); else if (metres < BLAST.shoves) { pushed.launch = { at: null, going: going.multiplyScalar(0.8) }; mallRun.hurt(34 * (1 - metres / BLAST.shoves), 'boom', going) } }; onBoom.add(near); return () => { onBoom.delete(near) } }, [head])
  useFrame(({ camera }, delta) => {
    const now = performance.now(), x = s.current, dt = Math.min(delta, 0.05), size = mallRun.size; camera.getWorldPosition(head); camera.getWorldQuaternion(turn); aim.set(0, 0, -1).applyQuaternion(turn)
    const feet = w.set(head.x, Math.max(0, head.y - 1.05 * size), head.z), up = !mallRun.burstUntil, mortal = up && canDie(head)
    if (up) {
      const trap = mortal && trapAt(feet, 0.3 * size, 1.1 * size, now); if (trap) mallRun.hurt(200, trap, v.set(head.x - SANDBOX.x > trapX(trap) ? 3 : -3, trap === 'saw' ? 5 : 3, (Math.random() - 0.5) * 6))
      const wind = levers.on.fan ? windAt(head.x, Math.max(FAN.y - FAN.r, Math.min(FAN.y + FAN.r, head.y - 0.5)), head.z) : 0; if (wind) pushed.by.x += wind * dt
    }
    // ---- In the back of the cannon. It does not need asking twice.
    const sat = up && inCannon(head.x, feet.y, head.z); if (!sat) x.sat = 0; else x.sat ||= now
    const left = sat ? 3 - Math.floor((now - x.sat) / 700) : 0
    if (left !== x.said) { x.said = left; if (counter.current) { counter.current.text = left > 0 ? String(left) : 'CLIMB IN'; counter.current.sync?.() } if (left > 0) from(head, () => playPingSound(0.5)) }
    if (sat && left <= 0) { x.sat = 0; x.said = 0; const at = place(...MUZZLE).clone(); pushed.launch = { at: at.clone().setY(at.y - 0.4), going: new Vector3(...cannonKick()) }; fire(at); jolt(1); buzz('both', 1, 600); vrMultiplayer.play({ kind: 'fx', what: 'dry', at: [at.x, at.y, at.z], aim: [0, 1, 0] }) }
    // ---- Fists, on the side of the line where they count
    const inside = mortal && !mallRun.form
    const land = (id: string, hard: number, hand: 0 | 1, hit: { part: Part; at: Vector3 } | null) => { if (now - x.swung[hand] < 380) return; x.swung[hand] = now; const chest = chestOf(id), spot = hit && beating.spotOf(id, hit.part, hit.at), away = v.copy(chest ?? head).sub(head).setY(0).normalize(); if (loose.things.get(id)) { const t = loose.things.get(id)!; blood.burst(hit?.at ?? t.at, 8, 2, 0.012); if (hit && spot) { beating.hit(id, hit.part, spot, hard / 40, now); vrMultiplayer.play({ kind: 'beaten', id, part: hit.part, at: spot, hard: Math.min(1, hard / 40) }) } if (!t.held) knock(t, away.multiplyScalar(5).setY(2.4)) } else { if (hit && spot) vrMultiplayer.play({ kind: 'beaten', id, part: hit.part, at: spot, hard: Math.min(1, hard / 40) }, id); vrMultiplayer.play({ kind: 'hit', hard: Math.round(hard), at: [head.x, head.y, head.z], aim: [away.x, 0.3, away.z], how: 'fist' }, id) } from(chest ?? head, () => playFleshHitSound(0.4 + hard / 60)); buzz(hand ? 'right' : 'left', 0.9, 110); jolt(0.15) }
    if (gl.xr.isPresenting) ([0, 1] as const).forEach(hand => {
      const me = vrMultiplayer.players.get(vrMultiplayer.localId), h = me && (hand ? me.rightHand : me.leftHand); if (!h?.visible) return
      v.set(...h.position); const fast = v.distanceTo(x.fists[hand]) / Math.max(delta, 1e-3); if (fast < 0.01) return
      x.fists[hand].copy(v); if (!inside || fast < 3.2 || fast > 40) return
      for (const [id, shapes] of targets) { const hit = shapes.find(p => p.a.distanceTo(v) < p.r + 0.13 || p.b.distanceTo(v) < p.r + 0.13); if (hit && canDie(shapes[0].a)) { land(id, Math.min(38, 8 + fast * 3.4) * (hit.part === 'head' || hit.part === 'chest' ? 1 : 0.6), hand, { part: hit.part, at: v.clone() }); return } }
    }); else {
      const down = inside && pressing(), fresh = down && !x.before; x.before = down
      if (fresh) { let best: string | null = null, close = 2.1; for (const [id] of targets) { const chest = chestOf(id); if (!chest || !canDie(chest)) continue; v.copy(chest).sub(head); const metres = v.length(); if (metres < close && v.setY(0).normalize().dot(w.copy(aim).setY(0).normalize()) > 0.7) { close = metres; best = id } } if (best) { const id = best, hit = strike(head, aim, 2.6, [[id, targets.get(id)!]]); land(id, 20, 1, { part: hit?.part ?? 'chest', at: hit ? head.clone().addScaledVector(aim, hit.at) : head.clone().lerp(chestOf(id)!, 0.8) }) } }
    }
    // Anything heavy enough, going fast enough, that somebody else let go of
    if (mortal) for (const t of loose.things.values()) { if (!t.live || t.mine || t.held || hollow(t.kind)) continue; const fast = t.tumble?.speed.length() ?? 0; if (fast > 4 && t.at.distanceTo(v.set(head.x, head.y - 0.35, head.z)) < 0.55 * size && now - (x.hits.get(t.id) ?? -1e9) > 700) { x.hits.set(t.id, now); mallRun.hurt(Math.min(60, fast * (2 + t.sort.heavy * 2.2)), 'fist', t.tumble!.speed.clone()) } }
    // ---- One game looks after everything that is only lying there
    if (vrMultiplayer.eldest('sandbox') !== vrMultiplayer.localId || (x.swept -= dt) > 0) return
    x.swept = 0.05
    for (const t of [...loose.things.values()]) {
      if (t.held) continue
      const low = v.set(t.at.x, Math.max(0, t.at.y - (t.up ? BOB_STANDS : t.sort.rest)), t.at.z), trap = trapAt(low, hollow(t.kind) ? 0.3 : t.sort.rest, t.up ? 1.5 : t.sort.rest * 2, now)
      if (trap && now - (x.caught.get(t.id) ?? -1e9) > 1200) { x.caught.set(t.id, now); chew(t, trap); continue }
      const wind = levers.on.fan ? windAt(t.at.x, Math.max(FAN.y - FAN.r, t.at.y), t.at.z) : 0
      if (wind > 6 && now - (x.caught.get(`${t.id}~`) ?? -1e9) > 450) { x.caught.set(`${t.id}~`, now); knock(t, w.set(wind * 0.34 / Math.sqrt(t.sort.heavy), 1.5, (Math.random() - 0.5) * 1.5).clone()) }
    }
  })
  return <Text ref={counter as never} font={FONTS.stencil} position={[CANNON.x + 0.2, 3.9, CANNON.z]} rotation={[0, Math.PI, 0]} fontSize={0.55} color="#d8a838" outlineWidth={0.02} outlineColor="#14120d" anchorX="center" anchorY="middle" raycast={nothing}>CLIMB IN</Text>
}
const trapX = (trap: 'press' | 'grinder' | 'saw') => trap === 'press' ? PRESS.x : trap === 'grinder' ? GRINDER.x : SAWS.blades[1].x
const chestOf = (id: string) => (shapes => shapes?.find(p => p.part === 'chest')?.a ?? null)(targets.get(id))
const fire = (at: Vector3) => { from(at, () => playCannonSound(1)); w.set(...cannonKick()).normalize(); sparks(at, w, 50, 9); smoke(at, w.clone().multiplyScalar(4), { many: 22, size: 0.4, grows: 1.8, life: 2.2, colour: [0.7, 0.7, 0.7], alpha: 0.5, wide: 0.4 }) }
/** What each of them makes of whatever is put in it */
function chew(t: Thing, trap: 'press' | 'grinder' | 'saw') {
  const at = t.at.clone(), gone = () => { loose.remove(t.id); vrMultiplayer.play({ kind: 'gone', id: t.id }) }
  if (explodes(t.kind)) return goOff(t)
  if (hollow(t.kind)) { if (trap === 'saw') return hurtDummy(t.id, 'snap', v.set(at.x + (Math.random() - 0.5), at.y, at.z + 1)); hurtDummy(t.id, 'crush', v.set(at.x, at.y, at.z + 1)); if (trap === 'grinder' && t.walks !== 'lane') { blood.burst(at, 120, 7, 0.03); gone() } return }
  if (trap === 'saw') return knock(t, w.set((Math.random() - 0.5) * 5, 5, (Math.random() - 0.5) * 5).clone())
  smoke(at, w.set(0, 1.4, 0), { many: 8, size: 0.14, grows: 0.7, life: 1, colour: t.kind === 'crate' || t.kind === 'plank' ? [0.45, 0.33, 0.2] : [0.5, 0.5, 0.52], alpha: 0.5, wide: 0.4 }); sparks(at, w.set(0, 1, 0), 14, 4); from(at, near => playKnockOf(t.sort.knock, near), 32); if (!isClutter(t.id)) gone()
}

/** Says so, once, as somebody goes over the line. Less of a fuss is made about coming back. */
function Crossing({ past }: { past: RefObject<boolean> }) {
  const eye = useMemo(() => new Vector3(), []), was = useRef<boolean | null>(null)
  useFrame(({ camera }) => { const now = past.current = canDie(camera.getWorldPosition(eye)); if (was.current !== null && was.current !== now) { if (now) { playPingSound(0.5); jolt(0.12); buzz('both', 0.6, 180) } else playPingSound(0.2) } was.current = now })
  return null
}
const BEAMS: readonly Beam[] = [{ at: [-44, 0, -22], swing: 1, phase: 0.4, tilt: 0.66 }, { at: [-14, 0, -46], swing: 0.8, phase: 2.6, tilt: 0.8 }], HALF = [SANDBOX.half + 4, SANDBOX.half + 4] as const
/** THE SANDBOX, and everything in it that does something when it is pulled, pressed or walked into */
export function Sandbox({ controllers, fingerVisuals, pressing }: { controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>>; pressing: () => boolean }) {
  const touchables = useMemo(() => new Set<Touchable>(), []), past = useRef(false); useFingertips(controllers, fingerVisuals, touchables); useLevers()
  useEffect(() => {
    resetLevers(); mallRun.free = false
    const hear = (who: string, play: Play) => {
      if (play.kind === 'switch') { if (levers.on[play.which] !== play.on || play.which === 'press' || play.which === 'hose') pull(play.which, play.on, LEVERS[play.which], false) }
      else if (play.kind === 'hit' && canDie({ x: play.at[0], z: play.at[2] }) && past.current) mallRun.hurt(Math.min(40, play.hard), 'fist', new Vector3(...play.aim).multiplyScalar(6))
      else if (play.kind === 'hello' && vrMultiplayer.eldest('sandbox', who) === vrMultiplayer.localId) for (const which of Object.keys(levers.on) as Switch[]) if (which !== 'press' && levers.on[which] !== (which === 'lane')) vrMultiplayer.play({ kind: 'switch', which, on: levers.on[which] }, who)
    }
    vrMultiplayer.onPlay.add(hear)
    return () => { vrMultiplayer.onPlay.delete(hear); resetLevers(); mallRun.free = false; mallRun.become(null); pushed.launch = null; pushed.flying = false }
  }, [])
  const { war } = levers.on
  return <TouchContext.Provider value={touchables}>
    <SandHall /><group position={[SANDBOX.x, 0, SANDBOX.z]}><Hangings where="sandbox" /></group><Crossing past={past} />
    {war ? <WarSky x={SANDBOX.x} z={SANDBOX.z} half={HALF} beams={BEAMS} clock={() => Date.now() / 1000 % 6000} seed={() => 7} siren={() => false} /> : <Outside />}
    <group position={[SANDBOX.x, 0, SANDBOX.z]} name="sandbox">
      <Morphs controllers={controllers} /><Maker /><Machines /><Consequences pressing={pressing} /><WhiteRoom controllers={controllers} onHose={() => pull('hose', true, null)} />
      <Post which="press" name="PRESS" controllers={controllers} springs /><Post which="saws" name="SAWS" controllers={controllers} /><Post which="fan" name="FAN" controllers={controllers} /><Post which="lane" name="LANE" controllers={controllers} />
      <mesh position={[PAD.x, 0.03, PAD.z]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><ringGeometry args={[PAD.r - 0.24, PAD.r - 0.16, 40]} /><meshBasicMaterial color={[1.1, 0.62, 0.2]} transparent opacity={0.5} blending={AdditiveBlending} depthWrite={false} /></mesh>
    </group>
    <SmokeBreak {...SANDBOX_BREAK} />
  </TouchContext.Provider>
}
