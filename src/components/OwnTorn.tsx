import { useMemo, useSyncExternalStore } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import { blood } from '@/lib/blood'
import { isTorn, LIMBS, pullOn, type Limb } from '@/lib/btm'
import { firstPersonOnly } from '@/lib/filming'
import { mallFloor } from '@/lib/mall'
import { mallHud, mallRun, SHOULDER_AT } from '@/lib/mallRun'
import { Rope } from './Rope'
import { PulledEye, StretchedArm } from './Torn'

const UP = new Vector3(0, 1, 0)
/** From this player's eyes, before they turn: where each thing that can be pulled out of them is, and which way it leaks */
const FROM: Partial<Record<Limb, readonly [number, number, number]>> = {
  'left-arm': [-SHOULDER_AT.across, -SHOULDER_AT.down, -0.02], 'right-arm': [SHOULDER_AT.across, -SHOULDER_AT.down, -0.02],
  'left-eye': [-0.032, -0.03, -0.09], 'right-eye': [0.032, -0.03, -0.09], belly: [0, -0.66, -0.24],
}
const LEAKS: readonly (readonly [Limb, number])[] = [['left-arm', 1], ['right-arm', 1], ['belly', 0.8], ['left-eye', 0.22], ['right-eye', 0.22]]

/** What is being done to this player, and what has been, as they see it themselves: their own arm getting longer, their own insides, and all of it dripping. */
export function OwnTorn({ color }: { color: string }) {
  const hud = useSyncExternalStore(mallHud.subscribe, mallHud.get, mallHud.get), v = useMemo(() => ({ eyes: new Vector3(), ahead: new Vector3(), at: new Vector3(), way: new Vector3(), yaw: 0 }), [])
  const place = (limb: Limb, at: Vector3) => at.set(...(FROM[limb] ?? [0, 0, 0])).applyAxisAngle(UP, v.yaw).add(v.eyes)
  /** Both ends of something the Monster has the other end of, and how close it is to coming off */
  const ends = (limb: Limb) => (from: Vector3, to: Vector3) => {
    const pull = mallRun.role === 'survivor' ? pullOn({ held: mallRun.victim.holding(performance.now()) }, limb) : null
    if (!pull) return null
    place(limb, from); to.copy(mallRun.claws[pull.hand])
    return pull.strain
  }
  useFrame(({ camera }, delta) => {
    camera.getWorldPosition(v.eyes); camera.getWorldDirection(v.ahead); v.yaw = Math.atan2(-v.ahead.x, -v.ahead.z)
    if (mallRun.role !== 'survivor') return
    for (const [limb, power] of LEAKS) if (isTorn(mallRun.victim.torn, limb)) blood.leak(place(limb, v.at), v.way.set(limb === 'left-arm' ? -1 : limb === 'right-arm' ? 1 : 0, -0.2, limb.endsWith('arm') ? -0.2 : -1).applyAxisAngle(UP, v.yaw), Math.min(delta, 0.05), power)
  })
  if (hud.role !== 'survivor') return null
  const pulled = (limb: Limb) => !!(hud.pulled & 1 << LIMBS.indexOf(limb))
  return <group ref={firstPersonOnly.ref} name="own-torn">
    {(['left-arm', 'right-arm'] as const).map(limb => pulled(limb) && <StretchedArm key={limb} color={color} ends={ends(limb)} />)}
    {(['left-eye', 'right-eye'] as const).map(limb => pulled(limb) && <PulledEye key={limb} ends={ends(limb)} floor={mallFloor} />)}
    {(pulled('belly') || isTorn(hud.torn, 'belly')) && [0, 1].map(i => <Rope key={i} kind="gut" links={34} link={0.072} r={0.044 - i * 0.011} floor={mallFloor} tie={(from, to) => {
      const on = ends('belly')(from, to) !== null
      if (!on) place('belly', from)
      from.x += i * 0.03; to.y -= i * 0.06
      return on ? 'both' : 'start'
    }} />)}
  </group>
}
