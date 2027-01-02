import { AdditiveBlending, BufferAttribute, BufferGeometry, DoubleSide, NormalBlending, ShaderMaterial, type IUniform } from 'three'
import { Cutter } from './arcadeKit'
import { dice } from './cargoTextures'
import { SEA } from './clouds'
import { girthAt, HOUSE, TWIST } from './skyTwister'

/** What the big wind has picked up on its way here, and the wind. A street's worth: nobody has come looking for any of it. */
type V = readonly [number, number, number]
type Pen = Cutter<'flat'>
const pen = (): Pen => new Cutter<'flat'>()

const PAINTS = [{ wall: '#8f9a92', trim: '#d8d2c2', roof: '#4c423c', in: '#b8a98a', floor: '#6b5138' }, { wall: '#a8785f', trim: '#cfc8b6', roof: '#3d4248', in: '#8d9c94', floor: '#5d4a38' }, { wall: '#b3a673', trim: '#e0dac8', roof: '#5a3a30', in: '#a68b83', floor: '#70583f' }] as const
/** A house with the ground off. Everything that was in the front room is still in the front room, more or less. */
export function houseShape(n: number) {
  const p = pen(), r = dice(n * 41 + 7), c = PAINTS[n % PAINTS.length], { hx, hz, tall, door } = HOUSE, t = 0.12
  // What it was stood on, and some of what that was stood on
  p.box('flat', [hx * 2 + 0.3, 0.2, hz * 2 + 0.3], [0, -0.1, 0], c.floor).box('flat', [hx * 2, 0.5, hz * 2], [0, -0.42, 0], '#5b5048'); for (let i = 0; i < 9; i++) p.ball('flat', [0.5 + r() * 0.8, 0.5 + r() * 0.7, 0.5 + r() * 0.8], [(r() - 0.5) * hx * 1.8, -0.8 - r() * 0.5, (r() - 0.5) * hz * 1.8], i % 2 ? '#4b3a2b' : '#3f3225', 0, [r(), r(), r()])
  for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * hx * 1.5, z = (r() - 0.5) * hz * 1.5; p.rod('flat', [x, -0.8, z], [x + (r() - 0.5) * 0.7, -2.1 - r() * 0.8, z + (r() - 0.5) * 0.7], 0.06, '#6e7471', 6) }
  for (let i = 0; i < 9; i++) p.box('flat', [0.52, 0.012, hz * 2 - 0.1], [-hx + 0.3 + i * 0.545, 0.004, 0], i % 2 ? c.floor : '#7b6246')
  // Walls: outside one colour and inside another, with a hole left wherever there was a window
  const wall = (along: number, x: number, z: number, turned: boolean, holes: readonly (readonly [at: number, half: number, low: number, high: number])[]) => {
    const bit = (from: number, to: number, low: number, high: number) => { if (to - from < 0.01 || high - low < 0.01) return; const mid = (from + to) / 2, wide = to - from, y = (low + high) / 2, size = (d: number): V => turned ? [d, high - low, wide] : [wide, high - low, d], out = turned ? [Math.sign(x), 0] : [0, Math.sign(z)], place = (k: number): V => turned ? [x + out[0] * k, y, mid] : [mid, y, z + out[1] * k]; p.box('flat', size(t / 2), place(t / 4), c.wall); p.box('flat', size(t / 2), place(-t / 4), c.in) }
    let from = -along; for (const [at, half, low, high] of holes) { bit(from, at - half, 0, tall); bit(at - half, at + half, 0, low); bit(at - half, at + half, high, tall); from = at + half } bit(from, along, 0, tall)
    for (const [at, half, low, high] of holes) for (const [a, b, y, h] of [[at - half, 0.07, (low + high) / 2, high - low + 0.1], [at + half, 0.07, (low + high) / 2, high - low + 0.1], [at, half * 2 + 0.1, high, 0.08], [at, half * 2 + 0.1, Math.max(0.03, low), 0.06]] as const) { const o = turned ? Math.sign(x) * 0.03 : Math.sign(z) * 0.03; p.box('flat', turned ? [t + 0.06, h, b] : [b, h, t + 0.06], turned ? [x + o, y, a] : [a, y, z + o], c.trim) }
  }
  wall(hx, 0, hz, false, [[0, door, 0, 2.15]]); wall(hx, 0, -hz, false, [[0.9, 0.55, 0.95, 1.9]]); wall(hz, hx, 0, true, [[-0.4, 0.6, 0.95, 1.9]]); wall(hz, -hx, 0, true, [[0.9, 0.6, 0.95, 1.9]])
  for (let i = 0; i < 8; i++) for (const s of [-1, 1]) p.box('flat', [0.02, 0.02, hz * 2 + 0.16], [s * (hx + 0.07), 0.22 + i * 0.32, 0], c.trim)
  // Ceiling, and a roof over that with some of the tiles still on
  p.box('flat', [hx * 2, 0.06, hz * 2], [0, tall + 0.03, 0], '#c9c0ad'); const high = 1.5; for (const s of [-1, 1]) { p.plate('flat', s > 0 ? [[hx + 0.45, tall - 0.08, hz + 0.4], [hx + 0.45, tall - 0.08, -hz - 0.4], [0, tall + high, -hz - 0.4], [0, tall + high, hz + 0.4]] : [[-hx - 0.45, tall - 0.08, -hz - 0.4], [-hx - 0.45, tall - 0.08, hz + 0.4], [0, tall + high, hz + 0.4], [0, tall + high, -hz - 0.4]], c.roof, q => [q[0], q[2]])
    const under: V[] = s > 0 ? [[hx + 0.45, tall - 0.1, -hz - 0.4], [hx + 0.45, tall - 0.1, hz + 0.4], [0, tall + high - 0.03, hz + 0.4], [0, tall + high - 0.03, -hz - 0.4]] : [[-hx - 0.45, tall - 0.1, hz + 0.4], [-hx - 0.45, tall - 0.1, -hz - 0.4], [0, tall + high - 0.03, -hz - 0.4], [0, tall + high - 0.03, hz + 0.4]]; p.plate('flat', under, '#4b3c2e', q => [q[0], q[2]])
    for (let i = 0; i < 26; i++) { if (r() < 0.2) continue; const k = 0.1 + r() * 0.85, z = (r() * 2 - 1) * hz; p.box('flat', [0.62, 0.035, 0.5], [s * (hx + 0.45) * (1 - k), tall - 0.05 + (high + 0.08) * k, z], i % 3 ? c.roof : '#55494a', [0, (r() - 0.5) * 0.15, -s * Math.atan2(high + 0.08, hx + 0.45)]) } }
  for (const s of [-1, 1]) { const tri: V[] = s > 0 ? [[-hx, tall, hz], [hx, tall, hz], [0, tall + high - 0.12, hz]] : [[hx, tall, -hz], [-hx, tall, -hz], [0, tall + high - 0.12, -hz]]; p.plate('flat', tri, c.wall, q => [q[0], q[1]]) }
  p.box('flat', [0.5, 1.5, 0.5], [1.3, tall + 1.2, -1.2], '#7a4a3c').box('flat', [0.6, 0.14, 0.6], [1.3, tall + 1.98, -1.2], '#6a3f33')
  // The front step is still on, and so is the number
  p.box('flat', [1.9, 0.14, 0.9], [0, -0.1, hz + 0.5], '#8d8a80').box('flat', [0.2, 0.24, 0.02], [door + 0.3, 1.5, hz + 0.1], '#2f3438'); for (const s of [-1, 1]) p.rod('flat', [s * 0.85, -0.1, hz + 0.86], [s * 0.85, 0.85, hz + 0.86], 0.03, c.trim, 6)
  // A rug, a settee, a table with a lamp on it, a picture that has gone crooked, and the television
  p.box('flat', [1.9, 0.02, 2.3], [0.1, 0.02, 0.3], ['#7d3b34', '#3f5a62', '#5d6b41'][n % 3]).box('flat', [1.5, 0.022, 1.9], [0.1, 0.022, 0.3], ['#b08c5c', '#a89a7a', '#c2ab74'][n % 3]).box('flat', [0.78, 0.4, 1.7], [2.02, 0.22, 0.95], '#6d5a4b').box('flat', [0.22, 0.55, 1.7], [2.33, 0.6, 0.95], '#74604f'); for (const z of [0.15, 1.75]) p.box('flat', [0.78, 0.58, 0.16], [2.02, 0.32, z], '#64523f')
  p.box('flat', [0.62, 0.05, 0.62], [-2.05, 0.62, -0.65], '#75553a'); for (const x of [-2.3, -1.8]) for (const z of [-0.9, -0.4]) p.rod('flat', [x, 0, z], [x, 0.6, z], 0.025, '#5b4230', 5); p.rod('flat', [-2.05, 0.64, -0.65], [-2.05, 0.95, -0.65], 0.03, '#8c7a50', 7).rod('flat', [-2.05, 0.93, -0.65], [-2.05, 1.2, -0.65], 0.17, '#e6cf94', 10, 0.1)
  p.box('flat', [0.7, 0.52, 0.03], [-1.0, 1.55, -hz + 0.1], '#6b4a2b', [0, 0, 0.16]).box('flat', [0.58, 0.4, 0.035], [-1.0, 1.55, -hz + 0.105], '#7f97a0', [0, 0, 0.16]).box('flat', [0.8, 0.45, 0.42], [0.5, 0.23, -hz + 0.35], '#4f3a29').box('flat', [0.62, 0.46, 0.4], [0.5, 0.69, -hz + 0.35], '#2b2926').box('flat', [0.5, 0.34, 0.02], [0.47, 0.7, -hz + 0.56], '#9fb0a6')
  return p.build()[0].shape
}
/** A little green crate with something in it: the box, and the glow that comes out between the slats */
export function crateShapes() {
  const p = pen(), g = pen(), s = 0.5; g.box('flat', [s * 0.84, s * 0.84, s * 0.84], [0, s / 2, 0], '#ffffff'); for (const y of [0.05, 0.25, 0.45]) for (const k of [-1, 1]) p.box('flat', [s, 0.11, 0.035], [0, y, k * s / 2], '#7a6442').box('flat', [0.035, 0.11, s], [k * s / 2, y, 0], '#6c5839'); for (const x of [-1, 1]) for (const z of [-1, 1]) p.box('flat', [0.07, s + 0.02, 0.07], [x * s / 2, s / 2, z * s / 2], '#4f4a41'); for (const x of [-0.17, 0, 0.17]) p.box('flat', [0.12, 0.03, s], [x, s + 0.01, 0], '#7a6442')
  return { box: p.build()[0].shape, glow: g.build()[0].shape }
}

// ---- Loose ----------------------------------------------------------------------------------------------------------------
function road(p: Pen, n: number) { const r = dice(n + 80); p.box('flat', [5, 0.34, 7.5], [0, 0, 0], '#3b3c3d').box('flat', [5.2, 0.4, 7.2], [0, -0.3, 0], '#5a4a39'); for (let i = 0; i < 4; i++) p.box('flat', [0.16, 0.02, 1.1], [0, 0.18, -2.8 + i * 1.9], '#d5b64a'); for (const s of [-1, 1]) { p.box('flat', [0.12, 0.02, 7.3], [s * 2.1, 0.18, 0], '#c9c7bd').box('flat', [0.34, 0.2, 7.4], [s * 2.6, 0.16, 0], '#8b8a84') } for (let i = 0; i < 12; i++) p.ball('flat', [0.4 + r() * 0.6, 0.4 + r() * 0.5, 0.4 + r() * 0.6], [(r() - 0.5) * 4.6, -0.55 - r() * 0.5, (r() > 0.5 ? 1 : -1) * r() * 3.6], i % 2 ? '#4b3a2b' : '#55504a', 0, [r(), r(), 0]); if (n % 2) p.rod('flat', [2.5, 0, 1], [2.55, 4.1, 1.1], 0.06, '#6b6f70', 7).rod('flat', [2.55, 4.05, 1.1], [1.4, 4.4, 1.1], 0.045, '#6b6f70', 6).box('flat', [0.6, 0.1, 0.24], [1.2, 4.38, 1.1], '#55585a') }
function tree(p: Pen, n: number) { const r = dice(n + 12); p.rod('flat', [0, -0.9, 0], [0.1, 2.3, 0.05], 0.2, '#5a4632', 7, 0.11); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.28 + r(); p.rod('flat', [0, -0.8, 0], [Math.sin(a) * (0.6 + r() * 0.5), -1.3 - r() * 0.4, Math.cos(a) * (0.6 + r() * 0.5)], 0.07, '#4b3a2a', 5, 0.02) } for (let i = 0; i < 6; i++) p.ball('flat', [0.6 + r() * 0.5, 0.55 + r() * 0.4, 0.6 + r() * 0.5], [(r() - 0.5) * 1.3, 2.3 + r() * 1.3, (r() - 0.5) * 1.3], i % 2 ? '#4f5c34' : '#5f6a3c', 1) }
function car(p: Pen, n: number) { const c = ['#7d3a30', '#4e6470', '#8b8364'][n % 3]; p.box('flat', [1.6, 0.5, 3.8], [0, 0.5, 0], c).box('flat', [1.42, 0.48, 1.9], [0, 0.97, 0.15], '#22282b').box('flat', [1.46, 0.08, 1.7], [0, 1.24, 0.15], c).box('flat', [1.64, 0.14, 0.12], [0, 0.36, -1.94], '#a6a8a5').box('flat', [1.64, 0.14, 0.12], [0, 0.36, 1.94], '#a6a8a5'); for (const x of [-0.78, 0.78]) for (const z of [-1.2, 1.2]) p.rod('flat', [x - 0.11, 0.3, z], [x + 0.11, 0.3, z], 0.33, '#1d1d1d', 12).rod('flat', [x - 0.12, 0.3, z], [x + 0.12, 0.3, z], 0.16, '#8d9090', 8); for (const x of [-0.55, 0.55]) p.box('flat', [0.26, 0.14, 0.03], [x, 0.58, -1.91], '#e7dfb8').box('flat', [0.26, 0.12, 0.03], [x, 0.58, 1.91], '#8c2f26') }
function fence(p: Pen) { for (let i = 0; i < 9; i++) p.box('flat', [0.14, 1.1 + i % 3 * 0.05, 0.03], [-1.4 + i * 0.35, 0, 0], i % 4 ? '#c9c5b6' : '#b2ad9c', [0, 0, i % 5 ? 0 : 0.12]); for (const y of [-0.3, 0.3]) p.box('flat', [3.1, 0.09, 0.04], [0, y, 0.035], '#a9a493') }
function cow(p: Pen) { p.ball('flat', [0.5, 0.52, 0.95], [0, 1, 0], '#d9d4c8', 1).ball('flat', [0.3, 0.32, 0.42], [0, 1.32, -1.12], '#ddd8cc', 1).ball('flat', [0.19, 0.17, 0.18], [0, 1.22, -1.48], '#c29a8c', 1).ball('flat', [0.36, 0.3, 0.4], [0.28, 1.22, 0.2], '#2c2926', 1).ball('flat', [0.3, 0.34, 0.34], [-0.32, 0.98, -0.3], '#2c2926', 1).ball('flat', [0.18, 0.14, 0.22], [0, 0.55, 0.45], '#c99a90', 1); for (const x of [-0.27, 0.27]) for (const z of [-0.6, 0.62]) p.rod('flat', [x, 0.75, z], [x * 1.7, -0.05, z * 1.5], 0.1, '#cfcabd', 6, 0.075); for (const s of [-1, 1]) p.rod('flat', [s * 0.16, 1.58, -1.1], [s * 0.3, 1.78, -1.12], 0.045, '#a59c84', 5, 0.015).ball('flat', [0.16, 0.06, 0.09], [s * 0.38, 1.44, -1.05], '#2c2926', 0); p.rod('flat', [0, 1.25, 0.9], [0.25, 0.7, 1.3], 0.03, '#cfcabd', 4) }
function post(p: Pen) { p.rod('flat', [0, -1.2, 0], [0, 0.4, 0], 0.06, '#6a5439', 6).box('flat', [0.28, 0.26, 0.5], [0, 0.52, 0], '#6d7b84').rod('flat', [0, 0.65, -0.25], [0, 0.65, 0.25], 0.14, '#6d7b84', 10).box('flat', [0.02, 0.2, 0.1], [0.16, 0.74, 0.1], '#a13c2f') }
function bath(p: Pen) { p.box('flat', [0.8, 0.1, 1.7], [0, 0.1, 0], '#d8d6cc'); for (const s of [-1, 1]) p.box('flat', [0.09, 0.55, 1.7], [s * 0.4, 0.36, 0], '#dedcd2').box('flat', [0.85, 0.55, 0.09], [0, 0.36, s * 0.83], '#d2d0c6'); for (const x of [-0.3, 0.3]) for (const z of [-0.65, 0.65]) p.ball('flat', [0.07, 0.1, 0.07], [x, 0, z], '#a08a4c', 0); p.rod('flat', [0, 0.6, 0.78], [0, 0.85, 0.7], 0.03, '#a9abab', 6) }
const KINDS = { road0: (p: Pen) => road(p, 0), road1: (p: Pen) => road(p, 1), tree0: (p: Pen) => tree(p, 0), tree1: (p: Pen) => tree(p, 1), car0: (p: Pen) => car(p, 0), car1: (p: Pen) => car(p, 1), fence, cow, post, bath } as const
export type Loose = keyof typeof KINDS
export const looseShapes = () => Object.fromEntries((Object.keys(KINDS) as Loose[]).map(k => { const p = pen(); KINDS[k](p); return [k, p.build()[0].shape] })) as Record<Loose, BufferGeometry>
export interface Flying { kind: Loose; r: number; y: number; from: number; quick: number; spin: V; size: number }
/** Where each of them goes round: the heavy things low down and slowly, and the rest wherever there was room */
export const FLYING: readonly Flying[] = (() => {
  const r = dice(515), many: readonly Loose[] = ['road0', 'road1', 'road0', 'road1', 'road1', 'car0', 'car1', 'car0', 'tree0', 'tree1', 'tree0', 'tree1', 'tree0', 'tree1', 'fence', 'fence', 'fence', 'fence', 'fence', 'cow', 'cow', 'post', 'post', 'bath', 'bath', 'tree1']
  return many.map((kind, i) => { const heavy = kind.startsWith('road'), y = heavy ? -14 + i * 13 + r() * 5 : -18 + r() * 70; return { kind, y, r: girthAt(y) + (heavy ? 7 : 3) + r() * 9, from: r() * 6.283, quick: (heavy ? 0.42 : 0.7) + r() * 0.35, spin: [(r() - 0.5) * (heavy ? 0.35 : 1.5), (r() - 0.5) * (heavy ? 0.3 : 1.3), (r() - 0.5) * (heavy ? 0.35 : 1.4)], size: 0.9 + r() * 0.35 } })
})()

// ---- The wind itself --------------------------------------------------------------------------------------------------------
export interface Funnel { uTime: IUniform<number>; uForce: IUniform<number>; uDark: IUniform<number> }
/** One sleeve of it. There are three, one inside the next, and they do not go round at the same speed. */
export function funnelShape(more: number) {
  const pos: number[] = [], uv: number[] = [], index: number[] = [], rings = 40, round = 40; for (let i = 0; i <= rings; i++) { const k = i / rings, y = SEA - 3 + (TWIST.top + 6 - SEA) * k, r = girthAt(y) * more; for (let j = 0; j <= round; j++) { const a = j / round * 6.28318; pos.push(Math.sin(a) * r, y, Math.cos(a) * r); uv.push(j / round, k); if (i < rings && j < round) { const q = i * (round + 1) + j; index.push(q, q + round + 1, q + 1, q + 1, q + round + 1, q + round + 2) } } }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); g.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); g.setIndex(index); return g
}
export function funnelStuff(by: Funnel, layer: number) {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: layer === 9 ? AdditiveBlending : NormalBlending, uniforms: { ...by, uLayer: { value: layer } },
    vertexShader: `uniform float uTime, uForce; varying vec2 vAt; varying float vRim;
      void main() { vAt = uv; vec3 p = position; float k = ( p.y - ${SEA.toFixed(1)} ) / ${(TWIST.top - SEA).toFixed(1)}; p.xz *= 0.25 + 0.75 * uForce + sin( uv.x * 12.566 + k * 9.0 - uTime * 3.1 ) * 0.05;
        p.x += sin( uTime * 0.43 + k * 3.1 ) * 9.0 * k * k; p.z += cos( uTime * 0.37 + k * 2.3 ) * 8.0 * k * k; vec4 w = modelMatrix * vec4( p, 1.0 ); vec3 n = normalize( vec3( position.x, 0.0, position.z ) ); vRim = abs( dot( normalize( cameraPosition.xz - w.xz ), n.xz ) ); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform float uTime, uForce, uDark, uLayer; varying vec2 vAt; varying float vRim;
      float h( vec2 p ) { return fract( sin( dot( p, vec2( 127.1, 311.7 ) ) ) * 43758.5453 ); }
      float n( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f ); float wx = 14.0; vec2 a = vec2( mod( i.x, wx ), i.y ), b = vec2( mod( i.x + 1.0, wx ), i.y ); return mix( mix( h( a ), h( b ), f.x ), mix( h( a + vec2( 0.0, 1.0 ) ), h( b + vec2( 0.0, 1.0 ) ), f.x ), f.y ); }
      void main() { float turn = uTime * ( 0.34 + uLayer * 0.1 ); vec2 p = vec2( fract( vAt.x - turn + vAt.y * ( 2.1 - uLayer * 0.3 ) ) * 14.0, vAt.y * 9.0 - uTime * 0.7 );
        float cloud = n( p ) * 0.58 + n( vec2( p.x, p.y * 3.1 + 4.0 ) ) * 0.42; float band = smoothstep( 0.26, 0.76, cloud ); float ends = smoothstep( 0.0, 0.05, vAt.y ) * ( 1.0 - smoothstep( 0.74, 1.0, vAt.y ) );
        float a = ( 0.42 + 0.56 * band ) * ends * uForce * mix( 0.5, 1.0, vRim ) * ( 1.0 - uLayer * 0.17 ); vec3 c = mix( vec3( 0.13, 0.115, 0.10 ), vec3( 0.42, 0.37, 0.31 ), band * 0.7 + vAt.y * 0.3 ) * ( 1.0 - uDark * 0.55 ); gl_FragColor = vec4( c, a );
        #include <colorspace_fragment>
      }`,
  })
}
