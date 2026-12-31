import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, InstancedMesh, Matrix4, MeshStandardMaterial, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, Vector3, Vector4, type Group } from 'three'
import { specks } from '@/lib/burstsOf'
import { colossal, colossalHud } from '@/lib/colossal'
import { game, HOLD } from '@/lib/colossalGame'
import { stains } from '@/lib/colossalStains'
import { daylight } from './ColossalRoom'

/** WHERE IT GETS TO. The mess is in ColossalBits; this is what it gets on: hands, whoever is being held in one, and your face. */
const SPLATS = 12, FADES = 5.5, WET = 15, BLOBS = 11, nothing = () => {}, v = new Vector3(), u = new Vector3(), q = new Quaternion(), at = new Matrix4(), size = new Vector3(), spread = (n: number) => (Math.random() - 0.5) * 2 * n
/** Who has it all over which hand, and for how much longer */
const wet = new Map<string, { who: string; hand: 0 | 1; left: number; drip: number }>(), splats = Array.from({ length: SPLATS }, () => new Vector4(0, 0, 0, -1)), ages = new Float32Array(SPLATS).fill(99); let next = 0
export const gore = {
  /** On the inside of the visor. `n` lots of it. */
  splash(n: number) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, far = 0.28 + Math.random() * 0.62; splats[next].set(Math.cos(a) * far * 1.25, Math.sin(a) * far * 0.8 + 0.12, 0.07 + Math.random() * 0.15, Math.random() * 40); ages[next] = -Math.random() * 0.12; next = (next + 1) % SPLATS } },
  /** What comes out of the back of a hoover */
  puff(from: Vector3, k: number) { const { K } = colossal, here = from.clone().multiplyScalar(K); for (let i = 0; i < 14 + k * 34; i++) specks.add(here, v.set(spread(0.5), Math.random() * 0.5, spread(0.5)).multiplyScalar(K * (0.3 + k)), { life: 0.9 + Math.random() * 1.4, size: (0.012 + Math.random() * 0.02) * K, grows: 0.09 * K, drag: 2.4, falls: 0.05 * K, colour: [0.4, 0.35, 0.29], alpha: 0.34 }) },
  /** Somebody went everywhere, there. Any hand that was round them has it on it, and anybody close enough gets some in the eye. */
  got(from: Vector3, head: Vector3, big = 1) {
    const mark = (who: string, hand: 0 | 1, p: Vector3) => { if (p.distanceTo(from) < 0.2 * big) wet.set(who + hand, { who, hand, left: WET, drip: 0 }) }
    if (!colossal.tiny) for (const h of [0, 1] as const) mark(game.me, h, colossal.hands[h].at); for (const p of game.here()) if (!p.tiny) for (const h of [0, 1] as const) mark(p.id, h, game.handOf(p, h, u))
    const near = head.distanceTo(from) / big; if (near < 0.75) gore.splash(Math.round((colossal.tiny ? 9 : 6) * (1 - near / 0.75)) + 1)
  },
  clear() { wet.clear(); ages.fill(99) },
}
/** Cracks, with something lit behind them: how near the edge of a cell anywhere is, where the cells are all over the place */
const CRACKS = /* glsl */`
  vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i).x, h2(i + vec2(1, 0)).x, f.x), mix(h2(i + vec2(0, 1)).x, h2(i + vec2(1, 1)).x, f.x), f.y); }
  float crack(vec2 p) { p += (vec2(n2(p * 3.0), n2(p * 3.0 + 9.0)) - 0.5) * 0.45; vec2 g = floor(p), f = fract(p); float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); float d = length(o + h2(g + o) - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }`
/** One of these over the head and one over the rest, of anybody who is being squeezed */
const swelling = () => new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, uniforms: { uK: { value: 0 }, uT: { value: 0 } },
  vertexShader: 'varying vec3 vP; varying vec3 vN; void main() { vP = position; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `varying vec3 vP; varying vec3 vN; uniform float uK; uniform float uT; ${CRACKS} void main() { vec3 n = normalize(vP); vec2 at = vec2(atan(n.x, n.z) * 1.6, n.y * 2.6); float wide = 0.02 + uK * 0.16, c = 1.0 - smoothstep(0.0, wide, crack(at * 1.5)); float on = step(n2(at * 1.3 + 4.0), uK * 1.25); float beat = 0.65 + 0.35 * sin(uT * (6.0 + uK * 22.0)); float rim = pow(1.0 - abs(vN.z), 2.0) * uK * 0.5; gl_FragColor = vec4(vec3(0.12, 0.62, 2.4) * (c * on * (0.5 + uK * 1.6) * beat + rim), 1.0); }` })
function Squeezed() {
  const roots = useRef<Array<Group | null>>([]), skins = useMemo(() => [0, 1].map(swelling), []); useEffect(() => () => { for (const m of skins) m.dispose() }, [skins])
  useFrame(({ clock }) => {
    let n = 0; const show = (p: Vector3, k: number) => { const node = roots.current[n], skin = skins[n]; if (!node || !skin) return; n++; node.visible = true; node.position.copy(p); node.position.y += HOLD; node.scale.setScalar(1 + k * 0.42 + Math.sin(clock.elapsedTime * (8 + k * 30)) * 0.02 * k); skin.uniforms.uK.value = k; skin.uniforms.uT.value = clock.elapsedTime }
    if (colossal.has && game.squeeze.share > 0.04) show(colossal.hands[colossal.has.hand].at, game.squeeze.share); for (const [who, g] of game.grips) { const by = g.by === game.me ? null : game.players.get(g.by); if (who !== game.me && by && g.squeeze > 0.04) show(game.handOf(by, g.hand, u), g.squeeze) } for (; n < 2; n++) { const node = roots.current[n]; if (node) node.visible = false }
  })
  return <>{skins.map((s, i) => <group key={i} ref={g => { roots.current[i] = g }} visible={false}><mesh material={s} raycast={nothing}><sphereGeometry args={[0.0285, 26, 18]} /></mesh><mesh material={s} position={[0, -0.046, 0]} scale={[1, 1.25, 0.9]} raycast={nothing}><sphereGeometry args={[0.027, 26, 18]} /></mesh></group>)}</>
}
/** Two hands each, for as many as four of them */
const HANDS = 8, places = Array.from({ length: BLOBS }, (_, i) => { const y = 1 - (i + 0.5) / BLOBS * 2, r = Math.sqrt(1 - y * y), a = i * 2.4; return { aim: new Vector3(Math.cos(a) * r, y, Math.sin(a) * r), size: 0.009 + (i * 0.618 % 1) * 0.016 } })
export function ColossalGore() {
  const blobs = useMemo(() => { const m = new InstancedMesh(new SphereGeometry(1, 14, 10), new MeshStandardMaterial({ color: '#0a3fd0', emissive: '#06186a', emissiveIntensity: 0.5, roughness: 0.06, envMap: daylight(), envMapIntensity: 0.7 }), HANDS * BLOBS); m.count = 0; m.frustumCulled = false; m.raycast = nothing; return m }, []); useEffect(() => () => { blobs.geometry.dispose(); (blobs.material as MeshStandardMaterial).dispose(); blobs.dispose() }, [blobs])
  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05), { K } = colossal; stains.step(dt, K); let n = 0
    for (const [key, w] of wet) {
      if ((w.left -= dt) <= 0) { wet.delete(key); continue } const own = w.who === game.me, p = own ? null : game.players.get(w.who); if (own ? colossal.tiny : !p || p.tiny) { wet.delete(key); continue } if (n + BLOBS > HANDS * BLOBS) break
      if (own) v.copy(colossal.hands[w.hand].at); else game.handOf(p!, w.hand, v); q.copy(own ? colossal.hands[w.hand].turn : q.identity()); const k = Math.min(1, w.left / 4), round = own ? 0.06 : 0.08
      for (const b of places) { u.copy(b.aim).multiplyScalar(round).applyQuaternion(q).add(v); const s = b.size * k; blobs.setMatrixAt(n++, at.compose(u, q.identity(), size.set(s, s * 1.25, s))); if (own) q.copy(colossal.hands[w.hand].turn) }
      // It drips, less and less, and what it drips on stays dripped on
      if ((w.drip -= dt) <= 0) { w.drip = 0.07 + (1 - w.left / WET) * 0.5; u.copy(v).add(size.set(spread(0.05), -0.06, spread(0.05))); specks.add(u.clone().multiplyScalar(K), size.set(0, 0, 0), { life: 0.7, size: 0.006 * K, falls: 3.2 * K, drag: 0.2, colour: [0.02, 0.09, 0.6], alpha: 0.95 }); if (v.y < 1.6) stains.dab(u, 0.012 + Math.random() * 0.012, { arms: 3, strong: 0.7 }) }
    }
    blobs.count = n; blobs.visible = n > 0; if (n) blobs.instanceMatrix.needsUpdate = true
  })
  return <group name="gore"><primitive object={blobs} /><Squeezed /></group>
}
/** On the inside of your eyes, near enough: the same in each of them, so there is nothing to focus on. It runs, it thins, and it goes. */
export function ScreenGore() {
  const made = useMemo(() => { const skin = new ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uS: { value: splats }, uA: { value: ages }, uK: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy * 1.4; gl_Position = projectionMatrix * vec4(position.xy * 1.6, -1.0, 1.0); }',
    fragmentShader: `varying vec2 vAt; uniform vec4 uS[${SPLATS}]; uniform float uA[${SPLATS}]; uniform float uK; uniform float uT; ${CRACKS}
      void main() {
        float wet = 0.0, edge = 0.0;
        for (int i = 0; i < ${SPLATS}; i++) {
          float age = uA[i]; if (age < 0.0 || age > ${FADES.toFixed(1)}) continue; vec4 s = uS[i]; float fade = 1.0 - smoothstep(${(FADES * 0.45).toFixed(2)}, ${FADES.toFixed(1)}, age), run = age * age * 0.012 + age * 0.02; vec2 p = vAt - s.xy + vec2(0.0, run); float r = s.z * min(1.0, age * 14.0);
          float a = atan(p.y, p.x), rough = 0.62 + 0.75 * n2(vec2(a * 2.2 + s.w, s.w)) * n2(vec2(a * 5.0 - s.w, 3.0)) + 0.2 * n2(p * 30.0 + s.w); float d = length(p) / (r * rough);
          float x = (p.x + (n2(vec2(p.y * 9.0, s.w)) - 0.5) * 0.03), lane = floor(x / 0.045 + s.w), hang = r * 0.5 + run * (0.5 + 2.6 * h2(vec2(lane, s.w)).x); float drip = step(abs(x), r * 0.6) * smoothstep(0.013, 0.007, abs(fract(x / 0.045 + s.w) - 0.5) * 0.045) * step(-p.y, hang + r * 0.3) * step(p.y, 0.0);
          float m = max(1.0 - smoothstep(0.86, 1.0, d), drip) * fade; edge = max(edge, m * smoothstep(0.55, 0.95, d) * (1.0 - drip)); wet = max(wet, m);
        }
        vec3 c = mix(vec3(0.015, 0.09, 0.62), vec3(0.03, 0.2, 1.0), edge) + pow(n2(vAt * 14.0), 6.0) * 0.7; float alpha = wet * (0.72 + edge * 0.2);
        if (uK > 0.02) { float far = length(vAt * vec2(0.8, 1.05)), reach = 1.25 - uK * 1.05; float on = smoothstep(reach, reach + 0.35, far + (n2(vAt * 4.0) - 0.5) * 0.3); float line = (1.0 - smoothstep(0.0, 0.03 + uK * 0.07, crack(vAt * 3.4))) * on, beat = 0.7 + 0.3 * sin(uT * (6.0 + uK * 20.0)); float dark = smoothstep(reach + 0.1, 1.5, far) * uK * 0.8; vec3 lit = vec3(0.16, 0.66, 2.0) * beat; c = mix(mix(c, vec3(0.0, 0.02, 0.12), dark * (1.0 - wet)), lit, line); alpha = max(max(alpha, dark), line * 0.95); }
        if (alpha < 0.01) discard; gl_FragColor = vec4(c, alpha);
      }` }); return { skin, sheet: new PlaneGeometry(2, 2) } }, []), root = useRef<Group>(null), k = useRef(0)
  useEffect(() => () => { made.skin.dispose(); made.sheet.dispose() }, [made])
  useFrame(({ clock }, dt) => { let any = false; for (let i = 0; i < SPLATS; i++) if (ages[i] < FADES) { ages[i] += Math.min(dt, 0.05); any = true } const want = colossalHud.get().grip?.squeeze ?? 0; k.current += (want - k.current) * Math.min(1, dt * 7); made.skin.uniforms.uK.value = k.current; made.skin.uniforms.uT.value = clock.elapsedTime; if (root.current) root.current.visible = any || k.current > 0.02 })
  return <group ref={root} visible={false} name="splashed"><mesh geometry={made.sheet} material={made.skin} frustumCulled={false} renderOrder={990} raycast={nothing} /></group>
}
