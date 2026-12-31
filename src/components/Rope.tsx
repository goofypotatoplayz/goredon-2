import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, CatmullRomCurve3, Mesh, Vector3 } from 'three'
import type { WebGLProgramParametersWithUniforms } from 'three'
import { either, gore } from '@/lib/fleshTone'
import { fleshy } from '@/lib/fleshShader'

const SIDES = 9, UP = new Vector3(0, 1, 0), FORWARD = new Vector3(0, 0, 1)
/** What a length of something wet looks like: gut has bends and veins, a nerve is one pale cord with others wound round it */
const SKINS = either({
  gut: { pale: '0.66, 0.31, 0.24', deep: '0.25, 0.028, 0.026', vein: '0.17, 0.008, 0.045', rough: 0.16 },
  nerve: { pale: '0.86, 0.66, 0.47', deep: '0.46, 0.13, 0.09', vein: '0.32, 0.025, 0.025', rough: 0.2 },
}, {
  gut: { pale: '0.36, 0.52, 0.82', deep: '0.035, 0.085, 0.34', vein: '0.015, 0.03, 0.2', rough: 0.13 },
  nerve: { pale: '0.66, 0.76, 0.93', deep: '0.09, 0.2, 0.6', vein: '0.03, 0.08, 0.42', rough: 0.16 },
})
export type RopeKind = keyof typeof SKINS

/** Wet all over, darker in the creases, with veins wandering along it */
export function WetTissue({ kind = 'gut', repeat = 1 }: { kind?: RopeKind; repeat?: number }) {
  const { pale, deep, vein, rough } = SKINS[kind]
  const compile = useMemo(() => (shader: WebGLProgramParametersWithUniforms) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLie;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvLie = uv;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>
        varying vec2 vLie;
        float hashy(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
        float cloudy(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hashy(i), hashy(i + vec2(1.0, 0.0)), f.x), mix(hashy(i + vec2(0.0, 1.0)), hashy(i + vec2(1.0, 1.0)), f.x), f.y); }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float along = vLie.x * ${repeat.toFixed(1)}, round = vLie.y * 6.2832;
        float mottle = cloudy(vec2(along * 9.0, sin(round) * 2.2)) * 0.6 + cloudy(vec2(along * 31.0, cos(round) * 5.0)) * 0.4;
        float wander = abs(sin(round * 1.0 + sin(along * 7.0) * 1.7 + cloudy(vec2(along * 4.0, 3.0)) * 5.0));
        float branch = abs(sin(round * 2.0 - along * 11.0 + cloudy(vec2(along * 8.0, 9.0)) * 6.0));
        float veins = max(1.0 - smoothstep(0.02, 0.13, wander), (1.0 - smoothstep(0.01, 0.07, branch)) * 0.55);
        vec3 meat = mix(vec3(${deep}), vec3(${pale}), 0.25 + 0.75 * mottle);
        diffuseColor.rgb = mix(meat, vec3(${vein}), veins * 0.8);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (mottle - 0.5) * 0.16, 0.05, 1.0);')
    fleshy(shader, { grain: 0.25, fat: 0.5, veins: 0.4 })
  }, [pale, deep, vein, repeat])
  return <meshStandardMaterial roughness={rough} metalness={0.02} emissive={either('#1c0302', '#0a1c5c')} emissiveIntensity={0.16} onBeforeCompile={compile} customProgramCacheKey={() => `wet-tissue-${kind}-${repeat}`} />
}

/** What it is fixed to this frame: nothing, so it is not there; one end; both ends; or neither, and it lies where it fell */
export type Tied = 'gone' | 'start' | 'both' | 'loose'
const flat = () => 0
/**
 * A length of something out of somebody. It has weight, it lies along the floor, and it only stretches once it has run out of
 * slack. `tie` fills in both ends, in the world, and says which of them it is fixed to.
 */
export function Rope({ tie, links = 26, link = 0.06, r = 0.024, kind = 'gut', floor = flat, fling }: { tie: (from: Vector3, to: Vector3) => Tied; links?: number; /** Metres to each link before anything is stretched */ link?: number; r?: number; kind?: RopeKind; /** How high the floor is there */ floor?: (at: Vector3) => number; /** How each link sets off when it first comes out */ fling?: (out: Vector3, i: number) => void }) {
  const mesh = useRef<Mesh>(null), rings = links * 3, pinched = kind === 'gut'
  const s = useMemo(() => ({
    points: Array.from({ length: links }, () => new Vector3()), speeds: Array.from({ length: links }, () => new Vector3()), out: false, idle: 0,
    from: new Vector3(), to: new Vector3(), at: new Vector3(), ahead: new Vector3(), along: new Vector3(), side: new Vector3(), up: new Vector3(), spoke: new Vector3(),
  }), [links])
  const curve = useMemo(() => new CatmullRomCurve3(s.points), [s])
  const tube = useMemo(() => {
    const shape = new BufferGeometry(), count = (rings + 1) * (SIDES + 1), uv = new Float32Array(count * 2), index: number[] = []
    for (let ring = 0; ring <= rings; ring++) for (let i = 0; i <= SIDES; i++) {
      uv.set([ring / rings * links * link * 3.2, i / SIDES], (ring * (SIDES + 1) + i) * 2)
      if (ring < rings && i < SIDES) { const a = ring * (SIDES + 1) + i, b = a + SIDES + 1; index.push(a, b, a + 1, b, b + 1, a + 1) }
    }
    shape.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3)); shape.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3)); shape.setAttribute('uv', new BufferAttribute(uv, 2)); shape.setIndex(index)
    return shape
  }, [rings, links, link])
  useEffect(() => () => tube.dispose(), [tube])
  useFrame((_, delta) => {
    const node = mesh.current
    if (!node) return
    const tied = tie(s.from, s.to)
    node.visible = tied !== 'gone'
    if (tied === 'gone') { s.out = false; return }
    // Been lying there a second without moving, and nobody has hold of it
    if (tied !== 'loose' || !s.out) s.idle = 0; else if (s.idle > 1) return; else s.idle = s.speeds.every(v => v.lengthSq() < 0.002) ? s.idle + delta : 0
    const { points, speeds } = s, dt = Math.min(delta, 0.025), last = links - 1
    if (!s.out) points.forEach((p, i) => {
      // Packed in coils until now
      p.copy(s.from); if (tied === 'both') p.lerp(s.to, i / last); else { p.x += Math.sin(i * 1.4) * 0.04; p.y -= i * 0.008; p.z += Math.cos(i * 1.4) * 0.04 }
      if (fling) fling(speeds[i], i); else speeds[i].set(0, 0, 0)
    })
    s.out = true
    const pull = tied === 'both' ? s.from.distanceTo(s.to) / last : 0, step = Math.max(link, pull * 1.01), ground = floor(s.from) + r * 1.4
    const pin = () => { if (tied !== 'loose') points[0].copy(s.from); if (tied === 'both') points[last].copy(s.to) }
    points.forEach((p, i) => {
      const v = speeds[i]
      v.y -= 9.81 * dt; v.multiplyScalar(Math.exp((p.y < ground + 0.004 ? -9 : -2.2) * dt)); p.addScaledVector(v, dt)
    })
    for (let pass = 0; pass < 7; pass++) {
      pin()
      for (let i = 1; i < links; i++) {
        const p = points[i], before = points[i - 1], far = s.along.copy(p).sub(before).length()
        if (far > step) {
          const share = tied !== 'loose' && i === 1 ? 1 : 0.5, over = s.along.multiplyScalar((far - step) / far)
          p.addScaledVector(over, -share); before.addScaledVector(over, 1 - share)
        }
        if (p.y < ground) { p.y = ground; speeds[i].y = Math.max(0, speeds[i].y) }
      }
    }
    pin()
    // Drawn out thin when somebody pulls
    const thin = Math.max(pinched ? 0.72 : 0.4, 1 / Math.sqrt(Math.max(1, step / link)))
    const position = tube.getAttribute('position') as BufferAttribute, normal = tube.getAttribute('normal') as BufferAttribute
    for (let ring = 0; ring <= rings; ring++) {
      const t = ring / rings
      curve.getPoint(t, s.at); curve.getPoint(Math.min(1, t + 0.004), s.ahead)
      if (ring === rings) curve.getPoint(0.996, s.along).sub(s.at).negate(); else s.along.copy(s.ahead).sub(s.at)
      if (s.along.lengthSq() < 1e-10) s.along.set(0, -1, 0)
      s.along.normalize(); s.side.crossVectors(s.along, Math.abs(s.along.y) > 0.95 ? FORWARD : UP).normalize(); s.up.crossVectors(s.side, s.along)
      // Pouches along gut, and both ends of anything rounded off
      const round = Math.sqrt(Math.max(0.02, 1 - Math.max(0, 1 - Math.min(t, 1 - t) * rings / 2) ** 2)), thick = r * thin * round * (pinched ? 0.86 + 0.34 * Math.abs(Math.sin(ring * 0.62)) + 0.1 * Math.sin(ring * 1.9) : 0.9 + 0.12 * Math.sin(ring * 0.8))
      for (let i = 0; i <= SIDES; i++) {
        const angle = i / SIDES * Math.PI * 2, n = ring * (SIDES + 1) + i
        s.spoke.copy(s.side).multiplyScalar(Math.cos(angle)).addScaledVector(s.up, Math.sin(angle))
        normal.setXYZ(n, s.spoke.x, s.spoke.y, s.spoke.z); position.setXYZ(n, s.at.x + s.spoke.x * thick, s.at.y + s.spoke.y * thick, s.at.z + s.spoke.z * thick)
      }
    }
    position.needsUpdate = true; normal.needsUpdate = true
  })
  return <mesh ref={mesh} geometry={tube} visible={false} raycast={() => {}} frustumCulled={false} castShadow><WetTissue kind={kind} /></mesh>
}
