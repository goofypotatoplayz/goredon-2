import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, Object3D, SRGBColorSpace, TextureLoader, Vector3 } from 'three'
import type { Group, InstancedMesh, Mesh, MeshBasicMaterial, Texture } from 'three'
import { dnaText } from '@/lib/owner'
import { BEAST_IDS, BEASTS, beastOpen, type Beast } from '@/lib/beasts'
import { BOOMBOX, BUS, deckOf, HORN, MIRROR, MONSTER_BOARD, nearBus, onPad, PAD, TRY_PANEL } from '@/lib/bus'
import { busRoof, HORN_CARRIES, MUSIC_CARRIES } from '@/lib/busPlay'
import { playBoomboxButton, playBusHorn, playChainTug, playMirrorSound } from '@/lib/busSounds'
import { COSMETIC_NAMES, COSMETIC_PRICES, type Owned, type Worn } from '@/lib/cosmetics'
import type { FaceFrames } from '@/lib/facePaint'
import { hushMusic } from '@/lib/gameMusic'
import { fades, from } from '@/lib/gameSounds'
import { buzz, handOf } from '@/lib/haptics'
import { costTo, type Rank } from '@/lib/levels'
import { vrMultiplayer } from '@/lib/multiplayer'
import type { Play } from '@/lib/playNews'
import { Radios, tuneOf } from '@/lib/radio'
import { dressed, onRail, RAILS_OF, TRY_SECONDS, tryOn, type RailOf, type Tried } from '@/lib/tryOn'
import { Baked, Near } from './Baked'
import { Haze, NeonText } from './BusNeon'
import { Text } from './GameText'
import { portraitOf } from './MonsterPicker'
import { MiniAvatar } from './RobotAvatar'
import { Indoors, MonsterFigure, useBeast } from './TheMonster'
import { BoardButton, TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'

const nothing = () => {}, INK = '#0a0a0a', YELLOW = '#ffe14d', CREAM = '#fff3d6', DARK = '#12151b'
interface Hands { controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>>; player: RefObject<Vector3> }
export interface UpstairsProps extends Hands {
  them: { active: boolean; rank: Rank; beast: Beast; onBeast: (id: Beast) => void; onLevel: (many: number) => void; owned: Owned; color: string; speaking: number; paint: FaceFrames | null; /** What they have really got on */ worn: Worn }
}
/** Which floor of the bus they are on, or -1 for not on it at all */
function useDeck() {
  const camera = useThree(s => s.camera), at = useMemo(() => new Vector3(), [])
  return useMemo(() => ({ at, now: () => { camera.getWorldPosition(at); return nearBus(at.x, at.z, 0.3) ? deckOf(at.y) : -1 } }), [at, camera])
}

/** The top deck: sofas, the Monsters, a keypad nobody mentions (components/ModCodeStand.tsx) and a mirror that lies for fifteen seconds. */
export function Upstairs({ controllers, fingerVisuals, them }: UpstairsProps) {
  const touchables = useMemo(() => new Set<Touchable>(), []), small = useRef<Group>(null), deck = useDeck()
  useFingertips(controllers, fingerVisuals, touchables)
  useFrame(() => { if (small.current) small.current.visible = deck.now() === 1 })
  return <TouchContext.Provider value={touchables}><group position={[0, BUS.deck, 0]}>
    <Bulbs />
    <pointLight position={[-0.35, 1.8, 2.4]} color="#ffe2c6" intensity={11} distance={8} decay={1.35} />
    <group position={[STAIRS_SIGN.x, 1.9, STAIRS_SIGN.z]} rotation={[0, 0, -0.02]}><mesh position={[0, 0, -0.03]}><boxGeometry args={[1.62, 0.4, 0.05]} /><meshStandardMaterial color="#14161d" roughness={0.6} /></mesh><Haze color="#ffb52e" size={[1.7, 0.7]} position={[0, 0, -0.01]} opacity={0.3} /><NeonText color="#ffb52e" size={0.26}>VIP LOUNGE</NeonText></group>
    <Near x={BUS.x} z={BUS.z} within={12}><MonsterBoard them={them} standing={() => deck.now() === 1} small={small} /><TryOnMirror them={them} deck={deck} /></Near>
  </group></TouchContext.Provider>
}
const STAIRS_SIGN = { x: -0.95, z: BUS.front + 0.14 }
const BULB_INKS = ['#ffcf6e', '#ff7fc4', '#ffcf6e', '#7fe9ff']
function Bulbs() {
  const count = 44, place = (mesh: InstancedMesh | null) => {
    if (!mesh) return
    const bulb = new Object3D()
    for (let i = 0; i < count; i++) { const side = i % 2 ? 1 : -1, t = Math.floor(i / 2) / (count / 2 - 1); bulb.position.set(side * 1.15, 2.1 - Math.abs(Math.sin(t * Math.PI * 5)) * 0.14, -3.9 + t * 9.8); bulb.updateMatrix(); mesh.setMatrixAt(i, bulb.matrix); mesh.setColorAt(i, new Color(BULB_INKS[(i >> 1) % BULB_INKS.length])) }
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  return <instancedMesh ref={place} args={[undefined, undefined, count]} raycast={nothing} frustumCulled={false}><sphereGeometry args={[0.024, 8, 6]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
}

// ---- The Monsters ----------------------------------------------------------------------------------------------
const portraits = new Map<string, Texture | null>()
/** Its picture, or nothing if nobody has got close enough to take one */
function usePortrait(id: Beast) {
  const [picture, setPicture] = useState<Texture | null>(() => portraits.get(id) ?? null)
  useEffect(() => {
    if (portraits.has(id)) { setPicture(portraits.get(id)!); return }
    let on = true
    new TextureLoader().load(portraitOf(id), made => { made.colorSpace = SRGBColorSpace; portraits.set(id, made); if (on) setPicture(made) }, undefined, () => { portraits.set(id, null) })
    return () => { on = false }
  }, [id])
  return picture
}
const CARD = { wide: 0.6, tall: 0.74, across: Math.max(5, Math.ceil(BEAST_IDS.length / 2)) }
function MonsterCard({ id, x, y, on, open, looking, onPress }: { id: Beast; x: number; y: number; on: boolean; open: boolean; looking: boolean; onPress: () => void }) {
  const picture = usePortrait(id)
  return <BoardButton x={x} y={y} width={CARD.wide} height={CARD.tall} color={on ? '#1f7a4a' : looking ? '#6d5a1a' : '#2a1a22'} onPress={onPress}>
    <mesh position={[0, 0.07, 0.013]} raycast={nothing}><planeGeometry args={[0.45, 0.545]} />{picture ? <meshBasicMaterial map={picture} color={open ? '#ffffff' : '#4d4a50'} toneMapped={false} /> : <meshBasicMaterial color="#0c0a0e" />}</mesh>
    {!picture && <Text raycast={nothing} position={[0, 0.07, 0.016]} fontSize={0.3} color="#5a3a48" anchorX="center" anchorY="middle">?</Text>}
    {!open && <><mesh position={[0, 0.07, 0.015]} raycast={nothing}><planeGeometry args={[0.45, 0.12]} /><meshBasicMaterial color={INK} transparent opacity={0.8} /></mesh><Text raycast={nothing} position={[0, 0.068, 0.018]} fontSize={0.082} color={YELLOW} anchorX="center" anchorY="middle">{`LEVEL ${BEASTS[id].level}`}</Text></>}
    <Text raycast={nothing} position={[0, -0.25, 0.016]} fontSize={Math.min(0.068, 0.9 / BEASTS[id].name.length)} color={CREAM} anchorX="center" anchorY="middle">{BEASTS[id].name.toUpperCase()}</Text>
    <Text raycast={nothing} position={[0, -0.325, 0.016]} fontSize={0.045} color={on ? '#b6ffd2' : open ? '#ffd9ea' : '#a08c96'} anchorX="center" anchorY="middle">{on ? 'THIS ONE' : open ? 'PICK' : 'LOCKED'}</Text>
  </BoardButton>
}
/** The Monsters tab off the phone, a good deal bigger. Everybody in lib/beasts.ts turns up here without being asked. */
function MonsterBoard({ them: { rank, beast, onBeast, onLevel }, standing, small }: Pick<UpstairsProps, 'them'> & { standing: () => boolean; small: RefObject<Group | null> }) {
  const [looking, setLooking] = useState<Beast | null>(null), row = CARD.across
  const press = (id: Beast) => { if (!standing()) return; if (beastOpen(id, rank.level)) { setLooking(null); if (id !== beast) onBeast(id) } else setLooking(id) }
  const says = looking && !beastOpen(looking, rank.level) ? `${BEASTS[looking].name} opens at level ${BEASTS[looking].level}. ${costTo(rank.level, BEASTS[looking].level).toLocaleString('en-GB')} DNA from here.` : `When it is your turn, you are ${BEASTS[beast].name}.`
  return <group position={[MONSTER_BOARD.x - 0.02, 0, MONSTER_BOARD.z]} rotation={[0, MONSTER_BOARD.yaw, 0]} scale={Math.min(1, 5 / row)}>
    <group position={[-0.95, 1.95, 0.05]}><Haze color="#ff3f5e" size={[1.9, 0.7]} position={[0, 0, -0.01]} opacity={0.4} /><NeonText color="#ff3f5e" size={0.27}>MONSTERS</NeonText></group>
    <Text raycast={nothing} position={[0.05, 1.99, 0.04]} fontSize={0.12} color={YELLOW} anchorX="left" anchorY="middle">{`LEVEL ${rank.level}`}</Text>
    <Text raycast={nothing} position={[1.58, 1.99, 0.04]} fontSize={0.075} color={CREAM} anchorX="right" anchorY="middle">{rank.price ? `${dnaText(rank.coins)} DNA` : 'AS FAR AS IT GOES'}</Text>
    <Text raycast={nothing} position={[0.05, 1.885, 0.04]} fontSize={0.052} color={CREAM} anchorX="left" anchorY="middle">{says}</Text>
    <group ref={small}>
      {BEAST_IDS.map((id, i) => <MonsterCard key={id} id={id} x={(i % row - (row - 1) / 2) * 0.64} y={1.43 - Math.floor(i / row) * 0.78} on={id === beast} open={beastOpen(id, rank.level)} looking={id === looking} onPress={() => press(id)} />)}
      {!!rank.price && [{ many: 1, price: rank.price }, { many: rank.many, price: rank.manyPrice }].map(({ many, price }, i) => { const can = rank.coins >= price && (!i || many > 1); return <BoardButton key={i} x={i ? 0.8 : -0.8} y={0.15} width={1.5} height={0.17} fontSize={0.078} label={`+${many} LEVEL${many > 1 ? 'S' : ''}   ${price.toLocaleString('en-GB')} DNA`} color={can ? '#ffcf3f' : '#33262c'} textColor={can ? INK : '#a08c96'} onPress={() => { if (can && standing()) onLevel(many) }} /> })}
    </group>
  </group>
}

// ---- The mirror ----------------------------------------------------------------------------------------------------
/** Flat as a photograph, stood just behind the glass, and doing what they do the other way round */
function Reflection({ them, what, deck }: { them: UpstairsProps['them']; what: Tried | null; deck: ReturnType<typeof useDeck> }) {
  const root = useRef<Group>(null), turn = useRef<Group>(null), look = useMemo(() => new Vector3(), []), worn = dressed(them.worn, what)
  useFrame(({ camera }) => {
    if (!root.current || !turn.current) return
    root.current.visible = deck.now() === 1; camera.getWorldDirection(look)
    root.current.position.x = Math.max(-0.22, Math.min(0.22, (BUS.x + MIRROR.x - deck.at.x) * 0.5)); if (Math.hypot(look.x, look.z) > 0.05) turn.current.rotation.y = Math.atan2(-look.x, look.z)
  })
  return <group ref={root} position={[0, 0.17, 0]} scale={[1, 1, 0.2]}><group ref={turn}>
    {what?.kind === 'beast' ? <Beastly beast={what.id} /> : <group scale={0.53}><MiniAvatar color={them.color} speaking={them.speaking} equipped={worn.hat} outfit={worn.clothes} plushie={worn.plushie} gear={worn.gear} paint={them.paint} /></group>}
  </group></group>
}
function Beastly({ beast }: { beast: Beast }) {
  const here = useBeast(beast)
  return here ? <group position={[0, 0.68, 0]} scale={beast === 'subject09' ? 0.34 : beast === 'gantry' || beast === 'guard' ? 0.42 : 0.5}><Indoors.Provider value><MonsterFigure beast={beast} /></Indoors.Provider></group> : null
}
const priceOf = (it: Tried) => it.kind === 'worn' ? `${COSMETIC_PRICES[it.id].toLocaleString('en-GB')} DNA` : `LEVEL ${BEASTS[it.id].level}`
const nameOf = (it: Tried) => it.kind === 'worn' ? COSMETIC_NAMES[it.id] : BEASTS[it.id].name

/** Stand on the pad, pick something you cannot afford, and there you are in it. Fifteen seconds, or until you step off, and it is as if it never happened. */
function TryOnMirror({ them, deck }: { them: UpstairsProps['them']; deck: ReturnType<typeof useDeck> }) {
  const { what, over } = useSyncExternalStore(tryOn.subscribe, tryOn.get, tryOn.get), [rail, setRail] = useState<RailOf>('HATS'), [at, setAt] = useState(0), [stood, setStood] = useState(false), [left, setLeft] = useState(0)
  const all = useMemo(() => onRail(rail, them.owned, them.rank.level), [rail, them.owned, them.rank.level]), it = all[Math.min(at, all.length - 1)], bulbs = useRef<Array<MeshBasicMaterial | null>>([]), glass = useRef<MeshBasicMaterial>(null), flash = useRef(0), was = useRef({ stood: false, left: 0 })
  useEffect(() => () => { tryOn.stop() }, [])
  useFrame((_, dt) => {
    const now = performance.now(), here = them.active && deck.now() === 1 && onPad(deck.at.x, deck.at.y, deck.at.z), gone = tryOn.step(now, here)
    if (gone) { flash.current = 1; playMirrorSound(false); buzz('both', 0.3, 90) }
    const secs = Math.ceil(tryOn.left(now)); if (here !== was.current.stood) { was.current.stood = here; setStood(here) } if (secs !== was.current.left) { was.current.left = secs; setLeft(secs) }
    bulbs.current.forEach((b, i) => { b?.color.set(tryOn.get().what ? i < secs ? secs <= 5 ? '#ff5a4a' : '#ffe14d' : '#3a3326' : here ? '#7dffb0' : '#5c7f8a') })
    flash.current = Math.max(0, flash.current - dt * 2.6); if (glass.current) glass.current.opacity = 0.07 + flash.current * 0.85
  })
  const wear = (next: Tried) => { flash.current = 1; playMirrorSound(true); buzz('both', 0.4, 80); tryOn.start(next, performance.now()) }
  const go = (by: number) => { if (!was.current.stood) return; const next = (Math.min(at, all.length - 1) + by + all.length) % all.length; setAt(next); if (what) wear(all[next]) }
  const turnTo = (next: RailOf) => { if (!was.current.stood) return; setRail(next); setAt(0) }
  return <group>
    <group position={[MIRROR.x, 0, MIRROR.z]} rotation={[0, Math.PI, 0]}>
      <mesh position={[0, MIRROR.height / 2 + 0.1, -0.12]} raycast={nothing}><boxGeometry args={[MIRROR.width, MIRROR.height, 0.03]} /><meshBasicMaterial color="#39454d" /></mesh>
      <Frame />
      <Reflection them={them} what={what} deck={deck} />
      <mesh position={[0, MIRROR.height / 2 + 0.1, 0.15]} raycast={nothing}><planeGeometry args={[MIRROR.width, MIRROR.height]} /><meshBasicMaterial ref={glass} color="#dff6ff" transparent opacity={0.07} depthWrite={false} /></mesh>
      <group position={[0, MIRROR.height + 0.2, 0.17]}><mesh raycast={nothing}><boxGeometry args={[1.32, 0.17, 0.03]} /><meshBasicMaterial color={what ? YELLOW : DARK} toneMapped={false} /></mesh><Text raycast={nothing} position={[0, 0, 0.02]} fontSize={0.085} color={what ? INK : CREAM} anchorX="center" anchorY="middle">{what ? `${left} SECOND${left === 1 ? '' : 'S'}` : over === 'time' ? 'TIME. GIVE IT BACK' : 'TRY IT ON'}</Text></group>
    </group>
    <group position={[PAD.x, 0.022, PAD.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><ringGeometry args={[PAD.r - 0.13, PAD.r - 0.1, 48]} /><meshBasicMaterial color={stood ? '#7dffb0' : '#9fe9ff'} toneMapped={false} /></mesh>
      {Array.from({ length: TRY_SECONDS }, (_, i) => { const a = Math.PI - i / TRY_SECONDS * Math.PI * 2; return <mesh key={i} position={[Math.sin(a) * (PAD.r - 0.05), 0.004, -Math.cos(a) * (PAD.r - 0.05)]} raycast={nothing}><sphereGeometry args={[0.022, 10, 6]} /><meshBasicMaterial ref={m => { bulbs.current[i] = m }} toneMapped={false} /></mesh> })}
      <group rotation={[-Math.PI / 2, 0, Math.PI]}><Text raycast={nothing} position={[0, 0.12, 0.003]} fontSize={0.13} color={CREAM} anchorX="center" anchorY="middle">STAND</Text><Text raycast={nothing} position={[0, -0.05, 0.003]} fontSize={0.13} color={CREAM} anchorX="center" anchorY="middle">HERE</Text><Text raycast={nothing} position={[0, -0.21, 0.003]} fontSize={0.06} color={YELLOW} anchorX="center" anchorY="middle">15 SECONDS. FREE.</Text></group>
    </group>
    {/* What there is to try, on a stand beside it that can be reached without getting off */}
    <group position={[TRY_PANEL.x, 0, TRY_PANEL.z]} rotation={[0, TRY_PANEL.yaw, 0]}>
      <mesh position={[0, 0.36, -0.05]} castShadow><cylinderGeometry args={[0.035, 0.05, 0.72, 14]} /><meshStandardMaterial color="#2a2d31" metalness={0.6} roughness={0.4} /></mesh><mesh position={[0, 0.02, -0.05]}><cylinderGeometry args={[0.17, 0.2, 0.04, 24]} /><meshStandardMaterial color="#2a2d31" metalness={0.6} roughness={0.4} /></mesh>
      <group position={[0, 0.86, 0]} rotation={[-0.5, 0, 0]}>
        <mesh castShadow><boxGeometry args={[TRY_PANEL.width, 0.6, 0.04]} /><meshStandardMaterial color={DARK} roughness={0.5} metalness={0.3} /></mesh>
        <mesh position={[0, 0, -0.004]}><boxGeometry args={[TRY_PANEL.width + 0.04, 0.64, 0.03]} /><meshStandardMaterial color="#c79a45" roughness={0.35} metalness={0.7} /></mesh>
        {RAILS_OF.map((name, i) => <BoardButton key={name} x={(i - 1.5) * 0.242} y={0.235} width={0.23} height={0.09} fontSize={0.042} label={name} color={name === rail ? '#ffcf3f' : '#26303a'} textColor={name === rail ? INK : CREAM} onPress={() => turnTo(name)} />)}
        <Text raycast={nothing} position={[0, 0.125, 0.026]} fontSize={Math.min(0.062, 1.5 / nameOf(it).length)} color="#ffffff" anchorX="center" anchorY="middle">{nameOf(it).toUpperCase()}</Text>
        <mesh position={[0, 0.02, 0.023]} raycast={nothing}><planeGeometry args={[0.6, 0.12]} /><meshBasicMaterial color={YELLOW} toneMapped={false} /></mesh>
        <Text raycast={nothing} position={[0, 0.018, 0.026]} fontSize={0.1} color={INK} anchorX="center" anchorY="middle">{priceOf(it)}</Text>
        <BoardButton x={-0.395} y={0.02} width={0.17} height={0.15} fontSize={0.1} label="<" color="#26303a" textColor={CREAM} onPress={() => go(-1)} />
        <BoardButton x={0.395} y={0.02} width={0.17} height={0.15} fontSize={0.1} label=">" color="#26303a" textColor={CREAM} onPress={() => go(1)} />
        <BoardButton y={-0.175} width={0.9} height={0.16} fontSize={0.078} label={!stood ? 'GET ON THE PAD' : what ? 'TAKE IT OFF' : `TRY IT ON   ${TRY_SECONDS}s`} color={!stood ? '#26303a' : what ? '#7a1f3d' : '#2fd07c'} textColor={!stood ? '#8aa0a8' : what ? '#ffffff' : '#04210f'} onPress={() => { if (!was.current.stood) return; if (what) { tryOn.stop(); flash.current = 1; playMirrorSound(false) } else wear(it) }} />
      </group>
    </group>
  </group>
}
/** Bulbs all the way round, like somebody famous */
function Frame() {
  const w = MIRROR.width / 2, h = MIRROR.height, gold = <meshStandardMaterial color="#c79a45" metalness={0.75} roughness={0.32} />
  return <group position={[0, 0.1, 0]}><Baked>
    {[-1, 1].map(s => <group key={s}><mesh position={[s * (w + 0.035), h / 2, 0.02]} castShadow><boxGeometry args={[0.09, h + 0.16, 0.3]} />{gold}</mesh><mesh position={[0, s < 0 ? -0.035 : h + 0.035, 0.02]}><boxGeometry args={[w * 2, 0.09, 0.3]} />{gold}</mesh>
      {Array.from({ length: 6 }, (_, i) => <mesh key={i} position={[s * (w + 0.035), 0.14 + i * (h - 0.28) / 5, 0.18]} raycast={nothing}><sphereGeometry args={[0.026, 10, 8]} /><meshBasicMaterial color="#fff2cf" toneMapped={false} /></mesh>)}</group>)}
  </Baked></group>
}

// ---- The roof ----------------------------------------------------------------------------------------------------------
/** A boombox and a horn, both of which everybody in the room gets to hear */
export function BusRoofDeck({ controllers, fingerVisuals }: Hands) {
  const touchables = useMemo(() => new Set<Touchable>(), []), deck = useDeck(), on = useSyncExternalStore(busRoof.subscribe, busRoof.playing, busRoof.playing), [radios] = useState(() => new Radios()), ear = useMemo(() => new Vector3(), []), sets = useMemo(() => new Map([['boombox', { at: new Vector3(BUS.x + BOOMBOX.x, BUS.roof + 0.3, BUS.z + BOOMBOX.z), on: 0, loud: 0 }]]), [])
  useFingertips(controllers, fingerVisuals, touchables)
  useEffect(() => {
    const hear = (who: string, play: Play) => {
      if (play.kind === 'boombox') busRoof.tune(play.on)
      else if (play.kind === 'bus-horn') { if (busRoof.horn(performance.now())) blow() }
      // Whoever has been here longest tells them what is on
      else if (play.kind === 'hello' && busRoof.on && vrMultiplayer.eldest('ship', who) === vrMultiplayer.localId) vrMultiplayer.play({ kind: 'boombox', on: busRoof.on })
    }
    vrMultiplayer.onPlay.add(hear); return () => { vrMultiplayer.onPlay.delete(hear); radios.stop(); hushMusic(false); busRoof.reset() }
  }, [radios])
  useFrame(({ camera }) => { const set = sets.get('boombox')!; camera.getWorldPosition(ear); set.on = busRoof.on; set.loud = busRoof.on ? fades(set.at.distanceTo(ear), MUSIC_CARRIES) : 0; radios.update(sets); hushMusic(set.loud > 0.12, 0.15) })
  const press = (what: 'power' | 'skip') => { if (deck.now() !== 2) return; const now = busRoof[what](); playBoomboxButton(!!now); vrMultiplayer.play({ kind: 'boombox', on: now }) }
  const pull = () => { if (deck.now() !== 2 || Math.hypot(deck.at.x - BUS.x - HORN.x, deck.at.z - BUS.z - HORN.z) > 2) return false; playChainTug(0.7); if (!busRoof.horn(performance.now())) return true; blow(); vrMultiplayer.play({ kind: 'bus-horn' }); return true }
  return <TouchContext.Provider value={touchables}><group position={[0, BUS.roof, 0]}><RoofLights /><Near x={BUS.x} z={BUS.z} within={14}><Boombox on={on} press={press} /><Horn controllers={controllers} pull={pull} /></Near></group></TouchContext.Provider>
}
const blow = () => from({ x: BUS.x + HORN.x, y: BUS.roof + 1.2, z: BUS.z + HORN.z - 0.2 }, near => playBusHorn(near), HORN_CARRIES)

/** Along the top rail, for seeing where the edge is */
function RoofLights() {
  const spots = useMemo(() => { const out: Array<[number, number]> = []; for (let z = BUS.front + 0.3; z < BUS.back; z += 0.62) out.push([-BUS.halfWidth + 0.03, z], [BUS.halfWidth - 0.03, z]); for (let x = -1.5; x < 1.8; x += 0.6) out.push([x, BUS.front + 0.03], [x, BUS.back - 0.03]); return out }, [])
  const place = (mesh: InstancedMesh | null) => { if (!mesh) return; const bulb = new Object3D(); spots.forEach(([x, z], i) => { bulb.position.set(x, BUS.rail - BUS.roof - 0.09, z); bulb.updateMatrix(); mesh.setMatrixAt(i, bulb.matrix); mesh.setColorAt(i, new Color(BULB_INKS[i % 7 % BULB_INKS.length])) }); mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true }
  return <><instancedMesh ref={place} args={[undefined, undefined, spots.length]} raycast={nothing} frustumCulled={false}><sphereGeometry args={[0.022, 8, 6]} /><meshBasicMaterial toneMapped={false} /></instancedMesh></>
}
function Boombox({ on, press }: { on: number; press: (what: 'power' | 'skip') => void }) {
  const cones = useRef<Array<Group | null>>([]), bars = useRef<Array<Mesh | null>>([]), reels = useRef<Array<Group | null>>([]), box = useRef<Group>(null)
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime, beat = on ? Math.max(0, Math.sin(t * Math.PI * 3.8)) ** 6 : 0
    cones.current.forEach(c => c?.scale.setScalar(1 + beat * 0.09)); if (box.current) box.current.position.y = beat * 0.006
    bars.current.forEach((b, i) => { if (b) b.scale.y = on ? 0.15 + Math.abs(Math.sin(t * (5 + i * 1.7) + i)) * (0.4 + beat * 0.45) : 0.06 }); reels.current.forEach(r => { if (r && on) r.rotation.z -= dt * 3 })
  })
  const chrome = <meshStandardMaterial color="#cfd6da" metalness={0.8} roughness={0.25} />, black = <meshStandardMaterial color="#1b1c22" roughness={0.45} metalness={0.3} />
  return <group position={[BOOMBOX.x, 0, BOOMBOX.z]} rotation={[0, BOOMBOX.yaw, 0]}>
    {/* It is stood on a milk crate */}
    <mesh position={[0, 0.07, -0.02]} castShadow><boxGeometry args={[0.66, 0.14, 0.32]} /><meshStandardMaterial color="#2f7dc4" roughness={0.7} /></mesh>
    <group ref={box}><Baked><group position={[0, 0.14, 0]}>
      <mesh position={[0, 0.17, 0]} castShadow><boxGeometry args={[0.72, 0.34, 0.17]} />{chrome}</mesh><mesh position={[0, 0.17, 0.005]}><boxGeometry args={[0.7, 0.32, 0.17]} />{black}</mesh>
      {[-1, 1].map((s, i) => <group key={s} position={[s * 0.235, 0.15, 0.092]}>
        <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.108, 0.108, 0.012, 30]} />{chrome}</mesh>
        <group ref={n => { cones.current[i] = n }} userData={{ live: true }}><mesh position={[0, 0, 0.004]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.094, 0.05, 0.012, 30]} /><meshStandardMaterial color="#2b2d35" roughness={0.9} /></mesh><mesh position={[0, 0, 0.012]}><sphereGeometry args={[0.03, 16, 10]} />{chrome}</mesh></group>
      </group>)}
      {/* The tape, going round */}
      <mesh position={[0, 0.115, 0.093]}><boxGeometry args={[0.19, 0.11, 0.008]} /><meshStandardMaterial color="#e9dfc6" roughness={0.7} /></mesh><mesh position={[0, 0.108, 0.0975]}><boxGeometry args={[0.12, 0.04, 0.004]} /><meshStandardMaterial color="#17181c" /></mesh>
      {[-1, 1].map((s, i) => <group key={s} userData={{ live: true }} ref={n => { reels.current[i] = n }} position={[s * 0.036, 0.108, 0.1005]}><mesh><torusGeometry args={[0.012, 0.004, 6, 6]} /><meshStandardMaterial color="#ffffff" /></mesh></group>)}
      <mesh position={[0, 0.225, 0.093]}><boxGeometry args={[0.2, 0.07, 0.008]} /><meshBasicMaterial color="#0a1410" /></mesh>
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} userData={{ live: true }} ref={n => { bars.current[i] = n }} position={[(i - 4) * 0.0205, 0.225, 0.099]} raycast={nothing}><planeGeometry args={[0.014, 0.055]} /><meshBasicMaterial color={['#59ff8c', '#ffe14d', '#ff4fa0'][i % 3]} toneMapped={false} /></mesh>)}
      <mesh position={[0, 0.4, 0]} rotation={[0, 0, Math.PI / 2]}><capsuleGeometry args={[0.013, 0.5, 4, 10]} />{chrome}</mesh>{[-1, 1].map(s => <mesh key={s} position={[s * 0.25, 0.37, 0]}><boxGeometry args={[0.022, 0.07, 0.022]} />{chrome}</mesh>)}
      <mesh position={[0.31, 0.52, -0.05]} rotation={[0.1, 0, -0.42]}><cylinderGeometry args={[0.003, 0.005, 0.44, 6]} />{chrome}</mesh>
      <group position={[-0.17, 0.305, 0.075]} rotation={[-0.35, 0, 0]}><BoardButton x={0} y={0} width={0.3} height={0.07} fontSize={0.038} label={on ? 'STOP' : 'PLAY'} color={on ? '#e0505c' : '#2fd07c'} textColor={INK} onPress={() => press('power')} /><BoardButton x={0.33} y={0} width={0.28} height={0.07} fontSize={0.036} label="NEXT TAPE" color="#ffcf3f" textColor={INK} onPress={() => press('skip')} /></group>
      <Text raycast={nothing} position={[0, 0.02, 0.093]} fontSize={0.026} color={YELLOW} anchorX="center" anchorY="middle">{on ? (tuneOf(on)?.name ?? '').toUpperCase() : 'JERRYSONIC 80'}</Text>
    </group></Baked></group>
  </group>
}

/** Two trumpets on a pole, and a chain with a ring on it. Take hold of the ring and pull, or click it. */
function Horn({ controllers, pull }: { controllers: Group[]; pull: () => boolean }) {
  const chain = useRef<Group>(null), brass = useRef<Group>(null), gl = useThree(s => s.gl), s = useMemo(() => ({ hand: -1, grips: [false, false], from: 0, down: 0, want: 0, blew: false, shake: 0, at: new Vector3(), ring: new Vector3() }), []), REST = 0.66
  useFrame((_, delta) => {
    const c = chain.current; if (!c) return
    const dt = Math.min(delta, 0.05); s.want = Math.max(0, s.want - dt * 3.2)
    if (gl.xr.isPresenting) controllers.forEach((hand, i) => {
      const grip = hand.visible && ((hand.userData.inputSource as XRInputSource | undefined)?.gamepad?.buttons[1]?.value ?? 0) > 0.55, fresh = grip && !s.grips[i]; s.grips[i] = grip
      if (s.hand === i && !grip) { s.hand = -1; s.blew = false; return }
      hand.getWorldPosition(s.at)
      if (fresh && s.hand < 0 && s.at.distanceTo(s.ring.set(0, REST, 0.26).applyMatrix4(c.parent!.matrixWorld)) < 0.2) { s.hand = i; s.from = s.at.y + s.down; s.blew = false; buzz(handOf(hand), 0.5, 50) }
      if (s.hand === i) { s.down = Math.max(0, Math.min(0.2, s.from - s.at.y)); if (s.down > 0.09 && !s.blew) { s.blew = true; if (pull()) { s.shake = 1; buzz(handOf(hand), 1, 500) } } else if (s.down < 0.05) s.blew = false }
    }); else s.hand = -1
    if (s.hand < 0) s.down += (s.want * 0.15 - s.down) * Math.min(1, dt * 14)
    c.position.y = -s.down; s.shake = Math.max(0, s.shake - dt); if (brass.current) brass.current.position.x = s.shake * Math.sin(performance.now() * 0.09) * 0.006
  })
  const metal = <meshStandardMaterial color="#d9a83c" metalness={0.85} roughness={0.22} />, links = 11
  return <group position={[HORN.x, 0, HORN.z]}>
    <mesh position={[0, 0.62, 0]} castShadow><cylinderGeometry args={[0.028, 0.034, 1.24, 14]} /><meshStandardMaterial color="#c3271d" roughness={0.4} metalness={0.4} /></mesh><mesh position={[0, 0.02, 0]}><cylinderGeometry args={[0.11, 0.13, 0.04, 20]} /><meshStandardMaterial color="#23272a" metalness={0.6} roughness={0.4} /></mesh>
    <mesh position={[0, 1.22, 0.13]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.014, 0.014, 0.28, 10]} /><meshStandardMaterial color="#23272a" metalness={0.6} roughness={0.4} /></mesh>
    <group ref={brass} position={[0, 1.26, -0.02]}>{[-1, 1].map((x, i) => <group key={x} position={[x * 0.075, i * 0.012, 0]} rotation={[-Math.PI / 2, 0, x * 0.06]}><mesh castShadow><cylinderGeometry args={[0.022, 0.026, 0.34 - i * 0.07, 14]} />{metal}</mesh><mesh position={[0, 0.235 - i * 0.035, 0]} castShadow><cylinderGeometry args={[0.088 - i * 0.012, 0.024, 0.15, 24, 1, true]} /><meshStandardMaterial color="#d9a83c" metalness={0.85} roughness={0.22} side={2} /></mesh><mesh position={[0, -0.17 + i * 0.035, 0]}><sphereGeometry args={[0.032, 14, 10]} />{metal}</mesh></group>)}</group>
    <group ref={chain}><Baked>
      {Array.from({ length: links }, (_, i) => <mesh key={i} position={[0, 1.2 - i * 0.043, 0.26]} rotation={[0, i % 2 * Math.PI / 2, 0]} scale={[0.7, 1.25, 1]} raycast={nothing}><torusGeometry args={[0.017, 0.0045, 6, 12]} /><meshStandardMaterial color="#cfd6da" metalness={0.85} roughness={0.25} /></mesh>)}
      <mesh position={[0, REST + 0.01, 0.26]}><torusGeometry args={[0.062, 0.014, 10, 26]} /><meshStandardMaterial color="#c3271d" roughness={0.4} emissive="#c3271d" emissiveIntensity={0.25} /></mesh>
      {/* Bigger than it looks, for a mouse */}
      <mesh position={[0, REST + 0.08, 0.26]} visible={false} onPointerDown={e => { e.stopPropagation(); s.want = 1; if (pull()) s.shake = 1 }}><boxGeometry args={[0.24, 0.42, 0.24]} /><meshBasicMaterial /></mesh>
    </Baked></group>
    <Placard>PULL FOR HORN</Placard>
  </group>
}
const Placard = ({ children }: { children: ReactNode }) => <group position={[0, 0.42, 0.05]} rotation={[-0.35, 0, 0]}><mesh raycast={nothing}><boxGeometry args={[0.3, 0.09, 0.01]} /><meshBasicMaterial color={YELLOW} toneMapped={false} /></mesh><Text raycast={nothing} position={[0, 0, 0.008]} fontSize={0.034} color={INK} anchorX="center" anchorY="middle">{children as string}</Text></group>
