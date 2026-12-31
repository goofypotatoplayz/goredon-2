import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, BoxGeometry, BufferAttribute, CanvasTexture, CircleGeometry, ExtrudeGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Quaternion, Shape, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Group } from 'three'
import { burst, sparks, specks } from '@/lib/burstsOf'
import { Kit } from '@/lib/cargoKit'
import { colossal, colossalHud, MOST_HITS, type Shot, type Tool } from '@/lib/colossal'
import { fight, game } from '@/lib/colossalAll'
import { trace, HEALTH } from '@/lib/colossalFight'
import { rideOf, type Someone } from '@/lib/colossalGame'
import { FLESH_NOISE } from '@/lib/fleshShader'
import { gore } from '@/lib/fleshTone'
import { RACK, RACKS } from '@/lib/colossalRoom'
import { pilot } from '@/lib/rigPilot'
import { mess } from './ColossalBits'
import { fleshSkin } from './Bones'
import { FONTS, Text } from './GameText'
import { plastic } from './ColossalRoom'
import { VisorText } from './PromptBadge'
import { tack } from './ColossalExtras'

/** WHAT SMALL PEOPLE BRING. Knives, guns, whatever comes out of the end of them, and the holes it leaves in giants. All of it in room metres. */
const nothing = () => {}, UP = new Vector3(0, 1, 0), AHEAD = new Vector3(0, 0, -1), v = new Vector3(), w = new Vector3(), way = new Vector3(), q = new Quaternion(), at = new Matrix4(), size = new Vector3()
const MOST = 90, FLIES: Record<Shot, { fast: number; long: number; fat: number }> = { gun: { fast: 11, long: 0.1, fat: 0.0011 }, jet: { fast: 15, long: 0.16, fat: 0.0019 }, shell: { fast: 6.5, long: 0.02, fat: 0.0085 } }
interface Round { what: Shot; from: Vector3; way: Vector3; far: number; gone: number; flesh: boolean }
/** Everything in the air, and what this player's own hands are doing about it */
export const fx = {
  rounds: [] as Round[], /** When the knife last went out, for somebody with a mouse */ lunge: -1e4, kick: [0, 0], /** How blue it all goes, for a moment, after being hit */ flash: 0,
  shot(what: Shot, from: Vector3, to: Vector3, flesh: boolean) {
    const aim = to.clone().sub(from), far = aim.length(), { K } = colossal; if (fx.rounds.length >= MOST) fx.rounds.shift(); fx.rounds.push({ what, from: from.clone(), way: aim.multiplyScalar(1 / Math.max(far, 1e-4)), far, gone: 0, flesh })
    specks.add(v.copy(from).addScaledVector(aim, 0.012).multiplyScalar(K), w.copy(aim).multiplyScalar(0.3 * K), { life: 0.06, size: (what === 'shell' ? 0.035 : 0.009) * K, grows: (what === 'shell' ? 0.5 : 0.12) * K, colour: [2.4, 1.7, 0.7], alpha: 0.9, hot: true }); if (what === 'shell') for (let i = 0; i < 12; i++) specks.add(v, w.copy(aim).multiplyScalar(K * (0.1 + Math.random() * 0.4)).add(way.set(Math.random() - 0.5, Math.random() - 0.3, Math.random() - 0.5).multiplyScalar(0.12 * K)), { life: 0.7 + Math.random() * 0.6, size: 0.014 * K, grows: 0.03 * K, drag: 2.6, colour: [0.55, 0.55, 0.53], alpha: 0.4 })
  },
  /** Where it all ends up */
  lands({ what, from, way: aim, far, flesh }: Round) {
    const { K } = colossal, end = v.copy(from).addScaledVector(aim, far).clone(), back = aim.clone().negate(), big = what === 'shell'
    if (flesh) { mess.meat(end, big ? 22 : 2, big ? 0.012 : 0.0045, big ? 1.1 : 0.5, back); mess.spray(end, big ? 60 : 12, big ? 1.1 : 0.65, back) } else sparks(w.copy(end).multiplyScalar(K), back, big ? 14 : 3, 0.18 * K)
    if (big) burst(w.copy(end).multiplyScalar(K), 0.045 * K)
  },
  /** One of the white ones, going off */
  pop(from: Vector3) { const { K } = colossal, here = from.clone().multiplyScalar(K); for (let i = 0; i < 34; i++) specks.add(here, v.set(Math.random() - 0.5, Math.random() - 0.4, Math.random() - 0.5).normalize().multiplyScalar(K * (0.08 + Math.random() * 0.34)), { life: 0.4 + Math.random() * 0.7, size: (0.004 + Math.random() * 0.012) * K, falls: 0.4 * K, drag: 2.4, colour: i % 5 ? [0.72, 0.78, 0.86] : [0.45, 0.2, 0.7], alpha: 0.85 }) },
  /** How far off whatever is in the middle of the picture is */
  range: (from: Vector3, aim: Vector3) => trace(from, aim, 7).far,
  clear() { fx.rounds.length = 0; fx.flash = 0; fx.kick = [0, 0]; fx.lunge = -1e4 },
}
/** What a hand there would come away with */
export function onRack(hand: Vector3, reach: number): Tool | null { for (const k of RACKS) for (const tool of ['knife', 'gun'] as const) { const x = RACK[tool], c = Math.cos(k.yaw), s = Math.sin(k.yaw), z = RACK.hz; if (Math.hypot(hand.x - (k.x + x * c + z * s), hand.y - (k.y + RACK.up), hand.z - (k.z - x * s + z * c)) < reach) return tool } return null }

// ---- The things themselves. Forwards is -Z, and the hand goes round the middle.
const shapes: Partial<Record<Tool | 'rack' | 'hole', BufferGeometry>> = {}
/** Made out of a tin lid, by the look of it, and sharpened on a step */
const knife = () => shapes.knife ??= (() => {
  const kit = new Kit(), s = new Shape(); s.moveTo(0, -0.0021).lineTo(0.0165, -0.0021).quadraticCurveTo(0.0222, -0.0016, 0.0238, 0.0012).lineTo(0.0165, 0.0019).lineTo(0.0125, 0.0015).lineTo(0, 0.0019)
  kit.shape(new ExtrudeGeometry(s, { depth: 0.0005, bevelEnabled: true, bevelSize: 0.0002, bevelThickness: 0.00025, bevelSegments: 1, curveSegments: 8 }), '#dfe6ea', [0.00025, 0, -0.0042], [0, Math.PI / 2, 0]); kit.box([0.0014, 0.0068, 0.0016], '#8d9498', [0, 0, -0.0042]); kit.box([0.0026, 0.0036, 0.011], '#3a2418', [0, -0.0001, 0.0022]); for (const z of [-0.0004, 0.005]) kit.tube([0.0007, 0.0007, 0.0029], '#d2b45c', [0, 0, z], [0, 0, Math.PI / 2], 10); kit.ball(0.0021, '#8d9498', [0, 0, 0.0084]); return kit.build()
})()
/** It takes the same bullets as nothing else in the world */
const gun = () => shapes.gun ??= (() => {
  const kit = new Kit(); kit.box([0.0036, 0.0048, 0.0178], '#2b3238', [0, 0.0026, -0.0062]); kit.box([0.0039, 0.0014, 0.0168], '#454f57', [0, 0.0055, -0.0062]); for (let i = 0; i < 5; i++) kit.box([0.00405, 0.0032, 0.0004], '#171b1f', [0, 0.0042, 0.0004 - i * 0.0009]); kit.tube([0.0013, 0.0013, 0.0032], '#14171a', [0, 0.0033, -0.0162], [Math.PI / 2, 0, 0], 14); kit.box([0.0032, 0.0098, 0.0052], '#7b3f22', [0, -0.0036, 0.0008], [0.22, 0, 0]); kit.ring(0.0024, 0.00045, '#2b3238', [0, -0.0012, -0.0046], [0, Math.PI / 2, 0]); kit.box([0.0007, 0.0016, 0.0006], '#f0f2ea', [0, 0.0069, -0.0136]); kit.box([0.0024, 0.0013, 0.0007], '#1b1f23', [0, 0.0067, 0.0016]); return kit.build()
})()
const rack = () => shapes.rack ??= (() => {
  const { hx, high } = RACK, kit = new Kit(); kit.box([hx * 2, high, 0.007], '#a87646', [0, high / 2, -0.002]); for (let i = 0; i < 4; i++) kit.box([hx * 2 - 0.004, 0.0006, 0.0072], '#7c5330', [0, 0.02 + i * 0.03, -0.0019]); for (const s of [-1, 1]) { kit.box([0.008, high + 0.012, 0.012], '#6e4a2a', [s * hx, high / 2 + 0.004, 0]); kit.box([0.012, 0.006, 0.044], '#6e4a2a', [s * hx, 0.003, 0]) } kit.box([hx * 2 + 0.02, 0.007, 0.014], '#6e4a2a', [0, high + 0.006, 0]); for (const [x, y] of [[RACK.knife, RACK.up - 0.008], [RACK.knife, RACK.up + 0.006], [RACK.gun, RACK.up - 0.004], [RACK.gun, RACK.up + 0.004]]) kit.tube([0.0009, 0.0009, 0.016], '#c9ced1', [x, y, 0.008], [Math.PI / 2, 0, 0], 8); return kit.build()
})()
const steel = () => plastic({ roughness: 0.3, metalness: 0.45, envMapIntensity: 0.9 })
const ToolModel = ({ tool, skin }: { tool: Tool; skin: MeshStandardMaterial }) => <mesh geometry={tool === 'knife' ? knife() : tool === 'gun' ? gun() : tack()} material={skin} castShadow raycast={nothing} dispose={null} />
/** Three knives and three guns, on pegs, and nobody to sign for them. In with the rest of the room. */
export function Racks() {
  const skin = useMemo(steel, []), wood = useMemo(() => plastic({ roughness: 0.75, envMapIntensity: 0.15 }), [])
  return <>{RACKS.map(({ x, y, z, yaw }, i) => <group key={i} name="rack" position={[x, y, z]} rotation={[0, yaw, 0]}>
    <mesh geometry={rack()} material={wood} castShadow receiveShadow raycast={nothing} dispose={null} />
    {[-1, 0, 1].flatMap(n => (['knife', 'gun'] as const).map(tool => <group key={`${tool}${n}`} position={[RACK[tool] + n * (tool === 'knife' ? 0.013 : 0.0135) * (tool === 'gun' ? 1.35 : 1), RACK.up - 0.004, 0.0065]} rotation={tool === 'knife' ? [Math.PI / 2, 0, 0] : [Math.PI / 2, 0, Math.PI / 2]} scale={1.35}><ToolModel tool={tool} skin={skin} /></group>))}
    <Text raycast={nothing} font={FONTS.stencil} position={[RACK.knife, 0.032, 0.0025]} fontSize={0.0115} color="#f6e7c4" anchorX="center" anchorY="middle">KNIVES</Text><Text raycast={nothing} font={FONTS.stencil} position={[RACK.gun, 0.032, 0.0025]} fontSize={0.0115} color="#f6e7c4" anchorX="center" anchorY="middle">GUNS</Text>
    <Text raycast={nothing} position={[0, 0.018, 0.0025]} fontSize={0.0052} color="#f6e7c4" anchorX="center" anchorY="middle">FOR USE ON PEOPLE BIGGER THAN YOU</Text>
  </group>)}</>
}

/** Where one of somebody small's hands is, and which way it is pointing. With a mouse, both are held out where they can see them. */
function handOn(p: Someone, hand: 0 | 1, out: Vector3, turn: Quaternion) { const side = (hand ? p.rightHand : p.leftHand) as { position: readonly number[]; rotation?: readonly number[]; visible?: boolean }, r = side.visible && side.rotation ? side.rotation : p.head.rotation; turn.set(r[0], r[1], r[2], r[3]); if (side.visible) return out.set(side.position[0], side.position[1], side.position[2]).multiplyScalar(0.1); return out.set(hand ? 0.26 : -0.27, -0.25, -0.5).applyQuaternion(turn).multiplyScalar(0.1).add(game.headOf(p, w)) }
function Theirs({ who }: { who: Someone }) {
  const hands = useRef<Array<Group | null>>([null, null]), skin = useMemo(steel, []), arms = who.arms ?? []
  useFrame(() => { const p = game.players.get(who.id) ?? who, here = p.gut === colossal.gut?.who && !!p.chest === !!colossal.gut?.chest && !rideOf(p); hands.current.forEach((g, h) => { if (!g) return; g.visible = here; if (!here) return; handOn(p, h as 0 | 1, v, q); g.position.lerp(v, 0.5); g.quaternion.slerp(q, 0.5) }) })
  return <>{([0, 1] as const).map(h => { const tool = arms[h]; return tool === 'knife' || tool === 'gun' || tool === 'tack' ? <group key={h} ref={g => { hands.current[h] = g }}><ToolModel tool={tool} skin={skin} /></group> : null })}</>
}
/** This player's own, and everybody else's */
function Tools() {
  const mine = useRef<Array<Group | null>>([null, null]), skin = useMemo(steel, []), [all, setAll] = useState<Someone[]>([]), seen = useRef(''), [tools, setTools] = useState<(Tool | null)[]>([null, null]), gl = useThree(s => s.gl)
  useFrame((_, dt) => {
    const armed = game.here().filter(p => p.tiny && p.arms?.some(Boolean)), names = armed.map(p => p.id + p.arms!.join()).join('|') + colossal.tools.join(); if (names !== seen.current) { seen.current = names; setAll(armed); setTools([...colossal.tools]) }
    const out = colossal.tiny && !colossal.by && !colossal.ride && !pilot.sat && !colossal.gut?.way, lunge = Math.min(1, (performance.now() - fx.lunge) / 240), stab = gl.xr.isPresenting ? 0 : Math.sin(lunge * Math.PI)
    mine.current.forEach((g, h) => { fx.kick[h] = Math.max(0, fx.kick[h] - dt * 7); if (!g) return; g.visible = out; if (!out) return; const hand = colossal.hands[h], k = fx.kick[h], cuts = colossal.tools[h] === 'knife'; g.quaternion.copy(hand.turn); g.position.copy(hand.at).add(v.set(cuts ? stab * 0.02 : 0, cuts ? stab * 0.012 : k * 0.003, (cuts ? -stab * 0.055 : 0) + k * 0.006).applyQuaternion(hand.turn)); if (k) g.quaternion.multiply(q.setFromAxisAngle(v.set(1, 0, 0), k * 0.34)); if (cuts && !gl.xr.isPresenting) g.quaternion.multiply(q.setFromAxisAngle(UP, -0.35 * (1 - stab))) })
  })
  return <>{tools.map((tool, h) => <group key={h} ref={g => { mine.current[h] = g }} visible={false}>{tool && <ToolModel tool={tool} skin={skin} />}</group>)}{all.map(p => <Theirs key={p.id} who={p} />)}</>
}
/** Whatever is on its way from one end of the room to the other */
function Rounds() {
  const { lines, balls } = useMemo(() => { const make = (shape: BufferGeometry, material: MeshBasicMaterial | MeshStandardMaterial) => { const m = new InstancedMesh(shape, material, MOST); m.count = 0; m.frustumCulled = false; m.raycast = nothing; return m }; return { lines: make(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false, toneMapped: false })), balls: make(new SphereGeometry(1, 14, 10), new MeshStandardMaterial({ color: '#23272a', roughness: 0.4, emissive: '#ff7a1c', emissiveIntensity: 0.5 })) } }, [])
  useEffect(() => { (lines.material as MeshBasicMaterial).color.setRGB(2.6, 1.9, 0.8); return () => { for (const m of [lines, balls]) { m.geometry.dispose(); m.dispose() } } }, [lines, balls])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05); let a = 0, b = 0, kept = 0; for (const r of fx.rounds) {
      const f = FLIES[r.what]; r.gone += f.fast * dt; if (r.gone >= r.far) { fx.lands(r); continue } fx.rounds[kept++] = r; const head = r.gone, tail = Math.max(0, r.gone - f.long), long = Math.max(0.004, head - tail); q.setFromUnitVectors(AHEAD, r.way); v.copy(r.from).addScaledVector(r.way, (head + tail) / 2)
      if (r.what === 'shell') { balls.setMatrixAt(b++, at.compose(v, q, size.setScalar(f.fat))); specks.add(w.copy(v).multiplyScalar(colossal.K), way.set(0, 0, 0), { life: 0.5, size: 0.008 * colossal.K, grows: 0.02 * colossal.K, colour: [0.6, 0.58, 0.55], alpha: 0.3 }) } else lines.setMatrixAt(a++, at.compose(v, q, size.set(f.fat, f.fat, long)))
    } fx.rounds.length = kept; for (const [m, n] of [[lines, a], [balls, b]] as const) { m.count = n; m.visible = n > 0; if (n) m.instanceMatrix.needsUpdate = true }
  })
  return <><primitive object={lines} /><primitive object={balls} /></>
}

// ---- Holes in giants -----------------------------------------------------------------------------------
/** A ragged edge, a good deal of meat, and then dark. A unit across. */
const hole = () => shapes.hole ??= (() => {
  const g = new TorusGeometry(0.78, 0.34, 14, 46), spot = g.getAttribute('position'), n = spot.count, tint = new Float32Array(n * 3), dark = [0.35, 0.35, 0.5], pale = [2.1, 2, 2]; for (let i = 0; i < n; i++) { v.fromBufferAttribute(spot, i); const a = Math.atan2(v.y, v.x), far = Math.hypot(v.x, v.y), rag = 1 + 0.12 * Math.sin(a * 5 + 1) + 0.09 * Math.sin(a * 11) + 0.05 * Math.sin(a * 19 + 2); v.x *= rag; v.y *= rag; v.z = v.z * (0.72 + 0.3 * Math.sin(a * 7)) + Math.max(0, far - 0.8) * -0.35; spot.setXYZ(i, v.x, v.y, v.z); const k = Math.min(1, Math.max(0, (far - 0.52) * 1.3)) * (0.7 + 0.3 * Math.sin(a * 23)); for (let c = 0; c < 3; c++) tint[i * 3 + c] = dark[c] + (pale[c] - dark[c]) * k }
  g.setAttribute('color', new BufferAttribute(tint, 3)); g.computeVertexNormals(); return g
})()
/** How far down it goes, seen from out here: it is lit from the far end, and the light in there is not steady */
const depths = () => { const m = new MeshBasicMaterial({ transparent: true, polygonOffset: true, polygonOffsetFactor: -3, depthWrite: false }); m.onBeforeCompile = shader => {
  shader.uniforms.uTime = beat; shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vSpot;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSpot = position.xy;')
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vSpot; uniform float uTime;${FLESH_NOISE}`).replace('#include <color_fragment>', /* glsl */`float far = length(vSpot), ragged = meatNoise(vec3(vSpot * 5.0, 3.0)), beat = pow(max(0.0, sin(uTime * 5.4)), 8.0);
      diffuseColor.rgb = mix(vec3(0.05, 0.16, 0.6) * (0.5 + beat), vec3(0.004, 0.008, 0.045), smoothstep(0.0, 0.6, far)) + vec3(0.03, 0.06, 0.26) * smoothstep(0.55, 1.0, far) * (0.4 + ragged); diffuseColor.a = 1.0 - smoothstep(0.86, 1.0, far + ragged * 0.12);`)
}; return m }
const beat = { value: 0 }
function Wounds() {
  const [who, setWho] = useState<string[]>([]), nodes = useRef(new Map<string, Group>()), seen = useRef(''), dark = useMemo(depths, []), drips = useRef(0), pit = useMemo(() => new CircleGeometry(1, 40), [])
  useFrame(({ clock }, dt) => {
    beat.value = clock.elapsedTime; const names = [...fight.wounds.keys()].join(); if (names !== seen.current) { seen.current = names; setWho([...fight.wounds.keys()]) }
    drips.current -= dt; const leak = drips.current <= 0; if (leak) drips.current = 0.09
    for (const [id, node] of nodes.current) { const wound = fight.wounds.get(id), spot = wound && !colossal.gut && id !== game.me ? fight.holeIn(id, node.position, way) : null; node.visible = !!spot; if (!spot || !wound) continue; node.position.addScaledVector(way, -0.004); node.quaternion.setFromUnitVectors(v.set(0, 0, 1), way); const k = wound.deep; node.scale.set((0.012 + k * 0.034), (0.008 + k * 0.034) * (1 + (1 - k) * 0.5), 0.014 + k * 0.022); if (leak && k > 0.2) mess.spray(node.position, k >= 1 ? 2 : 1, 0.16, way) }
  })
  return <>{who.map(id => <group key={id} ref={g => { if (g) nodes.current.set(id, g); else nodes.current.delete(id) }} visible={false} name="wound"><mesh geometry={hole()} material={fleshSkin()} raycast={nothing} dispose={null} /><mesh geometry={pit} material={dark} position={[0, 0, 0.12]} raycast={nothing} /></group>)}</>
}

// ---- And how much of anybody is left, in front of their eyes, for as long as that is news -----------------
const over = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false } as const
let edges: CanvasTexture | null = null
/** Clear in the middle, and not round the outside */
const vignette = () => edges ??= (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const pen = c.getContext('2d')!, g = pen.createRadialGradient(64, 64, 22, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,0.35)'); g.addColorStop(1, 'rgba(255,255,255,1)'); pen.fillStyle = g; pen.fillRect(0, 0, 128, 128); return new CanvasTexture(c) })()
export function Vitals() {
  const root = useRef<Group>(null), red = useRef<Mesh>(null), bar = useRef<Mesh>(null), back = useRef<Group>(null), gl = useThree(s => s.gl), [say, setSay] = useState(''), shown = useRef(0)
  useFrame(({ camera }, dt) => {
    const node = root.current; if (!node) return; camera.getWorldPosition(node.position); camera.getWorldQuaternion(node.quaternion); fx.flash = Math.max(0, fx.flash - dt * 2.6); if (red.current) { red.current.visible = fx.flash > 0.01; (red.current.material as MeshBasicMaterial).opacity = fx.flash * 0.8 }
    const { eaten, health, hits, tiny } = colossalHud.get(), k = eaten ? eaten.chest ? 1 - eaten.gone : Math.min(1 - eaten.gone, eaten.left / 95) : tiny ? hits / MOST_HITS : health / HEALTH, on = gl.xr.isPresenting && (!!eaten || k < 1); if (back.current) back.current.visible = on; if (!on) return
    const words = eaten ? eaten.chest ? 'INSIDE A CHEST' : `${eaten.left}` : tiny ? `${hits} LEFT` : `${health}`; if (words !== say) setSay(words); shown.current += (k - shown.current) * Math.min(1, dt * 8); if (bar.current) { bar.current.scale.x = Math.max(0.001, shown.current); bar.current.position.x = -0.13 * (1 - shown.current); (bar.current.material as MeshBasicMaterial).color.set(k < 0.3 ? '#ff4b3a' : '#2ea3ff') }
  })
  return <group ref={root} name="vitals"><mesh ref={red} position={[0, 0, -0.32]} visible={false} renderOrder={9000} raycast={nothing}><planeGeometry args={[1.5, 1.1]} /><meshBasicMaterial map={vignette()} color={gore('#1238d8')} {...over} /></mesh>
    <group ref={back} position={[0, -0.27, -0.85]} rotation={[-0.3, 0, 0]} visible={false}><mesh renderOrder={9100} raycast={nothing}><planeGeometry args={[0.29, 0.052]} /><meshBasicMaterial color="#10141a" opacity={0.75} {...over} /></mesh><mesh ref={bar} position={[0, -0.012, 0.001]} renderOrder={9101} raycast={nothing}><planeGeometry args={[0.26, 0.014]} /><meshBasicMaterial color="#2ea3ff" {...over} /></mesh><VisorText y={0.012} size={0.02} color="#ffffff" bare>{say || ' '}</VisorText></group></group>
}
/** All of that, out in the room or not: some of it goes on inside of people */
export const ColossalArms = () => <group name="arms"><Tools /><Rounds /><Wounds /></group>
