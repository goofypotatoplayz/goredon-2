import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DoubleSide, Group, LOD, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { beastPart, sculpted } from '@/lib/beastShapes'
import { aloft, flap, swept, trailing, WING_ROOT, WING_SPAN } from '@/lib/knightWings'

const nothing = () => {}, SIDES = [-1, 1] as const, /** Next to how they were made */ BIG = 1.18
/** Feathers with a light of their own, which goes out along them. `uBend` is how far the outside of a wing is behind the inside. */
function lit() {
  const own = { uTime: { value: 0 }, uBend: { value: 0 }, uFly: { value: 0 } }, m = new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, side: DoubleSide, transparent: true, opacity: 0.94 })
  m.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, own)
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBend; varying vec2 vFeather;').replace('#include <begin_vertex>', `#include <begin_vertex>
      vFeather = vec2( position.x, uv.y ); { float far = clamp( position.x / ${WING_SPAN.toFixed(2)}, 0.0, 1.0 ), a = uBend * far * far * 1.6; vec2 p = transformed.xy - vec2( 0.3, 0.3 ); transformed.xy = mat2( cos( a ), sin( a ), - sin( a ), cos( a ) ) * p + vec2( 0.3, 0.3 ); transformed.z -= abs( a ) * far * 0.25; }`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime, uFly; varying vec2 vFeather;').replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { float runs = 0.5 + 0.5 * sin( vFeather.x * 7.0 + vFeather.y * 2.2 - uTime * ( 1.7 ) ); totalEmissiveRadiance += vColor.rgb * ( 0.62 + 0.3 * runs * runs + uFly * 0.35 ); }`)
  }
  m.customProgramCacheKey = () => 'knight-wings'; return { m, own }
}
/** Both of them. Goes on his trunk, faces +Z. `over` is how high he is and how high he is when he is only standing; without it he is only standing. */
export function KnightWings({ over }: { over?: () => { stands: number; over: number } }) {
  const roots = useRef<Array<Group | null>>([]), here = sculpted('guard'), wear = useMemo(lit, []), s = useMemo(() => ({ at: new Vector3(), was: NaN, up: 0, fly: 0 }), [])
  // Whole from close to, and less so from further off, like everything else on him
  const wings = useMemo(() => SIDES.map(() => { const all = new LOD(); for (const { shape, far } of beastPart('guard', 'wing')) [shape, ...(far ?? [])].forEach((g, i) => { const m = new Mesh(g, wear.m); m.raycast = nothing; all.addLevel(m, [0, 12, 30][i], 0.08) }); return all }), [wear, here])
  useEffect(() => () => wear.m.dispose(), [wear])
  useFrame(({ clock }, delta) => {
    const node = roots.current[0]; if (!node) return
    const t = clock.elapsedTime, dt = Math.max(delta, 1e-3), y = node.getWorldPosition(s.at).y, up = (y - s.was) / dt; s.was = y; if (Math.abs(up) < 30) s.up = MathUtils.damp(s.up, up, 7, dt)
    // Up quickly, and down only when he has properly stopped
    const high = over?.(), want = high ? aloft(high.stands, high.over, s.up) : 0; s.fly = MathUtils.damp(s.fly, want, want > s.fly ? 6 : 2.2, dt)
    const a = flap(t, s.fly), back = swept(s.fly); wear.own.uTime.value = t; wear.own.uBend.value = trailing(t, s.fly); wear.own.uFly.value = s.fly
    for (const n of roots.current) n?.rotation.set(0, back + Math.max(0, -a) * 0.35, a)
  })
  return <>{SIDES.map((side, i) => <group key={side} scale={[side, 1, 1]}><group ref={n => { roots.current[i] = n }} position={[WING_ROOT.x, WING_ROOT.y, WING_ROOT.z]} scale={BIG}><primitive object={wings[i]} dispose={null} /></group></group>)}</>
}
