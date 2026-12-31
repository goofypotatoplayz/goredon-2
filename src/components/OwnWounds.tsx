import { Suspense, useRef, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, Vector3 } from 'three'
import type { Mesh } from 'three'
import { cargoHud } from '@/lib/cargoRun'
import { isRuined, type Part } from '@/lib/duel'
import { firstPersonOnly } from '@/lib/filming'
import { placeShotLimb, ShotLimb, Stump } from './Gore'

/** What has been shot off this player, as they see it themselves */
export const useRuin = () => useSyncExternalStore(cargoHud.subscribe, () => cargoHud.get().ruin, () => 0)
type Limbs = RefObject<Array<Mesh | null>>

/** Bone and rags in place of whatever a headset wearer has had shot off. Goes inside the rig, next to the arms it stands in for. */
export function OwnWounds({ controllers, uppers, forearms, hands, color }: { controllers: Group[]; uppers: Limbs; forearms: Limbs; hands: RefObject<Array<Group | null>>; color: string }) {
  const ruin = useRuin()
  return <>{controllers.map((controller, index) => <OneArm key={index} controller={controller} index={index} uppers={uppers} forearms={forearms} hands={hands} color={color} ruin={ruin} />)}</>
}

function OneArm({ controller, index, uppers, forearms, hands, color, ruin }: { controller: Group; index: number; uppers: Limbs; forearms: Limbs; hands: RefObject<Array<Group | null>>; color: string; ruin: number }) {
  // Controllers do not say which hand they are until they are picked up
  const [side, setSide] = useState<'left' | 'right'>(index ? 'right' : 'left')
  const pieces = useRef<Array<Group | null>>([null, null]), wrist = useRef<Group>(null), root = useRef<Group>(null)
  const [a, b] = [useRef(new Vector3()), useRef(new Vector3())]
  const lost = (part: 'arm' | 'forearm' | 'hand') => isRuined(ruin, `${side}-${part}` as Part)
  useFrame(() => {
    const now = (controller.userData.inputSource as XRInputSource | undefined)?.handedness
    if ((now === 'left' || now === 'right') && now !== side) setSide(now)
    const drawn = [uppers.current[index], forearms.current[index]], hand = hands.current[index]
    // The arms are put away and brought out again by whoever moves them, so this only ever takes away
    if (root.current) root.current.visible = !!hand?.visible
    const palm = hand?.getObjectByName('palm')
    if (palm) palm.visible = !lost('hand')
    drawn.forEach((limb, i) => {
      if (!limb || !hand?.visible) return
      const along = b.current.set(0, limb.scale.y / 2, 0).applyQuaternion(limb.quaternion)
      a.current.copy(limb.position).sub(along); b.current.add(limb.position)
      placeShotLimb(pieces.current[i], a.current, b.current)
      if (i && wrist.current) { wrist.current.position.copy(b.current); wrist.current.quaternion.copy(limb.quaternion) }
      if (lost(i ? 'forearm' : 'arm')) limb.visible = false
    })
  })
  if (!lost('arm') && !lost('forearm') && !lost('hand')) return null
  return <group ref={firstPersonOnly.ref}><group ref={root} visible={false}><Suspense fallback={null}>
    {lost('arm') && <ShotLimb radius={0.09} color={color} place={node => { pieces.current[0] = node }} />}
    {lost('forearm') && <ShotLimb radius={0.075} color={color} place={node => { pieces.current[1] = node }} />}
    {lost('hand') && <group ref={wrist}><Stump radius={0.07} skinColor={color} /></group>}
  </Suspense></group></group>
}
