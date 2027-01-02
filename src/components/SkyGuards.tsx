import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { MathUtils, Vector3, type Group } from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import { blood } from '@/lib/blood'
import { smoke, sparks } from '@/lib/burstsOf'
import { from, playAlertSound, playBoneSound, playClangSound, playCreatureDeath, playCreatureShriek, playFleshHitSound, playPlasticHitSound, playPlasticStepSound, playPowerDownSound, playServoSound, playSnarlSound, playStompSound, playWetStepSound } from '@/lib/gameSounds'
import { dress, fetchModel, useHoldModel } from '@/lib/holdModels'
import type { MonsterKind } from '@/lib/monster'
import { MonsterRig } from '@/lib/monsterPose'
import { GUARD, guards, type Guard } from '@/lib/skyGuards'

type Say = (volume: number) => void
const none: Say = () => {}, UP = new Vector3(0, 1, 0)
/** What each of them sounds like. The Mannequin only ever makes the sound of its feet, up here as well. */
const SOUNDS: Record<MonsterKind, { wakes: Say; step: Say; struck: Say; dies: Say; swings: Say }> = {
  robot: { wakes: playAlertSound, step: v => playStompSound(v * 0.6), struck: playClangSound, dies: playPowerDownSound, swings: playServoSound }, creature: { wakes: playCreatureShriek, step: playWetStepSound, struck: playFleshHitSound, dies: playCreatureDeath, swings: v => playSnarlSound(v * 0.8) },
  mannequin: { wakes: none, step: playPlasticStepSound, struck: playPlasticHitSound, dies: playBoneSound, swings: none }, mimic: { wakes: playSnarlSound, step: playWetStepSound, struck: playFleshHitSound, dies: playCreatureDeath, swings: playSnarlSound },
}
/** How long it lies there, in seconds, before the cloud has had it */
const LIES = 6

/** Whatever is stood over each chest. Only the ones somebody has got near to are drawn at all, and only those are ever sent for. */
export function SkyGuards() {
  const [out, setOut] = useState<readonly (MonsterKind | null)[]>(() => guards.map(() => null)), was = useRef('')
  useFrame(() => { const now = guards.map(g => g.there ? g.kind : null), key = now.join(); if (key !== was.current) { was.current = key; now.forEach(k => { if (k) fetchModel(k) }); setOut(now) } })
  return <group name="sky-guards">{out.map((kind, i) => kind && <Suspense key={`${i}${kind}${guards[i].spot.seed}`} fallback={null}><Body guard={guards[i]} kind={kind} /></Suspense>)}</group>
}
function Body({ guard: g, kind }: { guard: Guard; kind: MonsterKind }) {
  // A copy, because there can be two the same, and the one on the cargo ship is somebody else's
  const scene = useHoldModel(kind), model = useMemo(() => clone(dress(kind, scene)) as Group, [kind, scene]), root = useRef<Group>(null), rig = useRef<MonsterRig | null>(null), x = useRef({ hits: g.hits, mood: g.mood, lay: 0 }), look = useMemo(() => new Vector3(), [])
  useEffect(() => { if (!root.current) return; rig.current = new MonsterRig(root.current, model, kind); rig.current.onStep = () => from(g.at, near => SOUNDS[kind].step(near * 0.7), 26); from(g.at, near => SOUNDS[kind].wakes(near), 60) }, [g, kind, model])
  useFrame(({ camera }, delta) => {
    const n = root.current, r = rig.current, s = x.current; if (!n || !r) return; const dt = Math.min(delta, 0.05), sounds = SOUNDS[kind], dead = g.hits <= 0
    if (g.hits < s.hits) { look.copy(g.at); look.y += 1.25; from(look, near => sounds.struck(near), 40); if (kind === 'robot') sparks(look, UP, 12, 4); else if (kind === 'mannequin') smoke(look, UP, { many: 5, size: 0.06, grows: 0.3, life: 0.8, colour: [0.6, 0.55, 0.48], alpha: 0.5, wide: 0.2 }); else blood.burst(look, 34, 3.4) } s.hits = g.hits
    if (g.mood !== s.mood) { if (g.mood === 'swing') from(g.at, near => sounds.swings(near), 30); if (g.mood === 'down') { from(g.at, near => { sounds.dies(near); playBoneSound(near * 0.7) }, 60); look.copy(g.at); look.y += 1; blood.burst(look, kind === 'robot' || kind === 'mannequin' ? 20 : 120, 4); if (kind === 'robot') sparks(look, UP, 30, 7) } s.mood = g.mood }
    n.position.copy(g.at); n.rotation.y = g.yaw
    // Backwards, slowly, and then it goes down into the cloud it is lying on
    s.lay = dead ? MathUtils.smoothstep(g.time, 0.15, 0.95) : 0; n.rotation.x = -s.lay * 1.5; n.position.y += s.lay * 0.16 - MathUtils.smoothstep(g.time, LIES - 2.5, LIES) * (dead ? 0.9 : 0); n.visible = !dead || g.time < LIES
    camera.getWorldPosition(look); r.lookAt = dead ? null : look
    const swing = g.mood === 'swing' ? g.time : -1, up = swing >= 0 ? 1 - MathUtils.smoothstep(swing, GUARD.winds * 0.75, GUARD.winds) : 0, hit = swing >= 0 ? MathUtils.smoothstep(swing, GUARD.winds * 0.75, GUARD.winds) * (1 - MathUtils.smoothstep(swing, GUARD.winds + 0.25, GUARD.winds + 0.5)) : 0
    r.update(dt, dead ? { kneel: 0.25, lean: -0.3, shake: Math.max(0, 1 - g.time) } : { hunt: g.mood === 'chase' ? 0.8 : 0, windup: up, strike: hit, ...(hit && { lean: 0.15 + hit * 0.45 }), ...(g.mood === 'hurt' && { lean: -0.35, shake: 0.5 }) }, swing >= 0 ? 22 : g.mood === 'hurt' ? 16 : 7)
  })
  return <group ref={root} rotation-order="YXZ"><primitive object={model} /></group>
}
