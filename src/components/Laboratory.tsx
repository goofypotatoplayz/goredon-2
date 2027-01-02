import { ruin, RUINS } from '@/lib/ruin'
import { useContext, useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, type ThreeEvent } from '@react-three/fiber'
import { BufferAttribute, type BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Cutter } from '@/lib/arcadeKit'
import { smoke, sparks } from '@/lib/burstsOf'
import { dice } from '@/lib/cargoTextures'
import { from, playBlastDropSound, playBlastLiftSound, playKeypadSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { glassPix, labPictureAt, labPictures } from '@/lib/labParts'
import { BASEMENT, BLAST, BLAST_DOORS, blastDown, blastReady, blastRested, dropBlast, LAB, LAB_BREAK, LAB_LAMPS, LAB_SIGNS, labYard, raiseAll, setBlast, TANKS } from '@/lib/laboratory'
import { breath } from '@/lib/mallLook'
import { lampLevel, softSheet } from '@/lib/mallSheets'
import { vrMultiplayer } from '@/lib/multiplayer'
import type { Play } from '@/lib/playNews'
import { YARD_REPEATS, type YardSkin } from '@/lib/yard'
import { yardSheet } from '@/lib/yardSheets'
import { Cards, nothing, type Card } from './MallParts'
import { SmokeBreak } from './SmokeBreak'
import { TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'
import { lightShape, YardMesh } from './YardMesh'

const white = (shape: BufferGeometry, colour?: Color) => { const n = shape.getAttribute('position').count, tint = new Float32Array(n * 3).fill(1); if (colour) for (let i = 0; i < n; i++) colour.toArray(tint, i * 3); shape.setAttribute('color', new BufferAttribute(tint, 3)); return shape }
/** Everything written, stuck or smeared on the place, for one draw */
function Signs() {
  const made = useMemo(() => {
    const pen = new Cutter<'sign'>({}); for (const { id, at: [x, y, z], yaw, wide, tall, flat, roll = 0 } of LAB_SIGNS) { pen.stand(x, y, z, yaw); if (flat) pen.sheet('sign', [-wide / 2, 0, tall / 2], [wide, 0, 0], [0, 0, -tall], '#ffffff', labPictureAt(id), 0.9); else pen.tip([0, 0, roll]).sheet('sign', [-wide / 2, -tall / 2, 0.012], [wide, 0, 0], [0, tall, 0], '#ffffff', labPictureAt(id), 0.9) }
    return { shape: lightShape(pen.build()[0].shape, labYard, BASEMENT), map: labPictures().texture() }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.map.dispose() }, [made])
  return <mesh geometry={made.shape} raycast={nothing}><meshBasicMaterial map={made.map} vertexColors alphaTest={0.5} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} /></mesh>
}
/** The glass on every tank, and what is behind it */
function Tanks() {
  const made = useMemo(() => {
    const glass: BufferGeometry[] = [], water: BufferGeometry[] = [], spots: number[] = [], r = dice(311), tint = new Color()
    for (const t of TANKS) {
      const tall = t.top - t.foot, [yaw, half] = t.open ?? [0, 0], pane = new CylinderGeometry(t.r, t.r, tall, t.r > 1.5 ? 26 : 16, 4, true, t.open ? yaw + half : 0, t.open ? Math.PI * 2 - half * 2 : Math.PI * 2), uv = pane.getAttribute('uv'), round = Math.max(1, Math.round(t.r * (t.open ? 1.6 : 2)))
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(1, round - 1) + t.x * 0.31 + t.z * 0.17, uv.getY(i) * Math.max(1, Math.round(tall / 2.6))); pane.translate(t.x, t.foot + tall / 2, t.z); glass.push(lightShape(white(pane), labYard, BASEMENT, true))
      if (!t.water) continue
      const fill = tall - 0.16 - r() * 0.2, body = new CylinderGeometry(t.r - 0.035, t.r - 0.035, fill, 14, 5, false), at = body.getAttribute('position'), colour = white(body).getAttribute('color'); tint.set(t.water)
      // Lit from underneath, and thicker the further up it goes
      for (let i = 0; i < at.count; i++) { const k = 0.5 - at.getY(i) / fill, b = 0.5 + 0.95 * k * k + (k < 0.02 ? 0.5 : 0); colour.setXYZ(i, tint.r * b, tint.g * b, tint.b * b) } body.translate(t.x, t.foot + fill / 2, t.z); body.deleteAttribute('normal'); water.push(body)
      for (let i = 0; i < 7; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * (t.r - 0.16); spots.push(t.x + Math.sin(a) * d, t.foot + 0.05, t.z + Math.cos(a) * d, r(), fill - 0.08) }
    }
    const flat = new PlaneGeometry(1, 1), bubbles = new InstancedBufferGeometry(), n = spots.length / 5, at = new Float32Array(n * 4), up = new Float32Array(n); for (let i = 0; i < n; i++) { at.set(spots.slice(i * 5, i * 5 + 4), i * 4); up[i] = spots[i * 5 + 4] } bubbles.index = flat.index; bubbles.setAttribute('position', flat.getAttribute('position')); bubbles.setAttribute('aAt', new InstancedBufferAttribute(at, 4)); bubbles.setAttribute('aUp', new InstancedBufferAttribute(up, 1)); bubbles.instanceCount = n
    const rising = new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: breath.time }, vertexShader: 'attribute vec4 aAt; attribute float aUp; uniform float uTime; varying vec2 vUv; void main() { float k = fract( uTime * ( 0.05 + aAt.w * 0.07 ) + aAt.w * 7.0 ); vUv = position.xy; vec4 p = viewMatrix * modelMatrix * vec4( aAt.xyz + vec3( sin( k * 20.0 + aAt.w * 30.0 ) * 0.025, k * aUp, 0.0 ), 1.0 ); p.xy += position.xy * ( 0.02 + 0.03 * aAt.w ) * ( 0.5 + k ); gl_Position = projectionMatrix * p; }', fragmentShader: 'varying vec2 vUv; void main() { float d = length( vUv ); if ( d > 0.5 ) discard; gl_FragColor = vec4( vec3( 0.34, 0.38, 0.27 ), d > 0.33 ? 0.6 : 0.16 ); \n#include <colorspace_fragment>\n }' })
    const map = glassPix(false).texture(true); return { glass: mergeGeometries(glass), water: mergeGeometries(water), bubbles, rising, map }
  }, [])
  useEffect(() => () => { for (const m of [made.glass, made.water, made.bubbles, made.rising, made.map]) m.dispose() }, [made])
  return <>
    <mesh geometry={made.water} raycast={nothing} renderOrder={3}><meshBasicMaterial vertexColors transparent opacity={0.46} depthWrite={false} /></mesh>
    <mesh geometry={made.bubbles} material={made.rising} frustumCulled={false} raycast={nothing} renderOrder={4} />
    <mesh geometry={made.glass} raycast={nothing} renderOrder={5}><meshBasicMaterial map={made.map} vertexColors transparent depthWrite={false} side={DoubleSide} color={[1.15, 1.2, 1.1]} /></mesh>
  </>
}
/** The bulbs and tubes themselves: one draw, with the bad ones going on and off in it */
function Lamps() {
  const made = useMemo(() => {
    const runs: { from: number; count: number; i: number; colour: Color }[] = []; let from = 0
    const parts = LAB_LAMPS.map((l, i) => { const shape: BufferGeometry = l.kind === 'tube' ? new CylinderGeometry(0.02, 0.02, 1.3, 6, 1) : new SphereGeometry(l.kind === 'big' ? 0.13 : 0.045, 8, 6); if (l.kind === 'tube') shape.rotateX(Math.PI / 2); shape.rotateY(l.yaw).translate(l.x, l.y - (l.kind === 'tube' ? 0.005 : 0.03), l.z); const most = Math.max(...l.colour), colour = new Color(l.colour[0], l.colour[1], l.colour[2]).multiplyScalar(1.5 / most); white(shape, colour); shape.deleteAttribute('uv'); shape.deleteAttribute('normal'); const count = shape.getAttribute('position').count; if (l.flicker) runs.push({ from, count, i, colour }); from += count; return shape })
    const glow: Card[] = LAB_LAMPS.map(l => ({ at: [LAB.x + l.x, l.y - 0.05, LAB.z + l.z], wide: l.kind === 'big' ? 2.4 : l.kind === 'tube' ? 1.5 : 1, tall: l.kind === 'big' ? 2.4 : 1, colour: `#${new Color(...l.colour).multiplyScalar(1 / Math.max(...l.colour)).getHexString()}`, power: l.kind === 'cage' ? 0.2 : 0.13 })); return { shape: mergeGeometries(parts), runs, glow, soft: softSheet() }
  }, [])
  useEffect(() => () => { made.shape.dispose(); made.soft.dispose() }, [made])
  useFrame(({ clock }) => { const tint = made.shape.getAttribute('color') as BufferAttribute; for (const { from, count, i, colour } of made.runs) { const on = 0.05 + 0.95 * lampLevel(LAB_LAMPS[i].flicker, i + 1, clock.elapsedTime); for (let k = from; k < from + count; k++) tint.setXYZ(k, colour.r * on, colour.g * on, colour.b * on) } tint.needsUpdate = true })
  return <><mesh geometry={made.shape} raycast={nothing}><meshBasicMaterial vertexColors fog={false} /></mesh><Cards cards={made.glow} map={made.soft} add /></>
}

// ---- Doors in the ceiling ------------------------------------------------------------------------
const v = new Vector3(), w = new Vector3()
/** Hits a keypad, here and in everybody else's game */
export function lockDown(which: number, mine: boolean, pad = 0) {
  const now = performance.now(), door = BLAST_DOORS[which]; if (!door) return
  const [x, y, z] = door.pads[pad].at, went = dropBlast(which, now); if (mine) from(v.set(LAB.x + x, y, LAB.z + z), () => playKeypadSound(went ? 0.7 : 0.5, went)); if (!went) { if (mine) buzz('both', 0.2, 40); return }
  setBlast(now); from(v.set(LAB.x + door.x, 1.2, LAB.z + door.z), () => playBlastDropSound(1)); if (mine) { buzz('both', 0.6, 90); vrMultiplayer.play({ kind: 'lock', which }) }
}
/** The doors: built where they come down to, then kept in the ceiling */
function BlastDoors() {
  const doors = useRef<(Group | null)[]>([]), landed = useRef(BLAST_DOORS.map(() => 0)), made = useMemo(() => {
    const pane = glassPix(true).texture(true), skins = new Map<string, MeshBasicMaterial>(), wear = (skin: YardSkin) => { let m = skins.get(skin); if (!m) skins.set(skin, m = ruin(new MeshBasicMaterial({ map: yardSheet(skin).texture(true), vertexColors: true }), RUINS.laboratory)); return m }, H = LAB.low - 0.02
    const kits = BLAST_DOORS.map(d => {
      const pen = new Cutter<YardSkin>(YARD_REPEATS), W = d.wide - 0.06, D = BLAST.thick; pen.stand(d.x, 0, d.z, d.along === 'z' ? 0 : Math.PI / 2)
      if (d.glass) {
        for (const s of [-1, 1]) pen.box('rust', [0.16, H, D], [s * (W / 2 - 0.08), H / 2, 0], '#6d7268', [0, 0, 0], '', 1); for (const [y, h] of [[0.2, 0.4], [H * 0.52, 0.14], [H - 0.12, 0.24]]) pen.box('rust', [W - 0.3, h, D - 0.03], [0, y, 0], '#747a6f', [0, 0, 0], '', 1); pen.box('rust', [0.1, H - 0.5, D - 0.06], [0.1, H / 2, 0], '#6a6f65', [0, 0, 0], '', 1)
        for (const s of [-1, 1]) for (let i = 0; i < 9; i++) pen.rod('rust', [-W / 2 + 0.24 + i * (W - 0.48) / 8, 0.3, s * (D / 2 - 0.02)], [-W / 2 + 0.24 + i * (W - 0.48) / 8, 0.3, s * (D / 2 + 0.002)], 0.026, '#4a4e46', 6)
      } else { pen.box('plate', [W, H, D - 0.06], [0, H / 2, 0], '#80877f', [0, 0, 0], '', 0.9); for (const y of [0.32, 1.05, 1.8, 2.55, H - 0.1]) pen.box('rust', [W, 0.13, D], [0, y, 0], '#696e64', [0, 0, 0], '', 1); for (const x of [-0.95, 0.95]) pen.box('rust', [0.14, H, D + 0.02], [x, H / 2, 0], '#636860', [0, 0, 0], '', 1); for (const s of [-1, 1]) pen.box('flat', [0.62, 0.22, 0.012], [0, 1.44, s * (D / 2 - 0.02)], '#171814') }
      pen.box('hazard', [W, 0.16, D + 0.03], [0, 0.08, 0], '#b9a873', [0, 0, 0], '', 1)
      const parts = pen.build().map(({ skin, shape }) => ({ skin, shape: lightShape(shape, labYard, BASEMENT) })); if (!d.glass) return { parts, glass: null }
      const sheet = new Cutter<'pane'>({ pane: 1.5 }); sheet.stand(d.x, 0, d.z, d.along === 'z' ? 0 : Math.PI / 2).sheet('pane', [-W / 2 + 0.1, 0.35, 0], [W - 0.2, 0, 0], [0, H - 0.5, 0], '#ffffff', undefined, 1); return { parts, glass: lightShape(sheet.build()[0].shape, labYard, BASEMENT, true) }
    })
    return { kits, pane, skins, wear }
  }, [])
  useEffect(() => () => { for (const k of made.kits) { k.parts.forEach(p => p.shape.dispose()); k.glass?.dispose() } for (const m of made.skins.values()) { m.map?.dispose(); m.dispose() } made.pane.dispose() }, [made])
  useFrame(() => {
    const now = performance.now(); setBlast(now)
    BLAST_DOORS.forEach((d, i) => {
      const down = blastDown(i, now), door = doors.current[i], was = landed.current[i]; if (door) { door.visible = down > 0.005; door.position.y = (1 - down) * LAB.low }
      if (down === 1 && was !== 1) for (let k = 0; k < 7; k++) { const s = (k / 6 - 0.5) * d.wide * 0.9; v.set(LAB.x + d.x + (d.along === 'z' ? s : 0), 0.06, LAB.z + d.z + (d.along === 'x' ? s : 0)); sparks(v, w.set(0, 1, 0), 3, 2.4); smoke(v, w.set(0, 0.5, 0), { many: 1, size: 0.18, grows: 0.7, life: 1.4, colour: [0.32, 0.31, 0.27], alpha: 0.35, wide: 0.25 }) }
      if (down < 1 && was === 1) from(v.set(LAB.x + d.x, 1.4, LAB.z + d.z), () => playBlastLiftSound(0.8)); landed.current[i] = down
    })
  })
  return <>{made.kits.map((k, i) => <group key={BLAST_DOORS[i].name} name={`blast-${BLAST_DOORS[i].name}`} ref={g => { doors.current[i] = g }} visible={false}>
    {k.parts.map(({ skin, shape }) => <mesh key={skin} geometry={shape} material={made.wear(skin)} raycast={nothing} />)}
    {k.glass && <mesh geometry={k.glass} raycast={nothing} renderOrder={5}><meshBasicMaterial map={made.pane} vertexColors transparent depthWrite={false} side={DoubleSide} color={[1.6, 1.65, 1.5]} /></mesh>}
  </group>)}</>
}
/** How near you have to be to press one without a hand to press it with */
const ARM = 2.6
function Pad({ which, pad }: { which: number; pad: number }) {
  const { at, yaw } = BLAST_DOORS[which].pads[pad], group = useRef<Group>(null), touchables = useContext(TouchContext)
  useEffect(() => { const t: Touchable = { group, width: 0.42, height: 0.56, press: () => lockDown(which, true, pad) }; touchables.add(t); return () => { touchables.delete(t) } }, [touchables, which, pad])
  return <group ref={group} position={[at[0] + Math.sin(yaw) * 0.06, at[1] + 0.02, at[2] + Math.cos(yaw) * 0.06]} rotation={[0, yaw, 0]} onPointerDown={(e: ThreeEvent<PointerEvent>) => { if (e.distance > ARM) return; e.stopPropagation(); lockDown(which, true, pad) }}><mesh><boxGeometry args={[0.42, 0.56, 0.1]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh></group>
}
const PADS = BLAST_DOORS.flatMap((d, which) => d.pads.map((p, pad) => ({ ...p, which, pad }))), place = new Matrix4(), size = new Matrix4(), ink = new Color()
/** A strip along the top of each, that fills up as it gets its breath back. Green is ready, and red is on its way down. */
function Pads() {
  const strips = useRef<InstancedMesh>(null)
  useFrame(() => {
    const mesh = strips.current; if (!mesh) return; const now = performance.now()
    PADS.forEach(({ at, yaw, which }, i) => { const ready = blastReady(which, now), down = blastDown(which, now) > 0, k = ready ? 1 : down ? 1 : Math.max(0.06, blastRested(which, now)); place.makeRotationY(yaw).setPosition(at[0], at[1] + 0.205, at[2]).multiply(size.makeScale(0.25 * k, 0.05, 0.01).setPosition(-0.125 * (1 - k), 0, 0.062)); mesh.setMatrixAt(i, place); mesh.setColorAt(i, down ? ink.setRGB(0.95, 0.03, 0.01) : ready ? ink.setRGB(0.1, 0.62, 0.08) : ink.setRGB(0.8, 0.27, 0.02)) })
    mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  })
  return <><instancedMesh ref={strips} args={[undefined, undefined, PADS.length]} frustumCulled={false} raycast={nothing}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial fog={false} /></instancedMesh>{PADS.map(({ which, pad }) => <Pad key={`${which}${pad}`} which={which} pad={pad} />)}</>
}
/** What hangs about in the air down there: near the floor in the hall, and round the cold room */
const HAZE: Card[] = [[0, 0.5, -2, 6, 1.6], [-5, 0.45, 6, 5, 1.3], [6, 0.5, -8, 5, 1.4], [-20.5, 0.4, 7, 4.5, 1.2], [-19, 0.4, 12, 4, 1.1], [-14.4, 0.4, 3, 3.4, 1], [14.4, 0.4, -14, 3.4, 1]].map(([x, y, z, wide, tall]) => ({ at: [LAB.x + x, y, LAB.z + z], wide, tall, colour: '#59604f', power: 0.2 }))
function Haze() { const map = useMemo(softSheet, []); useEffect(() => () => map.dispose(), [map]); return <Cards cards={HAZE} map={map} add={false} drift /> }
const CELLS = [24, 20] as const
/** THE LABORATORY. Only drawn, or heard, while somebody is in it. */
export function Laboratory({ controllers, fingerVisuals }: { controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>> }) {
  const touchables = useMemo(() => new Set<Touchable>(), []); useFingertips(controllers, fingerVisuals, touchables)
  useEffect(() => { const hear = (_: string, play: Play) => { if (play.kind === 'lock') lockDown(play.which, false) }; vrMultiplayer.onPlay.add(hear); return () => { vrMultiplayer.onPlay.delete(hear); raiseAll() } }, [])
  return <TouchContext.Provider value={touchables}>
    <YardMesh yard={labYard} mood={BASEMENT} cells={CELLS} />
    <group position={[LAB.x, 0, LAB.z]}><Signs /><Tanks /><Lamps /><BlastDoors /><Pads /></group>
    <Haze />
    <SmokeBreak {...LAB_BREAK} coat />
  </TouchContext.Provider>
}
