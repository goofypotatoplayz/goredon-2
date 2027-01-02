import { CloudFluff } from './CloudFluff'
import { Suspense, useRef, useState } from 'react'
import { GLOW_STRENGTH } from '@/lib/dailyReset'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, Object3D, Vector3 } from 'three'
import { firstPersonOnly } from '@/lib/filming'
import { isTorn } from '@/lib/btm'
import { isRuined } from '@/lib/duel'
import { toys } from '@/lib/toys'
import type { GearId, Outfit } from '@/lib/cosmetics'
import { Bone, HangingHand } from './Bones'
import { StrappedAnchor } from './Fidgets'
import { IronGlove } from './TheMonster'
import { WornShrinkWatch } from './ShrinkWatch'
import { BubbleGun } from './Gear'
import { isSleeved, Skin, Sleeve } from './Outfits'
import { SleeveNapkin, WaiterSleeve } from './WaitersSuit'
import { ShotLimb, Stump } from './Gore'
import { LimbScratches } from './Scratches'

/**
 * First-person arms with natural posture: palms facing inward towards each other
 */
export function FirstPersonArms({ dusty = 0, outfit, gear = [], indoors = true, active, color, neonGlow = 0, seat, scratches = 0, ruin = 0, torn = 0, pulled = 0, bubbles = false, nozzle }: { /** How much cloud there is on them (lib/cloudDust.ts) */ dusty?: number; outfit?: Outfit; /** What is strapped to them, or pulled on over them */ gear?: readonly GearId[]; /** Anywhere but in BTM, where it is dark */ indoors?: boolean; /** What has been shot off */ ruin?: number; /** What has been pulled clean off */ torn?: number; /** What somebody else has hold of, so it is drawn wherever they have it */ pulled?: number; /** Wearing the bubble gun */ bubbles?: boolean; /** Marks where its bubbles come out */ nozzle?: RefObject<Object3D | null>; active: boolean; color: string; neonGlow?: number; /** Claw marks, 0 to 3 */ scratches?: number; /** Marks the top of the right arm, where the shoulder doll sits */ seat?: RefObject<Object3D | null> }) {
  const container = useRef<Group>(null)
  const off = (side: number) => isTorn(torn, side < 0 ? 'left-arm' : 'right-arm')
  const lost = (side: number, part: 'arm' | 'forearm' | 'hand') => isRuined(ruin, `${side < 0 ? 'left' : 'right'}-${part}`)
  const arms = useRef<Array<Group | null>>([])
  const strapped = useRef<Group>(null), hot = useRef(0), bony = (side: number) => outfit === 'skeleton' || outfit === 'survivor' && side > 0, survivor = outfit === 'survivor', cut = Math.max(scratches, survivor ? 3 : 0)
  const glow = (neonGlow ?? 0) * GLOW_STRENGTH, raised = useRef(0), lifted = useRef(0), [eye] = useState(() => new Vector3()), [shown] = useState(() => new Vector3())

  useFrame(({ camera, clock, gl }, delta) => {
    if (container.current) {
      container.current.visible = !gl.xr.isPresenting
      container.current.rotation.y = camera.rotation.order === 'YXZ' ? camera.rotation.y : 0 // Only maps with mouse look turn the view
    }
    const t = clock.elapsedTime
    const pump = active ? Math.sin(t * 5.5) * 0.09 : Math.sin(t * 1.4) * 0.025
    raised.current += ((toys.blowing ? 1 : 0) - raised.current) * (1 - Math.exp(-12 * delta))
    lifted.current += ((toys.pocket ? 1 : 0) - lifted.current) * (1 - Math.exp(-10 * delta))
    arms.current.forEach((arm, i) => {
      if (!arm) return
      arm.rotation.z = (i ? -1 : 1) * (0.12 + pump)
      // Held out in front to blow bubbles, or to show somebody a toy
      if (!i) { const up = raised.current; arm.rotation.x = up * 1.3; arm.position.set(-0.72 + up * 0.18, 0.75 + up * 0.02, -0.25 - up * 0.4)
        // A toy is stood up straight, low down on the left, wherever this player's eyes are
        const toy = lifted.current, box = container.current; if (toy > 0.01 && box) { shown.set(-0.42, -0.36, -0.3); arm.position.lerp(shown.add(box.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld))), toy); arm.rotation.x += (2.05 - arm.rotation.x) * toy; arm.rotation.z *= 1 - toy } }
      // And the other one, to see how hot it is getting
      else { hot.current += ((toys.glowing ? 1 : 0) - hot.current) * (1 - Math.exp(-9 * delta)); arm.rotation.x = hot.current * 1.05; arm.position.set(0.72 - hot.current * 0.12, 0.75, -0.25 - hot.current * 0.36) }
    })
    if (strapped.current) strapped.current.visible = !toys.fidget
  })

  return (
    <group ref={firstPersonOnly.ref} name="own-arms"><group ref={container}>
      {[-1, 1].filter(off).map(side => <Suspense key={`off${side}`} fallback={null}><group position={[side * 0.62, 0.8, -0.5]} rotation={[0.5, 0, side * -0.9]}><Stump radius={0.12} skinColor={color} /></group></Suspense>)}
      {[-1, 1].map((side, i) => (
        <group
          visible={!off(side) && !isTorn(pulled, side < 0 ? 'left-arm' : 'right-arm')}
          key={side}
          ref={node => {
            arms.current[i] = node
          }}
          position={[side * 0.72, 0.75, -0.25]}
          scale={0.72}
        >
          {side > 0 && <object3D ref={seat} position={[0, 0.43, 0]} />}
          {/* Upper arm */}
          {lost(side, 'arm') && <Suspense fallback={null}><group position={[0, 0.4, 0]} rotation={[Math.PI, 0, 0]}><ShotLimb radius={0.14} length={0.5} color={color} /></group></Suspense>}
          {bony(side) ? <group position={[0, 0.15, 0]} rotation={[Math.PI, 0, 0]} scale={[2.3, 2.05, 2.3]} visible={!lost(side, 'arm')}><Bone of="upper" fresh={survivor} /></group> : <><mesh position={[0, 0.15, 0]} visible={!lost(side, 'arm')} castShadow>
            <capsuleGeometry args={[0.14, 0.29, 8, 16]} />
            <Skin outfit={outfit} color={color} glow={glow} roughness={0.42} />
          </mesh>
          {cut > 2 && <LimbScratches top={0.14} bottom={0.14} height={0.3} facing={-side * 0.6} wrap={2.2} place={[0, 0.15, 0]} />}</>}
          {dusty > 0 && !lost(side, 'arm') && <group position={[0, 0.15, 0]}><CloudFluff step={dusty} top={0.14} bottom={0.14} long={0.5} seed={side + 3} /></group>}
          {isSleeved(outfit) && !lost(side, 'arm') && <group position={[0, 0.3, 0]}><Sleeve outfit={outfit} side={0} short /></group>}
          {outfit === 'waitersuit' && !lost(side, 'arm') && <group position={[0, 0.32, 0]}><WaiterSleeve part="upper" long={0.46} r={0.165} /></group>}
          {bony(side) && survivor && <Suspense fallback={null}><group position={[0, 0.42, 0]} rotation={[Math.PI, 0, 0]}><Stump radius={0.15} skinColor={color} bone={0.6} /></group></Suspense>}

          {/* Forearm and hand oriented with palms facing inward towards center */}
          <group position={[0, -0.14, 0]} rotation={[-0.55, side * 0.52, side * 0.24]}>
            <mesh visible={!bony(side)}>
              <sphereGeometry args={[0.125, 14, 12]} />
              <meshStandardMaterial color="#53605e" metalness={0.7} />
            </mesh>
            {dusty > 0 && !lost(side, 'forearm') && <group position={[0, -0.18, 0]}><CloudFluff step={dusty} top={0.112} bottom={0.108} long={0.38} seed={side + 9} /></group>}
            {lost(side, 'forearm') && <Suspense fallback={null}><group position={[0, -0.03, 0]} rotation={[Math.PI, 0, 0]}><ShotLimb radius={0.11} length={0.34} color={color} /></group></Suspense>}
            {side < 0 && bubbles && <group position={[0, -0.13, -0.17]} rotation={[0, Math.PI, Math.PI]} scale={1.5}><BubbleGun nozzle={nozzle} /></group>}
            {side > 0 && gear.includes('anchorfidget') && <group ref={strapped} position={[0, -0.17, -0.125]} rotation={[0, Math.PI, Math.PI]} scale={1.55}><StrappedAnchor /></group>}
            {side > 0 && gear.includes('shrinkwatch') && !lost(side, 'forearm') && <group position={[0, -0.27, 0]} rotation={[0, Math.PI, Math.PI]} scale={1.7}><WornShrinkWatch r={0.068} /></group>}
            {bony(side) ? <group position={[0, -0.18, 0]} rotation={[Math.PI, 0, 0]} scale={[2.1, 1.42, 2.1]} visible={!lost(side, 'forearm')}><Bone of="fore" fresh={survivor} /></group> : <><mesh {...(side > 0 && gear.includes('moltenglove') ? { /* Up its sleeve */ position: [0, -0.09, 0], scale: [0.72, 0.38, 0.72] } : { position: [0, -0.19, 0] })} visible={!lost(side, 'forearm')}>
              <capsuleGeometry args={[0.11, 0.22, 8, 16]} />
              <Skin outfit={outfit} color={color} glow={glow} roughness={0.42} />
            </mesh>
            {cut > (side > 0 ? 0 : 1) && <LimbScratches top={0.11} bottom={0.11} height={0.27} facing={-side * 0.85} wrap={2.6} place={[0, -0.19, 0]} />}</>}

            {(outfit === 'astronaut' || outfit === 'raincoat' || outfit === 'dragonoutfit') && <mesh position={[0, -0.19, 0]} visible={!lost(side, 'forearm')}><cylinderGeometry args={[0.15, 0.142, 0.3, 9]} /><Skin outfit={outfit} part="cloth" color={color} /></mesh>}
            {outfit === 'waitersuit' && <group visible={!lost(side, 'forearm')}><WaiterSleeve part="fore" long={0.31} r={0.142} />{side < 0 && <SleeveNapkin r={0.15} />}</group>}
            {side < 0 && <group ref={node => { toys.palm = node }} position={[0, -0.4, 0]} />}
            {/* Hand with palm facing inward */}
            {lost(side, 'hand') && <Suspense fallback={null}><group position={[0, -0.33, 0]} rotation={[Math.PI, 0, 0]}><Stump radius={0.105} skinColor={color} /></group></Suspense>}
            {side > 0 && gear.includes('moltenglove') ? <group visible={!lost(side, 'hand')} position={[0, -0.37, 0]} rotation={[0, side * -Math.PI / 2, 0]}><group rotation={[-Math.PI / 2, 0, 0]} scale={1.9}><IronGlove on={() => toys.glowing} indoors={indoors} /></group></group> : bony(side) ? <group visible={!lost(side, 'hand')} position={[0, -0.4, 0]} scale={1.9}><HangingHand side={side < 0 ? -1 : 1} fresh={survivor} /></group> : <group visible={!lost(side, 'hand')} position={[0, -0.39, 0]} rotation={[0, side * (Math.PI / 2), 0]}>
              <mesh castShadow scale={[0.8, 1.2, 0.5]}>
                <boxGeometry args={[0.16, 0.18, 0.12]} />
                <Skin outfit={outfit} color={color} glow={glow} part="hand" roughness={0.3} />
              </mesh>
              {/* Thumb on the front of the hand, turned in across the palm towards the other one. +Z is the palm, and the front of them is -side. */}
              <mesh position={[-side * 0.058, -0.004, 0.046]} rotation={[-0.66, 0, -side * 0.42]}>
                <capsuleGeometry args={[0.025, 0.075, 4, 8]} />
                <Skin outfit={outfit} color={color} glow={glow} part="hand" />
              </mesh>
              {/* Fingers curled inward */}
              {[-0.04, 0, 0.04].map((fx, fIdx) => (
                <mesh key={fIdx} position={[fx, -0.09, 0.02]} rotation={[-0.3, 0, 0]}>
                  <capsuleGeometry args={[0.022, 0.07, 4, 8]} />
                  <Skin outfit={outfit} color={color} glow={glow} part="hand" />
                </mesh>
              ))}
            </group>}
          </group>
        </group>
      ))}
    </group></group>
  )
}
