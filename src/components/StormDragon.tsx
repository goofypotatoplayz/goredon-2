import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, Group, IcosahedronGeometry, MathUtils, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Vector3, type IUniform, type PerspectiveCamera } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { burst, smoke, sparks, specks } from '@/lib/burstsOf'
import { jolt } from '@/lib/cameraFeel'
import { dice, sheet } from '@/lib/cargoTextures'
import { skyLook } from '@/lib/cloudKit'
import { cloudGoing } from '@/lib/cloudPlay'
import { cloudFloor } from '@/lib/clouds'
import { from, playBoneSound, playDragonSound, playFallSound, playFarThunderSound, playGrabSound, playSkyThunderSound, playStrainSound, playTearSound, playZapSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { limbBlood } from '@/lib/limbBlood'
import { limbs } from '@/lib/limbs'
import { pushed } from '@/lib/moved'
import { vrMultiplayer } from '@/lib/multiplayer'
import type { Play } from '@/lib/playNews'
import { aimOf, BACK, backAt, backUnder, BOLTS, DRAGON, gemAt, GEMS, LEVEL, looseAt, mouthAt, onIt, storm, STORM, STRUCK, swayAt, WARNS } from '@/lib/skyDragon'

/** THE DRAGON. Put another .glb in `public/models` and change this, and that is the one that comes: stood on its tail, facing +z, any size. */
export const DRAGON_PATH = '/models/sea_dragon.glb'
useGLTF.preload(DRAGON_PATH, false, false)

const nothing = () => {}, UP = new Vector3(0, 1, 0), SIDES = ['left', 'right'] as const
const newBend = () => ({ uBack: { value: BACK } as IUniform<number[]>, uFlat: { value: 0 } as IUniform<number>, uWave: { value: 0 } as IUniform<number>, /** Arched over, for going back in the way it came */ uArch: { value: 0 } as IUniform<number> })
const bend = newBend()
/** It was made in one piece and it does not bend anywhere, so it is bent here: pulled out straight when it is tired, and never still */
function limber(m: MeshStandardMaterial, by: ReturnType<typeof newBend> = bend) {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, by, { uFlash: skyLook.uFlash })
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      uniform float uBack[21], uFlat, uWave, uArch;
      float backAt( float y ) { float k = clamp( ( y + 1.0 ) * 10.0, 0.0, 19.999 ); int i = int( floor( k ) ); return mix( uBack[ i ], uBack[ i + 1 ], fract( k ) ); }`).replace('#include <begin_vertex>', `#include <begin_vertex>
      float y0 = position.y; transformed.z += uFlat * ( backAt( y0 ) - ${LEVEL.toFixed(3)} ) * ( 1.0 - smoothstep( 0.5, 0.78, y0 ) );
      transformed.x += sin( y0 * 2.6 + uWave * 1.9 ) * 0.055 * pow( clamp( 0.8 - y0, 0.0, 2.4 ), 1.35 );
      transformed.z += uArch * pow( max( 0.55 - y0, 0.0 ), 2.0 );`)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFlash;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += diffuseColor.rgb * ( 0.1 + uFlash * 0.7 );')
  }
  m.customProgramCacheKey = () => 'limber'; return m
}
/** What goes on after where it was cut off: rings, getting smaller, with the same fins down the back of it and the same belly underneath */
function tailShape() {
  const pos: number[] = [], col: number[] = [], index: number[] = [], rings = 22, round = 12, r = dice(19), back = new Color('#1d5350'), side = new Color('#16403f'), belly = new Color('#8d7270'), tip = new Color('#7e4d2f'), tint = new Color()
  for (let i = 0; i <= rings; i++) { const k = i / rings, y = -0.95 + (DRAGON.tail + 0.95) * k, size = 0.084 * (1 - k) ** 0.8 * (1 + 0.1 * Math.sin(Math.min(1, k * 7) * Math.PI)) + 0.004, mid = -0.03 + k * 0.045; for (let j = 0; j < round; j++) { const a = j / round * 6.283, up = Math.cos(a), x = Math.sin(a) * size * 0.95, band = i % 2 ? 0.93 : 1; pos.push(x, y, -(mid + up * size)); tint.copy(up < -0.35 ? belly : up > 0.5 ? back : side).multiplyScalar(band * (0.9 + r() * 0.2)); col.push(tint.r, tint.g, tint.b); if (i < rings) { const a0 = i * round + j, a1 = i * round + (j + 1) % round; index.push(a0, a0 + round, a1, a1, a0 + round, a1 + round) } } }
  for (let i = 0; i < 15; i++) { const k = (i + 0.3) / 15, y = -0.98 + (DRAGON.tail + 1.0) * k, high = (0.19 * (1 - k) ** 0.7 + 0.035) * (0.8 + r() * 0.35), foot = -0.035 + k * 0.05 + 0.1 * (1 - k) ** 0.8 - 0.012, wide = 0.075 - k * 0.03, n = pos.length / 3; for (const [dy, up, c] of [[wide * 0.5, foot, back], [-wide * 0.6, foot, back], [-wide * 0.95, foot + high, tip]] as const) { pos.push(0, y + dy, -up); col.push(c.r, c.g, c.b) } index.push(n, n + 1, n + 2) }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); g.setAttribute('color', new BufferAttribute(Float32Array.from(col), 3)); g.setIndex(index); g.computeVertexNormals(); return g
}
/** From how it was made to how it flies: belly down, and the top of its head in front */
const LAY = new Matrix4().set(-1, 0, 0, 0, 0, 0, -1, 0, 0, -1, 0, 0, 0, 0, 0, 1).scale(new Vector3(DRAGON.size, DRAGON.size, DRAGON.size))
/** Whatever shape the file is in, out of it comes one piece for each of its materials, two high, with the middle of it in the middle */
function read(scene: Group, by: ReturnType<typeof newBend> = bend) {
  scene.updateMatrixWorld(true); const parts: { shape: BufferGeometry; stuff: MeshStandardMaterial }[] = []
  scene.traverse(o => { if (!(o instanceof Mesh)) return; const shape = (o.geometry as BufferGeometry).clone().applyMatrix4(o.matrixWorld), stuff = o.material as MeshStandardMaterial, had = parts.find(p => p.stuff === stuff), one = had && mergeGeometries([had.shape, shape]); if (had && one) { had.shape.dispose(); shape.dispose(); had.shape = one } else parts.push({ shape, stuff }) })
  let low = Infinity, high = -Infinity; for (const p of parts) { p.shape.computeBoundingBox(); low = Math.min(low, p.shape.boundingBox!.min.y); high = Math.max(high, p.shape.boundingBox!.max.y) }
  const k = 2 / Math.max(1e-3, high - low); for (const p of parts) { p.shape.translate(0, -(low + high) / 2, 0).scale(k, k, k); const m = p.stuff.clone(); m.roughness = Math.max(0.82, m.roughness); m.metalness = 0.02; m.envMapIntensity = 0.3; m.emissiveIntensity = Math.min(0.9, m.emissiveIntensity); p.stuff = limber(m, by) }
  return parts
}
/** Another one, with a back of its own to bend: for whatever it is doing when it is not out in the open */
export function spareDragon(scene: Group) {
  const by = newBend(), parts = read(scene, by), tail = tailShape(), hide = limber(new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: DoubleSide }), by), root = new Group(), laid = new Group(); laid.matrix.copy(LAY); laid.matrixAutoUpdate = false
  for (const mesh of [...parts.map(p => new Mesh(p.shape, p.stuff)), new Mesh(tail, hide)]) { mesh.frustumCulled = false; mesh.raycast = nothing; laid.add(mesh) } root.add(laid)
  return { root, by, dispose: () => { for (const p of parts) { p.shape.dispose(); p.stuff.dispose() } tail.dispose(); hide.dispose() } }
}
/** A way down for it, different every time, with the odd bit that goes nowhere */
function fork(shape: BufferGeometry, a: Vector3, b: Vector3) {
  const at = shape.getAttribute('position') as BufferAttribute, many = 15, p: Vector3[] = [], way = b.clone().sub(a), side = new Vector3(way.z, 0, -way.x).normalize(), over = new Vector3().crossVectors(way, side).normalize(), wild = Math.min(3.4, way.length() * 0.085); for (let i = 0; i <= many; i++) { const k = i / many, w = Math.sin(k * Math.PI) ** 0.6; p.push(a.clone().addScaledVector(way, k).addScaledVector(side, (Math.random() - 0.5) * 2 * wild * w).addScaledVector(over, (Math.random() - 0.5) * 2 * wild * w)) }
  const runs: [Vector3, Vector3, number][] = []; for (let i = 0; i < many; i++) runs.push([p[i], p[i + 1], 0.1 - i * 0.003]); for (const i of [3, 6, 9, 11]) { const end = p[i].clone().addScaledVector(way, 0.05 + Math.random() * 0.08).addScaledVector(side, (Math.random() - 0.5) * wild * 3.4).addScaledVector(over, (Math.random() - 0.5) * wild * 3); const mid = p[i].clone().lerp(end, 0.5).addScaledVector(side, (Math.random() - 0.5) * wild); runs.push([p[i], mid, 0.045], [mid, end, 0.024]) }
  let n = 0; const d = new Vector3(), x = new Vector3(), put = (v: Vector3, by: Vector3, k: number) => at.setXYZ(n++, v.x + by.x * k, v.y + by.y * k, v.z + by.z * k)
  for (const [from, to, w] of runs) { d.copy(to).sub(from).normalize(); for (const turn of [0, 1]) { x.set(turn ? 0 : d.y, turn ? d.z : -d.x, turn ? -d.y : 0); if (x.lengthSq() < 1e-4) x.set(1, 0, 0); x.normalize(); put(from, x, w); put(from, x, -w); put(to, x, w); put(to, x, w); put(from, x, -w); put(to, x, -w) } }
  while (n < at.count) at.setXYZ(n++, 0, -999, 0); at.needsUpdate = true
}
const boltShape = () => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(23 * 12 * 3), 3)); return g }

/** Up it comes. lib/skyDragon.ts says where it is; this is what it looks like, what it throws, and what happens to anybody who has hold of it. */
export function StormDragon({ active, controllers, camera, eyes, feet, onEarn }: { active: boolean; controllers: Group[]; camera: RefObject<PerspectiveCamera | null>; eyes: Vector3; feet: Vector3; onEarn: (dna: number, why: string, quiet?: boolean) => void }) {
  const gltf = useGLTF(DRAGON_PATH, false, false), { gl, scene, camera: view } = useThree(), root = useRef<Group>(null), earn = useRef(onEarn), on = useRef(active); useEffect(() => { earn.current = onEarn; on.current = active })
  const made = useMemo(() => ({ parts: read(gltf.scene), tail: tailShape(), hide: limber(new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: DoubleSide })), stone: new IcosahedronGeometry(1, 0), scab: new BoxGeometry(1, 1, 1),
    bolts: [boltShape(), boltShape()], light: new MeshBasicMaterial({ color: '#dcdfe0', transparent: true, side: DoubleSide, fog: false, depthWrite: false }), patch: new MeshBasicMaterial({ color: '#15171a', transparent: true, depthWrite: false, map: sheet(64, 64, pen => { const g = pen.createRadialGradient(32, 32, 3, 32, 32, 31); g.addColorStop(0, '#fff'); g.addColorStop(0.55, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)'); pen.fillStyle = g; pen.fillRect(0, 0, 64, 64) }, false) }), disc: new CircleGeometry(1, 20).rotateX(-Math.PI / 2) }), [gltf])
  const stones = useRef<Array<Group | null>>([]), strikes = useRef<Array<Mesh | null>>([]), patches = useRef<Array<Mesh | null>>([])
  const s = useRef({ next: 0, seed: 0, aims: [] as (Vector3 | null)[], lit: [0, 0], /** The one somebody has hold of, and with which hand, and how near to coming out each of them is */ hold: null as { i: number; hand: number; from: Vector3 } | null, strain: GEMS.map(() => 0), shut: [true, true], creak: 0, growl: 0, shook: 0 }), v = useMemo(() => ({ at: new Vector3(), w: new Vector3(), u: new Vector3(), aim: new Vector3(), q: new Quaternion() }), [])
  // Everything it needs is put on the card now, so that nobody's headset stops dead the moment the sky goes over
  useEffect(() => {
    const group = root.current; if (!group) return; group.visible = true; gl.compile(scene, view); group.visible = false; for (const p of made.parts) for (const t of [p.stuff.map, p.stuff.normalMap, p.stuff.roughnessMap, p.stuff.emissiveMap]) if (t) gl.initTexture(t)
    return () => { for (const p of made.parts) { p.shape.dispose(); p.stuff.dispose() } for (const g of [made.tail, made.stone, made.scab, made.disc, ...made.bolts]) g.dispose(); made.hide.dispose(); made.light.dispose(); made.patch.map?.dispose(); made.patch.dispose() }
  }, [made, gl, scene, view])

  const start = useMemo(() => () => { const now = performance.now(), seed = 1 + Math.floor(Math.random() * 99999); storm.begin(now, seed); vrMultiplayer.play({ kind: 'sky', what: 'storm', age: 0, seed, got: 0 }) }, [])
  const pluck = useMemo(() => (i: number, mine: boolean) => {
    if (!storm.on || storm.got & 1 << i) return; const now = performance.now(), at = gemAt(storm.pose, i, new Vector3()), up = v.u.set(0, 1, 0).applyQuaternion(storm.pose.turn).clone(), last = storm.pluck(i, now), tint = new Color(GEMS[i].colour)
    limbBlood.spray(at, up, { count: 46, speed: 4.4, wide: 0.5, size: 0.02 }); for (let k = 0; k < 9; k++) specks.add(at, v.w.copy(up).multiplyScalar(2 + Math.random() * 2).add(new Vector3(Math.random() - 0.5, 0, Math.random() - 0.5).multiplyScalar(2.4)), { life: 1.4, size: 0.035 + Math.random() * 0.04, falls: 9, colour: [tint.r, tint.g, tint.b] })
    from(at, near => { playTearSound(near); playBoneSound(near * 0.8); playDragonSound(near * 0.6, 1.5) }, 70); if (mine) { vrMultiplayer.play({ kind: 'sky', what: 'gem', which: i }); buzz('both', 1, 220); jolt(0.35) }
    if (last) finish(at)
  }, [v])
  /** That was the last of them. It was those holding it together. */
  const finish = (at: Vector3) => {
    const p = storm.pose; for (let i = 0; i < 9; i++) { const y = 0.7 - i * 0.33; onIt(p, 0, y, backAt(Math.max(-1, y), p.flat) - 0.12, v.at); setTimeout(at => { if (i % 2 === 0) burst(at, 1.3 + Math.random() * 0.5); limbBlood.snap(at, UP, 1.6); smoke(at, UP, { many: 6, size: 0.6, grows: 1.2, life: 3, colour: [0.12, 0.13, 0.13], alpha: 0.5, wide: 1.2 }); for (let k = 0; k < 7; k++) specks.add(at, new Vector3(Math.random() - 0.5, Math.random() * 0.9, Math.random() - 0.5).multiplyScalar(17), { life: 2.4, size: 0.09 + Math.random() * 0.13, falls: 9.8, drag: 0.3, colour: k % 3 ? [0.05, 0.13, 0.125] : [0.2, 0.1, 0.095] }) }, i * 55, v.at.clone()) }
    playDragonSound(1, 0.8); playSkyThunderSound(0.9); skyLook.uFlash.value = 1; jolt(1); buzz('both', 1, 900)
    // Up, and a good long way. There is time to do something about it on the way down, and no harm in it if nobody does.
    const far = eyes.distanceTo(at), out = v.w.copy(feet).sub(p.at).setY(0); if (out.lengthSq() < 0.2) out.set(1, 0, 0); out.normalize()
    if (far < 34) { pushed.launch = { at: null, going: out.multiplyScalar(-3).setY(29).clone() }; cloudGoing.thrown = cloudGoing.floats = true; playFallSound(1) }
    earn.current(STORM.dna, 'out of the dragon', true)
  }
  useEffect(() => {
    const hear = (who: string, play: Play) => {
      if (play.kind === 'hello') { if (storm.on && vrMultiplayer.eldest('clouds', who) === vrMultiplayer.localId) vrMultiplayer.play({ kind: 'sky', what: 'storm', age: storm.age(performance.now()), seed: storm.seed, got: storm.got }, who); return }
      if (play.kind !== 'sky') return
      if (play.what === 'storm') storm.begin(performance.now(), play.seed, play.age, play.got); else if (play.what === 'gem') pluck(play.which, false)
    }
    // B, for anybody who cannot wait seven minutes to find out whether it works
    const key = (event: KeyboardEvent) => { if (event.key.toLowerCase() !== 'b' || event.repeat || !on.current || storm.start !== null || event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return; start() }
    vrMultiplayer.onPlay.add(hear); window.addEventListener('keydown', key); return () => { vrMultiplayer.onPlay.delete(hear); window.removeEventListener('keydown', key) }
  }, [pluck, start])

  useFrame((_, delta) => {
    const x = s.current, now = performance.now(), dt = Math.min(delta, 0.05), p = storm.pose, t = storm.age(now), vr = gl.xr.isPresenting, me = vrMultiplayer.localId
    if (active && storm.start === null && now > storm.next) { if (vrMultiplayer.eldest('clouds') === me) start(); else storm.next = now + 60_000 }
    const said = storm.step(now)
    if (said === 'gathers') { playFarThunderSound(0.8); setTimeout(() => playSkyThunderSound(0.5), 2100); setTimeout(() => playDragonSound(0.9, 0.82), 3600); skyLook.uFlash.value = 0.4; buzz('both', 0.3, 900) }
    else if (said === 'wakes') { from(p.at, near => playDragonSound(Math.max(0.5, near), 1), 120); jolt(0.3); buzz('both', 0.5, 500) }
    else if (said === 'tires') from(p.at, near => playDragonSound(near * 0.55, 0.62), 90)
    else if (said === 'warns') { from(p.at, near => playStrainSound(near), 60); if (storm.riding) buzz('both', 0.6, 400) }
    else if (said === 'flees') { playDragonSound(0.8, 1.15); if (storm.riding) { pushed.launch = { at: null, going: new Vector3(0, 9, 0) }; cloudGoing.thrown = cloudGoing.floats = true } }
    if (x.seed !== storm.seed || t < x.shook) { x.seed = storm.seed; x.next = BOLTS.findIndex(b => b.t > t); x.aims.length = 0; x.strain.fill(0); x.hold = null } x.shook = t
    const there = storm.on && storm.start !== null, group = root.current; if (group) { group.visible = there; if (there) { group.position.copy(p.at); group.quaternion.copy(p.turn); bend.uFlat.value = p.flat; bend.uWave.value = p.t } }
    made.light.opacity = Math.max(...x.lit); x.lit.forEach((k, i) => { x.lit[i] = Math.max(0, k - dt * 4.2); const m = strikes.current[i]; if (m) m.visible = k > 0.02 && (k > 0.75 || Math.sin(now * 0.09) > -0.3) })
    for (const m of patches.current) if (m) m.visible = false
    storm.offered = false; if (!there) { storm.riding = false; return }

    // ---- What it throws. A second of warning: the cloud goes dark where it is going to be, and everything on it stands on end.
    const here = [...vrMultiplayer.players.values()].filter(q => q.map === 'clouds').sort((a, b) => a.id < b.id ? -1 : 1)
    for (let n = Math.max(0, x.next); n < BOLTS.length && x.next >= 0 && BOLTS[n].t - WARNS < t; n++) {
      const slot = n % 2, b = BOLTS[n]; if (!x.aims[n]) { const who = here[aimOf(storm.seed, n, Math.max(1, here.length), v.w)], mine = !who || who.id === me; v.at.copy(mine ? feet : v.u.set(...who.head.position).setY(who.head.position[1] - 1.5)); if (backUnder(p, v.at, v.at.y + 1) > -Infinity) v.w.multiplyScalar(5); v.at.add(v.w); const floor = cloudFloor(v.u.copy(v.at).setY(v.at.y + 2.5)); x.aims[n] = new Vector3(v.at.x, floor > v.at.y - 14 ? floor : v.at.y - 1, v.at.z); from(x.aims[n]!, near => playZapSound(near * 0.5), 30) }
      const at = x.aims[n]!, k = 1 - (b.t - t) / WARNS, patch = patches.current[slot]
      if (t < b.t) { if (patch) { patch.visible = true; patch.position.copy(at).y += 0.06; patch.scale.setScalar(0.5 + k * STRUCK * 0.8); made.patch.opacity = 0.2 + k * 0.45 } if (Math.random() < 0.25 + k * 0.6) sparks(v.w.copy(at).add(v.u.set((Math.random() - 0.5) * 3.4 * k, 0.1, (Math.random() - 0.5) * 3.4 * k)), UP, 1, 2.4); continue }
      x.next = n + 1; fork(made.bolts[slot], mouthAt(p, v.w).clone(), at); x.lit[slot] = 1; skyLook.uFlash.value = 0.85; smoke(at, UP, { many: 9, size: 0.35, grows: 0.9, life: 1.8, colour: [0.2, 0.21, 0.22], alpha: 0.5, wide: 0.6 }); sparks(at, UP, 26, 6); from(at, near => playSkyThunderSound(Math.max(0.35, near)), 90); jolt(0.25)
      const far = v.u.copy(feet).sub(at); if (active && far.length() < STRUCK && !storm.riding) { far.y = 0; if (far.lengthSq() < 0.01) far.set(1, 0, 0); pushed.launch = { at: null, going: far.normalize().multiplyScalar(6.5).setY(6.8).clone() }; cloudGoing.thrown = cloudGoing.floats = true; jolt(1); buzz('both', 1, 500); playZapSound(1); limbBlood.spray(v.w.copy(eyes).addScaledVector(UP, -0.5), UP, { count: 16, speed: 3 }) }
    }

    // ---- On it
    const top = backUnder(p, feet, feet.y + 0.3); storm.riding = active && top > -Infinity && feet.y < top + 0.3 && t < STORM.gathers + STORM.fight; const open = looseAt(t) && active
    if (storm.riding && now > x.growl) { x.growl = now + 2600 + Math.random() * 1800; from(mouthAt(p, v.w), near => playDragonSound(near * 0.3, 0.5), 40); buzz('both', 0.25, 380) }
    const grip = (c: Group) => (c.userData.inputSource as XRInputSource | undefined)?.gamepad?.buttons[1]?.value ?? 0
    GEMS.forEach((gem, i) => {
      const node = stones.current[i]; if (!node) return; node.visible = !(storm.got & 1 << i); if (!node.visible) { x.strain[i] = 0; return }
      // They sit in it tight for as long as it is awake. Then it goes slack, and so do they.
      const up = backAt(gem.y, p.flat) + 0.012, k = x.strain[i], wobble = open ? Math.sin(now * 0.011 + i * 2) * 0.1 : 0; node.position.set(-(gem.x + swayAt(gem.y, p.t)), up + k * 0.035 + (open ? 0.008 : 0), -gem.y).multiplyScalar(DRAGON.size); node.rotation.set(wobble, i * 1.3, wobble * 0.7); if (x.hold?.i !== i) x.strain[i] = Math.max(0, k - dt * 0.5)
    })
    if (!open) { x.hold = null; return }
    if (vr) controllers.forEach((c, h) => {
      const shut = c.visible && grip(c) > (x.shut[h] ? 0.35 : 0.6), hand = (c.userData.inputSource as XRInputSource | undefined)?.handedness === 'left' ? 0 : 1, fresh = shut && !x.shut[h]; x.shut[h] = shut; c.getWorldPosition(v.at)
      if (fresh && !x.hold) { let close = 0.55; GEMS.forEach((_, i) => { if (storm.got & 1 << i) return; const far = gemAt(p, i, v.w).distanceTo(v.at); if (far < close) { close = far; x.hold = { i, hand: h, from: v.at.clone().sub(v.w) } } }); if (x.hold) { x.creak = 0; playGrabSound(false); buzz(SIDES[hand], 0.7, 90) } }
      if (x.hold?.hand !== h) return; if (!shut) { x.hold = null; return } const i = x.hold.i, pulled = v.w.copy(v.at).sub(gemAt(p, i, v.u)).sub(x.hold.from).dot(v.aim.set(0, 1, 0).applyQuaternion(p.turn)); x.strain[i] = Math.max(x.strain[i] - dt, MathUtils.damp(x.strain[i], MathUtils.clamp(pulled / 0.3, 0, 1.15), 9, dt))
      if (x.strain[i] > x.creak + 0.22) { x.creak = x.strain[i]; playStrainSound(0.5 + x.creak * 0.5); buzz(SIDES[hand], 0.4 + x.creak * 0.6, 80) } if (x.strain[i] >= 0.98) { x.hold = null; pluck(i, true) }
    })
    else if (limbs.has(limbs.flat)) {
      camera.current?.getWorldDirection(v.aim); let best = -1, close = 0.84; GEMS.forEach((_, i) => { if (storm.got & 1 << i) return; gemAt(p, i, v.w).sub(eyes); const far = v.w.length(), d = v.w.divideScalar(far || 1).dot(v.aim); if (far < 3.6 && (far < 1.5 ? d + 0.1 : d) > close) { close = d; best = i } })
      storm.offered = best >= 0; if (best >= 0 && cloudGoing.asked) { cloudGoing.asked = false; x.strain[best] = Math.min(1, x.strain[best] + 0.55); playStrainSound(0.8); playGrabSound(false); jolt(0.15); if (x.strain[best] >= 0.98) pluck(best, true) }
    }
  })
  return <group name="storm-dragon">
    <group ref={root} visible={false}>
      <group matrix={LAY} matrixAutoUpdate={false}>{made.parts.map((p, i) => <mesh key={i} geometry={p.shape} material={p.stuff} frustumCulled={false} raycast={nothing} dispose={null} />)}<mesh geometry={made.tail} material={made.hide} frustumCulled={false} raycast={nothing} dispose={null} /></group>
      {GEMS.map((g, i) => <group key={g.colour} ref={node => { stones.current[i] = node }}>
        {/* Flat, chipped, and not clean. It was pushed in there by somebody in a hurry, and the hide has grown up round it. */}
        <mesh geometry={made.stone} position={[0, 0.07, 0]} scale={[0.15, 0.23, 0.13]} rotation={[0.25, i, 0.2]} raycast={nothing} dispose={null}><meshStandardMaterial color={g.colour} emissive={g.colour} emissiveIntensity={0.3} roughness={0.62} metalness={0} flatShading /></mesh>
        {Array.from({ length: 6 }, (_, k) => { const a = k / 6 * 6.28 + i; return <mesh key={k} geometry={made.scab} position={[Math.sin(a) * 0.165, -0.03, Math.cos(a) * 0.15]} rotation={[Math.cos(a) * -0.5, -a, Math.sin(a) * 0.5]} scale={[0.09, 0.13 + (k * 7 % 5) * 0.016, 0.06]} raycast={nothing} dispose={null}><meshStandardMaterial color={k % 2 ? '#6b4a42' : '#3f5f5c'} roughness={1} /></mesh> })}
      </group>)}
    </group>
    {made.bolts.map((shape, i) => <mesh key={i} ref={node => { strikes.current[i] = node }} geometry={shape} material={made.light} visible={false} frustumCulled={false} renderOrder={7} raycast={nothing} dispose={null} />)}
    {[0, 1].map(i => <mesh key={i} ref={node => { patches.current[i] = node }} geometry={made.disc} material={made.patch} visible={false} renderOrder={5} raycast={nothing} dispose={null} />)}
  </group>
}
