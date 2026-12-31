import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { createPortal, useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import { BackSide, Euler, Group, MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera, PointLight, Quaternion, Vector3 } from 'three'
import type { MeshStandardMaterial } from 'three'
import { toast } from 'sonner'
import { useBelt } from '@/hooks/useBeltItems'
import { blood } from '@/lib/blood'
import { playChewSound, playClawSound, playCoughSound, playHappySound, playPantSound, playScreamSound, playSighSound, playSnarlSound, playThudSound, playWhineSound } from '@/lib/gameSounds'
import { BITE_SECONDS, COUGH_SECONDS, GOOSE_BUSY, GOOSE_SCALE, GooseBrain, GREET_SECONDS, newGoose, SPIN_SECONDS, TREAT_EATEN, WIGGLE_FROM, type Corpse, type GoosePerson, type GooseState } from '@/lib/goose'
import { GooseRig, type GoosePosture } from '@/lib/goosePose'
import { JumpScare, stageSwallow } from '@/lib/gooseScare'
import { duckMusic } from '@/lib/gameMusic'
import { loadSample } from '@/lib/samples'
import { eyesOf } from '@/lib/limbs'
import { vrMultiplayer } from '@/lib/multiplayer'
import { NavGrid } from '@/lib/navGrid'
import { snackForPuppy } from '@/lib/knives'
import { ContactShadows } from '@/lib/contactShadow'
import { NameTag } from './NameTag'
import type { Cosmetic, Outfit } from '@/lib/cosmetics'
import { BUS, JERRY } from '@/lib/bus'
import { MiniAvatar } from './RobotAvatar'
import type { PracticeRobotHandle } from './PracticeRobot'
import { shipSolids } from './ShipCollision'
import { FleshMaterial } from './SyntheticInterior'
import { gore } from '@/lib/fleshTone'

const MODEL = '/models/goose.glb'
const SHOPKEEPER: GoosePerson = { id: 'shopkeeper', x: BUS.x + JERRY.x, z: BUS.z + JERRY.z, yaw: Math.PI, statue: true }
/** The big avatar on the title screen */
const SHOWCASE: GoosePerson = { id: 'showcase', x: 0, z: -3.2, yaw: Math.PI, statue: true }

/** Floor vents and other low things he walks over */
const LOW = shipSolids.filter(s => s.bottom < 0.05 && s.top < 0.3)
function lowFloor(x: number, z: number) {
  return LOW.reduce((height, s) => {
    const cos = Math.cos(s.yaw ?? 0), sin = Math.sin(s.yaw ?? 0), dx = x - s.x, dz = z - s.z
    const over = s.round ? Math.hypot(dx, dz) < s.hx : Math.abs(dx * cos - dz * sin) < s.hx && Math.abs(dx * sin + dz * cos) < s.hz
    return over ? Math.max(height, s.top) : height
  }, 0)
}

interface GooseProps {
  active: boolean
  rig: RefObject<Group | null>
  camera: RefObject<PerspectiveCamera | null>
  controllers: Group[]
  robot: RefObject<PracticeRobotHandle | null>
  /** Where the dummy's body is */
  dummy: RefObject<Vector3>
  playerColor: string
  equipped: Cosmetic
  outfit: Outfit
  /** The goose is on his way to the dummy or eating it, so it should not be cleared away yet */
  onMeal: () => void
  onCaught: () => void
  onReleased: () => void
}

/** Puppy, who began life as a goose: wanders the ship, visits players, naps beside Kitty, eats dead dummies, loves dog treats, and really should not be given a cookie. */
export function Goose({ active, rig: playSpace, camera: screenCamera, controllers, robot, dummy, playerColor, equipped, outfit, onMeal, onCaught, onReleased }: GooseProps) {
  const { scene } = useGLTF(MODEL, false, false)
  const root = useRef<Group>(null), victim = useRef<Group>(null), throat = useRef<Group>(null)
  const tag = useRef<Group>(null), curtain = useRef<Mesh>(null), glare = useRef<PointLight>(null)
  const belt = useBelt()
  const live = useRef<{ rig: GooseRig; brain: GooseBrain; shown: GooseState; nav: NavGrid } | null>(null)
  const corpses = useRef(new Map<string, Corpse & { heard: number }>())
  const scare = useRef<JumpScare | null>(null)
  const scared = useRef(false)
  const memory = useRef({ mode: 'idle' as GooseState['mode'], time: 0, cough: 0, bite: 0, cheer: 0, breath: 0, shared: 0, told: 0, keeping: false, blackout: 0, offering: false, dropping: 0 })
  const [prey, setPrey] = useState<{ color: string; cosmetic: Cosmetic; outfit: Outfit }>({ color: '#ffffff', cosmetic: 'none', outfit: 'none' })
  const scratch = useMemo(() => ({ head: new Vector3(), mouth: new Vector3(), out: new Vector3(), hand: new Vector3(), turn: new Quaternion(), euler: new Euler() }), [])
  const release = useRef(onReleased)
  useEffect(() => { release.current = onReleased })

  const bones = useMemo(() => ({ head: scene.getObjectByName('head')!, jaw: scene.getObjectByName('jaw')! }), [scene])
  useEffect(() => {
    scene.traverse(node => {
      if (!(node instanceof Mesh)) return
      node.castShadow = true
      node.frustumCulled = false // Bones move the skin outside its resting bounds
      node.raycast = () => {} // The simple box below takes clicks instead
      const skin = node.material as MeshStandardMaterial
      skin.fog = false // The haze would swallow him at the far end of the ship
      // The inside of the skin only shows through the open mouth, where it should be raw
      skin.onBeforeCompile = shader => { shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif (!gl_FrontFacing) diffuseColor.rgb = diffuseColor.rgb * vec3(0.10, 0.03, 0.09);') }
      skin.customProgramCacheKey = () => 'goose-skin'
      skin.needsUpdate = true
    })
  }, [scene])

  useEffect(() => { void loadSample('scream') }, [])

  useEffect(() => {
    const model = root.current
    if (!model) return
    const nav = new NavGrid({ minX: -7.6, maxX: 7.6, minZ: -16.6, maxZ: 14.6 }, shipSolids, 0.85, 1.9 * GOOSE_SCALE)
    // Pick up where he was, so coming back from a challenge does not restart him for everyone else
    const heard = vrMultiplayer.sharedGoose, shown = heard && Date.now() - heard.heard < 5000 ? { ...heard.state } : newGoose()
    const footing = new GooseRig(model, scene)
    footing.groundAt = lowFloor
    live.current = { rig: footing, brain: new GooseBrain(shown), shown, nav }
    vrMultiplayer.arriveAtGoose()
    vrMultiplayer.onGooseNews = (from, news) => {
      const spot = vrMultiplayer.players.get(from)
      if (!spot || spot.map !== 'ship' || vrMultiplayer.blocked.has(from)) return
      if ('cookie' in news) { if (memory.current.keeping) live.current?.brain.feedCookie(from) }
      else if ('treat' in news) { if (memory.current.keeping) live.current?.brain.feedTreat(from) }
      else corpses.current.set(from, { owner: from, x: MathUtils.clamp(news.corpse.x, -8.5, 8.5), z: MathUtils.clamp(news.corpse.z, -17.5, 15.5), heard: Date.now() })
    }
    if (typeof window !== 'undefined') (window as unknown as { __goose?: unknown }).__goose = live.current
    return () => {
      vrMultiplayer.onGooseNews = null; vrMultiplayer.swallowed = null
      if (scare.current) { scare.current.finish(); scare.current = null; release.current() }
      live.current = null
    }
  }, [scene])

  const giveSnack = () => {
    const goose = live.current
    if (!goose || GOOSE_BUSY.includes(goose.shown.mode)) return
    const snack = snackForPuppy(belt.items, belt.heldItem)
    if (!snack) { toast.info('Puppy sniffs at you', { description: 'He would love a dog treat from the Shop. Do not give him a cookie.' }); return }
    void belt.spendSnack(snack).then(spent => {
      if (!spent) return
      const me = vrMultiplayer.localId
      if (snack === 'treat') {
        if (memory.current.keeping) goose.brain.feedTreat(me)
        else vrMultiplayer.tellGoose({ treat: true })
        toast.success('Puppy loves his dog treat!')
      } else {
        if (memory.current.keeping) goose.brain.feedCookie(me)
        else vrMultiplayer.tellGoose({ cookie: true })
        toast.error('Puppy is choking on your cookie', { description: 'Run.', duration: 5000 })
      }
    })
  }

  useFrame(({ camera, gl }, delta) => {
    const goose = live.current, model = root.current
    if (!goose || !model || !victim.current || !throat.current || !curtain.current) return
    const { rig, brain, nav } = goose, m = memory.current, me = vrMultiplayer.localId, now = Date.now()
    const dt = Math.min(delta, 0.05)
    eyesOf(camera, scratch.head)

    // ---- Decide, or follow whoever is deciding
    const mine = robot.current?.defeated() && !robot.current.eaten() ? { owner: me, x: dummy.current.x, z: dummy.current.z } : null
    const keeping = vrMultiplayer.gooseKeeper(now) === me
    if (keeping) {
      if (!m.keeping) brain.state = { ...goose.shown }
      const people: GoosePerson[] = [SHOPKEEPER]
      if (active) people.push({ id: me, x: scratch.head.x, z: scratch.head.z, yaw: scratch.euler.setFromQuaternion(camera.getWorldQuaternion(scratch.turn), 'YXZ').y })
      else people.push(SHOWCASE)
      vrMultiplayer.players.forEach(player => {
        if (player.id === me || player.map !== 'ship' || vrMultiplayer.blocked.has(player.id)) return
        people.push({ id: player.id, x: player.head.position[0], z: player.head.position[2], yaw: scratch.euler.setFromQuaternion(scratch.turn.set(...player.head.rotation), 'YXZ').y })
      })
      corpses.current.forEach((body, id) => { if (now - body.heard > 2500) corpses.current.delete(id) })
      brain.update(dt, { people, corpses: [...(mine ? [mine] : []), ...corpses.current.values()], nav })
      goose.shown = { ...brain.state, focus: { ...brain.state.focus } }
      if (now - m.shared > 100 || brain.state.mode !== m.mode) { m.shared = now; vrMultiplayer.shareGoose(brain.state) }
    } else {
      if (mine && now - m.told > 900) { m.told = now; vrMultiplayer.tellGoose({ corpse: { x: mine.x, z: mine.z } }) }
      const heard = vrMultiplayer.sharedGoose, shown = goose.shown
      if (heard) {
        const follow = 1 - Math.exp(-12 * dt), far = Math.hypot(heard.state.x - shown.x, heard.state.z - shown.z) > 3
        shown.x = far ? heard.state.x : MathUtils.lerp(shown.x, heard.state.x, follow)
        shown.z = far ? heard.state.z : MathUtils.lerp(shown.z, heard.state.z, follow)
        shown.yaw += Math.atan2(Math.sin(heard.state.yaw - shown.yaw), Math.cos(heard.state.yaw - shown.yaw)) * follow
        shown.focus = heard.state.focus; shown.mode = heard.state.mode; shown.target = heard.state.target
        shown.time = heard.state.time + (now - heard.heard) / 1000
      }
    }
    m.keeping = keeping
    const s = goose.shown, started = s.mode !== m.mode || s.time < m.time - 1
    if (started) { m.cough = 0; m.bite = 0; m.cheer = 0 }
    vrMultiplayer.swallowed = s.mode === 'swallow' ? s.target : null
    if (s.target === me && (s.mode === 'feast' || s.mode === 'eat')) onMeal()

    // ---- The jump scare takes over the view of the player he caught
    if (s.mode === 'swallow' && started) {
      const other = s.target ? vrMultiplayer.players.get(s.target) : undefined
      setPrey(s.target === me || !other ? { color: playerColor, cosmetic: equipped, outfit } : { color: other.color, cosmetic: other.cosmetic, outfit: other.outfit ?? 'none' })
      if (s.target === me && active && !scare.current && playSpace.current) {
        onCaught()
        scared.current = true
        scare.current = new JumpScare({
          root: model, rig, victim: victim.current, throat: throat.current, playSpace: playSpace.current, view: camera,
          screenCamera: gl.xr.isPresenting ? null : screenCamera.current,
          setBlackout: opacity => { m.blackout = Math.min(1, Math.max(0, opacity)) },
        })
      }
    }
    m.mode = s.mode
    const before = m.time
    m.time = s.time
    if (glare.current) {
      glare.current.intensity = scare.current?.light ?? 0
      glare.current.position.copy(scratch.head).y += 0.35
    }
    if (scare.current) {
      if (scare.current.update(delta) || !active) {
        scare.current.finish(); scare.current = null
        release.current()
        if (active) toast('Puppy swallowed you whole', { description: 'Your things are safe. Your dignity went down first. Next time, give him a dog treat.' })
      }
    } else if (scared.current) {
      m.blackout = Math.max(0, m.blackout - dt / 0.8)
      if (m.blackout === 0) scared.current = false
    }
    curtain.current.visible = m.blackout > 0
    if (m.blackout > 0) {
      ;(curtain.current.material as MeshBasicMaterial).opacity = m.blackout
      curtain.current.quaternion.copy(camera.getWorldQuaternion(scratch.turn))
      camera.getWorldPosition(curtain.current.position).add(scratch.out.set(0, 0, -0.12).applyQuaternion(scratch.turn))
    }
    // No friendly name tag while he is eating someone
    if (tag.current) tag.current.visible = s.mode !== 'swallow' && !scare.current
    if (scare.current) return

    // ---- Everyday body language
    // Two hundred kilos of dog. If anything ever leaves him off the floor, he comes straight back down to it.
    const up = s.mode === 'swallow' ? 0 : Math.max(0, model.position.y)
    m.dropping = up > 0 ? m.dropping + 9.81 * dt : 0
    const above = Math.max(0, up - m.dropping * dt)
    if (up > 0.05 && above === 0) { rig.replant(); rig.jolt = -0.6; playThudSound(Math.max(0, 1 - Math.hypot(scratch.head.x - s.x, scratch.head.z - s.z) / 14)) }
    model.position.set(s.x, above, s.z); model.scale.setScalar(GOOSE_SCALE); model.rotation.set(0, s.yaw, 0)
    const near = Math.max(0, 1 - Math.hypot(scratch.head.x - s.x, scratch.head.z - s.z) / 14)
    rig.onStep ??= () => playClawSound(clawVolume.current)
    clawVolume.current = near ** 2
    if (s.mode === 'swallow') {
      // Everyone else watches it happen from where they stand
      if (started) { playScreamSound(Math.max(0.5, near)); duckMusic(0.15, 4500) }
      if (glare.current) {
        glare.current.intensity = s.time < 4 ? 26 : 0
        glare.current.position.set(s.x + Math.sin(s.yaw) * 1.9, 3.4, s.z + Math.cos(s.yaw) * 1.9)
      }
      const bystander = { root: model, rig, victim: victim.current }
      stageSwallow(bystander, s.time * 0.75, started ? -1 : before * 0.75, dt)
      return
    }
    victim.current.visible = false
    const posture: Partial<GoosePosture> = { jaw: 0.05 }
    let ease = 6
    const pant = () => {
      const beat = Math.floor(s.time * 4.6)
      if (beat !== m.breath) { m.breath = beat; playPantSound(near, beat % 2 === 0) }
      posture.jaw = 0.42 + Math.sin(s.time * 4.6 * Math.PI) * 0.24
    }
    let height = 1.15
    if (s.mode === 'idle') posture.tilt = Math.sin(s.time * 0.9) * 0.22
    else if (s.mode === 'visit') { height = 0.8; posture.crouch = 0.08 }
    else if (s.mode === 'greet') {
      height = 0.8
      pant()
      if (s.time < WIGGLE_FROM) { posture.crouch = 0.34 + Math.sin(s.time * 2.2) * 0.08; posture.tilt = Math.sin(s.time * 1.7) * 0.38 }
      else if (s.time < GREET_SECONDS - 0.9) {
        // Chest down and rump up, wriggling with joy, every foot still on the floor
        posture.graze = 0.34 + Math.sin(s.time * 3.1) * 0.08
        posture.crouch = 0.14 + Math.sin(s.time * 11) * 0.07
        posture.tilt = Math.sin(s.time * 5.5) * 0.4
        ease = 12
      }
    } else if (s.mode === 'feast') { height = 0.15; posture.jaw = 0.35 }
    else if (s.mode === 'eat') {
      height = 0
      posture.graze = 1
      posture.jaw = 0.15 + Math.abs(Math.sin(s.time * 7.5)) * 0.65
      posture.tilt = Math.sin(s.time * 9) * 0.22
      const bite = Math.floor(s.time / BITE_SECONDS)
      if (bite > m.bite) {
        m.bite = bite; rig.jolt = 0.5
        playChewSound(near)
        if (s.target === me) robot.current?.bite()
        else blood.burst(rig.mouthPosition(scratch.mouth), 14, 1.8)
      }
    } else if (s.mode === 'treat') {
      if (s.time < TREAT_EATEN) {
        // Head down over it, munching
        height = 0.2
        posture.crouch = 0.3; posture.jaw = 0.12 + Math.abs(Math.sin(s.time * 9)) * 0.5; posture.tilt = Math.sin(s.time * 7) * 0.2
        const munch = Math.floor(s.time / 0.38)
        if (munch > m.bite) { m.bite = munch; playChewSound(near * 0.45) }
      } else {
        height = 1
        const spinning = s.time < TREAT_EATEN + SPIN_SECONDS
        // Bouncing on the spot, chest low, like a dog that wants to play
        posture.crouch = 0.16 + Math.sin(s.time * 13) * 0.13
        posture.tilt = Math.sin(s.time * 6.5) * 0.42
        ease = 14
        if (!spinning) { pant(); posture.graze = 0.2 + Math.sin(s.time * 6.5) * 0.12 }
        else posture.jaw = 0.35
        if (s.time > m.cheer) {
          m.cheer = s.time + 0.85 + Math.random() * 0.35
          if (Math.random() < 0.3) playWhineSound(Math.max(0.2, near)); else playHappySound(Math.max(0.2, near))
        }
      }
    } else if (s.mode === 'nap') {
      height = 0.12
      ease = 4.5
      posture.lie = 1; posture.jaw = 0.03; posture.tilt = 0.3
      if (s.time > m.cheer) { m.cheer = s.time + 1.9; playSighSound(near) }
    } else if (s.mode === 'cough') {
      height = 0.75
      const winding = s.time > COUGH_SECONDS - 1.1
      posture.crouch = winding ? 0.02 : 0.24
      posture.jaw = 0.5 + Math.random() * 0.2
      posture.tilt = Math.sin(s.time * 19) * 0.13
      if (winding) { posture.jaw = 1.1; if (m.cough !== -1) { m.cough = -1; playSnarlSound(Math.max(0.4, near)) } }
      else if (s.time > m.cough) {
        // Fits come faster and wetter as they go on
        m.cough = s.time + 0.46 - s.time * 0.055 + Math.random() * 0.12
        rig.jolt = 1.15
        rig.mouthDirection(scratch.out)
        blood.spray(rig.mouthPosition(scratch.mouth), scratch.out, { count: 46, speed: 4.2, spread: 0.32, size: 0.016 })
        blood.gibs(scratch.mouth, 2, 0.8)
        blood.pool(scratch.mouth.addScaledVector(scratch.out, 0.5), 0.2)
        playCoughSound(Math.max(0.25, near))
      }
      if (rig.jolt > 0.5) posture.jaw = 1.15
    } else if (s.mode === 'chase') {
      height = 0.8
      posture.jaw = 0.75 + Math.sin(s.time * 14) * 0.25
      posture.tilt = Math.sin(s.time * 6) * 0.16
      if (Math.random() < dt * 22) blood.spray(rig.mouthPosition(scratch.mouth), scratch.out.set(0, -1, 0), { count: 1, speed: 0.6, size: 0.012 })
      if (Math.floor(s.time / 1.5) !== Math.floor(before / 1.5)) playSnarlSound(near)
    }
    if (s.target === me && active && s.mode !== 'eat' && s.mode !== 'feast' && !(s.mode === 'treat' && s.time < TREAT_EATEN)) rig.lookAt.copy(scratch.head)
    else rig.lookAt.set(s.focus.x, height, s.focus.z)
    rig.update(delta, posture, ease)

    if (tag.current) tag.current.position.y = MathUtils.lerp(2.05, 0.85, rig.posture.lie)

    // In VR, hold a snack up to his face
    let offered = false
    if (active && gl.xr.isPresenting && (belt.heldItem === 'cookie' || belt.heldItem === 'treat') && belt.held !== null && belt.held < 2) {
      controllers[belt.held].getWorldPosition(scratch.hand)
      offered = rig.mouthPosition(scratch.mouth).distanceTo(scratch.hand) < 0.8 || Math.hypot(scratch.hand.x - s.x, scratch.hand.z - s.z) < 1.15
      if (offered && !m.offering) giveSnack()
    }
    m.offering = offered
  })
  const clawVolume = useRef(0)
  // The hub's lamps throw his real shadow; this is the dark right under each foot, which is what makes him look heavy
  const shadow = useMemo(() => new ContactShadows(4, 0.2, 0.75), [])
  useEffect(() => () => shadow.dispose(), [shadow])
  useFrame(() => { const goose = live.current, model = root.current; if (goose && model) shadow.settle(model.position, goose.rig.feet, { shown: model.visible ? 1 : 0, ground: model.position.y }) })

  return <group name="goose">
    <primitive object={shadow} />
    <group ref={root} scale={GOOSE_SCALE}>
      <primitive object={scene} dispose={null} />
      {createPortal(<Teeth />, bones.head)}
      {createPortal(<Teeth lower />, bones.jaw)}
      {/* Lettering, hats and his insides load by themselves: waiting for them must never hide him */}
      <group ref={tag} position={[0, 2.05, 0]} scale={0.5}><Suspense fallback={null}><NameTag name="PUPPY" color="#ffd9a0" /></Suspense></group>
      <mesh
        name="goose-click"
        visible={false}
        position={[0, 0.95, 0.1]}
        onClick={event => {
          if (!active || scare.current) return
          event.stopPropagation()
          if (Math.hypot(event.point.x - scratch.head.x, event.point.z - scratch.head.z) > 4.2) toast.info('Walk closer to Puppy')
          else giveSnack()
        }}
      >
        <boxGeometry args={[0.9, 1.9, 1.5]} />
        <meshBasicMaterial />
      </mesh>
    </group>
    <group ref={victim} visible={false}><Suspense fallback={null}><MiniAvatar color={prey.color} speaking={1} equipped={prey.cosmetic} outfit={prey.outfit} /></Suspense></group>
    <group ref={throat} visible={false}><Suspense fallback={null}><Throat /></Suspense></group>
    <pointLight ref={glare} intensity={0} distance={9} decay={1.4} color="#e8f1ff" />
    <mesh ref={curtain} visible={false} renderOrder={9999} frustumCulled={false} raycast={() => {}}>
      <planeGeometry args={[6, 6]} />
      <meshBasicMaterial color="#000000" transparent opacity={0} depthTest={false} depthWrite={false} toneMapped={false} fog={false} />
    </mesh>
  </group>
}

/** Needle teeth in an arc behind the lips, hidden inside his face until the jaw drops. */
function Teeth({ lower = false }: { lower?: boolean }) {
  const teeth = useMemo(() => Array.from({ length: 13 }, (_, i) => {
    const angle = (i / 12 - 0.5) * 2.5, long = 0.036 + (i * 7 % 5) * 0.006
    return { x: Math.sin(angle) * 0.044, z: 0.052 + Math.cos(angle) * 0.078, long, lean: (i * 5 % 4 - 1.5) * 0.12 }
  }), [])
  return <group position={lower ? [0, -0.03, -0.012] : [0, -0.016, 0]}>
    {teeth.map(({ x, z, long, lean }, i) => <mesh key={i} position={[x, (lower ? 1 : -1) * long * 0.4, z]} rotation={[lower ? lean : Math.PI + lean, 0, lean]} raycast={() => {}}>
      <coneGeometry args={[0.0052, long, 6]} /><meshStandardMaterial color={i % 3 ? '#e9e2cf' : '#b9c4dd'} roughness={0.22} />
    </mesh>)}
    {lower && <mesh position={[0, -0.006, 0.055]} scale={[0.026, 0.012, 0.07]} rotation={[-0.12, 0, 0]} raycast={() => {}}><sphereGeometry args={[1, 14, 10]} /><meshStandardMaterial color={gore('#3a2f8f')} roughness={0.12} /></mesh>}
  </group>
}

/** What the player sees on the way down. It faces the viewer along +Z, like the goose himself. */
function Throat() {
  return <>
    {[-4, -3, -2, -1, 0, 1, 2, 3, 4, 5].map(i => <mesh key={i} position={[0, 0, 0.7 - i * 0.42]} raycast={() => {}}><torusGeometry args={[0.5 - i * 0.02, 0.15, 12, 26]} /><FleshMaterial wet /></mesh>)}
    <mesh rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -0.4]} raycast={() => {}}><cylinderGeometry args={[0.52, 0.52, 5, 26, 1, true]} /><meshStandardMaterial color={gore('#071640')} roughness={0.2} side={BackSide} /></mesh>
    <mesh position={[0, 0, -2.2]} raycast={() => {}}><circleGeometry args={[0.6, 24]} /><meshBasicMaterial color="#000000" /></mesh>
    <group name="lips" position={[0, 0, -1.95]}>
      <mesh raycast={() => {}}><circleGeometry args={[0.3, 28]} /><meshBasicMaterial color="#9fc6d8" /></mesh>
      {Array.from({ length: 22 }, (_, i) => {
        const angle = i / 22 * Math.PI * 2, long = 0.13 + (i * 7 % 5) * 0.022
        return <mesh key={i} position={[Math.cos(angle) * 0.3, Math.sin(angle) * 0.3, 0.04]} rotation={[0, 0, angle + Math.PI / 2]} raycast={() => {}}><coneGeometry args={[0.03, long, 7]} /><meshStandardMaterial color="#e9e2cf" roughness={0.25} /></mesh>
      })}
    </group>
  </>
}
