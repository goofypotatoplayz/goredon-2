import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { CanvasTexture, DynamicDrawUsage, InstancedBufferAttribute, Object3D, PlaneGeometry, Quaternion, SRGBColorSpace, Vector3 } from 'three'
import type { InstancedMesh, MeshStandardMaterial, WebGLProgramParametersWithUniforms } from 'three'
import { blood, useBloodGround, type Splat } from '@/lib/blood'
import { groundOf } from '@/lib/ground'
import type { NetworkPlayer } from '@/lib/multiplayer'
import { ease } from '@/lib/ease'
import { FEEL } from '@/lib/tuning'
import { MIRRORED, TILE } from '@/lib/gore'
import { goreSheet } from '@/lib/goreSheet'
import { sway } from '@/lib/noodle'
import { overDeck, overhead, shine, treads } from '@/lib/wet'
import { gore as visor, ScreenGore } from './ColossalGore'
import { GoreMess } from './GoreMess'
import { Organs, upTo } from './Innards'
import { either, gore, goreLight } from '@/lib/fleshTone'

const dummy = new Object3D()
const HIDDEN = new Object3D()
HIDDEN.scale.setScalar(0); HIDDEN.updateMatrix()
const UP = new Vector3(0, 1, 0), direction = new Vector3(), turn = new Quaternion()
const ignoreRaycast = () => {}

/** Four different splats on one sheet: a wet blob with arms and flung droplets. */
export function splatSheet([inner, wet, thick, edge] = [gore('#071c66'), gore('#0a2a8a'), gore('#061a5c'), gore('#030d33')]) {
  const size = 256, canvas = document.createElement('canvas')
  canvas.width = canvas.height = size * 2
  const pen = canvas.getContext('2d')!
  let seed = 11
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let tile = 0; tile < 4; tile++) {
    pen.save()
    pen.translate((tile % 2 + 0.5) * size, (Math.floor(tile / 2) + 0.5) * size)
    const shade = pen.createRadialGradient(0, 0, 4, 0, 0, size * 0.46)
    shade.addColorStop(0, inner); shade.addColorStop(0.5, wet); shade.addColorStop(0.8, thick); shade.addColorStop(1, edge)
    pen.fillStyle = shade
    const lobes = 9 + Math.floor(random() * 5), core = size * 0.2
    pen.beginPath()
    for (let i = 0; i <= lobes * 8; i++) {
      const angle = i / (lobes * 8) * Math.PI * 2
      const wave = core * (1 + 0.16 * Math.sin(angle * lobes + tile) + 0.13 * Math.sin(angle * 3 + tile * 2) + 0.07 * Math.sin(angle * 17))
      pen.lineTo(Math.cos(angle) * wave, Math.sin(angle) * wave)
    }
    pen.fill()
    for (let i = 0; i < 26; i++) {
      const angle = random() * Math.PI * 2, far = core * (1 + random() * 1.15), radius = 2 + random() ** 2 * 11
      // Thin arm, then the droplet it threw
      if (far < core * 1.6) { pen.lineWidth = radius * 0.7; pen.strokeStyle = shade; pen.beginPath(); pen.moveTo(Math.cos(angle) * core * 0.8, Math.sin(angle) * core * 0.8); pen.lineTo(Math.cos(angle) * far, Math.sin(angle) * far); pen.stroke() }
      pen.beginPath(); pen.ellipse(Math.cos(angle) * far, Math.sin(angle) * far, radius * 1.5, radius, angle, 0, Math.PI * 2); pen.fill()
    }
    pen.restore()
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}

/** Picks each splat's quarter of the sheet. These two are for stains that were there before anybody arrived; anything new is on ./goreSheet. */
export function pickTile(shader: WebGLProgramParametersWithUniforms) {
  overDeck(shader)
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute float tile;')
    .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (uv + vec2(mod(tile, 2.0), floor(tile / 2.0))) * 0.5;')
}

/** The time as far as blood is concerned, and whether it is lying on tread plates */
const clock = { value: 0 }, plated = { value: 1 }
/** Picks its square of the sheet, works out how long ago it was, and makes it look like that */
function wet(shader: WebGLProgramParametersWithUniforms) {
  overDeck(shader)
  shader.uniforms.uNow = clock; shader.uniforms.uPlated = plated
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec4 aMark; varying vec4 vMark; varying vec2 vOn; uniform float uNow;')
    .replace('#include <uv_vertex>', /* glsl */`#include <uv_vertex>
      vOn = aMark.x > 15.5 ? vec2(1.0 - uv.x, uv.y) : uv;
      // The same sum as dryness() in ./gore
      { float lasts = 14.0 + pow(min(1.0, aMark.z / 0.8), 0.7) * 105.0, t = clamp((uNow - aMark.y - lasts * 0.12) / (lasts * 0.88), 0.0, 1.0);
        vMark = vec4(mod(aMark.x + 0.01, 16.0), t * t * (3.0 - 2.0 * t), length(instanceMatrix[1].xyz) / max(1e-4, length(instanceMatrix[0].xyz)), aMark.w); }`)
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec4 vMark; varying vec2 vOn; uniform float uPlated;')
    .replace('#include <map_fragment>', /* glsl */`
      vec2 on = vOn;
      // However long a run is, the bead on the end of it stays round
      if (vMark.x > 14.9) { float up = on.y * vMark.z; on.y = up < 0.5 ? up * 0.5 : 0.25 + (up - 0.5) / max(0.01, vMark.z - 0.5) * 0.75; }
      float square = floor(vMark.x);
      vec4 dab = texture2D(map, (clamp(on, 0.012, 0.988) + vec2(mod(square, 4.0), floor(square / 4.0))) * 0.25);
      float deep = dab.r, left = 1.0 - clamp(vMark.w, 0.0, 1.0);
      // Thin first, from the outside in, and the edge of it stays darker than the middle
      float dried = smoothstep(deep * 0.75 + dab.g * 0.12, deep * 0.75 + dab.g * 0.12 + 0.3, vMark.y * 1.25), rim = smoothstep(0.45, 0.05, deep);
      vec3 fresh = mix(${either(goreLight('0.008, 0.05, 0.36'), 'vec3(0.012, 0.13, 0.86)')}, ${either(goreLight('0.0025, 0.014, 0.15'), 'vec3(0.005, 0.05, 0.5)')}, smoothstep(0.0, 0.75, deep));
      vec3 old = mix(${either(goreLight('0.004, 0.011, 0.062'), 'vec3(0.005, 0.025, 0.2)')}, ${either(goreLight('0.01, 0.02, 0.078'), 'vec3(0.012, 0.04, 0.24)')}, dab.g) * (1.0 - 0.45 * rim);
      diffuseColor.rgb = mix(fresh, old, dried);
      diffuseColor.a = smoothstep(0.42, 0.6, dab.a) * smoothstep(left - 0.08, left + 0.16, deep * 0.7 + dab.g * 0.45) * mix(0.96, 0.8 + 0.12 * dab.g, dried);
      if (diffuseColor.a < 0.02) discard;`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(0.1 + 0.14 * dab.g, 0.93, dried);')
    .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
      #ifdef USE_BUMPMAP
        // It stands up off whatever it is on, and the light goes round the edge of it
        normal = perturbNormalArb(- vViewPosition, normal, vec2(dFdx(deep), dFdy(deep)) * 0.022 * (1.0 - 0.8 * dried), faceDirection);
      #endif`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - dried;')
    // Off a floor with no plates on it a lamp is a glint, not a hole
    .replace('float wetPlate = ', 'if (uPlated < 0.5) reflectedLight.directSpecular *= 0.3;\n  float wetPlate = uPlated < 0.5 ? 1.0 : ')
}
/** How far past its own size each picture goes: splats throw things a good way out, and hands do not */
const reach = (tile: number) => { const t = tile % MIRRORED; return t < TILE.streak || t === TILE.spray || t === TILE.scab ? 1.7 : t === TILE.pool || t === TILE.pool + 1 ? 1.2 : 1 }

/** The same, for anywhere that has not told it where its walls and floors are already */
export function BloodOn({ map }: { map: NetworkPlayer['map'] }) { useBloodGround(map, groundOf(map)); return <Blood /> }
/** Metres off that some of it gets in somebody's eyes, on the inside of whatever they are looking out of */
const SPLASHES = 1.9
/** Somebody comes apart next to this player, and they do not get to stay clean. Colossal has the glass for it already, and only wants telling. */
export function InTheEyes({ glass = true }: { glass?: boolean }) {
  const eyes = useRef(new Vector3())
  useEffect(() => {
    const tell = (at: Vector3, much: number) => { const near = 1 - eyes.current.distanceTo(at) / SPLASHES; if (near <= 0 || FEEL.gore.visor <= 0) return; const n = Math.min(5, much * near * 1.5 * FEEL.gore.visor); visor.splash(Math.floor(n) + (Math.random() < n % 1 ? 1 : 0)) }
    blood.near.add(tell); return () => { blood.near.delete(tell); visor.clear() }
  }, [])
  useFrame(({ camera }) => { camera.getWorldPosition(eyes.current) })
  return glass ? <ScreenGore /> : null
}

/** Draws every drop, splat, string and lump. Mount once per scene. */
export function Blood() {
  const drops = useRef<InstancedMesh>(null), splats = useRef<InstancedMesh>(null), strings = useRef<InstancedMesh>(null)
  const sheet = useMemo(goreSheet, [])
  const plane = useMemo(() => { const geometry = new PlaneGeometry(2, 2), marks = new InstancedBufferAttribute(new Float32Array(blood.splats.length * 4), 4); marks.setUsage(DynamicDrawUsage); geometry.setAttribute('aMark', marks); return geometry }, [])
  const links = blood.strands.reduce((sum, s) => sum + s.many - 1, 0)
  useEffect(() => { for (const s of blood.splats) s.fresh = true; return () => { blood.clear(); plane.dispose() } }, [plane])

  useFrame(({ clock: time }, delta) => {
    sway.value = time.elapsedTime
    ease.step(performance.now()); blood.update(Math.min(delta, 0.04)); clock.value = blood.time
    const dropMesh = drops.current, splatMesh = splats.current, stringMesh = strings.current
    if (!dropMesh || !splatMesh || !stringMesh) return
    const material = splatMesh.material as MeshStandardMaterial; plated.value = blood.room === 'mall' || blood.room === 'open' ? 0 : 1; shine(material, plated.value ? 1 : 0.16); if (!plated.value) material.bumpScale = 0
    // Only as many as there are, from the front of the list
    let n = 0
    for (const drop of blood.drops) {
      if (drop.life <= 0) continue
      const speed = drop.velocity.length()
      dummy.position.copy(drop.position)
      dummy.quaternion.setFromUnitVectors(UP, speed > 0.01 ? direction.copy(drop.velocity).divideScalar(speed) : UP)
      // Fast drops stretch into strings
      dummy.scale.set(drop.size, drop.size * (1 + Math.min(4.5, speed * 0.75)), drop.size)
      dummy.updateMatrix(); dropMesh.setMatrixAt(n++, dummy.matrix)
    }
    // And the next one off the ceiling, getting heavier
    dummy.quaternion.identity()
    for (const drip of blood.drips) if (drip.left > 0) { const full = 1 - Math.min(1, Math.max(0, drip.wait / Math.max(0.3, drip.every))), r = 0.004 + full * 0.008; dummy.position.copy(drip.at); dummy.position.y -= r * 1.6 * full; dummy.scale.set(r, r * (1 + full * 1.8), r); dummy.updateMatrix(); dropMesh.setMatrixAt(n++, dummy.matrix) }
    dropMesh.count = n; if (n) upTo(dropMesh.instanceMatrix, n)
    const marks = plane.getAttribute('aMark') as InstancedBufferAttribute; let from = -1, to = -1
    // Sent off in runs. There are a thousand of them, and on most frames only the few that are still spreading have anything new to say.
    const send = () => { if (from < 0) return; splatMesh.instanceMatrix.addUpdateRange(from * 16, (to - from + 1) * 16); marks.addUpdateRange(from * 4, (to - from + 1) * 4); splatMesh.instanceMatrix.needsUpdate = marks.needsUpdate = true }
    blood.splats.forEach((splat: Splat, i) => {
      if (!splat.fresh) return
      splat.fresh = false; if (from < 0 || i - to > 12) { send(); from = i } to = i
      if (!splat.alive) { splatMesh.setMatrixAt(i, HIDDEN.matrix); return }
      const k = splat.size * reach(splat.tile)
      dummy.position.copy(splat.position); dummy.quaternion.copy(splat.turn); dummy.scale.set(k, k * splat.long, 1)
      dummy.updateMatrix(); splatMesh.setMatrixAt(i, dummy.matrix); marks.setXYZW(i, splat.tile, blood.time - splat.age, splat.full * Math.sqrt(splat.long), splat.strength)
    })
    send()
    let link = 0
    for (const strand of blood.strands) {
      if (!strand.alive) continue
      for (let i = 1; i < strand.many; i++) {
        const a = strand.at[i - 1], b = strand.at[i], long = direction.copy(b).sub(a).length()
        // Thick in one place and thin in another, and thinner wherever it is being pulled
        const thick = strand.r * (0.55 + 0.6 * Math.abs(Math.sin(i * 1.7 + strand.shade * 9))) * Math.min(1.25, Math.max(0.45, strand.link / Math.max(long, 0.004)))
        dummy.position.copy(a).add(b).multiplyScalar(0.5); dummy.quaternion.setFromUnitVectors(UP, long > 1e-5 ? direction.divideScalar(long) : UP); dummy.scale.set(thick, long + thick * 1.3, thick)
        dummy.updateMatrix(); stringMesh.setMatrixAt(link++, dummy.matrix)
      }
    }
    stringMesh.count = link; if (link) upTo(stringMesh.instanceMatrix, link)
  })

  return <group name="blood">
    <instancedMesh ref={splats} args={[plane, undefined, blood.splats.length]} raycast={ignoreRaycast} frustumCulled={false} renderOrder={1} receiveShadow>
      <meshStandardMaterial map={sheet} envMap={overhead()} bumpMap={treads()} transparent depthWrite={false} metalness={0.1} emissive={either(gore('#06206e'), '#0b4fe0')} emissiveIntensity={either(0.07, 0.2)} polygonOffset polygonOffsetFactor={-2} polygonOffsetUnits={-2} onBeforeCompile={wet} customProgramCacheKey={() => 'gore-marks'} />
    </instancedMesh>
    <instancedMesh ref={drops} args={[undefined, undefined, blood.drops.length + blood.drips.length]} raycast={ignoreRaycast} frustumCulled={false}>
      <sphereGeometry args={[1, 5, 3]} />
      <meshStandardMaterial color={either(gore('#0a2c96'), '#1a6cf5')} roughness={0.06} metalness={0.15} emissive={either(gore('#082478'), '#0f56e8')} emissiveIntensity={either(0.16, 0.35)} />
    </instancedMesh>
    <instancedMesh ref={strings} args={[undefined, undefined, links]} raycast={ignoreRaycast} frustumCulled={false}>
      <cylinderGeometry args={[1, 1, 1, 5, 1, true]} />
      <meshStandardMaterial color={gore('#1b459f')} roughness={0.12} metalness={0.05} emissive={gore('#061c66')} emissiveIntensity={0.2} />
    </instancedMesh>
    <Organs /><GoreMess />
  </group>
}
