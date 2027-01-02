import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useGLTF } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { Euler, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, type Group, type PerspectiveCamera } from 'three'
import { blood } from '@/lib/blood'
import { smoke, specks } from '@/lib/burstsOf'
import { jolt } from '@/lib/cameraFeel'
import { skyLook } from '@/lib/cloudKit'
import { cloudGoing } from '@/lib/cloudPlay'
import { FALLS, SEA } from '@/lib/clouds'
import { from, playBoneSound, playCanvasSound, playCrunchSound, playDragonSound, playFallSound, playGulpSound, playPuffSound, playScreamSound, playStrainSound, playTearSound, playWaveHitSound } from '@/lib/gameSounds'
import { duckMusic } from '@/lib/gameMusic'
import { buzz } from '@/lib/haptics'
import type { Cosmetic, GearId, Outfit } from '@/lib/cosmetics'
import type { FaceLook } from '@/lib/facePaint'
import { Ragdoll } from '@/lib/ragdoll'
import { vrMultiplayer } from '@/lib/multiplayer'
import type { Play } from '@/lib/playNews'
import { brief } from '@/lib/playNews'
import { fallAt, gazeAt, jawsAt, MEAL, mealAt, mealPose, newMealPose, seatAt, swallowed, type Meal } from '@/lib/skyMeal'
import { EYE_HEIGHT } from '@/lib/startHeight'
import { MiniAvatar } from './RobotAvatar'
import { DRAGON_PATH, spareDragon } from './StormDragon'

const UP = new Vector3(0, 1, 0), nothing = () => {}
interface Going { who: string; mine: boolean; meal: Meal; start: number; was: number }
export interface MealGuest { color: string; equipped: Cosmetic; outfit: Outfit; gear: readonly GearId[]; paint: FaceLook | null }

/**
 * Somebody has fallen in. lib/skyMeal.ts says where everything is, and for how long. Whoever it is watches it from outside, and there is nothing they can press.
 * Everybody else in the Clouds sees the same thing happen to them, from wherever they are stood.
 */
export function DragonMeal({ rig, camera, feet, guest, onCaught, onReleased }: { rig: RefObject<Group | null>; camera: RefObject<PerspectiveCamera | null>; feet: Vector3; guest: MealGuest; onCaught: () => void; onReleased: () => void }) {
  const gltf = useGLTF(DRAGON_PATH, false, false), gl = useThree(s => s.gl), beasts = useMemo(() => [spareDragon(gltf.scene), spareDragon(gltf.scene)], [gltf]), body = useRef<Group>(null), curtain = useRef<Mesh>(null), calls = useRef({ onCaught, onReleased }); useEffect(() => { calls.current = { onCaught, onReleased } })
  const rag = useMemo(() => new Ragdoll(1), []), sheetOf = useMemo(() => ({ shape: new PlaneGeometry(4, 4), stuff: new MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0, depthTest: false, depthWrite: false, fog: false }) }), [])
  const live = useRef<Going[]>([]), held = useRef({ turn: new Quaternion(), black: 0, seated: false }), v = useMemo(() => ({ at: new Vector3(), jaw: new Vector3(), to: new Vector3(), w: new Vector3(), q: new Quaternion(), e: new Euler(0, 0, 0, 'YXZ'), pose: newMealPose() }), [])
  useEffect(() => { for (const b of beasts) b.root.visible = false; return () => beasts.forEach(b => b.dispose()) }, [beasts])
  useEffect(() => () => { sheetOf.shape.dispose(); sheetOf.stuff.dispose(); cloudGoing.eaten = null }, [sheetOf])
  useEffect(() => {
    const hear = (who: string, play: Play) => { if (play.kind !== 'sky' || play.what !== 'eaten' || live.current.length > 5) return; live.current = live.current.filter(g => g.who !== who); live.current.push({ who, mine: false, meal: { from: new Vector3(...play.at), yaw: play.yaw }, start: performance.now(), was: 0 }) }
    vrMultiplayer.onPlay.add(hear); return () => { vrMultiplayer.onPlay.delete(hear) }
  }, [])

  useFrame(({ camera: view }, delta) => {
    const now = performance.now(), h = held.current, still = gl.xr.isPresenting, screen = camera.current, me = vrMultiplayer.localId
    // ---- Past the point of it. Wings, chutes, whatever they have pressed: none of it is any use from here.
    if (!live.current.some(g => g.mine) && feet.y < FALLS && feet.y > FALLS - 30) {
      const meal = mealAt(v.at.copy(feet).setY(FALLS + 1)); live.current.push({ who: me, mine: true, meal, start: now, was: 0 }); vrMultiplayer.play({ kind: 'sky', what: 'eaten', at: brief(meal.from), yaw: meal.yaw }); if (screen) h.turn.copy(screen.quaternion); h.seated = false
      calls.current.onCaught(); playFallSound(1); playStrainSound(0.7); duckMusic(0.1, MEAL.over * 1000); buzz('both', 0.5, 900)
    }
    for (const b of beasts) b.root.visible = false
    let black = 0
    for (const [n, g] of live.current.entries()) {
      const t = (now - g.start) / 1000, passed = (moment: number) => g.was < moment && t >= moment, { meal } = g, beast = beasts[g.mine ? 0 : 1]; if (!g.mine && n > 0 && live.current.slice(0, n).some(o => !o.mine)) { g.was = t; continue }
      mealPose(meal, t, v.pose); jawsAt(meal, t, v.jaw); beast.root.visible = t > MEAL.bursts - 0.45 && t < MEAL.gone + 0.4; beast.root.position.copy(v.pose.at); beast.root.quaternion.copy(v.pose.turn); beast.by.uWave.value = v.pose.t; beast.by.uFlat.value = v.pose.flat; beast.by.uArch.value = v.pose.bend
      const loud = (sound: (near: number) => void, reach = 110) => g.mine ? sound(1) : from(v.jaw, sound, reach)
      if (passed(MEAL.stirs)) loud(k => playWaveHitSound(k * 0.8))
      if (t > MEAL.stirs && t < MEAL.bursts && Math.random() < 0.7) cloud(v.w.copy(meal.from).add(v.to.set((Math.random() - 0.5) * 9, 0, (Math.random() - 0.5) * 9)).setY(SEA + 2.5), 0.7 + t)
      if (passed(MEAL.bursts)) { loud(k => { playDragonSound(k, 0.92); playWaveHitSound(k) }); skyLook.uFlash.value = Math.max(skyLook.uFlash.value, g.mine ? 0.7 : 0.3); for (let i = 0; i < 12; i++) cloud(v.w.copy(meal.from).add(v.to.set(Math.sin(i * 0.52) * 4.5, 0, Math.cos(i * 0.52) * 4.5)).setY(SEA + 3.5), 3.4); if (g.mine) { jolt(1); buzz('both', 1, 500) } }
      if (passed(MEAL.snaps)) { loud(k => { playCrunchSound(k); playBoneSound(k); playTearSound(k); playDragonSound(k, 1.25); playScreamSound(k * 0.8, 1.4) }); blood.burst(v.jaw, 190, 7, 0.06); blood.burst(v.jaw, 120, 3.4, 0.04); blood.gibs(v.jaw, 12, 4); for (let i = 0; i < 16; i++) specks.add(v.jaw, v.w.set(Math.random() - 0.5, Math.random(), Math.random() - 0.5).multiplyScalar(11), { life: 1.8, size: 0.05 + Math.random() * 0.08, falls: 9.8, colour: i % 3 ? [0.3, 0.02, 0.02] : [0.42, 0.44, 0.43] }); if (g.mine) { jolt(1); buzz('both', 1, 900) } }
      if (t > MEAL.snaps && t < MEAL.top + 0.8 && Math.random() < 0.5) blood.burst(v.jaw, 9, 2.6, 0.04)
      if (passed(MEAL.swallows)) loud(k => { playGulpSound(k); playCrunchSound(k * 0.7) })
      if (passed(MEAL.top + 0.3)) loud(k => playCanvasSound(k))
      if (passed(MEAL.dives)) { loud(k => { playWaveHitSound(k); playPuffSound(k); playDragonSound(k * 0.5, 0.6) }); for (let i = 0; i < 12; i++) cloud(v.w.copy(v.jaw).add(v.to.set(Math.sin(i * 0.52) * 4, 0, Math.cos(i * 0.52) * 4)).setY(SEA + 3.5), 3); if (g.mine) buzz('both', 0.8, 700) }
      if (t > MEAL.dives && t < MEAL.gone && Math.random() < 0.6) cloud(v.w.copy(v.pose.at).setY(SEA + 3), 1.6)

      if (g.mine) {
        // ---- Whoever it was. Arms and legs everywhere, and then held by the middle, and then not there.
        fallAt(meal, t, v.at); const gripped = t > MEAL.snaps; if (gripped) v.at.copy(v.jaw); const gone = swallowed(t); cloudGoing.eaten = gone ? { x: v.at.x, y: -90, z: v.at.z } : { x: v.at.x, y: v.at.y + 0.5, z: v.at.z }
        rag.limpness = 1; const fuss = gripped ? 26 : 11, wild = gripped ? 1.25 : 0.85; for (const i of [0, 1]) { rag.arms[i].setFromEuler(v.e.set(Math.sin(t * fuss + i * 2) * wild, 0, (i ? 1 : -1) * (1.5 + Math.sin(t * fuss * 0.8 + i) * wild))); rag.forearms[i].setFromEuler(v.e.set(-0.5 + Math.sin(t * fuss * 1.2 + i * 3) * 0.7, 0, 0)) } rag.head.setFromEuler(v.e.set(Math.sin(t * fuss * 0.7) * 0.4, Math.sin(t * fuss * 0.5) * 0.6, 0))
        if (body.current) { const b = body.current; b.visible = !gone; b.position.copy(v.at); if (gripped) { b.quaternion.copy(v.pose.turn).multiply(v.q.setFromEuler(v.e.set(Math.sin(t * 19) * 0.3, 1.2, 1.35 + Math.sin(t * 23) * 0.22))); b.scale.setScalar(0.8 * (1 - 0.5 * MathUtils.smoothstep(t, MEAL.swallows - 0.35, MEAL.swallows))) } else { b.rotation.set(0.5 + t * 1.1, meal.yaw + t * 0.9, Math.sin(t * 2.4) * 0.5); b.scale.setScalar(0.8) } }
        // ---- And where they are watching it from. Nobody in a headset is turned round or moved about once they have sat down.
        seatAt(meal, t, still, v.to)
        if (rig.current) {
          if (still) { if (!h.seated) { h.seated = true; gazeAt(meal, MEAL.snaps + 0.6, v.w); screen && view.getWorldDirection(v.at); const want = Math.atan2(-(v.w.x - v.to.x), -(v.w.z - v.to.z)), has = Math.atan2(-v.at.x, -v.at.z); rig.current.rotation.y += want - has; rig.current.updateMatrixWorld(true); view.getWorldPosition(v.at); rig.current.position.add(v.to).sub(v.at); black = 1 } }
          else { rig.current.position.copy(v.to).y -= EYE_HEIGHT; if (screen) { gazeAt(meal, t, v.w); const dx = v.w.x - v.to.x, dy = v.w.y - v.to.y, dz = v.w.z - v.to.z, hit = Math.max(0, 1 - Math.abs(t - MEAL.snaps - 0.15) * 2.2) + Math.max(0, 1 - Math.abs(t - MEAL.bursts - 0.2) * 2.4) + Math.max(0, 1 - Math.abs(t - MEAL.dives - 0.2) * 2) * 0.7; screen.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)) + Math.sin(now * 0.071) * 0.02 * hit, Math.atan2(-dx, -dz) + Math.sin(now * 0.083) * 0.02 * hit, Math.sin(t * 0.9) * 0.05 + Math.sin(now * 0.063) * 0.018 * hit, 'YXZ') } }
        }
        black = Math.max(black, 1 - MathUtils.smoothstep(t, 0, 0.22), MathUtils.smoothstep(t, MEAL.gone - 0.25, MEAL.gone + 0.15))
        if (t >= MEAL.over) { cloudGoing.eaten = null; cloudGoing.falling = true; if (body.current) body.current.visible = false; if (screen && !still) { screen.quaternion.copy(h.turn); v.e.setFromQuaternion(h.turn, 'YXZ'); screen.rotation.set(0, v.e.y, 0, 'YXZ') } calls.current.onReleased(); playGulpSound(0.6) }
      }
      g.was = t
    }
    live.current = live.current.filter(g => now - g.start < MEAL.over * 1000)
    h.black = black >= h.black ? black : Math.max(black, h.black - delta * 1.6)
    if (curtain.current) { const c = curtain.current; c.visible = h.black > 0.003; if (c.visible) { sheetOf.stuff.opacity = h.black; view.getWorldPosition(c.position); view.getWorldQuaternion(c.quaternion); c.position.addScaledVector(v.w.set(0, 0, -1).applyQuaternion(c.quaternion), 0.3); c.updateMatrixWorld() } }
  })
  return <group name="dragon-meal">
    {beasts.map((b, i) => <primitive key={i} object={b.root} />)}
    <group ref={body} visible={false}><group position={[0, -0.35, 0]}><MiniAvatar color={guest.color} speaking={0.9} equipped={guest.equipped} outfit={guest.outfit} gear={guest.gear} paint={guest.paint} ragdoll limp={rag} /></group></group>
    <mesh ref={curtain} geometry={sheetOf.shape} material={sheetOf.stuff} visible={false} renderOrder={60} frustumCulled={false} raycast={nothing} dispose={null} />
  </group>
}
/** A great deal of it, going up */
function cloud(at: Vector3, hard: number) { const k = 1 - skyLook.uStorm.value * 0.6; smoke(at, UP.clone().multiplyScalar(1.5 + hard * 1.6), { many: Math.round(2 + hard * 2), size: 0.7 + hard * 0.3, grows: 1.7, life: 2.3, colour: [0.34 * k, 0.3 * k, 0.25 * k], alpha: 0.3, wide: 0.9 + hard * 0.5 }) }
