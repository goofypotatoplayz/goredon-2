import { dnaText } from '@/lib/owner'
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { AdditiveBlending, HemisphereLight, BatchedMesh, BufferAttribute, BufferGeometry, CapsuleGeometry, Color, DoubleSide, Fog, Group, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, Matrix4, Mesh, NormalBlending, PlaneGeometry, PointLight, ShaderMaterial, SphereGeometry, Texture, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { useBloodBounds } from '@/lib/blood'
import { dice } from '@/lib/cargoTextures'
import { BOARD_IDS, COSMETIC_NAMES, COSMETIC_PRICES, type GearId, type Owned, type ShopAction } from '@/lib/cosmetics'
import { floorOf, HALL, inShop, isWaiting, LAMPS, MALL, mallBlocks, mallPlanes, mallProps, MOONBEAM, OPENINGS, PLINTH, RAILINGS, ROTUNDA, shopAt, CONTESTED, SHARED, SHOPS, SMASHED, STAND_Z, STANDS, standsNow, SUNBEAM, WAITING, WALL_BOARDS, waitingBlocks, waitingPlanes, waitingProps, type Venue } from '@/lib/mall'
import { propMatrix, sizeOf, type Lamp, type Skin } from '@/lib/blocks'
import { faceShape, layFaces, SHEETS } from '@/lib/mallFaces'
import { breath, EXPOSURE, Joiner, lightAt, lookLike, picture, placeAt, propLight, readyClouds, scrap, surface, warm, type Place, type Surface } from '@/lib/mallLook'
import { fetchBeast } from '@/lib/beastShapes'
import { BEASTS, type Beast } from '@/lib/beasts'
import { tallySheet, exitSheet, lampLevel, moonSheet, posterSheet, rulesSheet, SIGNS, signSheet, slateSheet, surfSheet, softSheet, standSheet, titleSheet } from '@/lib/mallSheets'
import { portraitOf } from './MonsterPicker'
import { LittleLiner } from './LittleLiner'
import { LittlePark } from './LittlePark'
import { WildWest } from './WildWest'
import { LittleWest } from './LittleWest'
import { LittleStreet } from './LittleStreet'
import { Mascot } from './Mascot'
import { Sandbox } from './Sandbox'
import { WarZone } from './WarZone'
import { Laboratory } from './Laboratory'
import { Manor } from './Manor'
import { StripMall } from './StripMall'
import { Building, Built, Cards, Dust, LivingLight, MODELS, NightSky, nothing, Props, Shafts, type Card, type Shaft } from './MallParts'
import { MonsterTV } from './MonsterTV'
import { Arcade } from './Arcade'
import { Liner } from './Liner'
import { Park } from './Park'
import { Silo } from './Silo'
import { FONTS, Text } from './GameText'
import { BoardButton, TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'
import { BREAKS } from '@/lib/breaks'
import { SmokeBreak } from './SmokeBreak'

// ---- The mall's own fittings -------------------------------------------------------------------
const spot = new Color()
/** Ribs, rings and panes of the dome and the drum of windows it stands on */
function skylight() {
  const { r, glass, drum, dome, panes, rows } = ROTUNDA, frame = new Joiner(3).light(spot.setRGB(0.05, 0.06, 0.085)), random = dice(61), at = (k: number, j: number): [number, number, number] => { const a = k / panes * Math.PI * 2, t = j / rows * Math.PI / 2; return [Math.sin(a) * Math.cos(t) * r, drum + Math.sin(t) * dome, Math.cos(a) * Math.cos(t) * r] }
  for (let k = 0; k < panes; k++) {
    const a = k / panes * Math.PI * 2; frame.box('metal', [0.14, drum - glass, 0.2], [Math.sin(a) * r, (glass + drum) / 2, Math.cos(a) * r], [0, a, 0])
    for (let j = 0; j < rows; j++) frame.between('metal', at(k, j), at(k, Math.min(rows - 0.35, j + 1)), k % 3 ? 0.055 : 0.095, 6)
  }
  for (const y of [1, 2].map(i => glass + (drum - glass) * i / 3)) frame.ring('metal', r, 0.05, [0, y, 0], [Math.PI / 2, 0, 0], 72)
  frame.ring('metal', r, 0.15, [0, drum, 0], [Math.PI / 2, 0, 0], 72)
  for (let j = 1; j < rows; j++) { const p = at(0, j); frame.ring('metal', p[2], 0.05, [0, p[1], 0], [Math.PI / 2, 0, 0], 56) }
  frame.ring('metal', at(0, rows - 0.35)[2], 0.13, [0, at(0, rows - 0.35)[1], 0], [Math.PI / 2, 0, 0], 24)
  // Panes, one at a time. Some of them came down years ago.
  const pos: number[] = [], uv: number[] = [], nor: number[] = [], index: number[] = []
  const pane = (a: number[], b: number[], c: number[], d: number[]) => { if (random() < 0.07) return; const n = pos.length / 3, u = random(), v = random(); pos.push(...a, ...b, ...c, ...d); uv.push(u, v, u + 0.8, v, u + 0.8, v + 0.6, u, v + 0.6); for (let i = 0; i < 4; i++) nor.push(0, -1, 0); index.push(n, n + 1, n + 2, n, n + 2, n + 3) }
  for (let k = 0; k < panes; k++) { const ring = (h: number, i: number) => [Math.sin(i / panes * Math.PI * 2) * r, h, Math.cos(i / panes * Math.PI * 2) * r]; for (let j = 0; j < 3; j++) { const y0 = glass + (drum - glass) * j / 3, y1 = y0 + (drum - glass) / 3; pane(ring(y0, k), ring(y0, k + 1), ring(y1, k + 1), ring(y1, k)) } for (let j = 0; j < rows - 1; j++) pane(at(k, j), at(k + 1, j), at(k + 1, j + 1), at(k, j + 1)) }
  const sheet = new BufferGeometry(); for (const [name, data, n] of [['position', pos, 3], ['uv', uv, 2], ['normal', nor, 3], ['color', pos.map((_, i) => [0.03, 0.036, 0.048][i % 3]), 3]] as const) sheet.setAttribute(name, new BufferAttribute(Float32Array.from(data), n)); sheet.setIndex(index)
  return [...frame.build(), { skin: 'glass' as const, shape: sheet }]
}
/** Bars all the way round every drop, so everybody can see what it is that is stopping them */
function railings() {
  const kit = new Joiner(19, true), random = dice(404), light = new Color()
  for (const { x0, z0, x1, z1, y } of RAILINGS) {
    const long = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(long / 0.155)), at = (t: number, up: number): [number, number, number] => [x0 + (x1 - x0) * t, y + up, z0 + (z1 - z0) * t]
    // In lengths, each lit by whatever is nearest to it
    const spans = Math.max(1, Math.round(long / 2)); for (let k = 0; k < spans; k++) { const [mx, , mz] = at((k + 0.5) / spans, 0); kit.light(lightAt(mx, y + 0.8, mz, light, 7).multiplyScalar(0.62)); for (const h of [0.09, 0.84]) kit.between('metal', at(k / spans, h), at((k + 1) / spans, h), 0.017, 5) ; const from = Math.round(n * k / spans), to = Math.round(n * (k + 1) / spans); for (let i = from; i < to; i++) { const t = (i + 0.5) / n, bent = random() < 0.05 ? (random() - 0.5) * 0.12 : 0, foot = at(t, i % 8 ? 0.08 : 0), top = at(t, 0.97); kit.between('metal', foot, [top[0] + bent, top[1], top[2] + bent], i % 8 ? 0.009 : 0.021, 4) } }
  }
  return kit.build()
}
/** What is left of the shop windows: teeth, all round the edge */
function teeth() {
  const random = dice(733), pos: number[] = [], uv: number[] = [], nor: number[] = [], tint: number[] = [], light = new Color()
  for (const { a, b, low, high } of SMASHED) {
    lightAt((a.x + b.x) / 2, low + 1, (a.z + b.z) / 2, light, 7); const wide = Math.hypot(b.x - a.x, b.z - a.z), tall = high - low, nx = (b.z - a.z) / wide, nz = -(b.x - a.x) / wide
    const put = (u: number, v: number) => { pos.push(a.x + (b.x - a.x) * u / wide, low + v, a.z + (b.z - a.z) * u / wide); uv.push(u / 2, v / 2); nor.push(nx, 0, nz); tint.push(light.r, light.g, light.b) }
    for (let side = 0; side < 4; side++) { const long = side % 2 ? tall : wide; for (let s = 0; s < long;) { const w = Math.min(long - s, 0.1 + random() * 0.32), deep = (side === 0 ? 0.08 + random() * 0.3 : 0.06 + random() * 0.46) * Math.min(1, w * 5), m = s + w * random(); for (const [p, q] of [[s, 0], [s + w, 0], [m, deep]]) if (side === 0) put(p, q); else if (side === 1) put(wide - q, p); else if (side === 2) put(p, tall - q); else put(q, p); s += w * (random() < 0.3 ? 1.9 : 1) } }
  }
  const shape = new BufferGeometry(); for (const [name, data, n] of [['position', pos, 3], ['uv', uv, 2], ['normal', nor, 3], ['color', tint, 3]] as const) shape.setAttribute(name, new BufferAttribute(Float32Array.from(data), n)); return [{ skin: 'glass' as const, shape }]
}
const SHAFTS: Shaft[] = [[0, 0, 5, 0.07], [-5.5, -2, 3.4, 0.06], [4.6, 3.4, 2.6, 0.055], [-2.4, 5.6, 3, 0.06], [2.6, -5.8, 3.6, 0.055], [-7.8, 3.2, 2, 0.05], [7, -1.4, 2.2, 0.05], [0.8, 1.8, 1.4, 0.07]].map(([x, z, wide, power]) => ({ from: [x + MOONBEAM.x * -4, ROTUNDA.drum + 3.4, z + MOONBEAM.z * -4], way: MOONBEAM, long: 20.5, wide, power: power * 2.2 }))
/** Fog in heaps, over and above the fog there is everywhere */
const HAZE: Card[] = (() => { const r = dice(515), out: Card[] = []; for (let i = 0; i < 62; i++) { const up = i % 3 === 2, arm = r() < 0.4, x = arm ? (r() - 0.5) * 84 : (r() - 0.5) * 11, z = arm ? (r() - 0.5) * 5 : (r() - 0.5) * 108, s = 6 + r() * 5, y = 0.16 + r() * 0.5, moon = Math.hypot(x, z) < 10; if (up && Math.hypot(x, z) < ROTUNDA.r + 2) continue; out.push({ at: [x, y + (up ? MALL.upper : 0), z], wide: s, tall: s, flat: true, colour: moon ? '#8496b4' : '#4f585f', power: moon ? 0.9 : 0.62 }) } for (let i = 0; i < 9; i++) { const a = i / 9 * 6.28; out.push({ at: [Math.cos(a) * 5.4, 0.2 + (i % 3) * 0.2, Math.sin(a) * 5.4], wide: 7, tall: 7, flat: true, colour: '#8b9ec0', power: 0.75 }) } return out })()

/** Everything in the mall that still has electricity in it, and the light it gives off */
function Lamps() {
  const made = useMemo(() => {
    const parts: BufferGeometry[] = [], runs: { lamp: number; from: number; count: number; colour: Color }[] = [], fittings = new Joiner(17), exits: BufferGeometry[] = []
    let from = 0
    const lit = (lamp: number, shape: BufferGeometry, colour: Color) => { const n = shape.getAttribute('position').count, tint = new Float32Array(n * 3); for (let i = 0; i < n; i++) colour.toArray(tint, i * 3); shape.setAttribute('color', new BufferAttribute(tint, 3)); parts.push(shape); runs.push({ lamp, from, count: n, colour }); from += n }
    LAMPS.forEach((l, i) => {
      const { x, y, z } = l
      if (l.kind === 'tube') { for (const s of [-1, 1]) { const tube = new CapsuleGeometry(0.014, 1.26, 2, 6); tube.rotateX(Math.PI / 2); tube.translate(s * 0.045, 0.03, 0); tube.rotateY(l.yaw ?? 0); tube.translate(x, y, z); lit(i, tube, new Color(l.colour).multiplyScalar(s > 0 && i % 3 ? 0.35 : 5)) } }
      else if (l.kind === 'bare') { const bulb = new SphereGeometry(0.035, 10, 8); bulb.scale(1, 1.25, 1); bulb.translate(x, y, z); lit(i, bulb, new Color(l.colour).multiplyScalar(6)); fittings.light(spot.setRGB(0.05, 0.035, 0.02)).stand(x, y, z).rod('rust', [0.006, 0.006, MALL.upper - MALL.slab - 2.9], [0, (MALL.upper - MALL.slab - 2.9) / 2, 0], undefined, 5).rod('metal', [0.018, 0.026, 0.07], [0, 0.07, 0], undefined, 8) }
      else if (l.kind === 'exit') { const plate = new PlaneGeometry(0.62, 0.27); plate.rotateY(l.yaw ?? 0); plate.translate(x, y, z); exits.push(plate); fittings.light(spot.setRGB(0.06, 0.02, 0.014)).stand(x, y, z, l.yaw).box('metal', [0.68, 0.33, 0.1], [0, 0, -0.056]) }
      else if (l.kind === 'spot') {
        // Clamped to the edge of the deck above, pointing at the one thing worth looking at
        const aim = new Vector3(-x, 4.4 - y, -z).normalize(), face = Math.atan2(aim.x, aim.z); fittings.light(spot.setRGB(0.05, 0.045, 0.035)).stand(x, y, z, face).rod('metal', [0.17, 0.12, 0.42], [0, 0, -0.1], [Math.PI / 2, 0, 0], 14).box('metal', [0.44, 0.03, 0.04], [0, 0.22, -0.08]).box('metal', [0.03, 0.44, 0.04], [-0.21, 0, -0.08]).box('metal', [0.03, 0.44, 0.04], [0.21, 0, -0.08]).rod('rust', [0.02, 0.02, 0.3], [0, 0.36, -0.08])
        const lens = new SphereGeometry(0.15, 14, 6, 0, Math.PI * 2, 0, 0.7); lens.rotateX(Math.PI / 2); lens.rotateY(face); lens.translate(x + aim.x * 0.03, y, z + aim.z * 0.03); lit(i, lens, new Color(l.colour).multiplyScalar(4.5))
      }
    })
    const glow: Card[] = LAMPS.flatMap((l, i): Card[] => l.kind === 'sign' ? [] : [{ at: [l.x, l.y - (l.kind === 'tube' ? 0.06 : 0), l.z], wide: l.kind === 'spot' ? 2.6 : l.kind === 'tube' ? 2.4 : 1.7, tall: l.kind === 'spot' ? 2.6 : 1.7, colour: l.colour, power: l.kind === 'exit' ? 0.1 : l.kind === 'spot' ? 0.24 : 0.14, lamp: i }])
    return { bulbs: mergeGeometries(parts), runs: runs.filter(r => LAMPS[r.lamp].flicker), fittings: fittings.build(), exits: mergeGeometries(exits), exitMap: exitSheet(), glow, soft: softSheet() }
  }, []), built = useMemo(() => () => made.fittings, [made])
  useEffect(() => () => { made.bulbs.dispose(); made.exits.dispose(); made.exitMap.dispose(); made.soft.dispose() }, [made])
  useFrame(({ clock }) => { const tint = made.bulbs.getAttribute('color') as BufferAttribute; for (const { lamp, from, count, colour } of made.runs) { const on = 0.03 + 0.97 * lampLevel(LAMPS[lamp].flicker, lamp + 1, clock.elapsedTime); for (let i = from; i < from + count; i++) tint.setXYZ(i, colour.r * on, colour.g * on, colour.b * on) } tint.needsUpdate = true })
  return <>
    <mesh geometry={made.bulbs} raycast={nothing}><meshBasicMaterial vertexColors /></mesh>
    <mesh geometry={made.exits} raycast={nothing}><meshBasicMaterial map={made.exitMap} color={[1.5, 0.85, 0.7]} /></mesh>
    <Built from={built} place="mall" /><Cards cards={made.glow} map={made.soft} add />
    <Cards cards={HAZE} map={made.soft} add={false} drift />
  </>
}
/** Fifty-six shops and what is left of their names, for three draws */
function Signs() {
  const made = useMemo(() => {
    const boxes = new Joiner(23), wide = 5.6, tall = 1.3, quads = SHOPS.map((shop, i) => {
      const y = floorOf(shop) + 3.86, face = Math.atan2(-shop.ix, -shop.iz), at = inShop(shop, -0.17, 0), back = inShop(shop, -0.08, 0), quad = new PlaneGeometry(wide, tall), uv = quad.getAttribute('uv'), c = i % SIGNS.across, r = Math.floor(i / SIGNS.across), droop = i % 9 === 4 ? 0.045 : i % 7 === 2 ? -0.02 : 0
      for (let k = 0; k < 4; k++) uv.setXY(k, (c + uv.getX(k)) / SIGNS.across, 1 - (r + 1 - uv.getY(k)) / SIGNS.down)
      const near = inShop(shop, -1, 0); lightAt(near.x, floorOf(shop) + 1.5, near.z, spot, 7)
      boxes.light(spot).stand(back.x, y, back.z, face).box('metal', [wide + 0.12, tall + 0.12, 0.16], [0, 0, 0], [0, 0, droop])
      quad.rotateZ(droop); quad.rotateY(face); quad.translate(at.x, y, at.z)
      // Lit from behind, or by whatever gets that far
      const glow = shop.lit ? spot.multiplyScalar(0.7).add(new Color(0.34, 0.24, 0.12)) : spot.multiplyScalar(1.15), tint = new Float32Array(12); for (let k = 0; k < 4; k++) glow.toArray(tint, k * 3)
      quad.setAttribute('color', new BufferAttribute(tint, 3))
      return quad
    }), face = mergeGeometries(quads); quads.forEach(q => q.dispose())
    const map = signSheet(), was = (face.getAttribute('color').array as Float32Array).slice()
    return { face, map, was, material: lookLike({ kind: 'kept', map, vertexColors: true, roughness: 0.62 }), boxes: boxes.build(), failing: SHOPS.flatMap((s, i) => s.lit > 0 && s.lit < 1 ? [i] : []) }
  }, []), built = useMemo(() => () => made.boxes, [made])
  useEffect(() => () => { made.face.dispose(); made.map.dispose(); made.material.dispose() }, [made])
  useFrame(({ clock }) => { const tint = made.face.getAttribute('color') as BufferAttribute; for (const i of made.failing) { const lamp = LAMPS.findIndex(l => l.kind === 'sign' && l.x === inShop(SHOPS[i], -0.35, 0).x && l.z === inShop(SHOPS[i], -0.35, 0).z && l.y > MALL.upper === SHOPS[i].upper), on = 0.12 + 0.88 * lampLevel(1 - SHOPS[i].lit, lamp + 1, clock.elapsedTime); for (let k = i * 12; k < i * 12 + 12; k++) tint.array[k] = made.was[k] * on } tint.needsUpdate = true })
  return <><mesh geometry={made.face} material={made.material} raycast={nothing} /><Built from={built} place="mall" /></>
}
const POSTER_SPOTS: readonly [x: number, y: number, z: number, turn: number][] = [[-17.88, 1.75, 6.4, 1], [17.88, 1.75, -6.2, -1], [-17.88, 1.7, -7.4, 1], [17.88, 1.75, 11.2, -1], [6.9, 1.7, -57.78, 0], [-6.7, 1.75, 57.78, 2], [-17.88, 6.75, 7, 1], [17.88, 6.7, -11, -1], [5.8, 6.7, 57.78, 2], [-6.2, 6.75, -57.78, 0], [45.78, 1.75, -2.9, -1], [-45.78, 6.75, 2.6, 1]]
function Posters() {
  const { map, shape, material } = useMemo(() => {
    const map = posterSheet(), quads = POSTER_SPOTS.map(([x, y, z, turn], i) => { const quad = new PlaneGeometry(0.76, 1.14, 1, 1), uv = quad.getAttribute('uv'), tint = new Float32Array(12); for (let k = 0; k < 4; k++) uv.setX(k, (i % 4 + uv.getX(k)) / 4); lightAt(x, y, z, spot, 8); for (let k = 0; k < 4; k++) spot.toArray(tint, k * 3); quad.setAttribute('color', new BufferAttribute(tint, 3)); quad.rotateZ((i % 3 - 1) * 0.05); quad.rotateY(turn * Math.PI / 2); quad.translate(x, y, z); return quad }), shape = mergeGeometries(quads)
    quads.forEach(q => q.dispose()); return { map, shape, material: lookLike({ kind: 'kept', map, vertexColors: true, roughness: 0.95 }) }
  }, [])
  useEffect(() => () => { map.dispose(); shape.dispose(); material.dispose() }, [map, shape, material])
  return <mesh geometry={shape} material={material} raycast={nothing} />
}

// ---- The beach shop ----------------------------------------------------------------------------
/** What is outside its windows: somebody's favourite beach, as far round as anybody can see it from in there */
function Beach() {
  const shape = useMemo(() => {
    const r = 28, across = 250 / 180 * Math.PI, up = 54 / 180 * Math.PI, down = -39.6 / 180 * Math.PI, pos: number[] = [], uv: number[] = [], index: number[] = [], sun = Math.atan2(-SUNBEAM.x, -SUNBEAM.z), N = 48, M = 12
    // The sun is 138 degrees round from the left edge of the picture
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const a = sun + (138 / 180 * Math.PI) - i / N * across, e = up + (down - up) * j / M; pos.push(Math.sin(a) * Math.cos(e) * r, Math.sin(e) * r + 1.5, Math.cos(a) * Math.cos(e) * r); uv.push(i / N, 1 - j / M); if (i < N && j < M) { const n = j * (N + 1) + i; index.push(n, n + N + 1, n + 1, n + 1, n + N + 1, n + N + 2) } }
    const s = new BufferGeometry(); s.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); s.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); s.setIndex(index); return s
  }, [])
  useEffect(() => () => shape.dispose(), [shape])
  return <mesh geometry={shape} position={[WAITING.x, 0, WAITING.z]} raycast={nothing}><meshBasicMaterial map={picture('beach-view', true, false)} color={[1.9, 1.85, 1.75]} side={DoubleSide} fog={false} /></mesh>
}
const SUNSHAFTS: Shaft[] = [[-7, 2.6, -3.4, 0.5], [-7, 2.5, -1.8, 0.7], [-7, 2.65, 1.2, 0.6], [-7, 2.5, 3, 0.8], [-3.8, 2.5, 5.5, 0.7], [-2.3, 2.45, 5.5, 0.6], [1.2, 2.5, 5.5, 0.6], [3.6, 2.5, 5.5, 0.8]].map(([x, y, z, wide]) => ({ from: [WAITING.x + x, y, WAITING.z + z], way: SUNBEAM, long: 3.8, wide, power: 0.075 }))
/** Put up by whoever runs the place: boards for signs, frames, brackets, the ropes the lamps hang on */
function carpentry() {
  const kit = new Joiner(41), { x, z, hx, hz, height } = WAITING, lit = (px: number, py: number, pz: number, k = 1) => { lightAt(px, py, pz, spot, 3.4).multiplyScalar(k); return kit.light(spot) }
  for (const stand of STANDS) { const over = stand.venue === 'liner' ? TALLY_HIGH : TALLY_LOW; lit(stand.x, 1, STAND_Z + 0.6, 1.2).stand(stand.x, 0, STAND_Z); for (const s of [-1, 1]) kit.rod('cane', [0.017, 0.02, over - 1.1], [s * 0.47, (over + 1.1) / 2 + 0.06, -0.205], undefined, 7); kit.box('plank', [0.95, 0.31, 0.022], [0, over, -0.19], [-0.06, 0, 0.006]); if (stand.venue === 'liner') kit.box('plank', [1.1, 0.035, 0.3], [0, 1.488, -0.14], [0, 0, -0.008]); kit.box('wood', [1.14, 0.8, 0.035], [0, 1.05, 0.015], [-0.32, 0, 0]); for (const s of [-1, 1]) kit.box('plank', [0.07, 0.84, 0.07], [s * 0.545, 1.05, 0.03], [-0.32, 0, s * 0.012]).box('cane', [0.05, 0.42, 0.05], [s * 0.38, 0.87, -0.09]); kit.box('plank', [1.22, 0.07, 0.07], [0, 1.44, -0.1], [-0.32, 0, 0.01]).box('plank', [1.2, 0.07, 0.07], [0, 0.6, 0.15], [-0.32, 0, -0.008]) ; if (stand.venue === 'manor') kit.rod('cane', [0.3, 0.3, 0.66], [0, 0.33, 0], undefined, 14).box('wood', [0.92, 0.06, 0.6], [0, 0.69, 0]) }
  // The name over the stands: three old planks and two lengths of rope
  lit(0, 2.2, z - hz + 0.8, 1.7).stand(x, 2.93, z - hz + 0.14); for (const [i, y] of [0.21, 0, -0.21].entries()) kit.box('plank', [4.5 - i * 0.14, 0.2, 0.05], [(i - 1) * 0.05, y, 0], [0, 0, (i - 1) * 0.006]); for (const s of [-1.9, 1.9]) kit.rod('cane', [0.014, 0.014, 0.34], [s, 0.4, 0.01])
  for (const [px, w, h, y] of [[-3, 1.24, 1.62, 1.98], [3, 1.24, 1.66, 1.98]]) { lit(px, 1.6, z - hz + 0.8, 1.35).stand(px, y, z - hz + 0.05); for (const s of [-1, 1]) kit.box('plank', [0.08, h + 0.1, 0.05], [s * (w / 2 + 0.02), 0, 0]).box('plank', [w + 0.16, 0.08, 0.05], [0, s * (h / 2 + 0.02), 0]); kit.box('wood', [w, h, 0.02], [0, 0, -0.03]) }
  lit(0, 1.6, z - hz + 0.8, 1.35).stand(x + SLATE, 2.2, z - hz + 0.05).box('wood', [1.86, 0.62, 0.04], [0, 0, 0])
  // A shelf for the television, held up with whatever there was
  lit(hx - 0.6, 1.4, z - 1.7, 1.2).stand(x + hx - 0.3, 1.28, z - 1.7); kit.box('plank', [0.62, 0.05, 1.7], [0, 0, 0]); for (const s of [-1, 1]) kit.between('cane', [0.26, -0.45, s * 0.6], [-0.2, -0.02, s * 0.6], 0.025)
  // The boards overhead, tied up with whatever was on the beach
  lit(0, 2.7, z, 1.3); for (const [px, pz, yaw] of [[-3.7, 1.2, 0.12], [3.75, 1.15, -0.16]]) { kit.stand(x + px, 0, z + pz, yaw); for (const along of [-0.5, -1.55]) kit.cord('cane', [[-0.3, height - 0.2, along], [-0.29, 2.95, along], [-0.2, 2.845, along], [0.2, 2.845, along], [0.29, 2.95, along], [0.3, height - 0.2, along]], 0.011) }
  // A sign under the thatch, wax by the lump, and leashes on the posts
  lit(2.8, 2, z + 2.2, 1.5).stand(x + 2.8, 2.36, z + 2.86).box('plank', [3.3, 0.54, 0.04], [0, 0, 0]); for (const at of [-1.5, 1.5]) kit.rod('cane', [0.012, 0.012, 0.2], [at, 0.33, 0])
  lit(3.7, 1.3, z + 2.8, 1.5).stand(x + 3.75, 1.1, z + 3.3); for (let i = 0; i < 11; i++) { const col = i % 4, tint = ([[1.9, 0.9, 1.3], [0.9, 1.6, 1.9], [2, 1.8, 0.9]] as const)[(i * 2 + col) % 3]; kit.rod('plaster', [0.042, 0.046, 0.034], [col * 0.105 + (i % 3) * 0.004, 0.017 + Math.floor(i / 4) * 0.036, (i % 3) * 0.005], [0, i, 0], 14, [...tint]) }
  for (const [i, [px, py]] of ([[0.15, 1.95], [0.15, 1.7], [5.45, 1.9], [5.45, 1.62]] as const).entries()) { lit(px, py, z + 2.8, 1.5).stand(x + px, py, z + 3.11); const tint = ([[2, 0.7, 0.5], [0.5, 1.5, 1.8], [1.9, 1.7, 0.5], [1.6, 0.8, 1.7]] as const)[i]; for (const k of [0, 1, 2]) kit.ring('plaster', 0.105 - k * 0.006, 0.008, [k * 0.005, -k * 0.008, -k * 0.012], [0, 0, k], 26, [...tint]) }
  // What each board on the wall costs, on a bit of one that did not make it
  for (const y of WALL_BOARDS) { lit(hx - 0.7, y + 0.27, z + 2.6, 1.4).stand(x + hx - 0.03, y + 0.27, z + 2.66, -Math.PI / 2).box('wood', [0.66, 0.5, 0.03], [0, 0, 0]) }
  // Rope looped along the beams with the bulbs on it
  lit(0, 2.4, z, 1.3).stand(0, 0, 0); for (const [a, b] of BULBS.slice(1).map((p, i) => [BULBS[i], p] as const)) for (let k = 0; k < 6; k++) { const at = (t: number): [number, number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + 0.09 + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.16, a[2] + (b[2] - a[2]) * t]; kit.between('rust', at(k / 6), at((k + 1) / 6), 0.007, 5) }
  for (const [bx, by, bz] of BULBS) kit.stand(bx, by, bz).rod('metal', [0.014, 0.02, 0.05], [0, 0.055, 0], undefined, 8)
  return kit.build()
}
const BULBS: readonly (readonly [number, number, number])[] = [[-6.6, 2.95, 143.3], [-4.6, 3.02, 142.9], [-1.6, 2.98, 142.7], [1.6, 3, 142.55], [4.6, 2.98, 142.4], [6.7, 2.92, 142.2]]
/** A picture of what you turn into, if it is you */
function Portrait({ beast }: { beast: Beast }) {
  const map = useMemo(() => { const texture = new Texture(), image = new Image(); image.onload = () => { texture.image = image; texture.colorSpace = 'srgb'; texture.needsUpdate = true }; image.src = portraitOf(beast); return texture }, [beast])
  useEffect(() => () => map.dispose(), [map])
  return <mesh position={[0, 0.1, 0.004]} raycast={nothing}><planeGeometry args={[1.06, 1.325]} /><meshStandardMaterial map={map} color={[2.1, 2.05, 1.95]} roughness={0.85} /></mesh>
}
/** How high the count hangs over each stand. The one with a ship on it needs the room. */
const SLATE = 1.42, TALLY_LOW = 1.63, TALLY_HIGH = 2.06
/** Votes for one map, chalked up over its stand as they come in */
function Tally({ votes, mine, ahead }: { votes: number; mine: boolean; ahead: boolean }) {
  const map = useMemo(() => tallySheet(votes, mine, ahead), [votes, mine, ahead])
  useEffect(() => () => map.dispose(), [map])
  return <mesh raycast={nothing} name="vote-count"><planeGeometry args={[0.86, 0.242]} /><meshStandardMaterial map={map} color={[1.7, 1.66, 1.58]} roughness={0.95} /></mesh>
}
/** Hung under the name over the stands, so nobody can say they did not see it coming */
function CountdownBoard({ left }: { left: number }) {
  const { x, z, hz } = WAITING, root = useRef<Group>(null), hot = left <= 3
  // Knocked by every second that goes past
  useFrame(({ clock }) => { if (root.current) root.current.rotation.z = Math.sin(clock.elapsedTime * 6.3) * (hot ? 0.022 : 0.008) })
  return <group ref={root} position={[x + SLATE, 2.14, z - hz + 0.14]} name="countdown">
    <mesh raycast={nothing}><boxGeometry args={[0.92, 0.86, 0.035]} /><meshStandardMaterial map={picture('plank')} normalMap={picture('plank-d', false)} color={[0.62, 0.55, 0.46]} roughness={0.95} /></mesh>
    <Text font={FONTS.marker} position={[0, 0.325, 0.022]} fontSize={0.105} color="#f0e2bd" anchorX="center" anchorY="middle" raycast={nothing}>leaving in</Text>
    <Text font={FONTS.stencil} position={[0, -0.075, 0.022]} fontSize={0.62} color={hot ? '#c8381f' : '#f6ead0'} anchorX="center" anchorY="middle" raycast={nothing}>{String(left)}</Text>
  </group>
}
/** The shop everybody waits in. `lobby` is who is here and what the button says about it. */
function WaitingRoom({ beast, controllers, fingerVisuals, lobby, till }: { beast: Beast; controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>>; lobby: Lobby; till: Till }) {
  const touchables = useMemo(() => new Set<Touchable>(), []), { x, z, hx, hz, height } = WAITING, stands = standsNow(lobby.rounds)
  useFingertips(controllers, fingerVisuals, touchables)
  const sheets = useMemo(() => ({ rules: rulesSheet(), mall: standSheet('mall'), silo: standSheet('silo'), liner: standSheet('liner'), park: standSheet('park'), warzone: standSheet('warzone'), laboratory: standSheet('laboratory'), stripmall: standSheet('stripmall'), wildwest: standSheet('wildwest'), manor: standSheet('manor'), arcade: standSheet('arcade'), title: titleSheet(), slate: slateSheet(), surf: surfSheet(), soft: softSheet() }), []), glow = useMemo((): Card[] => BULBS.map(at => ({ at: [...at], wide: 0.55, tall: 0.55, colour: '#ffc27a', power: 0.3 })), [])
  useEffect(() => () => Object.values(sheets).forEach(s => s.dispose()), [sheets])
  const { scene } = useGLTF(MODELS.beach, false, true), blades = useRef<Group>(null), fan = useMemo(() => {
    const from = scene.getObjectByName('fanBlades'), mesh = from instanceof Mesh ? from : from?.children.find(c => c instanceof Mesh) as Mesh | undefined
    if (!mesh) return null
    scene.updateMatrixWorld(true)
    const material = lookLike({ kind: 'free', place: 'beach', map: picture('beach-colour', true, false), side: DoubleSide, roughness: 0.6 }), turning = new Mesh(mesh.geometry, material); mesh.matrixWorld.decompose(turning.position, turning.quaternion, turning.scale); turning.raycast = nothing
    return turning
  }, [scene])
  useEffect(() => () => { (fan?.material as { dispose: () => void } | undefined)?.dispose() }, [fan])
  useFrame((_, delta) => { if (blades.current) blades.current.rotation.y += delta * 1.5 })
  return <TouchContext.Provider value={touchables}><group name="waiting-room">
    <Building place="beach" /><Props place="beach" /><Built from={carpentry} place="beach" /><Beach />
    <Shafts shafts={SUNSHAFTS} colour="#ffdfae" /><Dust place="beach" /><Cards cards={glow} map={sheets.soft} add />
    {fan && <group ref={blades} position={[x, height - 0.2, z + 0.9]}><primitive object={fan} /></group>}
    {BULBS.map(at => <mesh key={at[0]} position={[...at]} raycast={nothing}><sphereGeometry args={[0.028, 10, 8]} /><meshBasicMaterial color={[5, 3.3, 1.7]} /></mesh>)}
    <group position={[x, 2.93, z - hz + 0.172]}><mesh raycast={nothing}><planeGeometry args={[4.1, 0.62]} /><meshStandardMaterial map={sheets.title} color={[2.1, 2, 1.8]} transparent roughness={0.9} /></mesh></group>
    <mesh position={[-3, 1.98, z - hz + 0.075]} raycast={nothing}><planeGeometry args={[1.2, 1.6]} /><meshStandardMaterial map={sheets.rules} color={[1.7, 1.66, 1.6]} roughness={0.95} /></mesh>
    <group position={[3, 1.98, z - hz + 0.075]}><mesh raycast={nothing}><planeGeometry args={[1.2, 1.62]} /><meshStandardMaterial color="#a88e64" roughness={0.95} /></mesh><Portrait beast={beast} /><Text font={FONTS.marker} position={[0, -0.68, 0.012]} fontSize={0.14} color="#2a1a10" anchorX="center" anchorY="middle" raycast={nothing}>{`you: ${BEASTS[beast].name}`}</Text></group>
    <group position={[x + SLATE, 2.2, z - hz + 0.075]}><mesh raycast={nothing}><planeGeometry args={[1.74, 0.52]} /><meshStandardMaterial map={sheets.slate} color={[1.6, 1.6, 1.6]} roughness={0.95} /></mesh><Text font={FONTS.marker} position={[0, 0, 0.006]} fontSize={0.105} maxWidth={1.6} textAlign="center" color="#e6e2d2" anchorX="center" anchorY="middle" raycast={nothing}>{lobby.note}</Text></group>
    {lobby.countdown > 0 && <CountdownBoard left={lobby.countdown} />}
    {stands.map(stand => <group key={stand.x} position={[stand.x, 1.05, STAND_Z + 0.037]} rotation={[-0.32, 0, 0]}>
      <mesh raycast={nothing} position={[0, 0.073, 0]}><planeGeometry args={[0.89, 0.623]} /><meshStandardMaterial map={sheets[stand.venue]} color={[1.5, 1.47, 1.42]} roughness={0.95} /></mesh>
      <group position={[0, 0, 0.05]}><BoardButton y={-0.315} width={0.98} height={0.13} fontSize={0.078} color={lobby.busy ? '#4a3420' : '#8e2a1c'} textColor={lobby.busy ? '#cdb58c' : '#f6e6c2'} label={lobby.label(stand.venue)} onPress={() => lobby.vote(stand.venue)} /></group>
    </group>)}
    {stands.map((stand, i) => <group key={stand.x} position={[stand.x, i === SHARED || stand.venue === 'wildwest' ? TALLY_HIGH : TALLY_LOW, STAND_Z - 0.17]} rotation={[-0.06, 0, 0]}><Tally votes={lobby.votes(stand.venue)} mine={lobby.mine === stand.venue} ahead={lobby.votes(stand.venue) > 0 && stands.every(s => lobby.votes(s.venue) <= lobby.votes(stand.venue))} /></group>)}
    {/* Whichever of the three it is this time, somebody has made a model of it */}
    {stands[SHARED].venue === 'park' ? <LittlePark /> : stands[SHARED].venue === 'stripmall' ? <LittleStreet /> : <LittleLiner />}
    {stands[CONTESTED].venue === 'wildwest' && <LittleWest />}
    <mesh position={[x + 2.8, 2.36, z + 2.835]} rotation={[0, Math.PI, 0]} raycast={nothing}><planeGeometry args={[3.2, 0.5]} /><meshStandardMaterial map={sheets.surf} color={[1.7, 1.66, 1.6]} roughness={0.9} /></mesh>
    <BoardsForSale {...till} />
    <MonsterTV position={[x + hx - 0.36, 2.15, z - 1.7]} rotation={[0, -Math.PI / 2, 0]} />
  </group></TouchContext.Provider>
}

/** What somebody has to spend, what they have already, and how they buy */
export interface Till { coins: number; owned: Owned; gear: readonly GearId[]; failedAction: string | null; onAction: (action: ShopAction) => void }
/** The three on the wall that are for sale, each with what it costs beside it */
function BoardsForSale({ coins, owned, gear, failedAction, onAction }: Till) {
  const { x, z, hx } = WAITING
  return <group name="boards-for-sale">{BOARD_IDS.map((id, i) => {
    const mine = owned[id], on = mine && gear.includes(id), broke = failedAction === `buy-${id}`
    return <group key={id} position={[x + hx - 0.05, WALL_BOARDS[i] + 0.27, z + 2.66]} rotation={[0, -Math.PI / 2, 0]}>
      <Text font={FONTS.marker} position={[0, 0.165, 0.012]} fontSize={0.082} color="#f6e6c2" anchorX="center" anchorY="middle" raycast={nothing}>{COSMETIC_NAMES[id]}</Text>
      <Text position={[0, 0.075, 0.012]} fontSize={0.056} color={broke ? '#ff9a86' : '#e8c88c'} anchorX="center" anchorY="middle" raycast={nothing}>{on ? 'ON YOUR BACK' : mine ? 'YOURS' : broke ? `YOU HAVE ${dnaText(coins)}` : `${COSMETIC_PRICES[id]} DNA`}</Text>
      <group position={[0, 0, 0.015]}><BoardButton y={-0.1} width={0.54} height={0.17} fontSize={0.085} label={on ? 'TAKE OFF' : mine ? 'WEAR' : 'BUY'} color={broke ? '#8e2a1c' : on ? '#4a3420' : mine ? '#2f5f3a' : '#2f5f63'} textColor="#f6e6c2" onPress={() => onAction(mine ? id : `buy-${id}`)} /></group>
    </group>
  })}</group>
}

export interface Lobby { /** What each stand's button says */ label: (venue: Venue) => string; note: string; /** How many matches have been finished here, which is what decides what is on the last stand */ rounds: number; busy: boolean; /** Seconds until everybody goes, once somebody has voted */ countdown: number; votes: (venue: Venue) => number; mine: Venue | null; vote: (venue: Venue) => void }
/** The shops themselves, and nothing else */
export const MallAlone = () => <><SmokeBreak {...BREAKS.mall} /><NightSky /><Building place="mall" /><Props place="mall" /><Built from={skylight} place="mall" /><Built from={railings} place="mall" /><Built from={teeth} place="mall" /><Signs /><Posters /><Lamps /><Shafts shafts={SHAFTS} colour="#a9bfe6" /><Dust place="mall" /><group position={[0, PLINTH.top, 0]}><Mascot /></group></>
/** THE ABANDONED MALL, the missile silo, the liner, the waterpark, the arcade, the war, the laboratory, the strip mall, Small Mercy, the castle, and the beach shop in front of all of them. Only one of the eleven is ever drawn: nobody can see one from another. */
export function Mall({ beast, controllers, fingerVisuals, lobby, till, muted, sandbox, pressing }: { /** The yard, instead of the shop and everything that is reached from it */ sandbox: boolean; /** Mouse or G held down */ pressing: () => boolean; muted: boolean; beast: Beast; controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>>; lobby: Lobby; till: Till }): ReactNode {
  useBloodBounds('mall'); useMemo(readyClouds, [])
  // The silo is put together a little after everything else, so the shop opens as quickly as it ever did
  const [dug, dig] = useState(false), [launched, launch] = useState(false), [flooded, flood] = useState(false), [plugged, plugIn] = useState(false), [shelled, shell] = useState(false), [opened, open] = useState(false), [late, stayOpen] = useState(false), [settled, settle] = useState(false), [invited, invite] = useState(false)
  useEffect(() => { if (dug) return; const wait = setTimeout(() => dig(true), 2500); return () => clearTimeout(wait) }, [dug])
  // And the ship after that
  useEffect(() => { if (launched) return; const wait = setTimeout(() => launch(true), 6000); return () => clearTimeout(wait) }, [launched])
  // And the waterpark last of all
  useEffect(() => { if (flooded) return; const wait = setTimeout(() => flood(true), 9500); return () => clearTimeout(wait) }, [flooded])
  // Except for the arcade, which is drawn on the spot and takes no time at all
  useEffect(() => { if (plugged) return; const wait = setTimeout(() => plugIn(true), 12500); return () => clearTimeout(wait) }, [plugged])
  useEffect(() => { if (shelled) return; const wait = setTimeout(() => shell(true), 15000); return () => clearTimeout(wait) }, [shelled])
  // And the laboratory after the war
  useEffect(() => { if (opened) return; const wait = setTimeout(() => open(true), 17500); return () => clearTimeout(wait) }, [opened])
  // And the shops, last of all
  useEffect(() => { if (late) return; const wait = setTimeout(() => stayOpen(true), 20000); return () => clearTimeout(wait) }, [late])
  // And the frontier after everything, which has a worker of its own to put it up
  useEffect(() => { if (settled) return; const wait = setTimeout(() => settle(true), 22500); return () => clearTimeout(wait) }, [settled])
  // And the castle, once there is nothing else to wait for
  useEffect(() => { if (invited) return; const wait = setTimeout(() => invite(true), 26000); return () => clearTimeout(wait) }, [invited])
  // Whatever this player turns into, ahead of being needed
  useEffect(() => { fetchBeast(beast).catch(() => {}) }, [beast])
  const mall = useRef<Group>(null), silo = useRef<Group>(null), liner = useRef<Group>(null), park = useRef<Group>(null), arcade = useRef<Group>(null), war = useRef<Group>(null), lab = useRef<Group>(null), street = useRef<Group>(null), west = useRef<Group>(null), castle = useRef<Group>(null), shop = useRef<Group>(null), head = useMemo(() => new Vector3(), []), scene = useThree(s => s.scene), gl = useThree(s => s.gl), warming = useRef<Generator | null>(null), was = useRef<Place | null>(null), near = useMemo(() => ({ dark: new Color('#07080a'), light: new Color('#b9a37c'), dusk: new Color('#3b2a22'), damp: new Color('#10130f'), gloom: new Color('#0f0b14'), murk: new Color('#141a26'), noon: new Color('#a9c6e4'), sundown: new Color('#d08a55') }), [])
  useLayoutEffect(() => {
    const fog = scene.fog as Fog | null, sky = scene.background as Color | null, before = fog && { near: fog.near, far: fog.far, colour: fog.color.getHex() }, old = sky?.getHex()
    return () => { if (fog && before) { fog.near = before.near; fog.far = before.far; fog.color.setHex(before.colour) } if (sky && old !== undefined) sky.setHex(old) }
  }, [scene])
  useEffect(() => { warming.current = warm(gl, ['mall-light', 'tile', 'slate', 'mall-colour', 'mall-normal', 'mall-rough', 'plaster', 'terrazzo', 'metal', 'pink', 'brick', 'ceiling', 'night', 'tile-d', 'slate-d', 'plaster-d', 'terrazzo-d', 'metal-d', 'pink-d', 'brick-d', 'ceiling-d', 'concrete', 'concrete-d', 'plank', 'plank-d', 'wood', 'wood-d', 'step', 'step-d', 'checker', 'checker-d', 'carpet', 'carpet-d', 'boards', 'boards-d', 'lino', 'lino-d', 'screed', 'screed-d', 'glass', 'painted', 'painted-d', 'silo-light', 'silo-colour', 'silo-normal', 'silo-rough', ...['formwork', 'bunker', 'tread', 'grate', 'rust', 'hull', 'army', 'oilfloor', 'rust2', 'hazard', 'mahogany', 'oak', 'parquet', 'teak', 'marble', 'runner', 'damask', 'velvet', 'plating', 'shipwhite', 'boiler', 'brass', 'canvas', 'weed', 'bone'].flatMap(k => [k, `${k}-d`]), 'liner-light', 'liner-flash', 'liner-colour', 'liner-normal', 'liner-rough', 'park-light', ...['pooltile', 'paving', 'fibre'].flatMap(k => [k, `${k}-d`])]) }, [gl])
  useFrame(({ camera, clock }) => {
    const place = placeAt(camera.getWorldPosition(head).z), waiting = place === 'beach', fog = scene.fog as Fog | null
    if (mall.current) mall.current.visible = place === 'mall'
    if (silo.current) silo.current.visible = place === 'silo'
    if (liner.current) liner.current.visible = place === 'liner'
    if (park.current) park.current.visible = place === 'park'
    if (arcade.current) arcade.current.visible = place === 'arcade'
    if (war.current) war.current.visible = place === 'warzone'
    if (lab.current) lab.current.visible = place === 'laboratory'
    if (street.current) street.current.visible = place === 'stripmall'
    if (west.current) west.current.visible = place === 'wildwest'
    if (castle.current) castle.current.visible = place === 'manor'
    // Sent straight there by somebody else's game
    if (place === 'silo' && !dug) dig(true)
    if (place === 'liner' && !launched) launch(true)
    if (place === 'park' && !flooded) flood(true)
    if (place === 'arcade' && !plugged) plugIn(true)
    if (place === 'warzone' && !shelled) shell(true)
    if (place === 'laboratory' && !opened) open(true)
    if (place === 'stripmall' && !late) stayOpen(true)
    if (place === 'wildwest' && !settled) settle(true)
    if (place === 'manor' && !invited) invite(true)
    if (shop.current) shop.current.visible = waiting
    if (place !== was.current && fog) { was.current = place; fog.near = waiting ? 60 : place === 'liner' ? 40 : place === 'park' ? 16 : place === 'arcade' ? 7 : place === 'warzone' ? 34 : place === 'laboratory' ? 14 : place === 'stripmall' ? 5 : place === 'wildwest' ? 46 : place === 'manor' ? 9 : place === 'sandbox' ? 60 : 9; fog.far = waiting ? 200 : place === 'liner' ? 300 : place === 'park' ? 120 : place === 'arcade' ? 46 : place === 'warzone' ? 300 : place === 'laboratory' ? 125 : place === 'stripmall' ? 68 : place === 'wildwest' ? 330 : place === 'manor' ? 96 : place === 'sandbox' ? 190 : 74; fog.color.copy(waiting ? near.light : place === 'warzone' ? near.dusk : place === 'laboratory' ? near.damp : place === 'stripmall' ? near.murk : place === 'manor' ? near.gloom : place === 'wildwest' ? near.sundown : place === 'sandbox' ? near.noon : near.dark); (scene.background as Color | null)?.copy(place === 'stripmall' ? near.murk : place === 'manor' ? near.gloom : place === 'wildwest' ? near.sundown : near.dark) }
    // One picture every few frames while everybody is still standing about
    if (waiting && warming.current && Math.floor(clock.elapsedTime * 20) % 3 === 0 && warming.current.next().done) warming.current = null
  })
  if (sandbox) return <><LivingLight /><Sandbox controllers={controllers} fingerVisuals={fingerVisuals} pressing={pressing} /></>
  return <>
    <LivingLight />
    <group ref={mall} name="mall" visible={false}>
      <MallAlone />
    </group>
    <group ref={silo} visible={false}>{dug && <Suspense fallback={null}><Silo /></Suspense>}</group>
    <group ref={liner} visible={false}>{launched && <Suspense fallback={null}><Liner muted={muted} /></Suspense>}</group>
    <group ref={park} visible={false}>{flooded && <Suspense fallback={null}><Park /></Suspense>}</group>
    <group ref={arcade} visible={false}>{plugged && <Arcade />}</group>
    <group ref={war} visible={false}>{shelled && <WarZone controllers={controllers} fingerVisuals={fingerVisuals} />}</group>
    <group ref={lab} visible={false}>{opened && <Laboratory controllers={controllers} fingerVisuals={fingerVisuals} />}</group>
    <group ref={street} visible={false}>{late && <Suspense fallback={null}><StripMall controllers={controllers} fingerVisuals={fingerVisuals} /></Suspense>}</group>
    <group ref={west} visible={false}>{settled && <Suspense fallback={null}><WildWest controllers={controllers} fingerVisuals={fingerVisuals} /></Suspense>}</group>
    <group ref={castle} visible={false}>{invited && <Manor controllers={controllers} fingerVisuals={fingerVisuals} />}</group>
    <group ref={shop}><WaitingRoom beast={beast} controllers={controllers} fingerVisuals={fingerVisuals} lobby={lobby} till={till} /></group>
  </>
}

