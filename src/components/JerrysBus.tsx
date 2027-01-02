import { dnaText } from '@/lib/owner'
import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Text } from './GameText'
import { Color, DoubleSide, MathUtils, Object3D, Vector3 } from 'three'
import type { Group, InstancedMesh, Mesh, MeshStandardMaterial, PointLight } from 'three'
import { BUS, deckOf, JERRY, jerrysLook, nearBus, RACK, RACK_WIDTH, SIGN, STALLS, type Stall } from '@/lib/bus'
import { buildBus, grimeTexture } from '@/lib/busModel'
import { COSMETIC_NAMES, COSMETIC_PRICES, isClothes, isGear, isWorn, type Cosmetic, type GearId, type Outfit, type Owned, type ShopAction, type SoldId } from '@/lib/cosmetics'
import { vrMultiplayer } from '@/lib/multiplayer'
import { Baked, Near } from './Baked'
import { BusRoofDeck, Upstairs, type UpstairsProps } from './BusUpstairs'
import { CrackedHalo, GuardHelm } from './BusWear'
import { GearShow } from './Gear'
import { Haze, NeonText, Tube, type Point } from './BusNeon'
import { HeadCosmetic, MiniAvatar } from './RobotAvatar'
import { BoardButton, TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'
import { BodyCosmetic } from './Wardrobe'
import { CardboardSign } from './StreetWear'

const PINK = '#ff3fa4', CYAN = '#2fe6ff', AMBER = '#ffb52e', LIME = '#a6ff4d'

interface JerrysBusProps {
  controllers: Group[]
  fingerVisuals: RefObject<Array<Array<Group | null>>>
  player: RefObject<Vector3>
  coins: number | null
  owned: Owned
  equipped: Cosmetic
  outfit: Outfit
  plushieEquipped: boolean
  gear: readonly GearId[]
  failedAction: ShopAction | null
  onAction: (action: ShopAction) => void
  /** Everything on the top deck wants to know about, and nothing down here does */
  upstairs: UpstairsProps['them']
}

/** Jerry's shop: a wrecked school bus with half of another one on top. One of everything on show downstairs, and the rest of it up the stairs. */
export function JerrysBus({ controllers, fingerVisuals, player, coins, owned, equipped, outfit, plushieEquipped, gear, failedAction, onAction, upstairs }: JerrysBusProps) {
  const touchables = useMemo(() => new Set<Touchable>(), [])
  useFingertips(controllers, fingerVisuals, touchables)
  const [picked, setPicked] = useState<SoldId | null>(null)
  const labels = useRef<Group>(null), camera = useThree(s => s.camera), eyes = useMemo(() => new Vector3(), [])
  /** Which floor of it they are on. Clicks and fingers go through floors, and customers do not. */
  const deck = () => deckOf(camera.getWorldPosition(eyes).y)
  const worn = { hat: equipped, clothes: outfit, plushie: plushieEquipped, gear }

  // Small print is not worth drawing from the far end of the ship
  const small = useRef(new Map<string, Group | null>())
  useFrame(() => {
    if (!labels.current) return
    const on = labels.current.visible = nearBus(player.current.x, player.current.z, 5) && deck() === 0
    // And what it is called, and the button, only off the racks they are stood at. What it costs can be read from the door.
    if (on) for (const { id, x, z } of STALLS) { const g = small.current.get(id); if (g) g.visible = Math.hypot(eyes.x - BUS.x - x, eyes.z - BUS.z - z) < 2.2 }
  })

  const press = (id: SoldId) => {
    // A click can reach a button through the bus wall, so only customers inside count
    if (!nearBus(player.current.x, player.current.z, 0.9) || deck()) return
    setPicked(id)
    onAction(owned[id] ? id : `buy-${id}`)
  }
  const says = failedAction ? 'Can\'t do it for that. Come back with more DNA.'
    : picked && owned[picked] ? isWorn(picked, worn) ? 'There. Now it\'ll see you coming.' : `${COSMETIC_NAMES[picked]}. Sold. No returns, you\'ve seen what\'s out there.`
    : "Jerry. Mind the glass. Try something on."

  return <group name="jerrys-bus" position={[BUS.x, 0, BUS.z]}>
    <Wreck />
    <Neon />
    <Near x={BUS.x} z={BUS.z} within={13}>
      <Smoke />
      <Jerry player={player} line={says} coins={coins} angry={!!failedAction} />
      {STALLS.map(stall => <group key={stall.id} position={[stall.x, BUS.floor + stall.y, stall.z]} rotation={[0, stall.yaw, 0]}><Display stall={stall} /></group>)}
    </Near>
    <TouchContext.Provider value={touchables}>
      <group ref={labels}>
        {STALLS.map(({ id, x, y, z, yaw }) => {
          const mine = owned[id], on = mine && isWorn(id, worn), broke = failedAction === `buy-${id}`
          const name = COSMETIC_NAMES[id].toUpperCase(), wide = RACK_WIDTH - 0.06
          return <group key={id} position={[x, BUS.floor + y, z]} rotation={[0, yaw, 0]}>
            <group position={[0, SIGN.y, SIGN.z]} rotation={[SIGN.tilt[y === RACK.shelves[1] ? 1 : 0], 0, 0]}>
              <group ref={node => { small.current.set(id, node) }}>
              <Text raycast={() => {}} position={[0, 0.148, 0.004]} fontSize={Math.min(0.047, wide * 1.75 / name.length)} maxWidth={wide} color="#ffffff" anchorX="center" anchorY="middle">{name}</Text>
              <BoardButton y={-0.108} width={wide} height={0.115} fontSize={0.066}
                label={on ? 'TAKE OFF' : mine ? 'WEAR' : 'BUY'}
                color={broke ? '#ff2440' : on ? '#12414a' : mine ? '#1f7a4a' : '#ffcf3f'}
                textColor={mine ? '#eafff2' : broke ? '#fff1f1' : '#1b1204'}
                onPress={() => press(id)} />
              </group>
              {/* Black on yellow, as big as it goes, so that nobody has to walk over to find out they cannot afford it */}
              <mesh position={[0, 0.042, 0.003]} raycast={() => {}}><planeGeometry args={[wide, 0.145]} /><meshBasicMaterial color={mine ? '#37d67a' : broke ? '#ff4a5e' : '#ffe14d'} toneMapped={false} /></mesh>
              <Text raycast={() => {}} position={[0, 0.04, 0.006]} fontSize={0.122} letterSpacing={-0.01} strokeColor="#0a0a0a" strokeWidth={0.0022} color="#0a0a0a" anchorX="center" anchorY="middle" material-toneMapped={false}>{mine ? 'YOURS' : `${COSMETIC_PRICES[id].toLocaleString('en-GB')} DNA`}</Text>
            </group>
          </group>
        })}
      </group>
    </TouchContext.Provider>
    <Upstairs controllers={controllers} fingerVisuals={fingerVisuals} player={player} them={upstairs} />
    <BusRoofDeck controllers={controllers} fingerVisuals={fingerVisuals} player={player} />
  </group>
}

function Wreck() {
  const parts = useMemo(buildBus, [])
  const grime = useMemo(grimeTexture, [])
  useEffect(() => () => { grime.dispose(); Object.values(parts).forEach(part => part.dispose()) }, [parts, grime])
  return <group>
    <mesh geometry={parts.painted} castShadow receiveShadow><meshStandardMaterial vertexColors map={grime} roughness={0.72} metalness={0.18} side={DoubleSide} /></mesh>
    <mesh geometry={parts.plain} castShadow receiveShadow><meshStandardMaterial vertexColors roughness={0.7} metalness={0.25} side={DoubleSide} /></mesh>
    <mesh geometry={parts.glass}><meshStandardMaterial vertexColors roughness={0.08} metalness={0.2} transparent opacity={0.34} side={DoubleSide} depthWrite={false} /></mesh>
    <mesh geometry={parts.clear} raycast={() => {}}><meshStandardMaterial vertexColors roughness={0.05} metalness={0.4} transparent opacity={0.09} depthWrite={false} /></mesh>
    <Text raycast={() => {}} position={[-BUS.halfWidth - 0.03, 2.12, 4.9]} rotation={[0, -Math.PI / 2, 0]} fontSize={0.13} letterSpacing={0.3} color="#1b1a18" fillOpacity={0.75} anchorX="center" anchorY="middle">SCHO L  BUS</Text>
    {/* Its stop sign still hangs on by one bolt */}
    <group position={[-BUS.halfWidth - 0.16, 1.02, -3.5]} rotation={[0, -Math.PI / 2, 0]}><group rotation={[0.12, 0, -0.5]}>
      <mesh rotation={[Math.PI / 2, Math.PI / 8, 0]} castShadow><cylinderGeometry args={[0.25, 0.25, 0.03, 8]} /><meshStandardMaterial color="#b3202a" roughness={0.6} /></mesh>
      <Text raycast={() => {}} position={[0, 0, 0.022]} fontSize={0.15} color="#f5efe2" anchorX="center" anchorY="middle">STOP</Text>
    </group></group>
    <Headlights />
  </group>
}

/** One headlight still works, badly. The other is smashed. */
function Headlights() {
  const lamp = useRef<MeshStandardMaterial>(null)
  useFrame(({ clock }) => { const t = clock.elapsedTime; if (lamp.current) lamp.current.emissiveIntensity = Math.sin(t * 31) + Math.sin(t * 7.3) > -0.9 && t % 7 < 6.2 ? 2 : 0.05 })
  return <>{[-0.98, 0.98].map(x => <group key={x} position={[x, 0.68, BUS.nose - 0.03]} rotation={[-Math.PI / 2, 0, 0]}>
    <mesh><cylinderGeometry args={[0.16, 0.14, 0.09, 20]} /><meshStandardMaterial color="#9aa3a6" metalness={0.8} roughness={0.3} /></mesh>
    <mesh position={[0, 0.03, 0]}><sphereGeometry args={[0.13, 18, 10]} />{x < 0 ? <meshStandardMaterial ref={lamp} color="#fff0c4" emissive="#ffdf90" emissiveIntensity={2} /> : <meshStandardMaterial color="#1a1c1d" roughness={0.9} />}</mesh>
  </group>)}</>
}

function Smoke() {
  const puffs = useRef<Array<Mesh | null>>([])
  useFrame(({ clock }) => puffs.current.forEach((puff, i) => {
    if (!puff) return
    const age = (clock.elapsedTime * 0.22 + i / 7) % 1
    puff.position.set(0.15 + Math.sin(i * 2.4 + age * 3) * 0.16 * (1 + age), 1.2 + age * 1.9, BUS.nose + 0.5 + Math.cos(i * 1.7) * 0.12 - age * 0.25)
    puff.scale.setScalar(0.1 + age * 0.34)
    ;(puff.material as MeshStandardMaterial).opacity = 0.2 * Math.sin(Math.min(1, age * 4) * Math.PI / 2) * (1 - age)
  }))
  return <group>{Array.from({ length: 7 }, (_, i) => <mesh key={i} ref={node => { puffs.current[i] = node }} raycast={() => {}}><sphereGeometry args={[1, 12, 9]} /><meshBasicMaterial color="#77736f" transparent opacity={0} depthWrite={false} /></mesh>)}</group>
}

// ---- Neon --------------------------------------------------------------------------------------

/** Neon that has seen better days: it stutters off for a moment every so often. */
function Faulty({ every, children }: { every: number; children: ReactNode }) {
  const group = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime % every
    if (group.current) group.current.visible = t > 0.75 || Math.sin(t * 47) + Math.sin(t * 19) > 0.2
  })
  return <group ref={group} userData={{ live: true }}>{children}</group>
}

function SignBoard({ width, height }: { width: number; height: number }) {
  return <group>
    <mesh castShadow><boxGeometry args={[width, height, 0.07]} /><meshStandardMaterial color="#14161d" roughness={0.6} metalness={0.4} /></mesh>
    {[-1, 1].map(side => <group key={side}>
      <mesh position={[0, side * height / 2, 0]}><boxGeometry args={[width + 0.08, 0.07, 0.12]} /><meshStandardMaterial color="#77502f" roughness={0.75} metalness={0.35} /></mesh>
      <mesh position={[side * width / 2, 0, 0]}><boxGeometry args={[0.07, height + 0.06, 0.12]} /><meshStandardMaterial color="#77502f" roughness={0.75} metalness={0.35} /></mesh>
      <mesh position={[side * width * 0.36, -height / 2 - 0.2, -0.05]} rotation={[0, 0, side * 0.12]}><boxGeometry args={[0.06, 0.5, 0.06]} /><meshStandardMaterial color="#5a6163" metalness={0.6} roughness={0.5} /></mesh>
    </group>)}
  </group>
}

const W = BUS.halfWidth
const HAT: Point[] = [[-0.34, 0, 0], [-0.17, -0.03, 0], [-0.17, 0.3, 0], [-0.08, 0.36, 0], [0, 0.32, 0], [0.08, 0.36, 0], [0.17, 0.3, 0], [0.17, -0.03, 0], [0.34, 0, 0], [0.3, -0.08, 0], [0, -0.12, 0], [-0.3, -0.08, 0]]
const SHIRT: Point[] = [[-0.1, 0.3, 0], [-0.32, 0.18, 0], [-0.24, 0.02, 0], [-0.15, 0.07, 0], [-0.15, -0.28, 0], [0.15, -0.28, 0], [0.15, 0.07, 0], [0.24, 0.02, 0], [0.32, 0.18, 0], [0.1, 0.3, 0], [0, 0.23, 0]]
const DOORWAY: Point[] = [[-W - 0.02, 0.3, 0], [-W - 0.02, 1.4, 0], [-W + 0.02, 2.3, 0], [-W + 0.2, 2.42, 0], [0, 2.44, 0], [W - 0.2, 2.42, 0], [W - 0.02, 2.3, 0], [W + 0.02, 1.4, 0], [W + 0.02, 0.3, 0]]
const EAVES: Point[][] = [-1, 1].map(side => [[side * (W - 0.12), 2.37, -4.05], [side * (W - 0.12), 2.36, 0], [side * (W - 0.12), 2.37, 5.7]])
const SKIRT: Point[] = [[-W - 0.05, 0.1, -4.1], [-W - 0.05, 0.08, 0], [-W - 0.05, 0.1, 5.6]]
const ARROW: Point[] = [[0, 0.32, 0], [0, -0.2, 0], [-0.18, -0.02, 0], [0, -0.26, 0], [0.18, -0.02, 0]]
const BULBS = ['#ff5fb8', '#ffd45e', '#5ff0ff', '#a6ff4d']

function Neon() {
  const glow = useRef<PointLight>(null)
  useFrame(({ clock }) => { if (glow.current) glow.current.intensity = 21 + Math.sin(clock.elapsedTime * 2.3) * 1.4 })
  return <group><Baked>
    {/* Between the decks, facing the hall */}
    <group position={[-W - 0.13, 2.62, 0.7]} rotation={[0, -Math.PI / 2, 0]}><group rotation={[-0.03, 0, 0.018]}>
      <SignBoard width={6.1} height={0.86} />
      <Haze color={PINK} size={[7, 2]} position={[0, 0, 0.05]} opacity={0.3} />
      <NeonText color={PINK} size={0.53} position={[0, 0, 0.06]}>Jerry&apos;s hats and clothes</NeonText>
    </group></group>
    {/* Over the way in */}
    <group position={[0, 2.9, BUS.back + 0.09]} rotation={[0.03, 0, -0.03]} scale={0.8}>
      <SignBoard width={3.05} height={1.12} />
      <Haze color={PINK} size={[3.6, 2]} position={[0, 0.1, 0.05]} opacity={0.35} />
      <NeonText color={PINK} size={0.62} position={[0, 0.2, 0.06]}>Jerry&apos;s</NeonText>
      <Faulty every={9.5}><NeonText color={CYAN} size={0.33} position={[0, -0.29, 0.06]}>hats and clothes</NeonText></Faulty>
    </group>
    {/* Hat and shirt on the side, between the rub rails and the windows */}
    <group position={[-W - 0.09, 1.55, -1.32]} rotation={[0, -Math.PI / 2, 0]}><Haze color={CYAN} size={[1.3, 1.1]} position={[0, 0.1, -0.02]} /><Tube points={HAT} color={CYAN} closed straight /></group>
    <group position={[-W - 0.09, 1.58, 0.05]} rotation={[0, -Math.PI / 2, 0]}><Haze color={LIME} size={[1.2, 1.1]} position={[0, 0, -0.02]} /><Faulty every={13}><Tube points={SHIRT} color={LIME} closed straight /></Faulty></group>
    {/* The torn doorway, with an arrow down to it */}
    <group position={[0, 0, BUS.back - 0.32]}><Tube points={DOORWAY} color={CYAN} radius={0.022} /></group>
    <group position={[-W - 0.14, 1.75, BUS.back - 0.5]} rotation={[0, -Math.PI / 2, -0.12]}><Faulty every={3.2}><group rotation={[0, 0, 0.9]}><Tube points={ARROW} color={AMBER} straight /></group></Faulty></group>
    {EAVES.map((points, i) => <Tube key={i} points={points} color={i ? CYAN : PINK} radius={0.02} />)}
    <Tube points={SKIRT} color={PINK} radius={0.022} />
    <group position={[-1.2, 2.24, BUS.front + 0.16]}><NeonText color={LIME} size={0.22}>OPEN</NeonText></group>
    </Baked>
    <FairyLights />
    {/* One lamp does all of downstairs. Every lamp there is gets asked about by every dot on the screen, all over the ship. */}
    <pointLight ref={glow} position={[-0.25, 2.1, 1.5]} color="#ffdfd4" intensity={21} distance={9} decay={1.35} />
    <pointLight position={[-3.4, 2.7, 1.2]} color="#ff7fc4" intensity={12} distance={7.5} decay={1.6} />
  </group>
}
/** Two strings of bulbs looped along the ceiling */
function FairyLights() {
  const count = 56
  const place = (mesh: InstancedMesh | null) => {
    if (!mesh) return
    const bulb = new Object3D()
    for (let i = 0; i < count; i++) {
      const side = i % 2 ? 1 : -1, t = Math.floor(i / 2) / (count / 2 - 1)
      bulb.position.set(side * (0.8 + Math.sin(t * 40) * 0.03), 2.38 - Math.abs(Math.sin(t * Math.PI * 7)) * 0.13, -1.5 + t * 7.4)
      bulb.updateMatrix()
      mesh.setMatrixAt(i, bulb.matrix); mesh.setColorAt(i, new Color(BULBS[Math.floor(i / 2) % BULBS.length]))
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }
  return <instancedMesh ref={place} args={[undefined, undefined, count]} raycast={() => {}} frustumCulled={false}><sphereGeometry args={[0.026, 8, 6]} /><meshBasicMaterial toneMapped={false} /></instancedMesh>
}

// ---- Stalls and Jerry ----------------------------------------------------------------------------

function Display({ stall: { id, x } }: { stall: Stall }) {
  const turning = useRef<Group>(null)
  useFrame(({ clock }) => { if (turning.current) turning.current.rotation.y = Math.sin(clock.elapsedTime * 0.7 + x + id.length) * 0.5 })
  return <group>
    <group ref={turning} position={[0, 0.445, -0.07]} scale={0.94}><Baked as={id} shadows={false}>
      {id === 'plushie' ? <group scale={0.185}><MiniAvatar color="#ffffff" speaking={0} ragdoll /></group>
        : isGear(id) ? <group scale={0.42}><GearShow id={id} /></group>
        : isClothes(id) ? <group scale={id === 'royalguard' || id === 'fallenangel' ? 0.265 : 0.31} position={[0, 0.03, 0]}>
            <mesh position={[0, 0.72, 0]} scale={[1, 1, 0.78]}><capsuleGeometry args={[0.38, 0.62, 8, 22]} /><meshStandardMaterial color="#e6e1d8" roughness={0.85} /></mesh>
            <mesh position={[0, 1.46, 0]}><cylinderGeometry args={[0.13, 0.17, 0.16, 18]} /><meshStandardMaterial color="#c9c2b6" roughness={0.8} /></mesh>
            <BodyCosmetic item={id} />
            {/* Both of these come with something for the head */}
            {(id === 'royalguard' || id === 'fallenangel') && <group position={[0, 1.86, 0]} scale={0.78}><mesh position={[0, -0.46, 0]}><sphereGeometry args={[0.47, 24, 16]} /><meshStandardMaterial color="#e6e1d8" roughness={0.85} /></mesh>{id === 'royalguard' ? <GuardHelm /> : <CrackedHalo />}</group>}
          </group>
        : <group scale={0.31}>
            <mesh position={[0, 0.12, 0]}><cylinderGeometry args={[0.16, 0.24, 0.26, 18]} /><meshStandardMaterial color="#c9c2b6" roughness={0.8} /></mesh>
            <mesh position={[0, 0.66, 0]} castShadow><sphereGeometry args={[0.48, 28, 20]} /><meshStandardMaterial color="#e6e1d8" roughness={0.8} /></mesh>
            <group position={[0, 1.12, 0]}><HeadCosmetic item={id} /></group>
            {id === 'beanie' && <group position={[0, -0.3, 0.12]} rotation={[-0.12, 0, 0]} scale={0.8}><CardboardSign alone /></group>}
          </group>}
    </Baked></group>
  </group>
}

/** Sits on a torn bus seat at the front, waves at whoever comes in, and has something to say about it. */
function Jerry({ player, line, coins, angry }: { player: RefObject<Vector3>; line: string; coins: number | null; angry: boolean }) {
  const waving = useRef(false), camera = useThree(s => s.camera), eyes = useMemo(() => new Vector3(), [])
  const waveUntil = useRef(0), inside = useRef(false)
  const [talking, setTalking] = useState(0)
  const [look, setLook] = useState(() => jerrysLook(vrMultiplayer.currentRoom, Date.now())), checked = useRef(0)
  const talkUntil = useRef(0), lastLine = useRef(line)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, here = nearBus(player.current.x, player.current.z, 1.2) && !deckOf(camera.getWorldPosition(eyes).y)
    if (here && !inside.current) { waveUntil.current = t + 3.2; talkUntil.current = t + 2 }
    if (lastLine.current !== line) { lastLine.current = line; talkUntil.current = t + 1.8 }
    inside.current = here
    waving.current = t < waveUntil.current
    // Something else off the rack every so often, and the same for everybody in the room
    if (t - checked.current > 1) { checked.current = t; const now = jerrysLook(vrMultiplayer.currentRoom, Date.now()); if (JSON.stringify(now) !== JSON.stringify(look)) setLook(now) }
    const mouth = t < talkUntil.current ? Math.round((0.35 + 0.35 * Math.sin(t * 19) * Math.sin(t * 7)) * 5) / 5 : 0
    if (mouth !== talking) setTalking(mouth)
  })
  return <group position={[JERRY.x, BUS.floor, JERRY.z]} rotation={[0, 0.16, 0]}>
    <JerrysSeat />
    <group position={[0, JERRY.seat, 0.06]} scale={JERRY.scale}>
      <MiniAvatar color={look.color} speaking={talking} equipped={look.hat} outfit={look.clothes} plushie={look.plushie} seated waving={waving} />
    </group>
    {/* What he says, and how much the customer has left */}
    <group position={[0.12, 1.86, 0.5]} rotation={[0.1, 0, 0]} scale={0.92}>
      <mesh><boxGeometry args={[1.62, 0.34, 0.03]} /><meshStandardMaterial color="#14161d" roughness={0.6} /></mesh>
      <mesh position={[0, -0.178, 0.004]}><boxGeometry args={[1.62, 0.014, 0.03]} /><meshBasicMaterial color={angry ? '#ff2440' : AMBER} toneMapped={false} /></mesh>
      <Text raycast={() => {}} position={[0, 0.06, 0.02]} fontSize={0.082} maxWidth={1.56} color={angry ? '#ff8b98' : '#fff3d6'} anchorX="center" anchorY="middle">{line}</Text>
      <Text raycast={() => {}} position={[0, -0.085, 0.02]} fontSize={0.07} color={AMBER} anchorX="center" anchorY="middle">{coins === null ? 'LOADING YOUR DNA' : `YOU HAVE ${dnaText(coins)} DNA`}</Text>
    </group>
  </group>
}

function JerrysSeat() {
  const vinyl = <meshStandardMaterial color="#3f6a5c" roughness={0.5} />
  return <group position={[0, 0, -0.08]}><Baked>
    <mesh position={[0, 0.34, 0.06]} castShadow><boxGeometry args={[0.86, 0.2, 0.62]} />{vinyl}</mesh>
    <mesh position={[0, 0.84, -0.27]} rotation={[-0.12, 0, 0]} castShadow><boxGeometry args={[0.86, 0.92, 0.15]} />{vinyl}</mesh>
    {/* A solid box, not tube legs: from the front those looked like his */}
    <mesh position={[0, 0.12, 0.04]} castShadow><boxGeometry args={[0.8, 0.25, 0.54]} /><meshStandardMaterial color="#20292b" metalness={0.5} roughness={0.6} /></mesh>
    {[-1, 1].map(side => <group key={side}>
      <mesh position={[side * 0.45, 0.64, 0.06]} castShadow><boxGeometry args={[0.07, 0.07, 0.54]} /><meshStandardMaterial color="#8d979b" metalness={0.8} roughness={0.35} /></mesh>
    </group>)}
    {/* Split vinyl with the foam coming out, and tape over the rest */}
    <mesh position={[0.29, 1.1, -0.195]} rotation={[-0.12, 0, 0.5]} scale={[1, 0.45, 0.3]}><sphereGeometry args={[0.1, 10, 8]} /><meshStandardMaterial color="#e8d28c" roughness={1} /></mesh>
    <mesh position={[-0.27, 0.35, 0.374]} rotation={[0, 0, MathUtils.degToRad(24)]}><boxGeometry args={[0.26, 0.055, 0.006]} /><meshStandardMaterial color="#b9c0c4" metalness={0.4} roughness={0.4} /></mesh>
  </Baked></group>
}
