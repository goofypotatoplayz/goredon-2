import { Suspense, useState } from 'react'
import type { Cosmetic } from '@/lib/cosmetics'
import { vrMultiplayer } from '@/lib/multiplayer'
import { useFaceOf, useMyFace } from './PaintedFace'
import { FaceDrawing, HeadCosmetic } from './RobotAvatar'
import { Stump } from './Gore'
import { LiveEnds } from './Wiring'

const nothing = () => {}
/**
 * A head, on its own, and it is still whoever's it was: the face they drew, if they drew one, their own colour, and the hat they had on.
 * All of that is as it was at the time. They will have another one by now. Looks along +Z, round the middle of it.
 */
export function SeveredHead({ who, color, r, ends = true, hat }: { who: string; color: string; /** For somebody who is not anybody, and has nothing written down about them */ hat?: Cosmetic; /** How big a head */ r: number; /** Whatever it was joined on by */ ends?: boolean }) {
  const mine = who === vrMultiplayer.localId, [was] = useState(() => { const p = vrMultiplayer.players.get(who); return { hat: hat ?? p?.cosmetic ?? 'none', face: p?.faceOf === undefined ? who : p.faceOf } }), own = useMyFace(), theirs = useFaceOf(was.face), blank = was.hat === 'coilmask' || was.hat === 'brickhead'
  return <group scale={r / 0.26}>
    {was.hat !== 'brickhead' && <mesh castShadow raycast={nothing}><sphereGeometry args={[0.26, 26, 20]} /><meshStandardMaterial color={color} roughness={0.45} metalness={0.15} /></mesh>}
    <Suspense fallback={null}>{!blank && <FaceDrawing speaking={0} radius={0.264} paint={mine ? own : theirs} />}<group position={[0, 0.46 * 0.26 / 0.48, 0]} scale={0.26 / 0.48}><HeadCosmetic item={was.hat} paint={mine ? own : theirs} /></group></Suspense>
    {ends && <group position={[0, -0.2, 0]} rotation={[Math.PI, 0, 0]}><Suspense fallback={null}><Stump radius={0.12} bone={0} skinColor={color} /></Suspense><LiveEnds radius={0.075} /></group>}
  </group>
}
