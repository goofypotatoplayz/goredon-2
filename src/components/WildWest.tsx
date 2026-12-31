import { useContext, useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, Fog, Group, LinearMipmapLinearFilter, MeshBasicMaterial, PerspectiveCamera, Quaternion, SRGBColorSpace, Vector3 } from 'three'
import { smoke } from '@/lib/burstsOf'
import { jolt } from '@/lib/cameraFeel'
import { dice } from '@/lib/cargoTextures'
import { from, playBoilerSound, playBridgeSound, playChapelSound, playCreakSound, playLeverSound, playPawlSound, playPianoHurtSound, playTelegraphSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { mallRun } from '@/lib/mallRun'
import { STENCIL } from '@/lib/mallSheets'
import { vrMultiplayer } from '@/lib/multiplayer'
import { brief, MOST_FALLEN, type Play } from '@/lib/playNews'
import { MOVERS, SIGNS } from '@/lib/westKit'
import { pose, posed } from '@/lib/westPoses'
import { breakable, type Part } from '@/lib/westRuin'
import { clearShow, perform, shrug } from '@/lib/westShow'
import { BRIDGES, hoist, hoists, inWest, lift, mendWest, moving, ruin, settle, tipped, WEST, WEST_BREAK, westLight, westTown } from '@/lib/wildwest'
import { wreckage } from '@/lib/wreckage'
import { onBoom } from '@/lib/looseWork'
import { SmokeBreak } from './SmokeBreak'
import { TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'
import { WestAir, WestSky } from './WestSky'
import { WestMesh } from './WestMesh'
import { Chains, WestRubble } from './WestRubble'

const v = new Vector3(), w = new Vector3(), q = new Quaternion(), ARM = 2.9
// ---- Painted on ----------------------------------------------------------------------------------
/** A sign-writer passed through once, and did all of them in an afternoon, and it shows by the end of the street */
function Lettering() {
  const made = useMemo(() => {
    const W = 2048, ROW = 128, list = SIGNS.map((s, i) => ({ s, i, wide: Math.min(W, Math.max(150, Math.round(ROW * s.wide / s.tall))) })), rows: { used: number }[] = [], put = list.map(o => { let r = rows.findIndex(r => r.used + o.wide <= W); if (r < 0) { r = rows.length; rows.push({ used: 0 }) } const x = rows[r].used; rows[r].used += o.wide; return { ...o, x, r } }), H = 2 ** Math.ceil(Math.log2(rows.length * ROW)), sheet = document.createElement('canvas'); sheet.width = W; sheet.height = H
    const pen = sheet.getContext('2d')!
    const paint = () => { for (const { s, i, wide, x, r } of put) {
      const k = dice(900 + i), lines = s.text.split('\n'), squash = wide / ROW / (s.wide / s.tall); pen.save(); pen.translate(x, r * ROW); pen.beginPath(); pen.rect(0, 0, wide, ROW); pen.clip(); pen.fillStyle = s.back; pen.fillRect(0, 0, wide, ROW)
      // Boards first, or the paint has nothing to flake off
      for (let y = 0; y < ROW; y += 32) { pen.fillStyle = `rgba(30,18,8,${0.05 + k() * 0.12})`; pen.fillRect(0, y, wide, 32); pen.fillStyle = 'rgba(20,12,6,0.45)'; pen.fillRect(0, y, wide, 1.6); for (let n = 0; n < wide / 26; n++) { pen.fillStyle = `rgba(${k() < 0.5 ? '255,240,210' : '30,18,8'},${0.05 + k() * 0.09})`; pen.fillRect(k() * wide, y + k() * 30, 14 + k() * 60, 1.2) } }
      pen.strokeStyle = s.ink; pen.lineWidth = 3.4; pen.globalAlpha = 0.8; if (s.font !== 'hand' && s.tall > 0.36) pen.strokeRect(6, 6, wide - 12, ROW - 12); pen.globalAlpha = 1
      const tall = (ROW - 26) / lines.length; lines.forEach((line, n) => { const y = 13 + tall * (n + 0.5) + 3; pen.save(); pen.translate(wide / 2, y); pen.scale(squash, 1); pen.textAlign = 'center'; pen.textBaseline = 'middle'; const size = tall * (s.font === 'hand' ? 0.86 : 0.98); pen.font = s.font === 'hand' ? `${size}px Marker, cursive` : s.font === 'thin' ? `600 ${size}px "Saira Condensed", sans-serif` : `${size}px ${STENCIL}`
        const most = (wide - 28) / squash; if (!s.font || s.font === 'slab') { pen.fillStyle = 'rgba(20,10,4,0.5)'; pen.fillText(line, 3, 3.4, most); /* Fat top and bottom, the way anybody who charges by the letter does it */ pen.fillStyle = s.ink; pen.fillText(line, 0, 0, most); const long = Math.min(most, pen.measureText(line).width); if (tall > 60) for (const e of [-1, 1]) { const at = e * (long / 2 + 20); if (Math.abs(at) < wide / squash / 2 - 14) { pen.beginPath(); pen.moveTo(at - 9, 0); pen.lineTo(at, -9); pen.lineTo(at + 9, 0); pen.lineTo(at, 9); pen.fill() } } } else { pen.fillStyle = s.ink; pen.fillText(line, 0, 0, most) } pen.restore() })
      for (let n = 0; n < wide / 9; n++) { pen.fillStyle = s.back; pen.globalAlpha = 0.25 + k() * 0.5; pen.fillRect(k() * wide, k() * ROW, 1 + k() * 7, 1 + k() * 2.4) } pen.globalAlpha = 1; for (const [a, b] of [[10, 10], [wide - 10, 10], [10, ROW - 10], [wide - 10, ROW - 10]]) { pen.fillStyle = 'rgba(30,20,12,0.85)'; pen.beginPath(); pen.arc(a, b, 2.8, 0, 7); pen.fill() } pen.restore()
    } }
    paint(); const map = new CanvasTexture(sheet); map.colorSpace = SRGBColorSpace; map.anisotropy = 8; map.minFilter = LinearMipmapLinearFilter; void document.fonts?.ready.then(() => Promise.all(['48px "Saira Stencil"', '48px Marker', '600 48px "Saira Condensed"'].map(f => document.fonts.load(f)))).then(() => { paint(); map.needsUpdate = true }).catch(() => undefined)
    const pos: number[] = [], uv: number[] = [], tint: number[] = [], own: number[] = [], index: number[] = [], lamp = westLight(), light = new Color()
    for (const { s, wide, x, r } of put) { const n = pos.length / 3, sx = Math.cos(s.yaw) * s.wide / 2, sz = -Math.sin(s.yaw) * s.wide / 2, nx = Math.sin(s.yaw), nz = Math.cos(s.yaw); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const px = s.at[0] + a * sx, py = s.at[1] + b * s.tall / 2, pz = s.at[2] + a * sz; pos.push(px, py, pz); uv.push((x + (a > 0 ? wide - 0.5 : 0.5)) / W, 1 - (r * ROW + (b > 0 ? 0.5 : ROW - 0.5)) / H); lamp.at(px, py, pz, [nx, 0, nz], light); tint.push(light.r * 0.92, light.g * 0.92, light.b * 0.92); own.push(s.part) } index.push(n, n + 1, n + 2, n, n + 2, n + 3) }
    const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setAttribute('color', new BufferAttribute(Float32Array.from(tint), 3)); shape.setAttribute('aPart', new BufferAttribute(Float32Array.from(own), 1)); shape.setIndex(index); const material = posed(new MeshBasicMaterial({ map, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); material.customProgramCacheKey = () => 'west-signs'; return { map, shape, material }
  }, [])
  useEffect(() => () => { made.map.dispose(); made.shape.dispose(); made.material.dispose() }, [made])
  return <mesh geometry={made.shape} material={made.material} position={[WEST.x, 0, WEST.z]} frustumCulled={false} raycast={() => null} name="west-signs" />
}

// ---- Things that move ------------------------------------------------------------------------------
/** How hard each bell is still going, 0 to 1, and how far along it has got: the church, and then the engine */
const bells = [0, 0], swung = [0, 0]
export function ringBell(which: 0 | 1, hard = 1) { bells[which] = Math.max(bells[which], hard); const m = MOVERS.find(m => m.kind === 'bell' && m.rate === which)!; if (ruin.stands(m.part)) from(v.set(WEST.x + m.pivot[0], m.pivot[1], WEST.z + m.pivot[2]), () => playChapelSound(which ? 0.5 * hard : hard)) }
/** Signs, doors, a windmill, two bells, and everything on the end of a chain */
function Movers() {
  const doors = useRef(MOVERS.map(() => ({ a: 0, v: 0 }))), last = useRef({ click: 0, was: BRIDGES.map(() => false), creak: 4, wind: 20, bell: 40 })
  useFrame(({ clock, camera }, delta) => {
    const dt = Math.min(delta, 0.05), t = clock.elapsedTime, now = performance.now(), x = last.current, gust = 0.55 + 0.45 * Math.sin(t * 0.37) * Math.sin(t * 0.21 + 1), people = [camera.getWorldPosition(w), ...[...vrMultiplayer.players.values()].filter(p => p.map === 'mall' && p.id !== vrMultiplayer.localId).map(p => new Vector3(...p.head.position))]
    MOVERS.forEach((m, i) => {
      if (!ruin.stands(m.part)) return; const [px, py, pz] = m.pivot; let a = 0
      if (m.kind === 'sign') a = Math.sin(t * 1.3 + m.phase) * 0.1 * gust + Math.sin(t * 2.9 + m.phase * 2) * 0.025
      else if (m.kind === 'spin') a = -t * (m.rate ?? 1) - Math.sin(t * 0.37) * 0.7
      else if (m.kind === 'bell') { const n = m.rate as 0 | 1; bells[n] *= Math.exp(-dt * 0.3); swung[n] += dt * 3.4; a = Math.sin(swung[n]) * 0.7 * Math.min(1, bells[n]) }
      else if (m.kind === 'deck') a = tipped(lift(m.rate!, now))
      else if (m.kind === 'drum') a = lift(m.rate!, now) * BRIDGES[m.rate!].long * 2.6
      else if (m.kind === 'hand') { const d = doors.current[i], to = hoists[m.rate!].to ? -0.6 : 0.6; d.a += (to - d.a) * (1 - Math.exp(-dt * 9)); a = d.a }
      else {
        // Pushed by whoever is nearest, and then a good while deciding to be shut again
        const d = doors.current[i], yaw = m.rate!, cx = WEST.x + px - Math.cos(yaw) * m.phase * 0.6, cz = WEST.z + pz + Math.sin(yaw) * m.phase * 0.6; let to = 0; for (const p of people) { if (!p) continue; const ox = p.x - cx, oz = p.z - cz, off = Math.hypot(ox, oz); if (off < 1.25 && Math.abs(p.y - 1.4) < 2) { const side = ox * Math.sin(yaw) + oz * Math.cos(yaw); to = -Math.sign(side || 1) * m.phase * 1.35 * Math.min(1, (1.25 - off) * 1.8) } }
        d.v += ((to - d.a) * (to ? 60 : 26) - d.v * (to ? 9 : 2.1)) * dt; d.a += d.v * dt; a = d.a; if (Math.abs(d.v) > 5 && !to === false && t - x.creak > 0.6) { x.creak = t; from(v.set(cx, 1.3, cz), near => playCreakSound(0.5 * near), 24) }
      }
      pose(i, q.setFromAxisAngle(v.set(...m.axis), a), px, py, pz)
    })
    // The bridges, for anybody who is stood on one
    BRIDGES.forEach((b, i) => {
      const up = lift(i, now), going = moving(i, now) && ruin.stands(b.part); if (going || x.was[i]) settle(i, up)
      if (going && now - x.click > 118) { x.click = now; from(v.set(WEST.x + b.drum[0], b.drum[1], WEST.z + b.drum[2]), near => playPawlSound(0.8 * near), 40) }
      if (x.was[i] && !going && ruin.stands(b.part)) { const down = !hoists[i].to; v.set(WEST.x + b.hinge[0] + b.way[0] * (down ? b.long : 0), down ? 0.1 : b.long * 0.8, WEST.z + b.hinge[2] + b.way[1] * (down ? b.long : 0)); from(v, near => playBridgeSound((down ? 1 : 0.55) * near), 90); jolt(Math.max(0, 0.3 - camera.getWorldPosition(w).distanceTo(v) * 0.02)); if (down) for (let k = -2; k <= 2; k++) smoke(w.set(v.x + b.way[1] * k, 0.1, v.z + b.way[0] * k), v.clone().set(b.way[0] * 0.9, 0.5, b.way[1] * 0.9), { many: 2, size: 0.4, grows: 1.3, life: 1.7, colour: [0.62, 0.47, 0.32], alpha: 0.42, wide: 0.4 }) }
      x.was[i] = going
    })
    // The telegraph, the boiler and the church, none of which have been told
    if (t > x.wind) { x.wind = t + 13 + Math.random() * 22; if (Math.random() < 0.5) from(v.set(WEST.x - 58.9, 1.2, WEST.z + 14.4), near => playTelegraphSound(0.5 * near), 26); else { v.set(WEST.x + 21, 0.9, WEST.z + 61.3); from(v, near => playBoilerSound(0.7 * near), 45); smoke(v, w.set(0.4, 0.5, 1.5), { many: 7, size: 0.3, grows: 1.5, life: 1.8, colour: [0.9, 0.88, 0.86], alpha: 0.4, wide: 0.15 }); smoke(v.set(WEST.x + 21.4, 5.6, WEST.z + 60), w.set(0.7, 1.1, 0), { many: 4, size: 0.4, grows: 1.7, life: 3, colour: [0.4, 0.36, 0.34], alpha: 0.35 }) } }
    if (t > x.bell) { x.bell = t + 80 + Math.random() * 40; ringBell(0, 0.55) }
  })
  return null
}

// ---- Bridges -------------------------------------------------------------------------------------
/** Pulls it, here and in everybody else's game. The Monster can as well: it is a lever, not an exam. */
function pull(which: number, to: 0 | 1, mine: boolean, lever = 0) {
  const b = BRIDGES[which], l = b.levers[lever]; v.set(WEST.x + l.at[0], l.at[1] + 1, WEST.z + l.at[2]); if (!hoist(which, to, performance.now())) { if (mine) { from(v, near => playLeverSound(0.3 * near), 18); buzz('both', 0.2, 40) } return }
  from(v, near => playLeverSound(0.9 * near), 26); if (mine) { buzz('both', 0.6, 110); vrMultiplayer.play({ kind: 'hoist', which: which as 0 | 1, up: to === 1 }) }
}
function Lever({ which, lever }: { which: number; lever: number }) {
  const { at, yaw } = BRIDGES[which].levers[lever], arm = useRef<Group>(null), group = useRef<Group>(null), rests = useRef(0), touchables = useContext(TouchContext), go = () => pull(which, hoists[which].to ? 0 : 1, true, lever), latest = useRef(go); latest.current = go
  // A finger has to find the handle where the handle is, which is leaning over. Once it has gone, it does not come straight back because the finger was still there.
  useEffect(() => { const t: Touchable = { group, width: 0.5, height: 1.05, press: () => { const now = performance.now(); if (now < rests.current) return; rests.current = now + 700; latest.current() } }; touchables.add(t); return () => { touchables.delete(t) } }, [touchables])
  useFrame((_, dt) => { if (arm.current) arm.current.rotation.x += ((hoists[which].to ? -0.6 : 0.6) - arm.current.rotation.x) * (1 - Math.exp(-Math.min(dt, 0.05) * 9)) })
  return <group position={[at[0], at[1] + 0.95, at[2]]} rotation={[0, yaw, 0]} name={`lever-${which}-${lever}`}>
    <group ref={arm} rotation={[0.6, 0, 0]}><group ref={group} position={[0, 0.42, 0]} /></group>
    <mesh position={[0, 0.25, 0]} onPointerDown={(e: ThreeEvent<PointerEvent>) => { if (e.distance > ARM || e.button !== 0) return; e.stopPropagation(); go() }}><boxGeometry args={[0.6, 1.2, 1]} /><meshBasicMaterial colorWrite={false} depthWrite={false} /></mesh>
  </group>
}
/** The one within reach, for a key instead of a finger */
function leverNear(at: Vector3): [which: number, lever: number] | null { let best = 2.6, got: [number, number] | null = null; BRIDGES.forEach((b, i) => b.levers.forEach(({ at: [x, y, z] }, j) => { const d = Math.hypot(at.x - WEST.x - x, (at.y - y - 1) * 0.6, at.z - WEST.z - z); if (d < best) { best = d; got = [i, j] } })); return got }

// ---- What it comes to -----------------------------------------------------------------------------
/** Which match all of this damage was done in */
let match = -1
function begin(n: number) { if (n === match) return; match = n; mendWest(); clearShow(); bells[0] = bells[1] = 0 }
const strikes = breakable(ruin, WEST, (ids, at, way, power) => {
  for (let i = 0; i < ids.length; i += MOST_FALLEN) { const parts = ids.slice(i, i + MOST_FALLEN), hard = Math.min(12, power); perform(ruin.take(parts, { x: at.x - WEST.x, y: at.y, z: at.z - WEST.z }), at, way, hard); vrMultiplayer.play({ kind: 'ruin', n: match, parts, at: brief(at), way: brief(v.copy(way).normalize()), power: Math.round(hard * 100) / 100 }) } if (power >= 0.8) { jolt(Math.min(0.3, 0.08 * power)); buzz('both', Math.min(1, 0.4 + power * 0.2), 120) }
}, (at, way, power, part: Part) => { shrug(at, way, power, part); const m = MOVERS.find(m => m.part === part.id); if (m?.kind === 'bell') ringBell(m.rate as 0 | 1, Math.min(1, 0.5 + power * 0.4)); if (part.what === 'crate' && (part.box.y1 - part.box.y0 > 1.3) && [[-34.6, -12.7], [-42.6, 23.2]].some(([x, z]) => x > part.box.x0 && x < part.box.x1 && z > part.box.z0 && z < part.box.z1)) from(at, () => playPianoHurtSound(0.6)) })
/** Nobody can knock down something on the other side of town from where they said they hit it */
function believable(parts: readonly number[], [x, , z]: readonly number[]) { return parts.filter(id => { const p = westTown.parts[id]; if (!p) return false; const b = p.box, dx = Math.max(b.x0 - (x - WEST.x), 0, x - WEST.x - b.x1), dz = Math.max(b.z0 - (z - WEST.z), 0, z - WEST.z - b.z1); return Math.hypot(dx, dz) < 16 }) }
/** Somebody else's word for it that they were stood by a lever, checked against where they are. Somebody very big has long arms. */
function byLever(who: string, which: number) { const head = vrMultiplayer.players.get(who)?.head.position; return !head || BRIDGES[which].levers.some(({ at: [x, , z] }) => Math.hypot(head[0] - WEST.x - x, head[2] - WEST.z - z) < 9) }
/** Whether anybody has said what had already been done to the place before this one got here */
let told = false
function hear(who: string, play: Play) {
  if (play.kind === 'hoist') { if (byLever(who, play.which)) pull(play.which, play.up ? 1 : 0, false) }
  else if (play.kind === 'ruin') { if (play.n > match) begin(play.n); if (play.n !== match) return; const [x, y, z] = play.at, falls = ruin.take(believable(play.parts, play.at), { x: x - WEST.x, y, z: z - WEST.z }); if (falls.length) perform(falls, new Vector3(x, y, z), new Vector3(...play.way), play.power) }
  else if (play.kind === 'ruins-please') { if (vrMultiplayer.eldest('mall', who) === vrMultiplayer.localId && (ruin.broken || hoists.some(h => h.to))) vrMultiplayer.play({ kind: 'ruins', n: match, all: ruin.tell(), up: [!!hoists[0].to, !!hoists[1].to] }, who) }
  else if (play.kind === 'ruins') { told = true; if (play.n > match) begin(play.n); if (play.n !== match) return; ruin.learn(play.all); play.up.forEach((up, i) => { const h = hoists[i]; if (up !== !!h.to) { h.from = h.to = up ? 1 : 0; h.at = -1e9 } settle(i, h.to) }); clearShow() }
}

/** Metres: far enough to see the church from the far fort */
const FAR = 330, NEAR = 46, HAZE = 330
function LongSight() {
  const root = useRef<Group>(null), was = useRef(0), camera = useThree(s => s.camera) as PerspectiveCamera
  useEffect(() => () => { if (was.current) { camera.far = was.current; camera.updateProjectionMatrix(); was.current = 0 } }, [camera])
  useFrame(({ scene }) => { let here = true; for (let up: Group['parent'] = root.current; up; up = up.parent) here &&= up.visible; if (here && scene.fog instanceof Fog) { scene.fog.near = NEAR; scene.fog.far = HAZE } if (here === was.current > 0) return; if (here) { was.current = camera.far; camera.far = FAR } else { camera.far = was.current; was.current = 0 } camera.updateProjectionMatrix() })
  return <group ref={root} />
}
/** SMALL MERCY. Only drawn, or heard, or hit, while somebody is in it. */
export function WildWest({ controllers, fingerVisuals }: { controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>> }) {
  const touchables = useMemo(() => new Set<Touchable>(), []), camera = useThree(s => s.camera); useFingertips(controllers, fingerVisuals, touchables)
  useEffect(() => {
    begin(mallRun.match.n); const down = wreckage.use(strikes); vrMultiplayer.onPlay.add(hear); told = false; const ask = [900, 5000, 14000].map(wait => setTimeout(() => { if (!told) vrMultiplayer.play({ kind: 'ruins-please' }) }, wait)), boom = (at: Vector3) => { if (inWest(at.z)) wreckage.strike(at.clone(), new Vector3(0, 1, 0), 4.6) }; onBoom.add(boom)
    const key = (e: KeyboardEvent) => { if (e.code !== 'KeyF' || e.repeat || (e.target as HTMLElement | null)?.closest?.('input, textarea, [contenteditable]')) return; const near = leverNear(camera.getWorldPosition(w)); if (near) pull(near[0], hoists[near[0]].to ? 0 : 1, true, near[1]) }; window.addEventListener('keydown', key)
    return () => { ask.forEach(clearTimeout); onBoom.delete(boom); down(); vrMultiplayer.onPlay.delete(hear); window.removeEventListener('keydown', key); match = -1; mendWest(); clearShow() }
  }, [camera])
  // All of it goes back up between matches. Nobody has ever found out who does it.
  useFrame(() => { if (mallRun.match.n > match) begin(mallRun.match.n) })
  return <TouchContext.Provider value={touchables}>
    <WestSky /><WestMesh /><LongSight /><Lettering /><Movers /><WestRubble /><Chains /><WestAir />
    <group position={[WEST.x, 0, WEST.z]}>{BRIDGES.map((b, i) => b.levers.map((_, j) => <Lever key={`${i}${j}`} which={i} lever={j} />))}</group>
    <SmokeBreak {...WEST_BREAK} />
  </TouchContext.Provider>
}
