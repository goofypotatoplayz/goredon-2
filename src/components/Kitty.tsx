import { useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { createPortal, useFrame } from '@react-three/fiber'
import { useAnimations, useGLTF } from '@react-three/drei'
import { Text } from './GameText'
import { Group, MathUtils, Mesh, Quaternion, Vector3 } from 'three'
import { toast } from 'sonner'
import { useBelt } from '@/hooks/useBeltItems'
import { growKittySolid, KITTY, KITTY_SIGN, KITTY_WINDOW, kittyScale } from '@/lib/kitty'

const MODEL = '/models/kitty.glb'
const IDENTITY = new Quaternion()
/** How the glance out of the window is shared along the spine; the parts add up to a full turn */
const LOOK_BONES = [['mixamorigSpine2', 0.2], ['mixamorigNeck', 0.35], ['mixamorigHead', 0.45]] as const
const LOOK_EVERY = 16
const LOOK_FOR = 5.5

/** Kitty has no AI: he stands in his corner, sometimes looks out of the window, and grows with every cookie. */
export function Kitty({ player, controllers, active }: { player: RefObject<Vector3>; controllers: Group[]; active: boolean }) {
  const root = useRef<Group>(null)
  const { scene, animations } = useGLTF(MODEL, false, false)
  const { actions, names } = useAnimations(animations, root)
  const belt = useBelt()
  const look = useRef(0)
  const body = useRef<Group>(null)
  const size = kittyScale(belt.kittyMeals)
  const [startSize] = useState(size)
  useEffect(() => growKittySolid(belt.kittyMeals), [belt.kittyMeals])
  const offering = useRef(false)
  const bones = useMemo(() => LOOK_BONES.map(([name, share]) => ({ bone: scene.getObjectByName(name)!, share })), [scene])
  const neck = bones[1].bone
  const scratch = useMemo(() => ({
    head: new Vector3(), forward: new Vector3(), target: new Vector3(), hand: new Vector3(),
    turn: new Quaternion(), step: new Quaternion(), parent: new Quaternion(), inverse: new Quaternion(),
  }), [])

  useEffect(() => {
    scene.traverse(node => {
      if (!(node instanceof Mesh)) return
      node.castShadow = true
      node.frustumCulled = false // Bones move the skin outside its resting bounds
      node.raycast = () => {} // The simple box below takes clicks instead
    })
  }, [scene])
  useEffect(() => {
    const idle = actions[names[0]]
    idle?.reset().play()
    return () => { idle?.stop() }
  }, [actions, names])

  // Registered after useAnimations, so the glance is layered over this frame's idle pose
  useFrame(({ clock, gl }, delta) => {
    if (body.current) body.current.scale.setScalar(MathUtils.damp(body.current.scale.x, size / KITTY.scale, 2.2, Math.min(delta, 0.05)))
    const glancing = clock.elapsedTime % LOOK_EVERY > LOOK_EVERY - LOOK_FOR
    look.current = MathUtils.damp(look.current, glancing ? 1 : 0, 2.6, Math.min(delta, 0.05))
    if (look.current > 0.002) {
      const head = bones[2].bone
      head.getWorldPosition(scratch.head)
      scratch.forward.set(0, 0, 1).applyQuaternion(head.getWorldQuaternion(scratch.step))
      scratch.target.set(KITTY_WINDOW.x, KITTY_WINDOW.y, KITTY_WINDOW.z).sub(scratch.head).normalize()
      scratch.turn.setFromUnitVectors(scratch.forward, scratch.target)
      bones.forEach(({ bone, share }) => {
        // Turn in world space, then convert back into the bone's own space
        scratch.step.slerpQuaternions(IDENTITY, scratch.turn, share * look.current)
        bone.parent!.getWorldQuaternion(scratch.parent)
        scratch.inverse.copy(scratch.parent).invert()
        bone.quaternion.premultiply(scratch.inverse.multiply(scratch.step).multiply(scratch.parent))
      })
    }

    // In VR, hold a cookie out to him
    let near = false
    if (active && gl.xr.isPresenting && belt.heldItem === 'cookie' && belt.held !== null && belt.held < 2) {
      controllers[belt.held].getWorldPosition(scratch.hand)
      near = Math.hypot(scratch.hand.x - KITTY.x, scratch.hand.z - KITTY.z) < 0.85 * size / KITTY.scale && scratch.hand.y < size + 0.2
      if (near && !offering.current) belt.feedKitty(belt.held)
    }
    offering.current = near
  })

  return <group>
    <group ref={body} position={[KITTY.x, 0, KITTY.z]} rotation={[0, KITTY.yaw, 0]} scale={startSize / KITTY.scale}>
      <group ref={root} name="kitty" scale={KITTY.scale}><primitive object={scene} dispose={null} /></group>
      {createPortal(<BowTie />, neck)}
      <mesh
        name="kitty-click"
        visible={false}
        position={[0, 0.95, 0.15]}
        onClick={event => {
          event.stopPropagation()
          if (!active) return
          if (Math.hypot(player.current.x - KITTY.x, player.current.z - KITTY.z) > 3.6) toast.info('Walk closer to Kitty')
          else belt.feedKitty()
        }}
      >
        <boxGeometry args={[0.95, 1.9, 0.95]} />
        <meshBasicMaterial />
      </mesh>
    </group>
    <pointLight position={[KITTY.x - 1.1, 2.3, KITTY.z + 1.7]} intensity={9} distance={5.5} decay={1.6} color="#ffd3e8" />
    <KittySign />
  </group>
}

/** The skeleton is modelled in centimetres, so this scales back up to model units. */
function BowTie() {
  return <group scale={100} position={[0, 1.5, 4.2]} rotation={[0.25, 0, 0]}>
    {[-1, 1].map(side => <group key={side}>
      <mesh position={[side * 0.034, 0, 0]} rotation={[0, 0, side * Math.PI / 2]} scale={[1, 1, 0.45]} castShadow>
        <coneGeometry args={[0.03, 0.06, 4]} />
        <meshStandardMaterial color="#ff4fb4" emissive="#ff2f9e" emissiveIntensity={0.35} roughness={0.55} />
      </mesh>
    </group>)}
    <mesh scale={[1, 1.25, 0.9]}>
      <sphereGeometry args={[0.0125, 12, 10]} />
      <meshStandardMaterial color="#ff8fd0" emissive="#ff4fb4" emissiveIntensity={0.35} roughness={0.5} />
    </mesh>
  </group>
}

function KittySign() {
  return <group position={[KITTY_SIGN.x, 0, KITTY_SIGN.z]} rotation={[0, KITTY_SIGN.yaw, 0]}>
    <mesh position={[0, 0.5, -0.03]} castShadow><boxGeometry args={[0.08, 1, 0.05]} /><meshStandardMaterial color="#7a5333" roughness={0.9} /></mesh>
    <mesh position={[0, 1.15, 0]} castShadow><boxGeometry args={[1.3, 0.82, 0.05]} /><meshStandardMaterial color="#8d6340" roughness={0.85} /></mesh>
    <mesh position={[0, 1.15, 0.027]}><planeGeometry args={[1.2, 0.72]} /><meshBasicMaterial color="#ffe3f2" /></mesh>
    <Text position={[0, 1.33, 0.035]} fontSize={0.15} color="#c2187a" anchorX="center" anchorY="middle">THIS IS KITTY</Text>
    <Text position={[0, 1.05, 0.035]} fontSize={0.1} color="#5a2340" anchorX="center" anchorY="middle" textAlign="center" lineHeight={1.25}>{'PLEASE ONLY FEED\nHIM COOKIES'}</Text>
  </group>
}
