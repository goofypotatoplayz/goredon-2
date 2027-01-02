import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { BoxGeometry, Color, DoubleSide, InstancedMesh, MathUtils, Matrix4, MeshStandardMaterial, Object3D, Quaternion, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3, type Group, type Mesh, type MeshBasicMaterial } from 'three'
import { toast } from 'sonner'
import { smoke, sparks } from '@/lib/burstsOf'
import { jolt } from '@/lib/cameraFeel'
import { colossal, colossalHud } from '@/lib/colossal'
import { from, playCanvasSound, playCellPopSound, playClampSound, playCoinSound, playKnockSound, playMiniBurstSound, playMotorSound, playPuffSound, playSnapSound, playTapeSound, playTearSound, playTickSound } from '@/lib/gameSounds'
import type { Ground } from '@/lib/ground'
import { buzz } from '@/lib/haptics'
import { guestOf } from '@/lib/lastCall'
import { table } from '@/lib/lastCallTable'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { isOwning } from '@/lib/owner'
import { beside, BOX, HATCH, MACHINE, machineShape, placeAt, standBehind, standsOf, tagSheet, type Stand } from '@/lib/parcelKit'
import { PARCEL } from '@/lib/parcelNews'
import { COMES_OFF, flight, PACKS, Parcels, TagLine, type Parcel, type Wallet } from '@/lib/parcels'
import { THEME } from '@/lib/theme'
import { FONTS, Text } from './GameText'
import { BoardButton, TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'

type GameMap = NetworkPlayer['map']
const PICTURE = '/images/dna-box.png', nothing = () => {}, UP = new Vector3(0, 1, 0), OUT = new Vector3(0, 0, 1)
const WHERE: Partial<Record<GameMap, string>> = { ship: 'ON THE SHIP', cargo: 'ON CARGO', mall: 'IN BTM', sandbox: 'IN THE SANDBOX', colossal: 'IN COLOSSAL', lastcall: 'AT LAST CALL', clouds: 'IN THE CLOUDS' }
const nameFor = (p: NetworkPlayer | undefined) => p && (p.username || 'NO NAME').toUpperCase().slice(0, 14)

/** One list of boxes for the whole game: it has to still know what is owed while everything round it is being swapped for somewhere else */
const held: { map: GameMap; wallet: Wallet | null; who: string } = { map: 'ship', wallet: null, who: 'guest' }
export const parcels = new Parcels(() => ({ me: vrMultiplayer.localId, map: held.map, nameOf: id => nameFor(vrMultiplayer.players.get(id)), mapOf: id => vrMultiplayer.players.get(id)?.map, play: (news, to) => vrMultiplayer.play(news, to) }), () => held.wallet, () => typeof localStorage === 'undefined' ? null : localStorage, () => held.who)
/** Where somebody is, in whatever metres this player is using */
function headOf(id: string, map: GameMap, out: Vector3) { const p = vrMultiplayer.players.get(id); if (!p || p.map !== map) return null; out.set(...p.head.position); return map === 'colossal' ? out.multiplyScalar(colossal.K / (p.tiny ? 10 : 1)) : out }
/** Anything for somebody who is a long way off, or sat down, goes to them. Everybody else can come and get it. */
function landing(stand: Stand, to: string, map: GameMap, ground: Ground) {
  const s = table.supper, g = map === 'lastcall' ? guestOf(s, to) ?? guestOf(s, vrMultiplayer.localId) : undefined; if (g) return placeAt(g.seat, s.chairs)
  const at = beside(stand, (Math.random() - 0.5) * (stand.throws < 1 ? 0.3 : 0.7), 0, stand.throws), v = new Vector3(), near = map === 'colossal' && to !== vrMultiplayer.localId && headOf(to, map, v)
  if (near && near.distanceTo(at) > 6) at.copy(near).add(beside({ ...stand, x: 0, y: 0, z: 0 }, 0, 0, 0.6, new Vector3()))
  at.y = ground.floor(v.copy(at).setY(near ? near.y + 0.2 : stand.y + 0.35)); return at
}

export interface DnaStandsProps {
  map: GameMap; active: boolean; ground: Ground; player: RefObject<Vector3>; offset: RefObject<Vector3>; controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>>
  coins: number; /** Nobody until their save has been found */ who: string | null; /** DNA out of the wallet, or into it */ onPost: (dna: number) => Promise<void>
}
/** The machines, and everything that has come out of them. Always here, whichever map that is. */
export function DnaStands(props: DnaStandsProps) {
  const { map, who, onPost } = props, tiny = useSyncExternalStore(colossalHud.subscribe, () => colossalHud.get().tiny, () => false)
  const [boxes, setBoxes] = useState<Parcel[]>([]), post = useRef(onPost); useEffect(() => { post.current = onPost })
  useEffect(() => { held.who = who ?? 'guest'; held.wallet = who ? { take: dna => post.current(-dna), give: dna => post.current(dna) } : null }, [who])
  useEffect(() => { held.map = map; setBoxes([]); return () => { void parcels.leave() } }, [map])
  useEffect(() => {
    const hear = (id: string, play: Parameters<Parcels['hears']>[1]) => parcels.hears(id, play)
    const came = (e: Parameters<Parameters<typeof parcels.hear.add>[0]>[0]) => {
      if (e.what === 'made' || e.what === 'blown' || e.what === 'gone') setBoxes([...parcels.all.values()])
      if (e.what === 'made' && e.parcel.age < 1) { from(e.parcel.out, near => { playPuffSound(near); playKnockSound(near * 0.6) }, 26); if (e.parcel.to === vrMultiplayer.localId && e.parcel.from !== vrMultiplayer.localId) toast('There is a box for you.', { description: 'It has your name on the tag. Pull it.' }) }
      if (e.what === 'blown') bang(e.parcel)
      if (e.what === 'gone') { const at = flight(e.parcel, spot).at; smoke(at.clone().setY(at.y + 0.1), UP, { many: 5, size: 0.08, colour: [0.55, 0.45, 0.33], alpha: 0.3, wide: 0.15 }) }
      if (e.what === 'got') { playCoinSound(0.8); buzz('both', 0.8, 200); toast.success(`${e.dna.toLocaleString('en-GB')} DNA`, { description: e.parcel.from === vrMultiplayer.localId ? 'Out of your own box, and back in your own pocket.' : `From ${nameFor(vrMultiplayer.players.get(e.parcel.from)) ?? 'somebody who has just gone'}. It is in your wallet.` }) }
      if (e.what === 'empty') toast.error('There was nothing in it.', { description: 'Whoever sent it went before it could be handed over. They have still got it.' })
      if (e.what === 'back') toast(`${e.dna.toLocaleString('en-GB')} DNA back in your wallet`, { description: e.name ? `${e.name} never opened it.` : 'Nobody had opened the box.' })
    }
    vrMultiplayer.onPlay.add(hear); parcels.hear.add(came); return () => { vrMultiplayer.onPlay.delete(hear); parcels.hear.delete(came) }
  }, [])
  // Somebody has changed size. Everything is where it was, in different metres.
  const size = useRef(colossal.K)
  useFrame((_, delta) => { parcels.step(delta); if (size.current !== colossal.K) { const k = colossal.K / size.current; size.current = colossal.K; if (map === 'colossal') for (const p of parcels.all.values()) { p.out.multiplyScalar(k); p.lands.multiplyScalar(k) } } })
  return <group name="dna-stands">
    {map === 'lastcall' ? <Behind {...props} /> : standsOf(map, tiny).map(s => <Machine key={`${map}-${s.n}`} stand={s} {...props} />)}
    <Suspense fallback={null}><Boxes all={boxes} controllers={props.controllers} small={map === 'lastcall'} /></Suspense><Bits map={map} />
  </group>
}
/** Nobody gets up at Last Call, so there is one in reach of whichever chair they are in */
function Behind(props: DnaStandsProps) {
  const [seat, setSeat] = useState(''), stand = useMemo(() => { const [n, chairs] = seat.split(':').map(Number); return seat ? standBehind(n, chairs) : null }, [seat])
  useFrame(() => { const s = table.supper, g = guestOf(s, vrMultiplayer.localId), now = g ? `${g.seat}:${s.chairs}` : ''; if (now !== seat) setSeat(now) })
  return stand && <Machine key={seat} stand={stand} {...props} />
}

/** With a bit of its own light on it: some of the places it is stood in have not got any */
const paint = () => { const m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.18 }); m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb * 0.13;') }; m.customProgramCacheKey = () => 'dna-machine'; return m }
/** They are all the same machine. Made once, and kept. */
let made: { shape: ReturnType<typeof machineShape>; stuff: MeshStandardMaterial } | null = null
/** How much it goes up and down by */
const STEPS = [1, 10, 100] as const
interface Person { id: string; name: string; where: string }
function everybody(map: GameMap): Person[] {
  const me = vrMultiplayer.localId, all = [...vrMultiplayer.players.values()].filter(p => p.id !== me && !vrMultiplayer.blocked.has(p.id)).map(p => ({ id: p.id, name: nameFor(p)!, where: p.map === map ? 'RIGHT HERE' : WHERE[p.map] ?? 'IN THE SHAFT' })).sort((a, b) => a.name.localeCompare(b.name) || a.id.localeCompare(b.id))
  const own = vrMultiplayer.players.get(me); return own ? [...all, { id: me, name: nameFor(own)!, where: 'THAT IS YOU' }] : all
}
function Machine({ stand, map, active, ground, player, offset, controllers, fingerVisuals, coins }: DnaStandsProps & { stand: Stand }) {
  const camera = useThree(s => s.camera), touchables = useMemo(() => new Set<Touchable>(), []), { shape, stuff } = made ??= { shape: machineShape(), stuff: paint() }
  const [close, setClose] = useState(false), [dna, setDna] = useState(10), [people, setPeople] = useState<Person[]>([]), [picked, setPicked] = useState(''), [busy, setBusy] = useState(false), [says, setSays] = useState(''), s = useRef({ look: 0, seen: '', says: 0 }), v = useMemo(() => new Vector3(), [])
  useFingertips(controllers, fingerVisuals, touchables)
  useFrame((_, delta) => {
    const x = s.current; if (x.says > 0 && (x.says -= delta) <= 0) setSays('')
    const far = camera.getWorldPosition(v).distanceTo(beside(stand, 0, 0.8, 0, at0)), near = far < (close ? 15 : 13); if (near !== close) setClose(near); const going = parcels.packing(stand.n) !== null; if (going !== busy) setBusy(going)
    if (near && (x.look -= delta) <= 0) { x.look = 0.4; const all = everybody(map), said = JSON.stringify(all); if (said !== x.seen) { x.seen = said; setPeople(all) } }
    // It is a solid thing, and nobody walks through it
    if (active && far < 2.4 && map !== 'lastcall') {
      const feet = v.copy(player.current).add(offset.current), dx = feet.x - stand.x, dz = feet.z - stand.z, c = Math.cos(stand.yaw), k = Math.sin(stand.yaw), lx = dx * c - dz * k, lz = dx * k + dz * c, wide = MACHINE.hx + 0.2, deep = MACHINE.hz + 0.2
      if (Math.abs(lx) < wide && Math.abs(lz) < deep && feet.y > stand.y - 0.6 && feet.y < stand.y + MACHINE.tall - 0.1) { const ox = wide - Math.abs(lx), oz = deep - Math.abs(lz), px = ox < oz ? Math.sign(lx || 1) * ox : 0, pz = ox < oz ? 0 : Math.sign(lz || 1) * oz; player.current.x += px * c + pz * k; player.current.z += -px * k + pz * c }
    }
  })
  const most = Math.min(PARCEL.most, isOwning() ? PARCEL.most : Math.max(0, Math.floor(coins))), amount = Math.min(dna, Math.max(1, most)), who = people.find(p => p.id === picked) ?? people[0], turn = (by: number) => { const i = people.findIndex(p => p.id === who?.id); if (people.length) setPicked(people[(i + by + people.length) % people.length].id) }
  const tell = (words: string) => { s.current.says = 5; setSays(words) }
  const go = async () => {
    if (busy || parcels.packing(stand.n) !== null) { tell('ONE BOX AT A TIME'); return } if (!who) { tell('THERE IS NOBODY TO SEND IT TO'); return } if (most < 1) { tell('YOU HAVE NOT GOT ANY DNA'); return }
    parcels.start(stand.n)
    try {
      const id = await parcels.fill(who.id, amount); tell(`${amount} DNA FOR ${who.name}`)
      setTimeout(() => { if (held.map === map) parcels.send(id, beside(stand, 0, HATCH.y, HATCH.z), landing(stand, who.id, map, ground)) }, PACKS * 1000)
    } catch (error) { parcels.busy.delete(stand.n); tell((error instanceof Error ? error.message : 'That did not work.').toUpperCase().replace(/\.$/, '')) }
  }
  const quiet = { raycast: nothing, anchorX: 'center', anchorY: 'middle' } as const
  return <TouchContext.Provider value={touchables}><group name="dna-stand" position={[stand.x, stand.y, stand.z]} rotation={[0, stand.yaw, 0]}>
    <mesh geometry={shape} material={stuff} dispose={null} castShadow receiveShadow onPointerDown={e => { if (e.distance < 4) e.stopPropagation() }} />
    {close && <>
      <mesh position={[-0.14, 1.57, -0.04]} raycast={nothing}><cylinderGeometry args={[0.125, 0.125, 0.2, 16]} /><meshStandardMaterial color="#2fb8c9" emissive="#1c8fa0" emissiveIntensity={0.9} roughness={0.25} /></mesh>
      <mesh position={[0, 1.545, 0.25]} raycast={nothing}><boxGeometry args={[1.1, 0.19, 0.03]} /><meshStandardMaterial color="#171b1c" roughness={0.6} /></mesh>
      <Text {...quiet} font={FONTS.stencil} position={[0, 1.55, 0.268]} fontSize={0.125} color="#f0b92c">DNA PACKAGING</Text>
      <Works stand={stand} />
      <group position={[0, 0, 0.215]}>
        {[-0.27, 0.27].map(x => <mesh key={x} position={[x, 0.672, 0.022]} raycast={nothing}><planeGeometry args={[x < 0 ? 0.46 : 0.3, 0.09]} /><meshStandardMaterial color={THEME.glass} roughness={0.35} /></mesh>)}
        <Text {...quiet} position={[-0.27, 0.674, 0.027]} fontSize={0.062} color={THEME.screen}>{`${amount.toLocaleString('en-GB')} DNA`}</Text>
        {STEPS.map((n, i) => <group key={n}><BoardButton x={-0.43 + i * 0.16} y={0.58} width={0.145} height={0.07} label={`+${n}`} fontSize={0.04} onPress={() => setDna(Math.min(most, amount === 1 && n > 1 ? n : amount + n))} /><BoardButton x={-0.43 + i * 0.16} y={0.498} width={0.145} height={0.07} label={`-${n}`} fontSize={0.04} color={THEME.warnDim} onPress={() => setDna(Math.max(1, amount - n))} /></group>)}
        <BoardButton x={0.075} y={0.672} width={0.075} height={0.09} label="<" fontSize={0.055} onPress={() => turn(-1)} /><BoardButton x={0.465} y={0.672} width={0.075} height={0.09} label=">" fontSize={0.055} onPress={() => turn(1)} />
        <Text {...quiet} position={[0.27, 0.684, 0.027]} fontSize={0.045} maxWidth={0.29} color={THEME.screen}>{who?.name ?? 'NOBODY'}</Text><Text {...quiet} position={[0.27, 0.643, 0.027]} fontSize={0.021} color={THEME.quiet}>{who?.where ?? 'HERE YET'}</Text>
        <BoardButton x={0.27} y={0.54} width={0.465} height={0.145} label={busy ? 'PACKING' : 'PACKAGE IT'} fontSize={0.068} color={busy ? THEME.screenDim : '#c98f16'} textColor={busy ? THEME.quiet : '#14100a'} onPress={() => void go()} />
        <Text {...quiet} position={[0, 0.413, 0.027]} fontSize={0.03} color={says ? '#f0b92c' : THEME.quiet}>{says || 'NOBODY ELSE CAN OPEN IT. STAY HERE UNTIL THEY DO'}</Text>
      </group>
    </>}
  </group></TouchContext.Provider>
}
const at0 = new Vector3(), at1 = new Vector3()

const k01 = (t: number, a: number, b: number) => MathUtils.clamp((t - a) / (b - a), 0, 1), soft = (k: number) => k * k * (3 - 2 * k)
/** What goes on behind the glass: a flat box stood up, three squirts of DNA, flaps, tape, a tag, and down the hole with it */
function Works({ stand }: { stand: Stand }) {
  const box = useRef<Group>(null), flaps = useRef<Array<Group | null>>([]), drops = useRef<Array<Mesh | null>>([]), roller = useRef<Group>(null), tape = useRef<Mesh>(null), arm = useRef<Group>(null), tag = useRef<Mesh>(null), lamp = useRef<MeshBasicMaterial>(null), last = useRef(-1)
  const card = useMemo(() => new MeshStandardMaterial({ color: '#c19a66', roughness: 0.95, side: DoubleSide }), []); useEffect(() => () => card.dispose(), [card])
  useFrame(({ clock }) => {
    const going = parcels.packing(stand.n), t = going ?? -1, was = last.current, on = going !== null; last.current = t
    lamp.current?.color.set(on ? Math.sin(clock.elapsedTime * 16) > 0 ? '#ffb02e' : '#5a3a08' : '#1d6b45'); if (box.current) box.current.visible = on; if (!on) { drops.current.forEach(d => { if (d) d.visible = false }); if (roller.current) roller.current.position.set(0.3, 1.24, -0.04); if (arm.current) arm.current.position.y = 1.27; return }
    const b = box.current, slide = soft(k01(t, 0, 0.55)), on2 = soft(k01(t, 2.1, 2.5)), out = soft(k01(t, 4.05, 4.5)); if (b) { b.position.set(MathUtils.lerp(-0.72, -0.14, slide) + on2 * 0.3 + out * 0.14, 0.865 - out * 0.3, -0.04); b.scale.setScalar(1 - out * 0.15) }
    // Open at the top until everything is in
    flaps.current.forEach((f, i) => { if (f) { const shut = soft(k01(t, 1.65 + (i > 1 ? 0.18 : 0), 1.95 + (i > 1 ? 0.18 : 0))), open = -0.7; const a = MathUtils.lerp(open, Math.PI / 2, shut); if (i < 2) f.rotation.z = (i ? -1 : 1) * a * -1; else f.rotation.x = (i === 2 ? 1 : -1) * a } })
    drops.current.forEach((d, i) => { if (!d) return; const k = k01(t, 0.65 + i * 0.3, 0.92 + i * 0.3); d.visible = k > 0 && k < 1; d.position.set(-0.14, MathUtils.lerp(1.19, 0.9, k * k), -0.04); d.scale.set(1 - k * 0.3, 1 + k * 1.3, 1 - k * 0.3) })
    const run = k01(t, 2.55, 3.05), down = soft(k01(t, 2.4, 2.55)) - soft(k01(t, 3.05, 3.25)); if (roller.current) { roller.current.position.set(0.3 - 0.16 + run * 0.3, MathUtils.lerp(1.24, 1.075, down), -0.04); roller.current.rotation.z = -run * 9 } if (tape.current) { tape.current.visible = run > 0; tape.current.scale.x = Math.max(0.01, run); tape.current.position.x = -0.13 + run * 0.13 }
    const stamp = soft(k01(t, 3.35, 3.6)) - soft(k01(t, 3.7, 3.95)); if (arm.current) arm.current.position.y = MathUtils.lerp(1.27, 1.08, stamp); if (tag.current) tag.current.visible = t > 3.6
    // ---- And what all of that sounds like
    const at = beside(stand, 0, 1, 0, at1), hit = (when: number, sound: (near: number) => void) => { if (was < when && t >= when && was >= 0 || when === 0 && was < 0) from(at, sound, 16) }
    hit(0, near => playClampSound(near * 0.7)); for (let i = 0; i < 12; i++) hit(0.05 + i * 0.37, near => playMotorSound(near * 0.35)); for (const when of [0.9, 1.2, 1.5]) hit(when, near => playCellPopSound(near * 0.6)); for (const when of [1.85, 2.03]) hit(when, near => playTickSound(near)); hit(2.56, near => playTapeSound(near)); hit(2.8, near => playTapeSound(near * 0.8)); hit(3.58, near => playKnockSound(near * 0.8)); hit(4.1, near => playClampSound(near))
  })
  const [w, h, d] = [0.27, 0.18, 0.2]
  return <>
    <mesh position={[0, 1.07, 0.262]} raycast={nothing}><planeGeometry args={[1, 0.46]} /><meshStandardMaterial color="#bfe6ea" transparent opacity={0.1} roughness={0.05} metalness={0.3} depthWrite={false} /></mesh>
    <mesh position={[0, 1.312, -0.04]} raycast={nothing}><boxGeometry args={[0.86, 0.016, 0.06]} /><meshBasicMaterial color="#f5fbf6" /></mesh><mesh position={[0.46, 1.525, 0.12]} raycast={nothing}><sphereGeometry args={[0.032, 12, 8]} /><meshBasicMaterial ref={lamp} color="#1d6b45" /></mesh>
    <mesh position={[0, 1.07, -0.237]} raycast={nothing}><planeGeometry args={[1, 0.5]} /><meshStandardMaterial color="#cfdad6" emissive="#9fb4ae" emissiveIntensity={0.55} roughness={0.8} /></mesh>
    <group ref={box} visible={false}>
      {[[0, h / 2, d / 2, w, h, 0.005], [0, h / 2, -d / 2, w, h, 0.005], [w / 2, h / 2, 0, 0.005, h, d], [-w / 2, h / 2, 0, 0.005, h, d], [0, 0.003, 0, w, 0.005, d]].map(([x, y, z, a, b, c], i) => <mesh key={i} position={[x, y, z]} material={card} raycast={nothing}><boxGeometry args={[a, b, c]} /></mesh>)}
      {([[-w / 2, 0], [w / 2, 0], [0, -d / 2], [0, d / 2]] as const).map(([x, z], i) => <group key={i} ref={node => { flaps.current[i] = node }} position={[x, h, z]}><mesh position={[0, 0.045, 0]} material={card} raycast={nothing}><boxGeometry args={i < 2 ? [0.004, 0.09, d] : [w, 0.09, 0.004]} /></mesh></group>)}
      <mesh ref={tape} position={[0, h + 0.008, 0]} visible={false} raycast={nothing}><boxGeometry args={[w, 0.003, 0.045]} /><meshStandardMaterial color="#e2c48a" roughness={0.3} /></mesh>
      <mesh ref={tag} position={[w / 2 - 0.03, h - 0.045, d / 2 + 0.006]} rotation={[0, 0, 0.16]} visible={false} raycast={nothing}><planeGeometry args={[0.05, 0.08]} /><meshStandardMaterial color="#e9dcb8" roughness={0.9} /></mesh>
    </group>
    {[0, 1, 2].map(i => <mesh key={i} ref={node => { drops.current[i] = node }} visible={false} raycast={nothing}><sphereGeometry args={[0.03, 12, 10]} /><meshStandardMaterial color="#54e4f5" emissive="#2cc3d8" emissiveIntensity={1.3} roughness={0.2} /></mesh>)}
    <group ref={roller} position={[0.3, 1.24, -0.04]}><mesh rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.042, 0.042, 0.06, 14]} /><meshStandardMaterial color="#d8b879" roughness={0.35} /></mesh><mesh position={[0.02, 0.02, 0.033]} raycast={nothing}><boxGeometry args={[0.014, 0.014, 0.006]} /><meshStandardMaterial color="#5c4a2c" /></mesh></group>
    <group ref={arm} position={[0.25, 1.27, 0.07]}><mesh position={[0, 0.07, 0]} raycast={nothing}><cylinderGeometry args={[0.014, 0.014, 0.16, 8]} /><meshStandardMaterial color="#8e999f" metalness={0.6} roughness={0.35} /></mesh><mesh raycast={nothing}><boxGeometry args={[0.07, 0.03, 0.05]} /><meshStandardMaterial color="#b3402c" roughness={0.6} /></mesh></group>
  </>
}

// ---- The boxes
/** Which knot the card starts at. The rest of them are down the middle of it. */
const CARD = 2
const spot = { at: new Vector3(), yaw: 0, tip: 0 }
function cardboard(picture: import('three').Texture) { picture.colorSpace = SRGBColorSpace; picture.anisotropy = 8; const plain = picture.clone(); plain.wrapS = plain.wrapT = RepeatWrapping; plain.repeat.set(0.55, 0.58); plain.needsUpdate = true; const side = new MeshStandardMaterial({ map: plain, roughness: 0.94 }), face = new MeshStandardMaterial({ map: picture, roughness: 0.94 }); return { side, face, all: [side, side, side, side, face, side] } }
function Boxes({ all, controllers, small }: { all: Parcel[]; controllers: Group[]; small: boolean }) {
  const picture = useLoader(TextureLoader, PICTURE), card = useMemo(() => cardboard(picture), [picture]), shape = useMemo(() => new BoxGeometry(BOX.w, BOX.h, BOX.d).translate(0, BOX.h / 2, 0), [])
  /** Which hand has which tag, and where a click has got to with one */
  const grip = useRef<Array<{ id: string } | null>>([null, null])
  useEffect(() => () => { shape.dispose(); card.face.dispose(); card.side.map?.dispose(); card.side.dispose() }, [shape, card])
  return <>{all.map(p => <Box key={p.id} p={p} shape={shape} card={card.all} controllers={controllers} grip={grip} k={small ? 0.6 : 1} />)}</>
}
function Box({ p, shape, card, controllers, grip, k }: { p: Parcel; shape: BoxGeometry; card: MeshStandardMaterial[]; controllers: Group[]; grip: RefObject<Array<{ id: string } | null>>; k: number }) {
  const gl = useThree(s => s.gl), node = useRef<Group>(null), tag = useRef<Group>(null), string = useRef<InstancedMesh>(null), words = useRef<Group>(null), line = useMemo(() => new TagLine(0.2 * Math.max(0.75, k)), [k]), sheet = useMemo(() => tagSheet(p.name, p.dna), [p]), mine = p.to === vrMultiplayer.localId
  const x = useRef({ set: false, click: -1, told: 0 }), v = useMemo(() => ({ tied: new Vector3(), hand: new Vector3(), a: new Vector3(), b: new Vector3(), m: new Matrix4(), q: new Quaternion(), tip: new Quaternion(), s: new Vector3(), from: new Vector3() }), [])
  useEffect(() => () => sheet.dispose(), [sheet]); useEffect(() => { const g = grip.current; return () => { g.forEach((h, i) => { if (h?.id === p.id) g[i] = null }) } }, [grip, p])
  const off = (hand: number) => { grip.current[hand] = null; if (parcels.pull(p.id)) { buzz(hand < 0 ? 'both' : hand ? 'right' : 'left', 1, 260); return } const now = performance.now(); if (now < x.current.told) return; x.current.told = now + 2500; playTickSound(0.9); buzz('both', 0.3, 60); toast(`It is for ${p.name}.`, { description: 'It will not come off for anybody else.' }) }
  useFrame(({ camera }, delta) => {
    const g = node.current; if (!g || p.blown) return; const { at, yaw, tip } = flight(p, spot), s = x.current; g.position.copy(at); g.rotation.set(0, yaw, 0); v.q.setFromAxisAngle(v.a.set(1, 0, 0), tip); g.quaternion.multiply(v.q)
    // Turning over about its middle, not about the edge of the floor
    g.position.add(v.a.set(0, BOX.h * k / 2, 0)).sub(v.b.set(0, BOX.h * k / 2, 0).applyQuaternion(g.quaternion))
    v.tied.set(BOX.w * k / 2 + 0.004, BOX.h * k * 0.94, BOX.d * k * 0.18).applyQuaternion(g.quaternion).add(g.position); if (!s.set) { s.set = true; line.put(v.tied) }
    let pulled: Vector3 | null = null, hand = -1
    if (gl.xr.isPresenting) for (let i = 0; i < controllers.length; i++) { const c = controllers[i], source = c.userData.inputSource as XRInputSource | undefined, shut = c.visible && Math.max(source?.gamepad?.buttons[1]?.value ?? 0, source?.gamepad?.buttons[0]?.value ?? 0) > 0.5; c.getWorldPosition(v.hand)
      if (!shut) { if (grip.current[i]?.id === p.id) grip.current[i] = null; continue }
      if (!grip.current[i] && p.age > 0.9 && Math.min(v.hand.distanceTo(line.end), v.hand.distanceTo(line.knots[3])) < 0.15) { grip.current[i] = { id: p.id }; buzz(i ? 'right' : 'left', 0.4, 40) } if (grip.current[i]?.id === p.id) { pulled = v.hand; hand = i; break } }
    if (s.click >= 0) { s.click += delta; camera.getWorldPosition(v.hand); v.from.copy(line.end); pulled = v.a.copy(v.tied).addScaledVector(v.b.copy(v.hand).sub(v.tied).normalize(), line.length + COMES_OFF * 1.3 * Math.min(1, s.click / 0.3)); if (s.click < 0.3) pulled = v.from.lerp(pulled, Math.min(1, s.click / 0.3) ** 2) }
    const hard = line.step(delta, v.tied, p.lands.y, pulled, tip ? undefined : { at: v.s.copy(g.position).setY(g.position.y + BOX.h * k), side: v.from.set(Math.cos(yaw), 0, -Math.sin(yaw)), r: BOX.w * k / 2 + 0.01 })
    if (pulled && hard > 0) { g.rotateZ(-Math.min(0.14, hard * 1.6)); if (hard > COMES_OFF || s.click > 0.34) { s.click = -1; off(hand); if (p.blown) return } }
    if (string.current) { const many = CARD; for (let i = 0; i < many; i++) { v.a.copy(line.knots[i]); v.b.copy(line.knots[i + 1]).sub(v.a); const long = v.b.length(); v.q.setFromUnitVectors(UP, v.b.divideScalar(long || 1)); string.current.setMatrixAt(i, v.m.compose(v.a.addScaledVector(v.b, long / 2), v.q, v.s.set(1, long, 1))) } string.current.instanceMatrix.needsUpdate = true }
    if (tag.current) { const top = line.knots[CARD], end = line.end; tag.current.position.copy(top); v.b.copy(top).sub(end).normalize(); v.q.setFromUnitVectors(UP, v.b); const turn = yaw + Math.PI / 2; tag.current.quaternion.copy(v.q).multiply(v.tip.setFromAxisAngle(UP, turn)) }
    if (words.current) { const near = camera.getWorldPosition(v.a).distanceTo(at); words.current.visible = near < 7 && p.age > 1.3; words.current.position.copy(at).setY(at.y + (BOX.h + 0.14) * k + Math.sin(p.age * 2) * 0.008); words.current.rotation.y = Math.atan2(v.a.x - at.x, v.a.z - at.z) }
  })
  const click = (e: { distance: number; stopPropagation: () => void }) => { if (e.distance > 3.4 || p.age < 0.9 || x.current.click >= 0) return; e.stopPropagation(); x.current.click = 0; playCanvasSound(0.5) }
  return <>
    <group ref={node} name="dna-box"><group scale={k}><mesh geometry={shape} material={card} castShadow receiveShadow raycast={nothing} /><mesh position={[0, BOX.h + 0.001, 0]} raycast={nothing}><boxGeometry args={[0.05, 0.003, BOX.d + 0.004]} /><meshStandardMaterial color="#dcbf86" roughness={0.3} /></mesh>{[-1, 1].map(s => <mesh key={s} position={[0, BOX.h - 0.03, s * (BOX.d / 2 + 0.001)]} raycast={nothing}><boxGeometry args={[0.05, 0.06, 0.002]} /><meshStandardMaterial color="#dcbf86" roughness={0.3} /></mesh>)}</group>
      <mesh visible={false} position={[0.04, 0.14, 0]} onPointerDown={click}><boxGeometry args={[0.55, 0.42, 0.45]} /></mesh></group>
    <instancedMesh ref={string} args={[undefined, undefined, CARD]} frustumCulled={false} raycast={nothing}><cylinderGeometry args={[0.0032, 0.0032, 1, 5]} /><meshStandardMaterial color="#d9cfae" roughness={1} /></instancedMesh>
    <group ref={tag}><mesh position={[0, -0.06, 0]} raycast={nothing} castShadow><planeGeometry args={[0.08, 0.125]} /><meshStandardMaterial map={sheet} alphaTest={0.5} side={DoubleSide} roughness={0.9} /></mesh></group>
    <group ref={words} visible={false}><Text raycast={nothing} position={[0, 0.035, 0]} fontSize={0.06 * Math.max(0.7, k)} color={mine ? '#f0b92c' : '#e4e0d0'} outlineWidth={0.004} outlineColor="#14100a" anchorX="center" anchorY="middle">{mine ? 'PULL THE TAG' : `FOR ${p.name}`}</Text></group>
  </>
}

// ---- And what is left of them
interface Bit { at: Vector3; going: Vector3; turn: Quaternion; spin: Vector3; age: number; life: number; size: number; /** Who it is off to, if it is not rubbish */ to?: string; lag: number; floor: number }
const scraps: Bit[] = [], beads: Bit[] = [], SCRAPS = 90, BEADS = 60
function bang(p: Parcel) {
  const at = flight(p, spot).at.clone(); at.y += BOX.h / 2; const any = (n: number) => (Math.random() - 0.5) * 2 * n
  from(at, near => { playMiniBurstSound(near); playTearSound(near * 0.9); playSnapSound(near * 0.7) }, 40); if (p.to === vrMultiplayer.localId) jolt(0.45)
  sparks(at, UP, 26, 4.2); smoke(at, UP, { many: 12, size: 0.16, grows: 0.7, life: 1.3, colour: [0.62, 0.5, 0.36], alpha: 0.42, wide: 0.16 })
  for (let i = 0; i < 20 && scraps.length < SCRAPS; i++) scraps.push({ at: at.clone(), going: new Vector3(any(2.6), 1.6 + Math.random() * 3, any(2.6)), turn: new Quaternion().setFromAxisAngle(new Vector3(any(1), any(1), any(1)).normalize(), Math.random() * 6), spin: new Vector3(any(14), any(14), any(14)), age: 0, life: 2.6 + Math.random() * 1.6, size: 0.5 + Math.random() * 0.9, lag: 0, floor: p.lands.y })
  const many = Math.min(18, 6 + Math.round(Math.log10(Math.max(1, p.dna)) * 4)); for (let i = 0; i < many && beads.length < BEADS; i++) beads.push({ at: at.clone(), going: new Vector3(any(1.3), 1.5 + Math.random() * 1.6, any(1.3)), turn: new Quaternion(), spin: new Vector3(), age: 0, life: 1.5, size: 0.7 + Math.random() * 0.6, to: p.to, lag: 0.3 + i * 0.03, floor: p.lands.y })
}
/** Bits of cardboard, which come down, and bits of DNA, which do not: they know whose they are */
function Bits({ map }: { map: GameMap }) {
  const paper = useRef<InstancedMesh>(null), dna = useRef<InstancedMesh>(null), one = useMemo(() => new Object3D(), []), v = useMemo(() => ({ to: new Vector3(), q: new Quaternion(), a: new Vector3() }), [])
  useEffect(() => { scraps.length = beads.length = 0; const c = new Color(); for (let i = 0; i < SCRAPS; i++) paper.current?.setColorAt(i, c.set(['#c19a66', '#a98351', '#d0ab78'][i % 3])) }, [map])
  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.05), step = (all: Bit[]) => { let n = 0; for (const b of all) if ((b.age += dt) < b.life) all[n++] = b; all.length = n }
    step(scraps); step(beads); const a = paper.current, d = dna.current; if (!a || !d) return; a.visible = scraps.length > 0; d.visible = beads.length > 0
    for (const [i, b] of scraps.entries()) { b.going.y -= 7.5 * dt; b.going.multiplyScalar(Math.exp(-1.3 * dt)); b.at.addScaledVector(b.going, dt); if (b.at.y < b.floor + 0.01) { b.at.y = b.floor + 0.01; b.going.set(0, 0, 0); b.spin.set(0, 0, 0); b.turn.slerp(v.q.setFromAxisAngle(v.a.set(1, 0, 0), Math.PI / 2), 0.3) } else if (b.spin.lengthSq()) b.turn.multiply(v.q.setFromAxisAngle(v.a.copy(b.spin).normalize(), b.spin.length() * dt)); one.position.copy(b.at); one.quaternion.copy(b.turn); one.scale.setScalar(b.size * Math.min(1, (b.life - b.age) * 3)); one.updateMatrix(); a.setMatrixAt(i, one.matrix) }
    for (const [i, b] of beads.entries()) { if (b.age > b.lag) { const who = b.to === vrMultiplayer.localId ? camera.getWorldPosition(v.to) : headOf(b.to!, map, v.to); if (who) { who.y -= 0.28; const k = Math.min(1, (b.age - b.lag) * 2.4); v.a.copy(who).sub(b.at); if (v.a.length() < 0.12) b.age = b.life; b.going.lerp(v.a.multiplyScalar(7), k * 0.35) } } else b.going.multiplyScalar(Math.exp(-2.4 * dt)); b.at.addScaledVector(b.going, dt); one.position.copy(b.at); one.quaternion.setFromUnitVectors(OUT, v.a.copy(b.going).normalize()); one.scale.set(b.size, b.size, b.size * (1 + Math.min(3, b.going.length() * 0.5))).multiplyScalar(Math.min(1, (b.life - b.age) * 6)); one.updateMatrix(); d.setMatrixAt(i, one.matrix) }
    a.count = scraps.length; d.count = beads.length; a.instanceMatrix.needsUpdate = d.instanceMatrix.needsUpdate = true
  })
  return <><instancedMesh ref={paper} args={[undefined, undefined, SCRAPS]} frustumCulled={false} visible={false} raycast={nothing}><boxGeometry args={[0.1, 0.075, 0.004]} /><meshStandardMaterial roughness={0.95} /></instancedMesh><instancedMesh ref={dna} args={[undefined, undefined, BEADS]} frustumCulled={false} visible={false} raycast={nothing}><sphereGeometry args={[0.018, 8, 6]} /><meshBasicMaterial color="#7cf1ff" toneMapped={false} /></instancedMesh></>
}
