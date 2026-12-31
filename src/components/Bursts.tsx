import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, PointLight, ShaderMaterial, Vector3 } from 'three'
import { onFx, type Fx } from '@/lib/beastHands'
import { blood } from '@/lib/blood'
import { burst, MOST_SPECKS, smoke, sparks, specks } from '@/lib/burstsOf'
import { strike, targets } from '@/lib/duel'
import { from, playBuckshotSound, playDrySound, playRackBackSound, playRackHomeSound } from '@/lib/gameSounds'
import type { Ground } from '@/lib/ground'
import { vrMultiplayer } from '@/lib/multiplayer'
import { buckshot, SHELL_REACH } from '@/lib/shotgun'

const nothing = () => {}
/** Pale and flat, or bright on its own account. Drawn furthest first, or the near smoke would cut holes in the far smoke. */
const skin = () => new ShaderMaterial({ transparent: true, depthWrite: false, premultipliedAlpha: true,
  vertexShader: 'attribute vec4 aAt, aTint; attribute float aHot; varying vec4 vTint; varying vec2 vIn; varying float vHot; void main() { vIn = position.xy * 2.0; vTint = aTint; vHot = aHot; vec4 at = viewMatrix * vec4( aAt.xyz, 1.0 ); at.xy += position.xy * aAt.w * 2.0; gl_Position = projectionMatrix * at; }',
  fragmentShader: 'varying vec4 vTint; varying vec2 vIn; varying float vHot; void main() { float r = dot( vIn, vIn ), a = vTint.a * ( 1.0 - smoothstep( 0.15, 1.0, r ) ); if ( a < 0.004 ) discard; gl_FragColor = vec4( vTint.rgb * a, a * ( 1.0 - vHot ) );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }' })
/** Metres a second a pellet goes, slowed down enough to be seen crossing the map */
const FLIES = 210
/** Every spark, puff and flash there is anywhere, for one draw, and the light off the big ones */
export function Bursts({ ground }: { ground: Ground }) {
  const node = useRef<Mesh>(null), glare = useRef<PointLight>(null), s = useRef({ glare: 0, at: new Vector3() }), here = useRef(ground), v = useMemo(() => ({ eye: new Vector3(), at: new Vector3(), aim: new Vector3(), to: new Vector3() }), [])
  useEffect(() => { here.current = ground })
  const { shape, at, tint, hot, material } = useMemo(() => {
    const flat = new PlaneGeometry(1, 1), shape = new InstancedBufferGeometry(), made = (n: number) => { const a = new InstancedBufferAttribute(new Float32Array(MOST_SPECKS * n), n); a.setUsage(DynamicDrawUsage); return a }, at = made(4), tint = made(4), hot = made(1)
    shape.index = flat.index; shape.setAttribute('position', flat.getAttribute('position')); shape.setAttribute('aAt', at); shape.setAttribute('aTint', tint); shape.setAttribute('aHot', hot); shape.instanceCount = 0
    return { shape, at, tint, hot, material: skin() }
  }, [])
  useEffect(() => () => { shape.dispose(); material.dispose(); specks.all.length = 0 }, [shape, material])
  useEffect(() => {
    const show = (fx: Fx, mine: boolean) => {
      v.at.set(...fx.at); v.aim.set(...fx.aim); if (v.aim.lengthSq() < 0.1) return
      v.aim.normalize(); const away = v.at.distanceTo(v.eye), loud = Math.max(0, 1 - away / 60) ** 1.4, heard = (sound: () => void) => { if (!mine) from({ x: fx.at[0], y: fx.at[1], z: fx.at[2] }, sound) }
      if (fx.what === 'open' || fx.what === 'home') { heard(() => (fx.what === 'open' ? playRackBackSound : playRackHomeSound)(loud)); return }
      // The Outlaw's, which components/Slugs.tsx looks after
      if (fx.what === 'twirl' || fx.what === 'reload') return
      if (fx.what === 'sparks') { sparks(v.at, v.aim, 9, 2.4); return }
      if (fx.what === 'dry') { sparks(v.at, v.aim, 7, 2); smoke(v.at, v.to.copy(v.aim).multiplyScalar(0.3), { size: 0.04, grows: 0.12, life: 0.9, alpha: 0.2 }); heard(() => playDrySound(loud * 0.8)); return }
      s.current.glare = 1; s.current.at.copy(v.at); heard(() => playBuckshotSound(loud))
      specks.add(v.at, v.aim, { life: 0.07, size: 0.42, grows: 5, colour: [2.6, 1.8, 0.8], hot: true }); sparks(v.at, v.aim, 26, 9); smoke(v.at, v.to.copy(v.aim).multiplyScalar(2.4), { many: 9, size: 0.12, grows: 0.7, life: 1.7, colour: [0.55, 0.54, 0.5], alpha: 0.34 })
      for (const [n, way] of buckshot(v.aim).entries()) {
        // As far as whoever is in the way, or the wall behind them
        const hit = strike(v.at, way, SHELL_REACH, targets); let far = 0, wall = false
        while (far < (hit?.at ?? SHELL_REACH) && !wall) { far += 0.28 + far * 0.004; wall = !!here.current.contact(v.to.copy(v.at).addScaledVector(way, far)) }
        v.to.copy(v.at).addScaledVector(way, wall ? far - 0.1 : hit?.at ?? far)
        // Seen going all the way there: a few of them glow, and the middle one leaves a line behind it
        if (n % 4 === 0) { const long = v.at.distanceTo(v.to); for (let k = 0; k < 4; k++) specks.add(v.at.clone().addScaledVector(way, Math.min(long, k * 0.8)), way.clone().multiplyScalar(FLIES), { life: Math.max(0.05, (long - k * 0.8) / FLIES), size: 0.075 - k * 0.013, grows: long * 0.0012, colour: [3, 1.9, 0.7], hot: true, drag: 0, falls: 0 }) }
        if (!n) for (let d = 1.6, long = Math.min(90, v.at.distanceTo(v.to)); d < long; d += 1 + d * 0.05) smoke(v.at.clone().addScaledVector(way, d), new Vector3(0, 0.12, 0), { size: 0.035 + d * 0.0012, grows: 0.22, life: 0.7 + d * 0.012, colour: [0.62, 0.6, 0.55], alpha: 0.24, wide: 0.02 })
        if (wall) { sparks(v.to, v.aim.clone().negate(), 3, 2.2); smoke(v.to, new Vector3(0, 0.3, 0), { size: 0.06, grows: 0.3, life: 0.9, colour: [0.42, 0.39, 0.34], alpha: 0.3 }) } else if (hit) blood.spray(v.to, way, { count: 7, speed: 4.5, spread: 0.4, size: 0.015 })
      }
    }
    const own = onFx(fx => show(fx, true)), hear = (_: string, play: { kind: string }) => { if (play.kind === 'fx') show(play as Fx, false) }
    vrMultiplayer.onPlay.add(hear)
    return () => { own(); vrMultiplayer.onPlay.delete(hear) }
  }, [v])
  useFrame(({ camera }, delta) => {
    camera.getWorldPosition(v.eye); specks.step(Math.min(delta, 0.05))
    const { all } = specks
    if (all.length > 1) all.sort((a, b) => b.at.distanceToSquared(v.eye) - a.at.distanceToSquared(v.eye))
    for (let i = 0; i < all.length; i++) { const p = all[i], t = p.age / p.life, fade = p.alpha * (p.hot ? 1 - t * t : Math.min(1, t * 9) * (1 - t) ** 0.8); at.setXYZW(i, p.at.x, p.at.y, p.at.z, p.size + p.grows * t); tint.setXYZW(i, p.r, p.g, p.b, fade); hot.setX(i, p.hot ? 1 : 0) }
    shape.instanceCount = all.length; if (node.current) node.current.visible = all.length > 0
    if (all.length) { at.needsUpdate = tint.needsUpdate = hot.needsUpdate = true }
    const x = s.current, light = glare.current; x.glare = Math.max(0, x.glare - delta * 9); if (light) { light.intensity = x.glare * 60; light.position.copy(x.at) }
  })
  return <><mesh ref={node} geometry={shape} material={material} frustumCulled={false} raycast={nothing} renderOrder={8} visible={false} /><pointLight ref={glare} color="#ffc27a" intensity={0} distance={16} decay={1.6} /></>
}
export { burst }
