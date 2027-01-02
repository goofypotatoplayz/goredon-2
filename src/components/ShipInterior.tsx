import { Hangings } from './Hangings'
import { ruined, RUINS } from '@/lib/ruin'
import { Text, FONTS } from './GameText'
import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BoxGeometry, Group, Vector3 } from 'three'
import type { MeshBasicMaterial, PointLight, Texture } from 'three'
import { Stains, Story, type Stain } from './CargoShip'
import { Kit } from '@/lib/cargoKit'
import type { Placed } from '@/lib/cargoStory'
import { ceilingSheet, dice, floorSheet, wallSheet, wearSheet } from '@/lib/cargoTextures'
import { HowToScreen } from './HowToScreen'
import { MonsterTV } from './MonsterTV'
import { HOLO_TERMINAL } from '@/lib/holoTerminal'
import { BREAKS } from '@/lib/breaks'
import { SmokeBreak } from './SmokeBreak'

/** A box whose texture keeps its real size: `per` metres to one repeat, however big the box is */
function slab(w: number, h: number, d: number, per: number) {
  const box = new BoxGeometry(w, h, d), uv = box.getAttribute('uv'), sides = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]]
  for (let i = 0; i < uv.count; i++) { const [across, up] = sides[Math.floor(i / 4)]; uv.setXY(i, uv.getX(i) * across / per, uv.getY(i) * up / per) }
  return box
}
const STEEL = '#8a8470', DARK = '#33322b', BLACK = '#191a15', YELLOW = '#b98f2b', RUST = '#7a4a2c'
const CRATES = [[6.8, 0.55, -12], [7.7, 0.4, -10.9], [-7, 0.5, -4], [-7.2, 0.45, 6], [7, 0.55, 10]] as const
/** Stencilled on each, in the order above */
const CRATE_TEXT = ['GALLEY', 'SPARES', '1 OF 2', '2 OF 2', 'NOT OURS']

/** Everything bolted to the deck, as one painted mesh, and everything that shines as another. The collisions in ShipCollision use the same places. */
function buildDeck() {
  const solid = new Kit(), glow = new Kit(), random = dice(17)
  solid.stand(0, 0)
  // Ribs, and the seams between deck plates
  for (let i = 0; i < 17; i++) {
    const z = 15 - i * 2
    solid.box([17.8, 0.02, 0.05], BLACK, [0, 0.012, z]).box([17.6, 0.3, 0.2], DARK, [0, 7.66, z])
    for (const x of [-8.76, 8.76]) { solid.box([0.24, 7.8, 0.16], DARK, [x, 3.9, z]); if (i % 2) solid.box([0.27, 0.5, 0.19], YELLOW, [x, 1.4, z]) }
  }
  // Window frames
  for (const side of [-1, 1]) for (const z of [-13, -7, -1, 5, 11]) {
    for (const y of [2.55, 5.45]) solid.box([0.28, 0.16, 4.3], STEEL, [side * 8.85, y, z])
    for (const zz of [-2.1, 2.1]) solid.box([0.28, 3.05, 0.16], STEEL, [side * 8.85, 4, z + zz])
    if (z === -7 && side < 0) for (const [y, tilt] of [[3.2, 0.07], [3.95, -0.05], [4.7, 0.12]]) solid.box([0.08, 0.34, 4.5], '#7c6a4a', [side * 8.62, y, z], [tilt, 0, 0]) // Boarded over
  }
  // Pipes along the walls, where the glowing trim used to be
  for (const side of [-1, 1]) {
    solid.tube([0.09, 0.09, 33], RUST, [side * 8.66, 1.18, -1], [Math.PI / 2, 0, 0], 10).tube([0.055, 0.055, 33], STEEL, [side * 8.68, 0.93, -1], [Math.PI / 2, 0, 0], 8)
    for (let z = -16; z < 15; z += 3.1) solid.box([0.16, 0.42, 0.1], DARK, [side * 8.72, 1.06, z + random() * 0.8])
    // Worn walkway paint
    for (let z = -17; z < 15; z += 0.5) if (random() < 0.8) solid.box([0.1, 0.006, 0.34 + random() * 0.14], YELLOW, [side * 4.2, 0.004, z])
    // Tube lamps. Two of them have given up.
    for (let z = -15; z < 16; z += 5) { solid.box([0.42, 0.1, 2.5], DARK, [side * 7.3, 7.72, z]); if (!(side > 0 && z === -5) && !(side < 0 && z === 10)) glow.box([0.22, 0.05, 2.3], '#ffe0a6', [side * 7.3, 7.65, z]) }
  }
  // Forward hatch: welded, then welded again
  solid.stand(0, -17.82).box([4.2, 5.3, 0.18], '#4d4937', [0, 2.65, 0])
  for (const x of [-1.8, 1.8]) solid.box([0.26, 5.2, 0.12], YELLOW, [x, 2.65, 0.1])
  solid.box([0.05, 4.7, 0.04], BLACK, [0, 2.45, 0.11])
  for (const [y, tilt] of [[1.2, 0.05], [2.5, -0.09], [3.7, 0.03]]) { solid.box([3.4, 0.26, 0.07], RUST, [0, y, 0.15], [0, 0, tilt]); for (const x of [-1.5, -0.5, 0.5, 1.5]) solid.ball(0.05, BLACK, [x, y + x * tilt, 0.19]) }
  // Drive housing
  solid.stand(0, 15.8).box([5.2, 5.2, 0.35], '#3f3b2e', [0, 3.8, 0]).tube([1.95, 1.95, 0.12], BLACK, [0, 3.8, -0.18], [Math.PI / 2, 0, 0], 32).ring(1.98, 0.11, STEEL, [0, 3.8, -0.22])
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; solid.ball(0.07, DARK, [Math.cos(a) * 2.2, 3.8 + Math.sin(a) * 2.2, -0.2]) }
  for (const x of [-2.1, 2.1]) solid.tube([0.2, 0.2, 1.6], RUST, [x, 7.1, -0.25], undefined, 12)
  // The chart table that shows where they are not going
  solid.stand(HOLO_TERMINAL.x, HOLO_TERMINAL.z).tube([0.42, 0.55, 1], DARK, [0, 0.5, 0], undefined, 8).tube([0.48, 0.48, 0.05], STEEL, [0, 1.02, 0]).ring(0.35, 0.025, YELLOW, [0, 1.05, 0], [Math.PI / 2, 0, 0])
  // Notice board
  solid.stand(-4.9, -17.78).box([3.8, 2.3, 0.08], '#5a4630', [0, 3.7, 0]).box([3.95, 0.12, 0.12], DARK, [0, 4.88, 0.02]).box([3.95, 0.12, 0.12], DARK, [0, 2.52, 0.02])
  CRATES.forEach(([x, y, z], i) => {
    const burst = i === 4
    solid.stand(x, z).box([1.09, y * 2 - 0.06, 0.99], burst ? '#8e3524' : i % 2 ? '#6b5530' : RUST, [0, y, 0])
    for (const cx of [-1, 1]) for (const cz of [-1, 1]) solid.box([0.1, y * 2, 0.1], DARK, [cx * 0.525, y, cz * 0.475])
    solid.box([1.15, 0.08, 1.05], DARK, [0, y * 2 - 0.05, 0]).box([1.15, 0.08, 1.05], DARK, [0, 0.05, 0])
    if (burst) { solid.box([0.9, y * 1.3, 0.02], BLACK, [0, y, 0.5]); for (const [bx, by, tilt] of [[-0.3, 0.8, 0.5], [0.28, 0.35, -0.7], [0.1, 0.95, -0.2], [-0.25, 0.3, 1.1]]) solid.box([0.46, 0.09, 0.03], '#8e3524', [bx, by, 0.55], [0.25, 0, tilt]) } // Opened from the inside
  })
  // Swept into the corners and forgotten
  for (let i = 0; i < 46; i++) {
    const side = random() < 0.5 ? -1 : 1, x = side * (7.4 + random() * 1.1), z = -17 + random() * 32
    if (CRATES.some(([cx, , cz]) => Math.hypot(cx - x, cz - z) < 1.1) || x > 4 && z < 9 && z > -10) continue // Leave Jerry's side clear
    solid.stand(x, z, random() * 6)
    if (random() < 0.4) solid.tube([0.025, 0.025, 0.4 + random() * 0.6], RUST, [0, 0.03, 0], [Math.PI / 2, 0, 0], 8)
    else if (random() < 0.5) solid.box([0.3, 0.02, 0.22], '#c8bfa4', [0, 0.015, 0]) // Paperwork
    else solid.box([0.1 + random() * 0.14, 0.06, 0.1 + random() * 0.1], DARK, [0, 0.03, 0])
  }
  return { solid: solid.build(), glow: glow.build() }
}

/** The crew's own writing. The wall at each end is flat; the sides are ribbed. */
const NOTES: Placed[] = [
  { mark: 'signed', x: 3.6, y: 2.6, z: -17.89, nx: 0, nz: 1, turn: 0.04 },
  { mark: 'days', x: -4.4, y: 1.55, z: -17.89, nx: 0, nz: 1, turn: 0.02 },
  { mark: 'clawsB', x: 1.2, y: 1.95, z: -17.63, nx: 0, nz: 1, turn: 0.3 },
  { mark: 'ears', x: 4.1, y: 2.2, z: 15.89, nx: 0, nz: -1, turn: 0 },
  { mark: 'wet', x: -4.4, y: 1.9, z: 15.89, nx: 0, nz: -1, turn: -0.03 },
  { mark: 'palmA', x: -1.2, y: 1.2, z: -17.71, nx: 0, nz: 1, turn: 0.15 },
  { mark: 'palmB', x: -0.5, y: 1.05, z: -17.71, nx: 0, nz: 1, turn: -0.1 },
  { mark: 'rota', x: -6.1, y: 3.75, z: -17.73, nx: 0, nz: 1, turn: 0.03 },
  { mark: 'poster', x: -3.7, y: 3.75, z: -17.73, nx: 0, nz: 1, turn: -0.02 },
]
/** Something was hauled from the burst crate to the hatch, before the hatch was welded */
function buildTrail(): Stain[] {
  const random = dice(43), spots: Stain[] = [], from = new Vector3(7, 0, 10.9), to = new Vector3(0.4, 0, -17)
  for (let i = 0; i < 44; i++) {
    const t = i / 43, x = from.x + (to.x - from.x) * t - Math.sin(t * Math.PI) * 5.2, z = from.z + (to.z - from.z) * t, ahead = Math.atan2(to.x - from.x - Math.cos(t * Math.PI) * 16.3, to.z - from.z)
    if (random() < 0.18) continue
    spots.push({ position: new Vector3(x + (random() - 0.5) * 0.12, 0.014 + i * 0.0002, z), normal: new Vector3(0, 1, 0), size: 0.24 + random() * 0.14, stretch: 2.3, turn: ahead })
  }
  for (let i = 0; i < 9; i++) spots.push({ position: new Vector3(7 + (random() - 0.5) * 1.6, 0.024 + i * 0.0002, 11.2 + random() * 1.1), normal: new Vector3(0, 1, 0), size: 0.2 + random() * 0.5, stretch: 1, turn: random() * 6 })
  return spots
}

/** The crew deck: the one place aboard with the lights on. Lived in, patched, and not entirely safe. */
export function ShipInterior() {
  const sheets = useMemo(() => ({ wall: wallSheet(), floor: floorSheet(), ceiling: ceilingSheet(), wear: wearSheet() }), [])
  const deck = useMemo(buildDeck, []), trail = useMemo(buildTrail, [])
  const shell = useMemo(() => ({ floor: slab(18, 0.22, 34, 2), ceiling: slab(18, 0.2, 34, 3), end: slab(18, 8, 0.2, 3.2), band: slab(0.2, 2.6, 34, 3.2), pier: slab(0.2, 2.8, 2, 3.2), corner: slab(0.2, 2.8, 3, 3.2) }), [])
  useEffect(() => () => { Object.values(sheets).forEach((t: Texture) => t.dispose()); Object.values(deck).forEach(g => g.dispose()); Object.values(shell).forEach(g => g.dispose()) }, [sheets, deck, shell])
  const wall = <meshStandardMaterial ref={ruined(RUINS.ship)} map={sheets.wall} bumpMap={sheets.wall} bumpScale={1.4} color="#fbe2b8" metalness={0.3} roughness={0.7} />
  return (
    <>
      <mesh geometry={shell.floor} position={[0, -0.11, -1]} receiveShadow><meshStandardMaterial ref={ruined(RUINS.ship)} map={sheets.floor} bumpMap={sheets.floor} bumpScale={1.2} color="#fff2d4" roughness={0.6} metalness={0.35} /></mesh>
      <mesh geometry={shell.ceiling} position={[0, 7.9, -1]}><meshStandardMaterial ref={ruined(RUINS.ship)} map={sheets.ceiling} color="#d2c6a8" metalness={0.25} roughness={0.8} /></mesh>
      {[-18, 16].map(z => <mesh key={z} geometry={shell.end} position={[0, 4, z]}>{wall}</mesh>)}
      {[-1, 1].map(side => <group key={side}>
        {[1.3, 6.7].map(y => <mesh key={y} geometry={shell.band} position={[side * 8.95, y, -1]}>{wall}</mesh>)}
        {[-16.5, -10, -4, 2, 8, 14.5].map((z, i) => <mesh key={z} geometry={i === 0 || i === 5 ? shell.corner : shell.pier} position={[side * 8.95, 4, z]}>{wall}</mesh>)}
        {[-13, -7, -1, 5, 11].map(z => <mesh key={z} position={[side * 8.85, 4, z]}><boxGeometry args={[0.035, 2.8, 4]} /><meshStandardMaterial color="#9fb0a6" transparent opacity={0.1} roughness={0.15} metalness={0.3} depthWrite={false} /></mesh>)}
      </group>)}
      <mesh geometry={deck.solid} castShadow receiveShadow><meshStandardMaterial ref={ruined(RUINS.ship)} map={sheets.wear} vertexColors metalness={0.4} roughness={0.62} /></mesh>
      <mesh geometry={deck.glow}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>
      <Stains spots={trail} />
      <Hangings where="ship" />
      <SmokeBreak {...BREAKS.ship} />
      <Story marks={NOTES} />

      <Drive />
      <HowToScreen position={[-8.46, 2.12, -4]} />
      <MonsterTV position={[2.7, 2.5, 0.6]} rotation={[0.06, -0.36, 0]} hung={5} />
      <ChartGlobe position={[HOLO_TERMINAL.x, 0, HOLO_TERMINAL.z]} />

      <Text font={FONTS.stencil} position={[0, 5.72, -17.86]} fontSize={0.62} color="#d9d0b8" anchorX="center">CREW DECK</Text>
      <Text font={FONTS.marker} position={[0.9, 4.45, -17.64]} rotation={[0, 0, 0.06]} fontSize={0.34} color="#e6dfcb" anchorX="center">do NOT cut these</Text>
      <group position={[-4.9, 3.7, -17.72]}>
        <Text font={FONTS.stencil} position={[0, 0.78, 0]} fontSize={0.24} color="#e2d9c0" anchorX="center">HANDS ABOARD</Text>
        <Text font={FONTS.marker} position={[0, 0.12, 0]} fontSize={0.3} color="#e6dfcb" anchorX="center" anchorY="middle" textAlign="center" lineHeight={1.05}>{'14\n9\n5\n'}</Text>
        <Text font={FONTS.marker} position={[0, -0.72, 0]} fontSize={0.36} color="#d2553a" anchorX="center">you</Text>
        {[0.42, 0.12, -0.2].map((y, i) => <mesh key={y} position={[0, y, 0.004]} rotation={[0, 0, 0.12 - i * 0.1]}><planeGeometry args={[0.5, 0.025]} /><meshBasicMaterial color="#d2553a" /></mesh>)}
      </group>
      {CRATES.map(([x, y, z], i) => i < 4 && <Text key={i} font={FONTS.stencil} position={[x, y, z + 0.5]} fontSize={0.24} color="#d9d0b8" anchorX="center" anchorY="middle">{CRATE_TEXT[i]}</Text>)}
      <Text font={FONTS.marker} position={[7, 1.32, 10.05]} rotation={[-0.3, 0, 0.08]} fontSize={0.2} color="#e6dfcb" anchorX="center">{CRATE_TEXT[4].toLowerCase()}</Text>
      <Text font={FONTS.stencil} position={[0, 6.35, 15.6]} rotation={[0, Math.PI, 0]} fontSize={0.34} color="#c9a227" anchorX="center" anchorY="bottom" textAlign="center">{'MAIN DRIVE\nKEEP CLEAR'}</Text>
    </>
  )
}

/** The main drive, still turning over. Never at quite the same speed. */
function Drive() {
  const rotor = useRef<Group>(null), light = useRef<PointLight>(null), core = useRef<MeshBasicMaterial>(null)
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime, labour = 0.75 + Math.sin(t * 0.7) * 0.12 + Math.sin(t * 2.3) * 0.06
    if (rotor.current) rotor.current.rotation.z += Math.min(delta, 0.05) * labour * 1.5
    if (light.current) light.current.intensity = 16 * labour
    core.current?.color.setRGB(1.1 * labour, 0.5 * labour, 0.16 * labour)
  })
  return <group position={[0, 3.8, 15.54]}>
    <mesh position={[0, 0, 0.05]} rotation={[0, Math.PI, 0]}><circleGeometry args={[1.86, 32]} /><meshBasicMaterial ref={core} color="#ff8b3d" /></mesh>
    <group ref={rotor}>
      {Array.from({ length: 9 }, (_, i) => <mesh key={i} rotation={[0, 0, i / 9 * Math.PI * 2]}><boxGeometry args={[0.34, 3.7, 0.05]} /><meshStandardMaterial color="#2b2a22" metalness={0.7} roughness={0.5} /></mesh>)}
      <mesh rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.42, 0.5, 0.18, 20]} /><meshStandardMaterial color="#6e6a5e" metalness={0.8} roughness={0.4} /></mesh>
    </group>
    <pointLight ref={light} position={[0, 0, -1]} intensity={14} distance={13} color="#ff9a4a" decay={1.7} />
  </group>
}

/** A chart of the place they were meant to be by now */
function ChartGlobe({ position }: { position: [number, number, number] }) {
  const globe = useRef<Group>(null), glow = useRef<MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    if (!globe.current) return
    const t = clock.elapsedTime
    globe.current.rotation.y = t * 0.3
    // The projector drops out now and then
    const drop = Math.sin(t * 0.53) + Math.sin(t * 1.71) > 1.55 && Math.sin(t * 41) > -0.2
    globe.current.position.x = drop ? 0.03 : 0
    if (glow.current) glow.current.opacity = drop ? 0.12 : 0.5
  })
  return <group position={position}>
    <group ref={globe} position={[0, 1.55, 0]}>
      <mesh><sphereGeometry args={[0.32, 12, 10]} /><meshBasicMaterial ref={glow} color="#5cd8e6" wireframe transparent opacity={0.5} /></mesh>
      <mesh rotation={[1.1, 0.2, 0]}><ringGeometry args={[0.42, 0.45, 24]} /><meshBasicMaterial color="#d9d0b8" side={2} transparent opacity={0.45} /></mesh>
    </group>
    <pointLight position={[0, 1.55, 0]} intensity={2.4} distance={5} color="#5cd8e6" decay={2} />
  </group>
}
