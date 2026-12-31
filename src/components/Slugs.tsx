import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, CanvasTexture, Color, DynamicDrawUsage, InstancedMesh, MathUtils, Object3D, PointLight, Quaternion, SRGBColorSpace, Vector3 } from 'three'
import { onSlug } from '@/lib/beastHands'
import { smoke, sparks, specks } from '@/lib/burstsOf'
import { jolt } from '@/lib/cameraFeel'
import { from, playGlanceSound, playSixSound, playSwipeSound, playTwirlSound } from '@/lib/gameSounds'
import { dice } from '@/lib/cargoTextures'
import { vrMultiplayer } from '@/lib/multiplayer'
import type { Play } from '@/lib/playNews'
import { gunOf, legsFrom, Slug, type Leg } from '@/lib/sixgun'

/**
 * WHAT COMES OUT OF THE OUTLAW, and everything it does to the walls on the way. Anybody's is drawn off the same list of corners,
 * so whoever is watching sees it come off the wall they were hiding behind at the moment whoever fired it does.
 */
const nothing = () => {}, UP = new Vector3(0, 1, 0), FACE = new Vector3(0, 0, 1)
/** Pieces of lit air, at once, and holes in things, before the oldest is painted over */
const MOST = 220, HOLES = 72, HOLE_LIFE = 28
/** Metres of it that are still glowing behind it, in this many pieces, and how long the line it leaves hangs about for */
const TAIL = 7.5, BITS = 9, HANGS = 0.85
/** How far in from where a hand would stop the wall really is */
const SKIN = 0.114
interface Flight { slug: Slug; mine: boolean; /** What it was last heard to go past */ passed: boolean; puffed: number; lines: { a: Vector3; b: Vector3; age: number; n: number }[] }

/** A hole with a rim of its own lead round it and a star of cracks, a shiny scrape through the middle of it, and soot. Four of them, on one sheet. */
function holes() {
  const canvas = document.createElement('canvas'), S = 128; canvas.width = canvas.height = S * 2; const g = canvas.getContext('2d')!, r = dice(1601)
  for (let k = 0; k < 4; k++) {
    g.save(); g.translate(S * (k % 2 + 0.5), S * (Math.floor(k / 2) + 0.5))
    const soot = g.createRadialGradient(0, 0, 4, 0, 0, 58); soot.addColorStop(0, 'rgba(12,10,8,0.85)'); soot.addColorStop(0.42, 'rgba(20,16,12,0.42)'); soot.addColorStop(1, 'rgba(20,16,12,0)'); g.fillStyle = soot; g.beginPath(); g.arc(0, 0, 60, 0, 7); g.fill()
    for (let i = 0, many = 7 + k; i < many; i++) { let a = i / many * 6.283 + r() * 0.5, d = 12; g.strokeStyle = `rgba(8,7,6,${0.6 + r() * 0.35})`; g.lineCap = 'round'; g.beginPath(); g.moveTo(Math.cos(a) * d, Math.sin(a) * d); for (let j = 0; j < 4; j++) { d += 5 + r() * 7; a += (r() - 0.5) * 0.42; g.lineWidth = 3 - j * 0.6; g.lineTo(Math.cos(a) * d, Math.sin(a) * d) } g.stroke() }
    // Where bits of the wall came off, and what is under them
    for (let i = 0; i < 9; i++) { const a = r() * 6.283, d = 14 + r() * 13, w = 3 + r() * 6; g.fillStyle = r() < 0.5 ? 'rgba(92,84,72,0.6)' : 'rgba(58,52,45,0.65)'; g.beginPath(); for (let j = 0; j < 5; j++) { const b = j / 5 * 6.283 + r() * 0.6; g.lineTo(Math.cos(a) * d + Math.cos(b) * w, Math.sin(a) * d + Math.sin(b) * w * 0.7) } g.closePath(); g.fill() }
    g.lineWidth = 4.5; g.strokeStyle = 'rgba(88,88,92,0.9)'; g.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * 6.283, d = 12.5 + (r() - 0.5) * 3.4; g.lineTo(Math.cos(a) * d, Math.sin(a) * d) } g.stroke()
    g.fillStyle = '#050404'; g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, d = 10.4 + (r() - 0.5) * 2.4; g.lineTo(Math.cos(a) * d, Math.sin(a) * d) } g.closePath(); g.fill()
    g.lineWidth = 2; g.strokeStyle = 'rgba(170,170,176,0.8)'; g.beginPath(); g.arc(0, 0, 13.5, 3.5, 5); g.stroke(); g.restore()
  }
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.anisotropy = 4; return map
}
/** A plane for one hole, which picks its own quarter of the sheet by which one it is, and wears off at the end instead of vanishing */
const marked = (map: CanvasTexture) => ({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, onBeforeCompile: (shader: { vertexShader: string }) => { shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vMapUv = ( uv + vec2( mod( float( gl_InstanceID ), 2.0 ), mod( floor( float( gl_InstanceID ) / 2.0 ), 2.0 ) ) ) * 0.5;') } })

/** Every one of them there is in the air anywhere, and every hole there is in anything */
export function Slugs() {
  const air = useRef<InstancedMesh>(null), walls = useRef<InstancedMesh>(null), glare = useRef<PointLight>(null)
  const s = useMemo(() => ({ flights: [] as Flight[], glare: 0, big: 1, lit: new Vector3(), eye: new Vector3(), next: 0, holes: [] as { which: number; born: number; at: Vector3; turn: Quaternion; size: number }[], node: new Object3D(), colour: new Color(), a: new Vector3(), b: new Vector3() }), [])
  const map = useMemo(() => holes(), []), skin = useMemo(() => marked(map), [map]); useEffect(() => () => map.dispose(), [map])
  useEffect(() => {
    const loud = (at: Vector3, far: number) => Math.max(0, 1 - at.distanceTo(s.eye) / far) ** 1.3
    const fly = (legs: readonly Leg[], mine: boolean) => {
      if (!legs.length) return
      const { from: at, way } = legs[0], heard = Math.max(0.05, loud(at, 90)); s.flights.push({ slug: new Slug(legs), mine, passed: mine, puffed: 0, lines: [] })
      if (!mine) { from({ x: at.x, y: at.y, z: at.z }, () => playSixSound(heard)); jolt(Math.max(0, 0.45 - at.distanceTo(s.eye) / 22)) }
      // Out of the end, out of both sides of the end, and up
      s.glare = 1; s.big = 1; s.lit.copy(at).addScaledVector(way, 0.25); const side = new Vector3().crossVectors(way, UP).normalize(); if (!side.lengthSq()) side.set(1, 0, 0)
      // Whoever is holding it has their face right behind it, and would like to see what they hit
      const near = mine ? 0.4 : 1; specks.add(at, way, { life: 0.06, size: 0.26 * near, grows: 1.7 * near, colour: [3.4, 2.2, 0.9], hot: true }); for (let i = 0; i < 5; i++) specks.add(at.clone().addScaledVector(way, i * 0.17), way.clone().multiplyScalar(5 + i * 2), { life: 0.05 + i * 0.008, size: 0.13 - i * 0.016, grows: 0.7 * near, colour: [3, 1.7 - i * 0.12, 0.5], hot: true, drag: 5 })
      for (const k of [-1, 1]) { specks.add(at, side.clone().multiplyScalar(k * 7).addScaledVector(way, 1.4), { life: 0.07, size: 0.1, grows: 1.1, colour: [2.8, 1.5, 0.5], hot: true, drag: 6 }); smoke(at, side.clone().multiplyScalar(k * 1.7).addScaledVector(way, 0.5), { many: 3, size: 0.07, grows: 0.55, life: 1.3, colour: [0.34, 0.32, 0.29], alpha: 0.26 * near }) }
      sparks(at, way, 30, 12); smoke(at, way.clone().multiplyScalar(2.6), { many: 8, size: 0.12, grows: 0.85, life: 2.1, colour: [0.34, 0.32, 0.3], alpha: 0.32 * near }); smoke(at, new Vector3(0, 0.55, 0), { many: 3, size: 0.05, grows: 0.36, life: 2.6, colour: [0.7, 0.68, 0.64], alpha: 0.26, wide: 0.03 })
    }
    const own = onSlug(legs => fly(legs, true))
    const hear = (who: string, play: Play) => {
      if (play.kind === 'slug') fly(legsFrom(play.path), false)
      else if (play.kind === 'fx' && (play.what === 'twirl' || play.what === 'reload')) { const [x, y, z] = play.at; gunOf(who).show(play.what === 'twirl' ? 'twirl' : 'load', performance.now()); if (play.what === 'twirl') from({ x, y, z }, () => playTwirlSound(loud(s.a.set(x, y, z), 46))) }
    }
    vrMultiplayer.onPlay.add(hear); return () => { own(); vrMultiplayer.onPlay.delete(hear) }
  }, [s])
  useFrame(({ camera, clock }, delta) => {
    camera.getWorldPosition(s.eye); const lines = air.current, marks = walls.current, dt = Math.min(delta, 0.1), t = clock.elapsedTime
    const wall = (at: Vector3, way: Vector3, out: Vector3, power: number, n: number) => {
      const heard = Math.max(0, 1 - at.distanceTo(s.eye) / 80) ** 1.2, hot = s.b.copy(way).reflect(out).lerp(out, 0.35).normalize(), spot = at.clone().addScaledVector(out, -SKIN), size = 0.13 + power * 0.1
      if (heard > 0.01) from({ x: at.x, y: at.y, z: at.z }, () => playGlanceSound(n, heard))
      // Most of what comes off goes the way it went, and the rest of it straight out
      sparks(spot, hot, Math.round(26 * power), 10 * power); sparks(spot, out, Math.round(12 * power), 4.5); specks.add(spot.clone().addScaledVector(out, 0.05), out, { life: 0.09, size: 0.1, grows: 0.7 * power, colour: [3, 1.9, 0.8], hot: true })
      smoke(spot, s.a.copy(out).multiplyScalar(1.5), { many: 5, size: 0.07, grows: 0.65, life: 1.5, colour: [0.47, 0.43, 0.37], alpha: 0.4, wide: 0.05 })
      for (let i = 0; i < 6; i++) specks.add(spot, s.a.copy(out).multiplyScalar(1.4 + Math.random() * 3).add(new Vector3(Math.random() - 0.5, Math.random() * 0.8, Math.random() - 0.5).multiplyScalar(2.4)), { life: 0.7 + Math.random() * 0.5, size: 0.014 + Math.random() * 0.02, falls: 9.8, drag: 0.4, colour: [0.24, 0.21, 0.18] })
      s.glare = Math.max(s.glare, 0.6 * power); s.big = 0.5; s.lit.copy(at).addScaledVector(out, 0.2)
      const which = s.next++ % HOLES, old = s.holes.findIndex(h => h.which === which); if (old >= 0) s.holes.splice(old, 1)
      s.holes.push({ which, born: t, at: spot.addScaledVector(out, 0.004), turn: new Quaternion().setFromUnitVectors(FACE, out).multiply(new Quaternion().setFromAxisAngle(FACE, Math.random() * 6.283)), size })
    }
    let n = 0
    const line = (a: Vector3, b: Vector3, wide: number, r: number, g: number, bl: number) => { const long = a.distanceTo(b); if (!lines || n >= MOST || long < 1e-3) return; s.node.position.copy(a).lerp(b, 0.5); s.node.scale.set(wide, wide, long); s.node.up.set(0, Math.abs(b.y - a.y) > long * 0.98 ? 0 : 1, Math.abs(b.y - a.y) > long * 0.98 ? 1 : 0); s.node.lookAt(b); s.node.updateMatrix(); lines.setMatrixAt(n, s.node.matrix); lines.setColorAt(n++, s.colour.setRGB(r, g, bl)) }
    for (const f of s.flights) {
      const { slug } = f
      for (const l of f.lines) l.age += dt
      if (!slug.done) slug.step(dt, {
        wall, went: (start, way, far) => {
          const end = start.clone().addScaledVector(way, far), last = f.lines[f.lines.length - 1]; if (last && last.n === slug.leg && last.age < 0.06) last.b.copy(end); else f.lines.push({ a: start.clone(), b: end, age: 0, n: slug.leg })
          for (; f.puffed < slug.gone + far; f.puffed += 1.1 + slug.gone * 0.03) { const along = f.puffed - slug.gone; if (along >= 0) smoke(start.clone().addScaledVector(way, along), s.a.set(0, 0.16, 0), { size: 0.03, grows: 0.24, life: 0.9, colour: [0.66, 0.63, 0.57], alpha: 0.24, wide: 0.02 }) }
          // Close enough to feel
          if (!f.passed) { const past = MathUtils.clamp(s.a.copy(s.eye).sub(start).dot(way), 0, far), near = s.a.copy(start).addScaledVector(way, past), metres = near.distanceTo(s.eye); if (metres < 2.6) { f.passed = true; const { x, y, z } = near; from({ x, y, z }, () => playSwipeSound(1)); jolt(0.3 * (1 - metres / 2.6)) } }
        },
      })
      // What it has left in the air, going out from the far end of it, and going orange as it does
      for (const l of f.lines) { const k = 1 - l.age / HANGS; if (k > 0) line(l.a, l.b, 0.013 + (1 - k) * 0.02, 0.9 * k * k, 0.42 * k * k, 0.12 * k ** 3) }
      if (!slug.done) {
        let leg = slug.leg, back = slug.gone - slug.legs.slice(0, leg).reduce((m, l) => m + l.long, 0); const step = TAIL / BITS, head = s.b.copy(slug.at)
        for (let i = 0; i < BITS && leg >= 0; i++) { let left = step; const k = (1 - i / BITS) ** 1.5; while (left > 1e-4 && leg >= 0) { const far = Math.min(left, back); s.a.copy(slug.legs[leg].from).addScaledVector(slug.legs[leg].way, back - far); line(s.a, head, 0.014 + k * 0.055, 3.4 * k, 2.1 * k, 0.85 * k); head.copy(s.a); back -= far; left -= far; if (back <= 1e-4) { leg--; if (leg >= 0) back = slug.legs[leg].long } } }
        specks.add(slug.at, slug.legs[slug.leg].way, { life: 0.03, size: 0.16, colour: [2.6, 1.7, 0.8], hot: true })
      }
    }
    s.flights = s.flights.filter(f => !f.slug.done || f.lines.some(l => l.age < HANGS))
    if (lines) { lines.count = n; lines.visible = n > 0; if (n) { lines.instanceMatrix.needsUpdate = true; if (lines.instanceColor) lines.instanceColor.needsUpdate = true } }
    if (marks) {
      const was = s.holes.length; s.holes = s.holes.filter(h => t - h.born < HOLE_LIFE); marks.visible = s.holes.length > 0
      if (was) { s.node.scale.setScalar(0); s.node.updateMatrix(); for (let i = 0; i < HOLES; i++) marks.setMatrixAt(i, s.node.matrix); for (const h of s.holes) { const age = t - h.born, k = Math.min(1, 0.55 + age * 9) * Math.min(1, (HOLE_LIFE - age) / 1.5); s.node.position.copy(h.at); s.node.quaternion.copy(h.turn); s.node.scale.setScalar(h.size * 2 * Math.max(0.001, k)); s.node.updateMatrix(); marks.setMatrixAt(h.which, s.node.matrix) } marks.instanceMatrix.needsUpdate = true }
    }
    s.glare = Math.max(0, s.glare - delta * 7.5); const light = glare.current; if (light) { light.intensity = s.glare * s.glare * 90 * s.big; light.position.copy(s.lit) }
  })
  return <>
    <instancedMesh ref={air} name="slugs" args={[undefined, undefined, MOST]} visible={false} frustumCulled={false} raycast={nothing} renderOrder={7} onUpdate={m => { m.instanceMatrix.setUsage(DynamicDrawUsage) }}><boxGeometry args={[1, 1, 1]} /><meshBasicMaterial transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} fog={false} /></instancedMesh>
    <instancedMesh ref={walls} name="slug-holes" args={[undefined, undefined, HOLES]} visible={false} frustumCulled={false} raycast={nothing} renderOrder={3}><planeGeometry args={[1, 1]} /><meshLambertMaterial {...skin} /></instancedMesh>
    <pointLight ref={glare} color="#ffb765" intensity={0} distance={20} decay={1.6} />
  </>
}
