import { useContext, useEffect, useMemo, useRef, type RefObject } from 'react'
import { useTexture } from '@react-three/drei'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, type BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, NearestFilter, PlaneGeometry, SphereGeometry, SRGBColorSpace, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Cutter } from '@/lib/arcadeKit'
import { smoke } from '@/lib/burstsOf'
import { setOff } from '@/lib/carAlarm'
import { dice } from '@/lib/cargoTextures'
import { from, playGateDownSound, playGateUpSound, playHornSound, playLeverSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { glassPix } from '@/lib/labParts'
import { mallRun } from '@/lib/mallRun'
import { LABEL_FONT, lampLevel, softSheet, STENCIL } from '@/lib/mallSheets'
import { vrMultiplayer } from '@/lib/multiplayer'
import type { Play } from '@/lib/playNews'
import { ALARM, alarmed, CAR, CARS, flashing, gateDown, gateReady, GATES, MIDNIGHT, NEONS, PANES, PASTED, POSTERS, pullGate, resetStreet, setGates, SHOPS, SIGNALS, STREET, STREET_BREAK, STREET_LAMPS, streetYard } from '@/lib/stripmall'
import { YARD_REPEATS, type YardSkin } from '@/lib/yard'
import { BOARDS } from '@/lib/downtown'
import { FAR_CARS, FAR_LAMPS, farYard } from '@/lib/outskirts'
import { yardSheet } from '@/lib/yardSheets'
import { Cards, nothing, type Card } from './MallParts'
import { ParkedCars } from './ParkedCars'
import { SmokeBreak } from './SmokeBreak'
import { TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'
import { lightShape, YardMesh } from './YardMesh'

const v = new Vector3(), w = new Vector3()
/** Metres: how near you have to be to hit something without a hand to hit it with */
const ARM = 2.8
const canvas = (wide: number, tall: number, draw: (pen: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = wide; c.height = tall; const pen = c.getContext('2d'); if (pen) draw(pen); const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 4; return map }
const row = (shape: PlaneGeometry, n: number, of: number, from = 0, to = 1) => { const uv = shape.getAttribute('uv'); for (let i = 0; i < uv.count; i++) uv.setXY(i, from + (to - from) * uv.getX(i), 1 - (n + 1 - uv.getY(i)) / of); return shape }

/** Words made out of glass tube, and what they do to the fog. Some of them have been like that since the shop opened. */
function Neon() {
  const lit = useRef<(Mesh | null)[]>([]), made = useMemo(() => {
    const W = 1024, T = 128, ends: number[] = [], map = canvas(W, T * NEONS.length, pen => NEONS.forEach((n, i) => {
      pen.save(); pen.translate(0, i * T); pen.beginPath(); pen.rect(0, 0, W, T); pen.clip(); pen.font = `600 82px ${LABEL_FONT}`; pen.textBaseline = 'middle'; pen.lineJoin = pen.lineCap = 'round'; const wide = Math.min(W - 60, pen.measureText(n.text).width); ends.push(wide + 56); pen.shadowColor = n.colour; pen.strokeStyle = n.colour; pen.shadowBlur = 26; pen.lineWidth = 9
      for (let k = 0; k < 2; k++) pen.strokeText(n.text, 28, T / 2, W - 60); pen.shadowBlur = 5; pen.lineWidth = 3; pen.strokeStyle = '#ffffff'; pen.strokeText(n.text, 28, T / 2, W - 60); pen.restore()
    }))
    const signs = NEONS.map((n, i) => { const tall = n.tall * 1.7, wide = tall * ends[i] / T; return { n, shape: row(new PlaneGeometry(wide, tall), i, NEONS.length, 0, ends[i] / W), wide, tall } })
    const glow: Card[] = signs.map(({ n, wide, tall }) => ({ at: [STREET.x + n.at[0] + Math.sin(n.yaw) * 0.3, n.at[1], STREET.z + n.at[2] + Math.cos(n.yaw) * 0.3], wide: wide * 1.9, tall: tall * 2.6, colour: n.colour, power: 0.22 })); return { map, signs, glow, soft: softSheet() }
  }, [])
  useEffect(() => () => { made.map.dispose(); made.soft.dispose(); made.signs.forEach(s => s.shape.dispose()) }, [made])
  useFrame(({ clock }) => { NEONS.forEach((n, i) => { const m = lit.current[i]; if (m && n.flicker) (m.material as MeshBasicMaterial).color.setScalar(0.12 + 1.1 * lampLevel(n.flicker, i + 31, clock.elapsedTime)) }) })
  return <><group position={[STREET.x, 0, STREET.z]}>{made.signs.map(({ n, shape }, i) => <mesh key={`${n.text}${i}`} ref={m => { lit.current[i] = m }} geometry={shape} position={[...n.at]} rotation={[0, n.yaw, 0]} raycast={nothing} renderOrder={6}><meshBasicMaterial map={made.map} color={[1.2, 1.2, 1.2]} transparent blending={AdditiveBlending} depthWrite={false} side={DoubleSide} fog={false} /></mesh>)}</group><Cards cards={made.glow} map={made.soft} add /></>
}
/** What each shop is called, on a plastic box with a tube in it, over the canopy. The last of them has been turned round. */
function Fascias() {
  const made = useMemo(() => {
    const map = canvas(1024, 160 * SHOPS.length, pen => SHOPS.forEach((s, i) => {
      const k = dice(640 + i); pen.save(); pen.translate(0, i * 160); pen.fillStyle = s.sign; pen.fillRect(0, 0, 1024, 160); const g = pen.createLinearGradient(0, 0, 0, 160); g.addColorStop(0, 'rgba(0,0,0,0.3)'); g.addColorStop(0.5, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(0,0,0,0.36)'); pen.fillStyle = g; pen.fillRect(0, 0, 1024, 160); pen.fillStyle = s.ink; pen.fillRect(0, 10, 1024, 7); pen.fillRect(0, 143, 1024, 7); pen.font = `108px ${STENCIL}`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillText(s.name, 512, 86, 930)
      for (let n = 0; n < 60; n++) { pen.fillStyle = `rgba(20,16,10,${0.05 + k() * 0.2})`; const x = k() * 1024; pen.fillRect(x, k() * 40, 1 + k() * 5, 20 + k() * 120) } if (!s.neon) { pen.fillStyle = 'rgba(20,20,18,0.5)'; pen.fillRect(0, 0, 1024, 160) } pen.restore()
    }))
    const parts = SHOPS.map((s, i) => row(new PlaneGeometry(8, 1.15), i, SHOPS.length).translate((s.x[0] + s.x[1]) / 2, 4.62, -2 + 0.33)), back = new Cutter<YardSkin>(YARD_REPEATS); for (const s of SHOPS) back.stand((s.x[0] + s.x[1]) / 2, 4.62, -1.77).box('rust', [8.12, 1.27, 0.18], [0, 0, 0], '#4a4e50', [0, 0, 0], 'Z', 1); return { map, shape: mergeGeometries(parts), box: lightShape(back.build()[0].shape, streetYard, MIDNIGHT) }
  }, [])
  useEffect(() => () => { made.map.dispose(); made.shape.dispose(); made.box.dispose() }, [made])
  return <><mesh geometry={made.shape} raycast={nothing}><meshBasicMaterial map={made.map} color={[1.05, 1.02, 0.95]} /></mesh><mesh geometry={made.box} raycast={nothing}><meshBasicMaterial vertexColors color={[0.6, 0.6, 0.6]} /></mesh></>
}
/** The same, for everybody round the corner */
function Boards() {
  const made = useMemo(() => {
    const map = canvas(1024, 128 * BOARDS.length, pen => BOARDS.forEach((b, i) => {
      const k = dice(720 + i); pen.save(); pen.translate(0, i * 128); pen.beginPath(); pen.rect(0, 0, 1024, 128); pen.clip(); pen.fillStyle = b.back; pen.fillRect(0, 0, 1024, 128); const g = pen.createLinearGradient(0, 0, 0, 128); g.addColorStop(0, 'rgba(0,0,0,0.3)'); g.addColorStop(0.5, 'rgba(255,255,255,0.1)'); g.addColorStop(1, 'rgba(0,0,0,0.36)'); pen.fillStyle = g; pen.fillRect(0, 0, 1024, 128)
      // Drawn as wide as the board is for how tall it is, or fat boards would have fat letters
      const squash = 1024 / 128 / (b.wide / b.tall); pen.save(); pen.translate(512, 68); pen.scale(squash, 1); pen.font = `84px ${STENCIL}`; pen.textAlign = 'center'; pen.textBaseline = 'middle'; pen.fillStyle = b.ink; pen.fillText(b.text, 0, 0, 940 / squash); pen.restore()
      for (let n = 0; n < 50; n++) { pen.fillStyle = `rgba(20,16,10,${0.05 + k() * 0.2})`; const x = k() * 1024; pen.fillRect(x, k() * 30, 1 + k() * 5, 20 + k() * 100) } if (!b.lit) { pen.fillStyle = 'rgba(16,18,22,0.55)'; pen.fillRect(0, 0, 1024, 128) } pen.restore()
    }))
    const shape = mergeGeometries(BOARDS.map((b, i) => row(new PlaneGeometry(b.wide, b.tall), i, BOARDS.length).rotateY(b.yaw).translate(...b.at))); return { map, shape }
  }, [])
  useEffect(() => () => { made.map.dispose(); made.shape.dispose() }, [made])
  return <mesh geometry={made.shape} raycast={nothing}><meshBasicMaterial map={made.map} color={[1.05, 1.02, 0.95]} /></mesh>
}
/** Everything stuck to the shops. Photocopied, and then photocopied again. */
function Posters() {
  const maps = useTexture(POSTERS.map(id => `/textures/stripmall/poster-${id}.webp`)), sheets = useMemo(() => maps.map(m => { const own = m.clone(); own.colorSpace = SRGBColorSpace; own.magFilter = NearestFilter; own.needsUpdate = true; return own }), [maps]), shapes = useMemo(() => POSTERS.map(id => mergeGeometries(PASTED.filter(p => p.id === id).map(p => { const shape = new PlaneGeometry(p.wide, p.tall, 2, 2), n = shape.getAttribute('position').count, tint = new Float32Array(n * 3).fill(1); shape.setAttribute('color', new BufferAttribute(tint, 3)); shape.rotateZ(p.roll).translate(0, 0, 0.012).rotateY(p.yaw).translate(...p.at); return lightShape(shape, streetYard, MIDNIGHT) }))), [])
  useEffect(() => () => { sheets.forEach(m => m.dispose()); shapes.forEach(s => s.dispose()) }, [sheets, shapes])
  return <>{POSTERS.map((id, i) => <mesh key={id} name={`poster-${id}`} geometry={shapes[i]} raycast={nothing}><meshBasicMaterial map={sheets[i]} vertexColors polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>)}</>
}
function Glass() {
  const made = useMemo(() => { const parts = PANES.map(({ x, y, z }) => { const shape = new PlaneGeometry(x[1] - x[0], y[1] - y[0]), uv = shape.getAttribute('uv'), wide = x[1] - x[0], tall = y[1] - y[0]; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * wide / 1.5 + x[0], uv.getY(i) * tall / 1.5); shape.setAttribute('color', new BufferAttribute(new Float32Array(uv.count * 3).fill(1), 3)); shape.translate((x[0] + x[1]) / 2, (y[0] + y[1]) / 2, z); return lightShape(shape, streetYard, MIDNIGHT, true) }); return { shape: mergeGeometries(parts), map: glassPix(false).texture(true) } }, [])
  useEffect(() => () => { made.shape.dispose(); made.map.dispose() }, [made])
  return <mesh geometry={made.shape} raycast={nothing} renderOrder={5}><meshBasicMaterial map={made.map} vertexColors transparent opacity={0.8} depthWrite={false} side={DoubleSide} /></mesh>
}
/** Bulbs, tubes, and three colours of traffic light going round for nobody */
function Lamps() {
  const signal = useRef<(Mesh | null)[]>([]), made = useMemo(() => {
    const runs: { from: number; count: number; i: number; colour: Color }[] = []; let from = 0
    const parts = STREET_LAMPS.map((l, i) => { const shape: BufferGeometry = l.kind === 'tube' ? new CylinderGeometry(0.022, 0.022, 1.36, 6, 1).rotateZ(Math.PI / 2) : new SphereGeometry(l.kind === 'sodium' ? 0.12 : 0.07, 8, 6), most = Math.max(...l.colour), colour = new Color(...l.colour).multiplyScalar(1.5 / most), n = shape.getAttribute('position').count, tint = new Float32Array(n * 3); for (let k = 0; k < n; k++) colour.toArray(tint, k * 3); shape.translate(l.x, l.y - 0.01, l.z).setAttribute('color', new BufferAttribute(tint, 3)); shape.deleteAttribute('uv'); shape.deleteAttribute('normal'); if (l.flicker) runs.push({ from, count: n, i, colour }); from += n; return shape })
    // A lamp in fog is a good deal bigger than a lamp
    const glow = STREET_LAMPS.flatMap((l): Card[] => { const colour = `#${new Color(...l.colour).multiplyScalar(1 / Math.max(...l.colour)).getHexString()}`, at: [number, number, number] = [STREET.x + l.x, l.y - 0.1, STREET.z + l.z]; return l.kind === 'sodium' ? [{ at, wide: 5.2, tall: 5.2, colour, power: 0.3 }, { at: [at[0], at[1] - 2.6, at[2]], wide: 5.4, tall: 8, colour, power: 0.1 }] : [{ at, wide: l.kind === 'tube' ? 1.6 : 1.5, tall: 1, colour, power: 0.12 }] }); return { shape: mergeGeometries(parts), runs, glow, soft: softSheet() }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.soft.dispose() }, [made])
  useFrame(({ clock }) => {
    const tint = made.shape.getAttribute('color') as BufferAttribute; for (const { from, count, i, colour } of made.runs) { const on = 0.05 + 0.95 * lampLevel(STREET_LAMPS[i].flicker, i + 1, clock.elapsedTime); for (let k = from; k < from + count; k++) tint.setXYZ(k, colour.r * on, colour.g * on, colour.b * on) } tint.needsUpdate = true
    // One goes round. The other one gave up on red a while ago, and just blinks.
    const t = clock.elapsedTime % 21, on = t < 9 ? 2 : t < 11.5 ? 1 : 0; signal.current.forEach((m, i) => { if (!m) return; const up = i < 3 ? i === on : i === 3 && clock.elapsedTime % 1.5 < 0.75; (m.material as MeshBasicMaterial).color.set(['#ff2a1a', '#ffb020', '#3aff7a'][i % 3]).multiplyScalar(up ? 1.7 : 0.1) })
  })
  return <><group position={[STREET.x, 0, STREET.z]}><mesh geometry={made.shape} raycast={nothing}><meshBasicMaterial vertexColors fog={false} /></mesh>{SIGNALS.flatMap(({ at: [x, y, z], yaw }, s) => [0, 1, 2].map(i => <mesh key={`${s}${i}`} ref={m => { signal.current[s * 3 + i] = m }} position={[x + Math.sin(yaw) * 0.27, y + 0.3 - i * 0.3, z + Math.cos(yaw) * 0.27]} raycast={nothing}><sphereGeometry args={[0.1, 10, 8]} /><meshBasicMaterial fog={false} /></mesh>))}</group><Cards cards={made.glow} map={made.soft} add /></>
}

/** The ones past the end of the road, which only have to look like it */
function FarLamps() {
  const made = useMemo(() => ({ soft: softSheet(), glow: FAR_LAMPS.flatMap(([x, y, z]): Card[] => [{ at: [STREET.x + x, y, STREET.z + z], wide: 5.6, tall: 5.6, colour: '#ffa855', power: 0.34 }, { at: [STREET.x + x, y - 2.8, STREET.z + z], wide: 5.4, tall: 8, colour: '#ffa855', power: 0.1 }]) }), [])
  useEffect(() => () => made.soft.dispose(), [made])
  return <Cards cards={made.glow} map={made.soft} add />
}

// ---- Cars ----------------------------------------------------------------------------------------
/** Four lamps, two beams, and a horn. Nothing at all, until somebody lands on the bonnet. */
function Cars() {
  const lights = useRef<(Group | null)[]>([]), beat = useRef(CARS.map(() => -1)), since = useRef(CARS.map(() => 0)), soft = useMemo(softSheet, [])
  useEffect(() => () => soft.dispose(), [soft])
  useFrame(() => {
    const now = performance.now()
    CARS.forEach((c, i) => {
      const on = alarmed(i, now), g = lights.current[i]; if (g) g.visible = flashing(i, now)
      if (!on) { beat.current[i] = -1; return }
      if (beat.current[i] < 0) since.current[i] = now
      const n = Math.floor((now - since.current[i]) / 620); if (n !== beat.current[i] && n * 0.62 < ALARM.lasts - 0.3) { beat.current[i] = n; from(v.set(STREET.x + c.x, 1, STREET.z + c.z), near => playHornSound(near), 80) }
    })
  })
  return <group position={[STREET.x, 0, STREET.z]}>{CARS.map((c, i) => <group key={i} position={[c.x, 0, c.z]} rotation={[0, c.yaw, 0]} name={`car-${i}`}>
    <mesh position={[0, 0.85, 0]} visible={false} onPointerDown={(e: ThreeEvent<PointerEvent>) => { if (e.distance > ARM || e.button !== 0) return; setOff(i, true, 0.8) }}><boxGeometry args={[CAR.wide * 2 + 0.06, c.van ? 1.8 : 1.3, CAR.long * 2 + 0.06]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>
    <group ref={g => { lights.current[i] = g }} visible={false} name="alarm-lights">
      {[-0.68, 0.68].flatMap(x => [<mesh key={`f${x}`} position={[x, 0.7, 2.27]} raycast={nothing}><planeGeometry args={[0.36, 0.19]} /><meshBasicMaterial color={[2.4, 2.3, 1.9]} fog={false} /></mesh>, <mesh key={`h${x}`} position={[x, 0.7, 2.34]} raycast={nothing} renderOrder={7}><planeGeometry args={[2.6, 2.6]} /><meshBasicMaterial map={soft} color="#fff0c4" transparent opacity={0.9} blending={AdditiveBlending} depthWrite={false} fog={false} side={DoubleSide} /></mesh>,
        <mesh key={`r${x}`} position={[x, 0.72, -2.24]} rotation={[0, Math.PI, 0]} raycast={nothing}><planeGeometry args={[0.38, 0.15]} /><meshBasicMaterial color={[2.4, 0.5, 0.05]} fog={false} /></mesh>, <mesh key={`b${x}`} position={[x * 1.3, 0.03, 6.4]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing} renderOrder={6}><planeGeometry args={[3.4, 9.4]} /><meshBasicMaterial map={soft} color="#ffe9b0" transparent opacity={0.85} blending={AdditiveBlending} depthWrite={false} /></mesh>])}
      <mesh position={[0, 0.72, -2.5]} raycast={nothing} renderOrder={7}><planeGeometry args={[4, 2.4]} /><meshBasicMaterial map={soft} color="#ff6a1c" transparent opacity={0.6} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} fog={false} /></mesh>
    </group>
  </group>)}</group>
}

// ---- Gates ---------------------------------------------------------------------------------------
/** Pulls one down, here and in everybody else's game. The Monster has never had the key. */
function shut(which: number, mine: boolean) {
  const gate = GATES[which], now = performance.now(); if (!gate) return; v.set(STREET.x + gate.x, 1.6, STREET.z + gate.z)
  if (mine && mallRun.isMonster || !pullGate(which, now)) { if (mine) { from(v, near => playLeverSound(0.3 * near), 18); buzz('both', 0.2, 40) } return }
  setGates(now); from(v, near => playGateDownSound(near), 60); if (mine) { buzz('both', 0.6, 110); vrMultiplayer.play({ kind: 'gate', which }) }
}
/** A strap to pull it down by, on each side of it, and a lamp over that: green for ready */
function Strap({ which, side }: { which: number; side: 1 | -1 }) {
  const g = GATES[which], group = useRef<Group>(null), lamp = useRef<Mesh>(null), touchables = useContext(TouchContext), z = side * 0.3 - (side < 0 ? 0.12 : 0), x = g.x + g.wide / 2 - 0.32
  useEffect(() => { const t: Touchable = { group, width: 0.46, height: 0.9, press: () => shut(which, true) }; touchables.add(t); return () => { touchables.delete(t) } }, [touchables, which])
  useFrame(() => { const now = performance.now(); if (lamp.current) (lamp.current.material as MeshBasicMaterial).color.set(gateReady(which, now) ? '#3aff6a' : '#ff3a1a').multiplyScalar(1.5) })
  return <group position={[x, 1.75, g.z + z]} rotation={[0, side < 0 ? Math.PI : 0, 0]}>
    <mesh position={[0, 0.42, -0.02]} raycast={nothing}><boxGeometry args={[0.05, 1.05, 0.012]} /><meshBasicMaterial color="#a8281e" /></mesh><mesh position={[0, -0.14, -0.02]} raycast={nothing}><torusGeometry args={[0.07, 0.016, 6, 14]} /><meshBasicMaterial color="#c8a040" /></mesh><mesh ref={lamp} position={[0, 1.04, 0.06]} raycast={nothing}><sphereGeometry args={[0.035, 8, 6]} /><meshBasicMaterial fog={false} /></mesh>
    <group ref={group} position={[0, 0.05, 0]} onPointerDown={(e: ThreeEvent<PointerEvent>) => { if (e.distance > ARM) return; e.stopPropagation(); shut(which, true) }}><mesh><boxGeometry args={[0.46, 0.9, 0.12]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh></group>
  </group>
}
function Gates() {
  const roll = useRef<(Group | null)[]>([]), landed = useRef(GATES.map(() => 0)), made = useMemo(() => {
    const map = yardSheet('rust').texture(true), shapes = GATES.map(g => { const pen = new Cutter<YardSkin>(YARD_REPEATS), tall = g.high - STREET.kerb, n = 15; pen.stand(g.x, STREET.kerb, g.z); for (let i = 0; i < n; i++) pen.box('rust', [g.wide - 0.06, tall / n - 0.02, 0.07], [0, (i + 0.5) * tall / n, 0], i % 2 ? '#9aa09e' : '#868c8a', [0, 0, 0], '', 1.2); pen.box('rust', [g.wide, 0.1, 0.13], [0, 0.05, 0], '#c8a040', [0, 0, 0], '', 1.2).box('rust', [g.wide - 0.1, tall, 0.03], [0, tall / 2, 0], '#4c5254', [0, 0, 0], '', 1.2); return lightShape(pen.build()[0].shape, streetYard, MIDNIGHT) }); return { map, shapes }
  }, [])
  useEffect(() => () => { made.map.dispose(); made.shapes.forEach(s => s.dispose()) }, [made])
  useFrame(() => {
    const now = performance.now(); setGates(now)
    GATES.forEach((g, i) => { const down = gateDown(i, now), door = roll.current[i], was = landed.current[i]; if (door) { door.visible = down > 0.01; door.scale.y = Math.max(0.01, down); door.position.y = (1 - down) * g.high }
      if (down === 1 && was !== 1) for (let k = 0; k < 5; k++) smoke(v.set(STREET.x + g.x + (k / 4 - 0.5) * g.wide, STREET.kerb + 0.05, STREET.z + g.z), w.set(0, 0.4, 0), { many: 1, size: 0.16, grows: 0.6, life: 1.2, colour: [0.3, 0.3, 0.32], alpha: 0.3, wide: 0.2 })
      if (down < 1 && was === 1) from(v.set(STREET.x + g.x, 1.6, STREET.z + g.z), near => playGateUpSound(0.8 * near), 60); landed.current[i] = down })
  })
  return <group position={[STREET.x, 0, STREET.z]}>{GATES.map((_, i) => <group key={i}><group ref={g => { roll.current[i] = g }} visible={false} name={`gate-${i}`}><mesh geometry={made.shapes[i]} raycast={nothing}><meshBasicMaterial map={made.map} vertexColors /></mesh></group><Strap which={i} side={1} /><Strap which={i} side={-1} /></group>)}</group>
}
/** It comes up out of the drains */
const MIST: Card[] = [[-30, 9], [-20, 12], [-10, 9], [0, 13], [10, 9], [20, 12], [32, 8], [34, -6], [33, 20], [-34, 17], [-22, 17], [-8, 18], [8, 17], [22, 18], [-20, -17], [-8, -16.6], [6, -17], [20, -17], [34, -22], [33, 30], [-52, -30], [-52, 6], [-52, 34], [-50, 62], [-66, 17], [-78, 16], [-70, 50], [-36, 50], [-20, 50], [-4, 50], [12, 50], [33, 50], [33, 66], [50, 50], [68, 50], [56, 17], [74, 17], [-70, -46], [-36, -46], [-18, -46], [0, -46], [20, -46], [33, -60], [54, -46], [72, -46], [-68, 34], [60, 30], [52, -10], [14, -62]].map(([x, z], i): Card => ({ at: [STREET.x + x, 0.7 + (i % 3) * 0.3, STREET.z + z], wide: 9 + i % 4 * 1.5, tall: 2.6 + i % 3 * 0.6, colour: '#3b4458', power: 0.3 }))
function Mist() { const map = useMemo(softSheet, []); useEffect(() => () => map.dispose(), [map]); return <Cards cards={MIST} map={map} add={false} drift /> }
const CELLS = [28, 25.4] as const
/** THE STRIP MALL. Only drawn, or heard, while somebody is in it. */
export function StripMall({ controllers, fingerVisuals }: { controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>> }) {
  const touchables = useMemo(() => new Set<Touchable>(), []); useFingertips(controllers, fingerVisuals, touchables)
  useEffect(() => { const hear = (_: string, play: Play) => { if (play.kind === 'alarm') setOff(play.which, false); else if (play.kind === 'gate') shut(play.which, false) }; vrMultiplayer.onPlay.add(hear); return () => { vrMultiplayer.onPlay.delete(hear); resetStreet() } }, [])
  return <TouchContext.Provider value={touchables}>
    <YardMesh yard={streetYard} mood={MIDNIGHT} cells={CELLS} far={74} /><YardMesh yard={farYard} mood={MIDNIGHT} cells={CELLS} far={74} /><ParkedCars cars={CARS} yard={streetYard} mood={MIDNIGHT} /><ParkedCars cars={FAR_CARS} yard={farYard} mood={MIDNIGHT} /><FarLamps />
    <group position={[STREET.x, 0, STREET.z]}><Fascias /><Boards /><Posters /><Glass /></group>
    <Neon /><Lamps /><Cars /><Gates /><Mist />
    <SmokeBreak {...STREET_BREAK} />
  </TouchContext.Provider>
}
