import { BufferAttribute, BufferGeometry, Color, DataTexture, IcosahedronGeometry, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, RepeatWrapping, Vector3, type IUniform } from 'three'
import { dice } from './cargoTextures'
import { ISLES, SKY, type Isle } from './clouds'

/**
 * What the Clouds are made of: a lot of lumpy balls pushed into each other, lit once, here, and never again. Every one of them is one draw with everything
 * near it, and there is not a light in the place that any of it needs. What changes is how dark it has got, and that is one number.
 */
export const skyLook = { uStorm: { value: 0 } as IUniform<number>, uFlash: { value: 0 } as IUniform<number>, uTime: { value: 0 } as IUniform<number> }
interface Puff { x: number; y: number; z: number; r: number; /** How flat it is */ squash: number; /** Cut into this many: 2 for most of them */ fine: number }

/** Every ball in a cloud. Big ones under each of the places to stand, little ones falling off round the edge, and a few hanging down in the dark. */
export function puffsOf(isle: Isle, seed: number): Puff[] {
  const r = dice(seed), out: Puff[] = [], big = isle.pads[0].hx > 4, n = (a: number, b: number) => a + r() * (b - a)
  for (const p of isle.pads) {
    const top = p.up, cos = Math.cos(p.yaw), sin = Math.sin(p.yaw), place = (x: number, z: number) => ({ x: p.x + x * cos + z * sin, z: p.z - x * sin + z * cos })
    // Enough to cover the whole of the top of it, each at a place of its own
    const wide = Math.max(1, Math.round(p.hx / 2.5)), deep = Math.max(1, Math.round(p.hz / 2.5)), rx = p.hx / wide, rz = p.hz / deep
    for (let i = 0; i < wide; i++) for (let j = 0; j < deep; j++) { const at = place(-p.hx + rx * (2 * i + 1) + n(-0.25, 0.25) * rx, -p.hz + rz * (2 * j + 1) + n(-0.25, 0.25) * rz), size = Math.max(rx, rz) * n(1.38, 1.62), sq = n(0.62, 0.8); out.push({ ...at, r: size, squash: sq, y: top - size * sq * n(0.72, 0.84), fine: big ? 4 : 3 }) }
    const round = Math.round((p.hx + p.hz) * (big ? 1.05 : 1.7))
    for (let i = 0; i < round; i++) { const a = (i + r() * 0.8) / round * 6.283, size = n(0.55, 1.15) * Math.min(2.1, Math.max(0.75, Math.min(p.hx, p.hz) * 0.42)), at = place(Math.cos(a) * (p.hx + size * 0.18), Math.sin(a) * (p.hz + size * 0.18)); out.push({ ...at, r: size, squash: n(0.72, 0.98), y: top - size * n(0.62, 1.15), fine: 2 }) }
  }
  // It hangs off to one side. None of them hang straight.
  const lean = r() * 6.28, lx = Math.cos(lean), lz = Math.sin(lean), body = isle.pads[0], many = big ? 11 : 4
  for (let i = 0; i < many; i++) { const k = (i + 0.6) / many, size = Math.max(0.5, Math.min(body.hx, body.hz) * (0.72 - k * 0.5) * n(0.75, 1.15)), a = r() * 6.28, off = (1 - k) * Math.min(body.hx, body.hz) * 0.7; out.push({ x: Math.cos(a) * off + lx * k * body.hx * 0.45, z: Math.sin(a) * off + lz * k * body.hz * 0.45, r: size, squash: n(0.8, 1), y: -isle.deep * (0.3 + k * 0.75), fine: k < 0.5 && big ? 3 : 2 }) }
  return out
}
const SHAPES = new Map<number, Float32Array>()
const ballOf = (fine: number) => { let has = SHAPES.get(fine); if (!has) { const g = new IcosahedronGeometry(1, fine - 1); SHAPES.set(fine, has = g.getAttribute('position').array as Float32Array); g.dispose() } return has }
/** Lumps on the lumps. Cheap, never repeats anywhere anybody could see it, and the same for everybody. */
const lump = (x: number, y: number, z: number) => Math.sin(x * 1.31 + Math.sin(z * 0.87) * 1.7) * Math.sin(y * 1.57 + Math.sin(x * 0.63) * 1.3) * 0.5 + Math.sin(z * 1.43 + Math.sin(y * 1.1) * 1.5) * 0.3 + Math.sin(x * 3.1 + z * 2.3) * Math.sin(y * 2.9 - x * 1.1) * 0.2

interface Cloth { top: Color; side: Color; belly: Color }
/** All the balls of a few clouds, as one shape, with nothing in it that is inside something else. `flatAt` squashes anything that pokes up through where people stand. */
export function moulded(groups: readonly { puffs: readonly Puff[]; x: number; y: number; z: number; /** What is over this is pressed flat, near enough */ pads?: Isle['pads']; seed: number }[], cloth: Cloth = SKY) {
  const pos: number[] = [], col: number[] = [], nor: number[] = [], p = [new Vector3(), new Vector3(), new Vector3()], n = new Vector3(), m = new Vector3(), tint = new Color()
  for (const { puffs, x: ox, y: oy, z: oz, pads, seed } of groups) {
    const r = dice(seed + 3), inside = (v: Vector3, but: number) => puffs.some((q, i) => i !== but && ((v.x - q.x) ** 2 + (v.z - q.z) ** 2) / (q.r * q.r) + ((v.y - q.y) / (q.r * q.squash)) ** 2 < 0.86)
    puffs.forEach((q, own) => {
      const ball = ballOf(q.fine), turn = r() * 6.28, cos = Math.cos(turn), sin = Math.sin(turn)
      for (let i = 0; i < ball.length; i += 9) {
        for (let k = 0; k < 3; k++) { const v = p[k], bx = ball[i + k * 3], by = ball[i + k * 3 + 1], bz = ball[i + k * 3 + 2]; v.set(bx * cos + bz * sin, by, -bx * sin + bz * cos); const out = 1 + 0.17 * lump((v.x * q.r + q.x + ox) * 1.1, (v.y * q.r + q.y) * 1.3, (v.z * q.r + q.z + oz) * 1.1); v.set(q.x + v.x * q.r * out, q.y + v.y * q.r * q.squash * out, q.z + v.z * q.r * out) }
        if (inside(p[0], own) && inside(p[1], own) && inside(p[2], own)) continue
        for (const v of p) {
          // Which way it faces is what every ball it is anywhere near has to say about it, so two of them run together instead of meeting in a crease
          n.set(0, 0, 0); let deep = 0
          for (const o of puffs) { m.set(v.x - o.x, (v.y - o.y) / o.squash, v.z - o.z).divideScalar(o.r); const d = m.lengthSq(); if (d > 2.6) continue; const w = Math.exp(-2.4 * Math.max(0, d - 0.5)); n.addScaledVector(m, w / o.r); if (d < 1.35) deep += 1.35 - d }
          n.normalize()
          if (pads) for (const pad of pads) { const dx = v.x - pad.x, dz = v.z - pad.z, c = Math.cos(pad.yaw), s = Math.sin(pad.yaw), a = Math.abs(dx * c - dz * s) / (pad.hx + 0.35), b = Math.abs(dx * s + dz * c) / (pad.hz + 0.35); if (a < 1 && b < 1 && v.y > pad.up - 0.02) { v.y = pad.up - 0.02 + Math.min(0.3, (v.y - pad.up) * (0.1 + 0.35 * Math.max(a, b) ** 6)); n.y += 1.2; n.normalize() } }
          let shade = 0; if (pads) for (const q of puffs) { const over = (q.y + q.r * q.squash) - v.y; if (over < 0.15) continue; const dx = q.x - v.x - SKY.sun.x * 1.6, dz = q.z - v.z - SKY.sun.z * 1.6; shade = Math.max(shade, Math.min(1, over * 0.8) * Math.max(0, 1.25 - Math.hypot(dx, dz) / q.r)) }
          const sun = Math.max(0, n.dot(SKY.sun) * 0.72 + 0.28) * (1 - Math.min(0.55, shade * 0.6)), up = n.y * 0.5 + 0.5, grain = lump((v.x + ox) * 5.3, v.y * 4.9, (v.z + oz) * 5.7)
          tint.copy(cloth.belly).lerp(cloth.side, Math.min(1, up * 1.5)).lerp(cloth.top, sun ** 1.5 * 0.92).multiplyScalar(1.03 - Math.min(0.24, Math.max(0, deep - 0.5) * 0.14) + grain * 0.018)
          pos.push(v.x + ox, v.y + oy, v.z + oz); col.push(tint.r, tint.g, tint.b); nor.push(n.x, n.y, n.z)
        }
      }
    })
  }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('color', new BufferAttribute(Float32Array.from(col), 3)); shape.setAttribute('normal', new BufferAttribute(Float32Array.from(nor), 3)); shape.computeBoundingSphere(); return shape
}
/** Everything there is to stand on, in three lots, so that what is behind somebody is not being drawn */
export function isleShapes() {
  const lots: Isle[][] = [[], [], []]; ISLES.forEach(i => lots[i.id === 'home' || i.id.startsWith('step') || i.id === 'jetty' ? 0 : i.x > 20 ? 1 : 2].push(i))
  return lots.map(lot => moulded(lot.map(i => ({ puffs: puffsOf(i, 101 + ISLES.indexOf(i) * 17), x: i.x, y: i.top, z: i.z, pads: i.pads, seed: ISLES.indexOf(i) + 1 }))))
}
/** Cloud that is only there to be looked at: banks of it a long way off, higher on one side than the other, with a gap where the sun gets in */
export function farShape() {
  const r = dice(907), groups = Array.from({ length: 13 }, (_, i) => { const a = i / 13 * 6.28 + r() * 0.35, far = 100 + r() * 22, big = 7 + r() * 9 + (Math.sin(a + 0.7) > 0.3 ? 5 : 0), puffs: Puff[] = Array.from({ length: 6 }, (_, k) => ({ x: (k - 2.5) * big * 0.62 + (r() - 0.5) * 5, y: (r() - 0.2) * big * 0.75, z: (r() - 0.5) * big * 0.7, r: big * (0.55 + r() * 0.5), squash: 0.6 + r() * 0.25, fine: 2 })); const c = Math.cos(a), s = Math.sin(a); return { puffs: puffs.map(p => ({ ...p, x: p.x * c + p.z * s, z: -p.x * s + p.z * c })), x: Math.sin(a) * far, y: -19 + r() * 11, z: Math.cos(a) * far, seed: 300 + i } })
  const haze = SKY.fair.fog; return moulded(groups, { top: SKY.top.clone().lerp(haze, 0.42), side: SKY.side.clone().lerp(haze, 0.5), belly: SKY.belly.clone().lerp(haze, 0.45) })
}
/** The floor of it all, which nobody has ever got to: one sheet, in rings, with a swell on it */
export function seaShape(y: number) {
  const pos: number[] = [], col: number[] = [], index: number[] = [], rings = 26, round = 52, tint = new Color(), high = (x: number, z: number) => lump(x * 0.075, 1.7, z * 0.075) * 5.2 + lump(x * 0.21, 0.4, z * 0.19) * 1.8
  for (let i = 0; i <= rings; i++) for (let j = 0; j < round; j++) { const r = (i / rings) ** 1.35 * 146, a = (j + (i % 2) * 0.5) / round * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r, h = high(x, z), nx = high(x + 1, z) - h, nz = high(x, z + 1) - h, sun = Math.max(0, Math.min(1, 0.55 - nx * SKY.sun.x * 1.5 - nz * SKY.sun.z * 1.5)), far = Math.min(1, r / 120); tint.copy(SKY.belly).lerp(SKY.top, sun * 0.72).lerp(SKY.fair.fog, far * far * 0.9); pos.push(x, y + h - far * 3, z); col.push(tint.r, tint.g, tint.b); if (i < rings) { const a0 = i * round + j, a1 = i * round + (j + 1) % round, b0 = a0 + round, b1 = a1 + round; i % 2 ? index.push(a0, a1, b1, a0, b1, b0) : index.push(a0, a1, b0, a1, b1, b0) } }
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('color', new BufferAttribute(Float32Array.from(col), 3)); shape.setIndex(index); shape.computeVertexNormals(); shape.computeBoundingSphere(); return shape
}

/** Cauliflower, in grey: billows with billows on. It goes round and round without a join, and it is the only picture any of the clouds have got. */
let billows: DataTexture | null = null
export function billowSheet() {
  if (billows) return billows; const n = 128, r = dice(77), data = new Uint8Array(n * n * 4), high = new Float32Array(n * n), lots = [[7, 0.55], [19, 0.28], [52, 0.17]] as const
  for (const [many, k] of lots) { const at = Array.from({ length: many * many }, (_, i) => [(i % many + r() * 0.9) / many * n, (Math.floor(i / many) + r() * 0.9) / many * n]), cell = n / many; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let near = 9; const cx = Math.floor(x / cell), cy = Math.floor(y / cell); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = at[(cy + j + many) % many * many + (cx + i + many) % many]; let dx = Math.abs(q[0] - x), dy = Math.abs(q[1] - y); dx = Math.min(dx, n - dx); dy = Math.min(dy, n - dy); near = Math.min(near, (dx * dx + dy * dy) / (cell * cell)) } high[y * n + x] += Math.max(0, 1 - near) ** 0.7 * k } }
  // Lit from the one side, like everything else up here
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const h = high[y * n + x], lit = (h - high[(y + 2) % n * n + (x + 2) % n]) * 2.2; data.set([h * 255, Math.max(0, Math.min(255, 128 + lit * 255)), 0, 255], (y * n + x) * 4) }
  billows = new DataTexture(data, n, n); billows.wrapS = billows.wrapT = RepeatWrapping; billows.magFilter = LinearFilter; billows.minFilter = LinearMipmapLinearFilter; billows.generateMipmaps = true; billows.needsUpdate = true; return billows
}
/** Chalk, more or less. Nearly all of the light on it was worked out when it was made; this puts the grain on, lets go of the edges, and says what weather it is. */
export function cloudStuff({ hazed = true, grain = 1 } = {}) {
  const m = new MeshBasicMaterial({ vertexColors: true, fog: hazed, toneMapped: false })
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, skyLook, { uBillow: { value: billowSheet() } })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot, vOut, vEye;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSpot = position; vOut = normal; vEye = cameraPosition - ( modelMatrix * vec4( position, 1.0 ) ).xyz;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSpot, vOut, vEye; uniform sampler2D uBillow; uniform float uStorm, uFlash;').replace('#include <color_fragment>', `#include <color_fragment>
      vec3 n = normalize( vOut ); float far = length( vEye );
      // From on top, or from whichever side there is more of. Twice, at sizes that never line up.
      vec2 on = mix( vec2( mix( vSpot.x, vSpot.z, smoothstep( 0.38, 0.62, abs( n.x ) / ( abs( n.x ) + abs( n.z ) + 1e-4 ) ) ), vSpot.y * 1.1 ), vSpot.xz, smoothstep( 0.35, 0.75, abs( n.y ) ) );
      vec2 big = texture2D( uBillow, on * ${(0.051 / grain).toFixed(4)} ).rg, small = texture2D( uBillow, on.yx * ${(0.23 / grain).toFixed(4)} + big.r * 0.05 ).rg;
      float close = 1.0 - smoothstep( 9.0, 34.0, far ), lit = ( big.g - 0.5 ) * 1.25 + ( small.g - 0.5 ) * 0.75 * close, low = ( 0.42 - big.r ) * 0.5 + ( 0.4 - small.r ) * 0.22 * close;
      diffuseColor.rgb *= 1.0 + lit * 0.42; diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * vec3( 0.66, 0.74, 0.84 ), clamp( low * 1.4, 0.0, 0.62 ) );
      // There is no edge to one. It just gets thinner.
      float thin = 1.0 - abs( dot( n, vEye / far ) ); thin = smoothstep( 0.5, 1.0, thin + ( small.r - 0.4 ) * 0.5 ) * smoothstep( 3.0, 14.0, far );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.66, 0.6, 0.52 ), thin * 0.6 );
      float pale = dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) );
      vec3 foul = mix( vec3( pale ), diffuseColor.rgb, 0.35 ) * vec3( 0.29, 0.325, 0.37 );
      diffuseColor.rgb = mix( diffuseColor.rgb, foul, uStorm ) + uFlash * pale * vec3( 0.62, 0.66, 0.72 );`)
  }
  m.customProgramCacheKey = () => 'cloud' + hazed + grain
  return m
}
