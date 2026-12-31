import { Suspense, useEffect, useMemo, useRef } from 'react'
import type { Ref, RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { DoubleSide, Group, InstancedMesh, Matrix4, Mesh, Object3D, Quaternion, ShaderMaterial, SphereGeometry, Vector3 } from 'three'
import type { BufferGeometry } from 'three'
import { useBelt } from '@/hooks/useBeltItems'
import { BUBBLE_RATE, bubbles } from '@/lib/bubbles'
import { Kit } from '@/lib/cargoKit'
import { isBoard, type BoardId, type GearId } from '@/lib/cosmetics'
import { firstPersonOnly } from '@/lib/filming'
import { ShrinkWatchModel } from './ToyBoxWear'
import { playBassSound, playBubbleSound, playGrabSound } from '@/lib/gameSounds'
import { buzz, handOf } from '@/lib/haptics'
import { picture } from '@/lib/mallLook'
import { noteOf, toys } from '@/lib/toys'
import { ToyAnchor } from './Fidgets'
import { BuddyShow } from './Buddy'
import { ShadowDemon, ToyBus } from './BusWear'
import { ToyJackpot } from './PocketJackpot'
import { PoisonSet } from './PoisonBottle'
import { IronGlove } from './TheMonster'

const nothing = () => {}
const BASS = '/models/bass-guitar.glb'

/** The bass, a metre of it: neck up, strings towards +Z, its waist at the origin */
export function BassGuitar() {
  const { scene } = useGLTF(BASS, false, false)
  const part = useMemo(() => { let found: Mesh | null = null; scene.traverse(node => { if (node instanceof Mesh) found = node }); return found as Mesh | null }, [scene])
  return part && <mesh geometry={part.geometry} material={part.material} castShadow raycast={nothing} />
}

const BOARDS = '/models/beach-props.glb', BOARD_MESH: Record<BoardId, string> = { longboard: 'boardA', flowerboard: 'boardB', redboard: 'boardC' }
/** Two metres of surfboard, stood on its tail, deck towards +Z */
export function Surfboard({ id }: { id: BoardId }) {
  const { scene } = useGLTF(BOARDS, false, true), map = useMemo(() => { const t = picture('beach-colour', true, false); t.flipY = false; return t }, [])
  const part = useMemo(() => {
    scene.updateMatrixWorld(true)
    const from = scene.getObjectByName(BOARD_MESH[id])
    return (from instanceof Mesh ? from : from?.children.find(c => c instanceof Mesh)) as Mesh | undefined
  }, [scene, id])
  // Its corners are packed into very small numbers, so it is put in place by its matrix rather than moved
  return part && <mesh geometry={part.geometry} matrix={part.matrixWorld} matrixAutoUpdate={false} castShadow raycast={nothing}><meshStandardMaterial map={map} roughness={0.34} side={DoubleSide} /></mesh>
}
/** Worn across a player's back, like the bass. `children` of a body that faces -Z. */
export const SlungBoard = ({ id }: { id: BoardId }) => <group position={[0.02, 0.17, 0.3]} rotation={[0.05, 0, 0.42]} scale={0.66}><group position={[0, -1.045, 0]}><Suspense fallback={null}><Surfboard id={id} /></Suspense></group></group>
/** Whatever is on their back, if anything is */
export const OnBack = ({ gear, playing }: { gear?: readonly GearId[]; /** The bass is in their hands instead */ playing?: boolean }) => { const board = gear?.find(isBoard); return board ? <SlungBoard id={board} /> : gear?.includes('guitar') && !playing ? <SlungBass /> : null }

let gun: BufferGeometry | null = null
/** All toy: a bottle of soap, a fat barrel and a ring to blow through. Lies along +Y, which is towards the hand, with the arm at its back (-Z). */
export const bubbleGun = () => gun ??= new Kit()
  .ring(0.088, 0.012, '#ff7fc4', [0, -0.08, -0.085], [Math.PI / 2, 0, 0]).ring(0.083, 0.012, '#ff7fc4', [0, 0.07, -0.085], [Math.PI / 2, 0, 0])
  .box([0.05, 0.19, 0.03], '#fff3a8', [0, 0, 0.005])
  .tube([0.03, 0.036, 0.15], '#5fd8ff', [0, 0.01, 0.045]).tube([0.043, 0.03, 0.05], '#ff7fc4', [0, 0.11, 0.045]).tube([0.02, 0.02, 0.02], '#ffd23f', [0, -0.075, 0.045])
  .tube([0.027, 0.03, 0.075], '#b8ffcf', [0, -0.03, 0.1], [0.35, 0, 0]).tube([0.012, 0.012, 0.03], '#ff7fc4', [0, 0.012, 0.085], [0.35, 0, 0])
  .ring(0.037, 0.0065, '#ffd23f', [0, 0.155, 0.045], [Math.PI / 2, 0, 0]).box([0.008, 0.05, 0.008], '#ffd23f', [0.036, 0.13, 0.045]).box([0.008, 0.05, 0.008], '#ffd23f', [-0.036, 0.13, 0.045])
  .build()
export function BubbleGun({ nozzle }: { /** Marks where the bubbles come out; its +Y is the way they go */ nozzle?: Ref<Object3D> }) {
  const shape = useMemo(bubbleGun, [])
  return <group>
    <mesh geometry={shape} castShadow raycast={nothing}><meshStandardMaterial vertexColors roughness={0.32} metalness={0.02} /></mesh>
    <object3D ref={nozzle} position={[0, 0.175, 0.045]} />
  </group>
}

/** One of them on its own, about as big as a head, for shops */
export function GearShow({ id }: { id: GearId }) {
  if (isBoard(id)) return <group rotation={[0, 0.3, -0.42]} position={[-0.25, 0.08, 0]} scale={0.56}><Suspense fallback={null}><Surfboard id={id} /></Suspense></group>
  if (id === 'moltenglove') return <group rotation={[1.15, -0.5, 0]} position={[0, 0.28, 0]} scale={2.9}><IronGlove on={() => true} indoors /></group>
  if (id === 'anchorfidget') return <group rotation={[0, 0.25, 0.42]} position={[-0.15, 0.85, 0]} scale={4}><ToyAnchor /></group>
  if (id === 'shrinkwatch') return <group rotation={[0.12, -0.42, 0.1]} position={[0, 0.42, 0]} scale={4.4}><ShrinkWatchModel /></group>
  if (id === 'minijackpot') return <group position={[0, 0.42, 0]} scale={5}><ToyJackpot indoors /></group>
  if (id === 'poisonbottle') return <group position={[0, 0.02, 0]} rotation={[0.42, 0, 0]} scale={3.6}><PoisonSet /></group>
  if (id === 'shadowpet') return <group position={[0, 0.06, 0]} rotation={[0, Math.PI - 0.5, 0]} scale={6.4}><ShadowDemon /></group>
  if (id === 'toybus') return <group position={[0, 0.12, 0]} rotation={[0.12, Math.PI - 0.75, 0]} scale={5.4}><ToyBus /></group>
  if (id === 'babyap3x') return <group position={[0, 0.06, 0]} scale={5.2}><BuddyShow /></group>
  return id === 'guitar'
    ? <group rotation={[0, 0, 0.5]} position={[0.32, 0.5, 0]} scale={1.35}><Suspense fallback={null}><BassGuitar /></Suspense></group>
    : <group rotation={[0.25, 0, -1.1]} position={[0, 0.55, 0]} scale={3}><BubbleGun /></group>
}

/** Worn across a player's back. `children` of a body that faces -Z. */
export const SlungBass = () => <group position={[0.1, 0.13, 0.285]} rotation={[0.04, 0, 0.62]} scale={0.92}><Suspense fallback={null}><BassGuitar /></Suspense></group>

/** How the bass sits in a hand that points down -Z: neck out to the other side and a little up, strings away from whoever is playing it */
export function HeldBass({ side, struck }: { side: -1 | 1; /** Goes up with every note, to make it jump */ struck: () => number }) {
  const group = useRef<Group>(null), jump = useRef(0), last = useRef(struck())
  const turn = useMemo(() => {
    const y = new Vector3(-side * 0.93, 0.36, -0.06).normalize(), z = new Vector3(0, 0.34, -0.94), x = new Vector3().crossVectors(y, z).normalize()
    return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z.crossVectors(x, y)))
  }, [side])
  useFrame((_, delta) => {
    if (struck() !== last.current) { last.current = struck(); jump.current = 1 }
    jump.current *= Math.exp(-14 * delta)
    if (group.current) { group.current.position.set(0, -jump.current * 0.012, -0.045); group.current.rotation.z = Math.sin(jump.current * 9) * jump.current * 0.03 }
  })
  return <group ref={group}><group quaternion={turn}><Suspense fallback={null}><BassGuitar /></Suspense></group></group>
}

/** Every bubble in the air, in one draw call. Mount once. */
export function Bubbles() {
  const mesh = useRef<InstancedMesh>(null), dummy = useMemo(() => new Object3D(), [])
  const [shape, skin] = useMemo(() => [new SphereGeometry(1, 16, 12), new ShaderMaterial({
    transparent: true, depthWrite: false,
    vertexShader: `varying float rim; varying float swirl;
      void main() {
        vec4 at = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vec3 out_ = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * normal);
        rim = 1.0 - abs(dot(out_, normalize(-at.xyz)));
        swirl = position.y * 1.4 + position.x * 0.9 + instanceMatrix[3].x * 3.0 + instanceMatrix[3].y * 2.0;
        gl_Position = projectionMatrix * at;
      }`,
    fragmentShader: `varying float rim; varying float swirl;
      void main() {
        vec3 film = 0.62 + 0.38 * cos(6.2832 * (vec3(0.0, 0.33, 0.67) + swirl + rim * 1.3));
        gl_FragColor = vec4(mix(film, vec3(1.0), pow(rim, 5.0) * 0.6), 0.07 + 0.75 * pow(rim, 2.4));
        #include <colorspace_fragment>
      }`,
  })] as const, [])
  useEffect(() => () => { shape.dispose(); skin.dispose() }, [shape, skin])
  useFrame((_, delta) => {
    const node = mesh.current
    if (!node) return
    bubbles.update(Math.min(delta, 0.05))
    let shown = 0
    for (const { position, size, age, life, wobble } of bubbles.all) {
      if (age >= life) continue
      // Swells out of the ring, shivers, and is gone
      const grown = size * Math.min(1, 0.25 + age * 4) * (life - age < 0.07 ? 1.35 : 1), shiver = Math.sin(age * 9 + wobble) * 0.06 * Math.exp(-age)
      dummy.position.copy(position); dummy.scale.set(grown * (1 + shiver), grown * (1 - shiver), grown); dummy.updateMatrix(); node.setMatrixAt(shown++, dummy.matrix)
    }
    node.count = shown; node.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[shape, skin, bubbles.all.length]} frustumCulled={false} raycast={nothing} renderOrder={4} />
}

const UP = new Vector3(0, 1, 0)
/** Blows bubbles for as long as `on`, evenly however fast the game is drawing */
export function useBubbleTrigger() {
  const owed = useRef(0), sounded = useRef(0)
  return (on: boolean, dt: number, muzzle: (from: Vector3, aim: Vector3) => void, scratch: { from: Vector3; aim: Vector3 }, volume = 1) => {
    if (!on) { owed.current = 0.9; return }
    owed.current += dt * BUBBLE_RATE
    if (owed.current < 1) return
    muzzle(scratch.from, scratch.aim)
    for (; owed.current >= 1; owed.current--) bubbles.blow(scratch.from, scratch.aim)
    const now = performance.now()
    if (now - sounded.current > 130) { sounded.current = now; playBubbleSound(volume) }
  }
}

/**
 * The bass and the bubble gun in this player's own hands. In a headset: reach over a shoulder and grip to take the bass, trigger to
 * play it, let go to put it back; the left trigger blows bubbles. On a keyboard: U for the bass, then click or G; hold X for bubbles.
 */
export function PlayerGear({ gear, active, hidden, controllers, elbows, screenNozzle }: { gear: readonly GearId[]; active: boolean; /** Something else has hold of the view */ hidden: boolean; controllers: Group[]; elbows: RefObject<Array<Mesh | null>>; /** On the arm drawn on a flat screen */ screenNozzle: RefObject<Object3D | null> }) {
  const belt = useBelt(), { gl } = useThree()
  const hasBass = gear.includes('guitar'), hasBubbles = gear.includes('bubblegun')
  const bass = useRef<Group>(null), mirrored = useRef<Group>(null), arm = useRef<Group>(null), nozzle = useRef<Object3D>(null)
  /** 0 or 1 for a controller, 2 for the keyboard, -1 on their back */
  const hand = useRef(-1), was = useRef([{ grip: false, trigger: false }, { grip: false, trigger: false }]), keys = useRef({ take: false, strum: false, blow: false })
  const trigger = useBubbleTrigger()
  const v = useMemo(() => ({ head: new Vector3(), at: new Vector3(), aim: new Vector3(), from: new Vector3(), back: new Vector3(), low: new Vector3(), turn: new Quaternion(), basis: new Matrix4(), x: new Vector3(), y: new Vector3(), z: new Vector3() }), [])

  useEffect(() => {
    const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(target.tagName))
    const down = (event: KeyboardEvent) => {
      if (event.repeat || typing(event.target)) return
      const key = event.key.toLowerCase()
      if (key === 'u') keys.current.take = true
      if (key === 'g') keys.current.strum = true
      if (key === 'x') keys.current.blow = true
    }
    const up = (event: KeyboardEvent) => { if (event.key.toLowerCase() === 'x') keys.current.blow = false }
    const click = (event: PointerEvent) => { if (event.button === 0 && event.target === gl.domElement) keys.current.strum = true }
    const blur = () => { keys.current.blow = false }
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('pointerdown', click); window.addEventListener('blur', blur)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('pointerdown', click); window.removeEventListener('blur', blur); toys.playing = undefined; toys.blowing = false }
  }, [gl])

  const strum = (volume = 0.9) => { playBassSound(noteOf(toys.notes), volume); toys.notes = toys.notes + 1 & 255 }
  const take = (next: number) => { hand.current = next; playGrabSound(true) }
  const putBack = () => { hand.current = -1; playGrabSound(false) }

  useFrame(({ camera }, delta) => {
    const vr = gl.xr.isPresenting, free = active && !hidden, { take: wants, strum: struck, blow } = keys.current
    keys.current.take = keys.current.strum = false
    camera.getWorldPosition(v.head)
    if (hand.current >= 0 && (!hasBass || !free || (hand.current === 2) === vr)) hand.current = -1
    if (vr) controllers.forEach((controller, i) => {
      const source = controller.userData.inputSource as XRInputSource | undefined, pad = source?.gamepad, before = was.current[i]
      const grip = controller.visible && (pad?.buttons[1]?.value ?? 0) > 0.65, pull = controller.visible && (pad?.buttons[0]?.value ?? 0) > 0.5
      if (free && hasBass && grip && !before.grip && hand.current < 0 && belt.held !== i) {
        // Anywhere between the shoulder blades will do: nobody can see what they are reaching for
        camera.getWorldDirection(v.back).setY(0).normalize(); controller.getWorldPosition(v.at).sub(v.head)
        if (v.at.dot(v.back) < -0.02 && v.at.y > -0.75 && v.at.y < 0.25 && Math.hypot(v.at.x, v.at.z) < 0.5) { take(i); buzz(handOf(controller), 0.6, 60) }
      } else if (hand.current === i && !grip) { putBack(); buzz(handOf(controller), 0.35, 40) }
      if (hand.current === i && pull && !before.trigger) { strum(); buzz(handOf(controller), 0.55, 90) }
      before.grip = grip; before.trigger = pull
    })
    else if (free) {
      if (hasBass && wants) { if (hand.current === 2) putBack(); else { if (belt.held !== null) belt.store(); take(2) } }
      // Drawing anything else needs both hands
      else if (hand.current === 2 && belt.held !== null) putBack()
      if (hand.current === 2 && struck) strum()
    }
    const holding = hand.current < 0 ? null : hand.current === 2 ? 'right' : (controllers[hand.current].userData.inputSource as XRInputSource | undefined)?.handedness === 'left' ? 'left' : 'right'
    toys.playing = holding ?? undefined
    for (const [group, side] of [[bass.current, 'right'], [mirrored.current, 'left']] as const) if (group) {
      group.visible = holding === side
      if (!group.visible) continue
      if (hand.current === 2) { camera.getWorldQuaternion(group.quaternion); group.position.set(0.2, -0.3, -0.52).applyQuaternion(group.quaternion).add(v.head) }
      else { controllers[hand.current].getWorldPosition(group.position); controllers[hand.current].getWorldQuaternion(group.quaternion) }
    }

    // ---- Bubbles, from on top of the left forearm
    const left = vr ? controllers.findIndex(c => c.visible && (c.userData.inputSource as XRInputSource | undefined)?.handedness === 'left') : -1, elbow = left < 0 ? null : elbows.current[left]
    if (arm.current) {
      arm.current.visible = free && hasBubbles && !!elbow
      if (arm.current.visible && elbow) {
        controllers[left].getWorldPosition(v.at); elbow.getWorldPosition(v.low); controllers[left].getWorldQuaternion(v.turn)
        v.y.copy(v.at).sub(v.low).normalize(); v.z.copy(UP).applyQuaternion(v.turn); v.x.crossVectors(v.y, v.z).normalize(); v.z.crossVectors(v.x, v.y)
        // The model has the arm at its back, so it sits on top by its straps, far enough up the arm to leave the watch alone
        arm.current.position.copy(v.low).lerp(v.at, 0.26).addScaledVector(v.z, 0.088); arm.current.quaternion.setFromRotationMatrix(v.basis.makeBasis(v.x, v.y, v.z))
        arm.current.updateWorldMatrix(false, true)
      }
    }
    const busy = left >= 0 && (belt.held === left || hand.current === left), pulled = left >= 0 && ((controllers[left].userData.inputSource as XRInputSource | undefined)?.gamepad?.buttons[0]?.value ?? 0) > 0.5
    toys.blowing = free && hasBubbles && (vr ? pulled && !busy && !!elbow : blow)
    trigger(toys.blowing, delta, (from, aim) => {
      const end = vr ? nozzle.current : screenNozzle.current
      if (end) { end.updateWorldMatrix(true, false); end.getWorldPosition(from) } else from.copy(v.head)
      if (vr && end) aim.copy(UP).applyQuaternion(end.getWorldQuaternion(v.turn)); else camera.getWorldDirection(aim)
    }, v)
  })

  if (!hasBass && !hasBubbles) return null
  return <group ref={firstPersonOnly.ref}>
    {hasBass && <><group ref={bass} visible={false}><HeldBass side={1} struck={() => toys.notes} /></group><group ref={mirrored} visible={false}><HeldBass side={-1} struck={() => toys.notes} /></group></>}
    {hasBubbles && <group ref={arm} visible={false}><BubbleGun nozzle={nozzle} /></group>}
  </group>
}

