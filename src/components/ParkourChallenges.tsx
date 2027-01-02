import { ruined, RUINS } from '@/lib/ruin'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture, Billboard } from '@react-three/drei'
import { FONTS, Text } from './GameText'
import { AdditiveBlending, BackSide, Group, InstancedMesh, MirroredRepeatWrapping, Object3D, RepeatWrapping, SRGBColorSpace, Vector3 } from 'three'
import platformTextureUrl from '@/assets/platform-metal-plate.jpg'
import lavaTextureUrl from '@/assets/lava.png'
import { uiClick } from '@/lib/uiAudio'
import { padSheet, shaftSheet, spillSheet } from '@/lib/shaftTextures'
import { from, playChainSound, playCreakSound, playSlamSound } from '@/lib/gameSounds'
import { MACHINES } from '@/lib/soundscape'
import { buzz } from '@/lib/haptics'
import { jolt } from '@/lib/cameraFeel'
import { FEEL } from '@/lib/tuning'
import {
  type ChallengeDifficulty,
  CHALLENGE_REWARDS,
  type ChallengeReward,
  getTimeUntilNextPacific12PM,
} from '@/lib/dailyReset'
import {
  getChallengePlatforms,
  BOTTOM_LAVA_Y,
  Crumbling,
  LAVA_BURN_DEPTH,
} from '@/lib/challengeWorld'
import { climb, GOLDEN, lavaRise, timesText } from '@/lib/curses'
import { toast } from 'sonner'
import { ShaftMonster, useClimb } from './Curses'
import { SmokeBreak } from './SmokeBreak'

interface ParkourChallengesProps {
  difficulty: ChallengeDifficulty
  playerPosition: React.MutableRefObject<Vector3>
  /** Sends the player back to the spawn platform. */
  onLavaBurn: () => void
  /** The same, when it was not the lava */
  onCaught: () => void
  controllers: Group[]
  fingerVisuals: React.RefObject<Array<Array<Group | null>>>
  /** Saves the reward; rejects when it could not be saved. */
  onComplete: (difficulty: ChallengeDifficulty) => Promise<ChallengeReward>
  onExitToShip: () => void
}

/** Written on the shaft wall for whoever comes up next: [metres up, way round in turns, words] */
const WRITING: Record<ChallengeDifficulty, Array<[number, number, string]>> = {
  easy: [[1.7, 0.74, 'lift\'s dead.\nclimb.'], [7.6, 0.2, 'halfway. don\'t look'], [12.8, 0.92, 'told you it was easy']],
  hard: [[1.7, 0.74, 'red X = it falls'], [12.4, 0.35, 'it only rises\nonce you jump'], [24.5, 0.6, 'arms gone. resting here\n(don\'t)']],
  impossible: [[1.7, 0.74, 'they\'re ALL cracked'], [16.2, 0.1, 'keep moving'], [33.5, 0.45, 'Moss got this far'], [54.4, 0.8, 'nobody\'s going to\nbelieve me']],
}

export function ParkourChallenges({
  difficulty,
  playerPosition,
  onLavaBurn,
  onCaught,
  controllers,
  fingerVisuals,
  onComplete,
  onExitToShip,
}: ParkourChallengesProps) {
  // Course layout with floating spawn platform surrounded by open air pit
  const course = useMemo(() => {
    return getChallengePlatforms(difficulty)
  }, [difficulty])

  // Load brushed steel metallic panel texture with corner bolts from uploaded user asset
  const platformSource = useTexture(platformTextureUrl)
  const lavaSource = useTexture(lavaTextureUrl)

  const platformTexture = useMemo(() => {
    const tex = platformSource.clone()
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
    tex.repeat.set(1, 1)
    tex.needsUpdate = true
    return tex
  }, [platformSource])

  const wall = useMemo(() => {
    const tex = shaftSheet()
    tex.repeat.set(8, (course.summitHeight + 8) / 6.7)
    return tex
  }, [course.summitHeight])
  const sound = useMemo(() => padSheet(false), []), condemned = useMemo(() => padSheet(true), [])
  useEffect(() => () => { sound.dispose(); condemned.dispose() }, [sound, condemned])
  useEffect(() => () => wall.dispose(), [wall])

  const lavaTexture = useMemo(() => {
    const tex = lavaSource.clone()
    tex.colorSpace = SRGBColorSpace
    // Mirroring hides the picture's edges, which do not line up when repeated.
    tex.wrapS = tex.wrapT = MirroredRepeatWrapping
    const { width, height } = lavaSource.image as HTMLImageElement
    tex.repeat.set(2, (2 * width) / height) // Keeps the picture's proportions on the round pool.
    tex.anisotropy = 4
    tex.needsUpdate = true
    return tex
  }, [lavaSource])
  useEffect(() => () => lavaTexture.dispose(), [lavaTexture])

  const { on } = useClimb(), dark = on.includes('dark')
  // Leaving halfway up is leaving
  useEffect(() => () => { climb.leave() }, [])
  const [phase, setPhase] = useState<'ready' | 'saving' | 'done'>('ready')
  const [result, setResult] = useState<string[]>([])

  // Set at once, unlike state, so a click and a touch in the same frame cannot both pay out.
  const locked = useRef(false)
  const lavaY = useRef(BOTTOM_LAVA_Y)
  const lavaPool = useRef<Group>(null)
  const lastLavaBurn = useRef(0)
  /** The lava waits until the player has set off */
  const climbing = useRef(false)
  const pads = useRef<Array<Group | null>>([])
  /** What each condemned plate was doing last frame */
  const groaning = useRef<Record<number, 'giving' | 'gone' | undefined>>({})
  const crumbling = useMemo(() => new Crumbling(difficulty), [difficulty])
  useEffect(() => () => crumbling.reset(), [crumbling])

  // One lava pool per course: still on Easy, rising on Hard and faster on Impossible.
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)

    const feet = playerPosition.current, [first] = course.solids
    if (phase === 'ready' && !locked.current && (feet.y > 1 || Math.max(Math.abs(feet.x) - first.hx, Math.abs(feet.z) - first.hz) > 0.35)) climb.begin()
    // Whatever sent them back to the bottom, the melt goes back as well
    if (climbing.current && !climb.get().running && phase === 'ready') { lavaY.current = BOTTOM_LAVA_Y; crumbling.reset() }
    climbing.current = climb.get().running
    if (climbing.current && phase !== 'done') {
      lavaY.current = Math.min(course.summitHeight - 1.5, lavaY.current + lavaRise(difficulty, climb.get().on) * dt)
    }
    crumbling.update(dt, playerPosition.current)
    for (const { index, hold, time } of crumbling.pads) {
      const pad = pads.current[index]
      if (!pad) continue
      const [x, y, z] = course.platforms[index].pos
      const doing = time <= 0 ? undefined : time < hold ? 'giving' : 'gone'
      if (doing !== groaning.current[index]) {
        groaning.current[index] = doing
        if (doing === 'giving') { from({ x, y, z }, () => playCreakSound(0.9)); buzz('both', FEEL.haptics.slide, 180) }
        if (doing === 'gone') {
          from({ x, y: y - 2, z }, () => { playSlamSound(0.6); playChainSound(0.7) })
          if (Math.hypot(playerPosition.current.x - x, playerPosition.current.y - y, playerPosition.current.z - z) < 2) { buzz('both', FEEL.haptics.locker, 120); jolt(0.25) }
        }
      }
      const shake = time > 0 && time < hold ? 0.012 + 0.03 * time / hold : 0
      const fallen = Math.max(0, time - hold)
      pad.position.set(x + Math.sin(time * 71) * shake, y - fallen * fallen * 9, z + Math.cos(time * 83) * shake)
      pad.visible = fallen < 1
    }
    if (lavaPool.current) lavaPool.current.position.y = lavaY.current
    MACHINES.challenge[0].y = lavaY.current
    const t = state.clock.elapsedTime
    lavaTexture.offset.set(t * 0.012 + Math.sin(t * 0.35) * 0.02, t * 0.02)

    if (playerPosition.current.y <= lavaY.current - LAVA_BURN_DEPTH) {
      const now = state.clock.elapsedTime
      if (now - lastLavaBurn.current > 1.0) {
        lastLavaBurn.current = now
        onLavaBurn()
        lavaY.current = BOTTOM_LAVA_Y
        climbing.current = false
        crumbling.reset()
      }
    }
  })

  const exitTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(exitTimer.current), [])

  const pressButton = async () => {
    // The reward is for climbing: no clicking the button through the floor from below.
    if (locked.current || playerPosition.current.y < course.summitHeight) return
    locked.current = true
    climb.press()
    setPhase('saving')
    uiClick()
    try {
      const { dna, unlocked } = await onComplete(difficulty)
      const { times } = climb, streak = climb.win()
      const lines = [
        dna ? `+${dna} DNA${times > 1 ? `, ${timesText(times)} FOR THE CURSES` : ''}` : `ALREADY PAID TODAY. BACK IN ${getTimeUntilNextPacific12PM()}`,
        streak >= GOLDEN ? `${streak} IN A ROW. YOU ARE GOLDEN. GO AND SHOW SOMEBODY` : `${streak} IN A ROW. ${GOLDEN} AND YOU GLOW`,
        ...(unlocked ? ['THE DEMON HORNS ARE YOURS. FIND THEM UNDER COSMETICS', 'YOUR SUIT GLOWS NOW. SET HOW MUCH UNDER COLOR'] : []),
      ]
      // Page pop-ups are invisible inside a headset, so the sign above the button says it too.
      setResult(lines)
      setPhase('done')
      toast.success(`${CHALLENGE_REWARDS[difficulty].label}: you made it up`, { description: lines.join(' · '), duration: 6000 })
      exitTimer.current = setTimeout(onExitToShip, 3000)
    } catch {
      climb.jammed()
      const message = 'The button jammed and your DNA was not saved. Press it again.'
      toast.error(message)
      setResult([message.toUpperCase()])
      setPhase('ready')
      setTimeout(() => { locked.current = false }, 1000)
    }
  }

  // Fingertips, palms and feet press the button as well as the mouse.
  const button = useRef<Group>(null)
  const probe = useMemo(() => new Vector3(), [])
  useFrame(({ gl }) => {
    if (locked.current || !button.current) return
    const onButton = (reach: number) => {
      button.current!.worldToLocal(probe)
      return Math.hypot(probe.x, probe.z) < 0.5 && Math.abs(probe.y) < reach
    }
    const feet = playerPosition.current
    if (feet.y > course.summitHeight + 1.1 && Math.hypot(feet.x, feet.z) < 0.7) { void pressButton(); return }
    if (!gl.xr.isPresenting) return
    for (let hand = 0; hand < controllers.length; hand++) {
      if (!controllers[hand].visible) continue
      const finger = fingerVisuals.current[hand]?.[1]
      finger?.updateWorldMatrix(true, false)
      const touching = (finger && (finger.localToWorld(probe.set(0, 0, -0.11)), onButton(0.14))) || (controllers[hand].getWorldPosition(probe), onButton(0.16))
      if (touching) { void pressButton(); return }
    }
  })

  const pressRef = useRef(pressButton)
  useEffect(() => { pressRef.current = pressButton })
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== 'f' || event.repeat) return
      if (event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return
      if (Math.hypot(playerPosition.current.x, playerPosition.current.z) < 3.2) void pressRef.current()
    }
    window.addEventListener('keydown', press)
    return () => window.removeEventListener('keydown', press)
  }, [playerPosition])
  const buttonColor = phase === 'done' ? '#d9d0b8' : '#c23f24'

  return (
    <group name={`challenge-course-${difficulty}`}>
      {/* The shaft: only its inside is ever seen */}
      <mesh position={[0, course.summitHeight / 2, 0]} receiveShadow>
        <cylinderGeometry args={[8.5, 8.5, course.summitHeight + 8, 24, 1, true]} />
        <meshStandardMaterial ref={ruined(RUINS.lifts)} map={wall} color="#fff3da" roughness={0.82} metalness={0.25} side={BackSide} />
      </mesh>
      {/* The machine room floor, with the wheel the cables ran over */}
      <mesh position={[0, course.summitHeight + 4, 0]} rotation={[Math.PI / 2, 0, 0]}><circleGeometry args={[8.5, 24]} /><meshStandardMaterial ref={ruined(RUINS.lifts)} map={platformTexture} color="#4d4636" roughness={0.9} metalness={0.3} /></mesh>
      <group position={[-3.4, course.summitHeight + 3.5, -5.2]} rotation={[0, 0.55, 0]}>
        <mesh><torusGeometry args={[0.95, 0.11, 8, 28]} /><meshStandardMaterial color="#2a251c" roughness={0.6} metalness={0.6} /></mesh>
        {[0, 1.05, 2.1].map(turn => <mesh key={turn} rotation={[0, 0, turn]}><boxGeometry args={[1.8, 0.1, 0.06]} /><meshStandardMaterial color="#4a3b26" roughness={0.8} metalness={0.4} /></mesh>)}
      </group>
      <ShaftFittings height={course.summitHeight} dark={dark} />
      {on.includes('fast') && phase === 'ready' && <ShaftMonster feet={playerPosition} ceiling={course.summitHeight} onCaught={onCaught} />}
      {/* Nobody knows how he got up there */}
      <OnWall y={course.summitHeight * 0.62} way={0.4} out={0.5}><mesh position={[0, -0.04, 0]}><boxGeometry args={[1.5, 0.08, 1]} /><meshStandardMaterial color="#4a3b26" roughness={0.8} metalness={0.4} /></mesh><SmokeBreak at={[0, 0, -0.32]} yaw={0} /></OnWall>
      {!dark && <Embers height={course.summitHeight} lava={lavaY} />}
      {WRITING[difficulty].map(([y, way, words]) => <OnWall key={words} y={y} way={way}><Text font={FONTS.marker} fontSize={0.52} color="#e6dcc0" fillOpacity={dark ? 0.05 : 0.86} rotation={[0, 0, 0.05]} anchorX="center" anchorY="middle" textAlign="center" lineHeight={0.95}>{words}</Text></OnWall>)}

      {course.platforms.map((p, idx) => (
        <group key={idx} ref={node => { pads.current[idx] = node }} position={p.pos} rotation={p.rot || [0, 0, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={p.size} />
            <meshStandardMaterial map={platformTexture} color={p.crumbles ? '#c08a6a' : '#cfc4a8'} roughness={0.55} metalness={0.55} />
          </mesh>
          {/* A painted edge that catches the eye from below. Yellow holds, red falls. */}
          <mesh position={[0, p.size[1] / 2 - 0.035, 0]}>
            <boxGeometry args={[p.size[0] + 0.02, 0.06, p.size[2] + 0.02]} />
            {dark ? <meshStandardMaterial color={p.crumbles ? '#c23f24' : '#c9a227'} roughness={0.7} /> : <meshBasicMaterial color={p.crumbles ? '#c23f24' : '#c9a227'} />}
          </mesh>
          <mesh position={[0, p.size[1] / 2 + 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[p.size[0], p.size[2]]} />
            <meshStandardMaterial map={p.crumbles ? condemned : sound} transparent depthWrite={false} roughness={0.8} polygonOffset polygonOffsetFactor={-2} />
          </mesh>
          {/* Sawn-off girders it is hung from */}
          {!p.crumbles && idx > 0 && idx < course.platforms.length - 1 && <mesh position={[0, -p.size[1] / 2 - 0.07, 0]}><boxGeometry args={[p.size[0] * 0.8, 0.14, 0.16]} /><meshStandardMaterial color="#3d3427" roughness={0.9} metalness={0.3} /></mesh>}
        </group>
      ))}

      <group ref={lavaPool} position={[0, BOTTOM_LAVA_Y, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          {/* Rings, not a fan: players spawn right above the centre, where a fan's shared corner smears the picture. */}
          <ringGeometry args={[0.001, 8.5, 48, 8]} />
          {/* With the lamps out it has a crust on, and only just shows where it is */}
          <meshBasicMaterial map={lavaTexture} color={dark ? '#2b1410' : '#ffffff'} toneMapped={false} />
        </mesh>
        <pointLight position={[0, 0.6, 0]} color="#ff4a00" intensity={dark ? 0 : 25} distance={15} />
      </group>

      {/* Summit Platform Completion Button */}
      <group position={[0, course.summitHeight + 0.25, 0]}>
        
        <Billboard position={[0, 2, 0]}>
          <Text fontSize={0.24} font={FONTS.stencil} color={phase === 'done' ? '#d9d0b8' : '#c9a227'} anchorX="center" anchorY="middle">
            {phase === 'done' ? 'YOU MADE IT' : 'TOP OF THE SHAFT'}
          </Text>
          {(result.length ? result : [phase === 'saving' ? 'COUNTING IT OUT...' : 'HIT THE BUTTON. HAND, CLICK OR F']).map((line, i) => (
            <Text key={line} position={[0, -0.26 - i * 0.2, 0]} fontSize={0.13} color={i ? '#c9a227' : '#d9d0b8'} anchorX="center" anchorY="middle">
              {line}
            </Text>
          ))}
        </Billboard>

        {/* Button Pedestal */}
        <mesh position={[0, 0.45, 0]} castShadow>
          <cylinderGeometry args={[0.6, 0.75, 0.9, 16]} />
          <meshStandardMaterial
            map={platformTexture}
            metalness={0.85}
            roughness={0.3}
          />
        </mesh>

        {/* Painted ring round the button */}
        <mesh position={[0, 0.92, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.5, 0.58, 24]} />
          <meshStandardMaterial color="#c9a227" roughness={0.6} />
        </mesh>

        {/* Physical 3D Completion Button */}
        <group ref={button} position={[0, 0.95, 0]} onPointerDown={e => { e.stopPropagation(); void pressButton() }}>
          <mesh castShadow position={[0, phase === 'ready' ? 0 : -0.06, 0]}>
            <cylinderGeometry args={[0.42, 0.42, 0.16, 20]} />
            <meshStandardMaterial
              color={buttonColor}
              emissive={buttonColor}
              emissiveIntensity={dark ? 0.12 : 0.7}
              roughness={0.35}
            />
          </mesh>
          <Text
            position={[0, phase === 'ready' ? 0.09 : 0.03, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            font={FONTS.stencil}
            fontSize={0.19}
            color="#f1ead8"
            anchorX="center"
            anchorY="middle"
          >
            {phase === 'done' ? 'PAID' : 'PUSH'}
          </Text>
        </group>
      </group>
    </group>
  )
}

/** Something fixed to the shaft wall, facing in */
function OnWall({ y, way, out = 0.16, children }: { y: number; way: number; out?: number; children: React.ReactNode }) {
  const angle = way * Math.PI * 2
  return <group position={[Math.cos(angle) * (8.43 - out), y, Math.sin(angle) * (8.43 - out)]} rotation={[0, -angle - Math.PI / 2, 0]}>{children}</group>
}

/** Guide rails, snapped cables, caged lamps and painted heights. All of it hugs the wall, so nothing gets in the way of a jump. */
function ShaftFittings({ height, dark }: { height: number; /** Every lamp is as good as dead */ dark: boolean }) {
  const lamps = useMemo(() => Array.from({ length: Math.ceil(height / 4.6) }, (_, i) => ({ y: 1.6 + i * 4.6 + (i * 37 % 11) * 0.09, way: (i * 0.31 + 0.12) % 1, dead: i % 5 === 3 })), [height])
  const marks = useMemo(() => Array.from({ length: Math.floor(height / 5) }, (_, i) => ({ y: (i + 1) * 5, way: (0.03 + i * 0.27) % 1 })), [height])
  const spill = useMemo(() => spillSheet(), [])
  useEffect(() => () => spill.dispose(), [spill])
  const bulbs = useRef<Array<Group | null>>([])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    // One lamp in four has a bad connection, each with its own rhythm
    bulbs.current.forEach((bulb, i) => { if (bulb && i % 4 === 1) bulb.visible = Math.sin(t * 1.7 + i * 2.1) + Math.sin(t * 23 + i) * 0.4 > -0.75 })
  })
  return <group>
    {[0.125, 0.375, 0.625, 0.875].map(way => <OnWall key={way} y={height / 2} way={way} out={0.06}>
      <mesh><boxGeometry args={[0.26, height + 8, 0.05]} /><meshStandardMaterial color="#2c2a24" roughness={0.6} metalness={0.6} /></mesh>
      <mesh position={[0, 0, 0.05]}><boxGeometry args={[0.07, height + 8, 0.09]} /><meshStandardMaterial color="#6a6555" roughness={0.4} metalness={0.7} /></mesh>
    </OnWall>)}
    {/* Two of the lift's cables still hang; the other two snapped at different heights */}
    {([[0.39, 1], [0.402, 0.42], [0.86, 0.71], [0.872, 1]] as const).map(([way, left]) => <OnWall key={way} y={height + 4 - (height + 8) * left / 2} way={way} out={0.17}><mesh rotation={[0, 0, (1 - left) * 0.012]}><cylinderGeometry args={[0.022, 0.022, (height + 8) * left, 6]} /><meshStandardMaterial color="#14130f" roughness={0.5} metalness={0.5} /></mesh></OnWall>)}
    {marks.map(({ y, way }) => <OnWall key={y} y={y} way={way}><Text font={FONTS.stencil} fontSize={0.74} color="#c9a227" fillOpacity={dark ? 0.05 : 0.72} anchorX="center" anchorY="middle">{`${y} M`}</Text></OnWall>)}
    {lamps.map(({ y, way, dead }, i) => <OnWall key={y} y={y} way={way} out={0.1}>
      <mesh><boxGeometry args={[0.3, 0.46, 0.08]} /><meshStandardMaterial color="#39362c" roughness={0.7} metalness={0.4} /></mesh>
      <mesh position={[0, 0, 0.07]}><capsuleGeometry args={[0.075, 0.18, 4, 10]} /><meshStandardMaterial color="#4a4334" roughness={0.4} /></mesh>
      {!dead && !dark && <group ref={node => { bulbs.current[i] = node }}><mesh position={[0, 0, 0.075]}><capsuleGeometry args={[0.08, 0.18, 4, 10]} /><meshBasicMaterial color="#ffc777" /></mesh><mesh position={[0, -0.2, 0.05]} raycast={() => {}}><planeGeometry args={[4.2, 4.6]} /><meshBasicMaterial map={spill} transparent depthWrite={false} blending={AdditiveBlending} fog={false} /></mesh></group>}
      {[-0.12, 0, 0.12].map(bar => <mesh key={bar} position={[0, bar, 0.12]}><boxGeometry args={[0.22, 0.016, 0.13]} /><meshStandardMaterial color="#1b1914" roughness={0.6} /></mesh>)}
    </OnWall>)}
  </group>
}

/** Sparks off the lava. They start hot, drift up the draught and burn out within a few metres. */
function Embers({ height, lava }: { height: number; lava: React.RefObject<number> }) {
  const count = 90
  const sparks = useMemo(() => Array.from({ length: count }, (_, i) => {
    const angle = i * 2.399, out = 0.8 + Math.sqrt((i * 0.618) % 1) * 7.1
    return { x: Math.cos(angle) * out, z: Math.sin(angle) * out, speed: 0.5 + (i * 0.37 % 1) * 1.3, reach: 4 + (i * 0.71 % 1) * Math.min(12, height * 0.5), phase: i * 1.7, size: 0.02 + (i * 0.53 % 1) * 0.034 }
  }), [height])
  const mesh = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])
  useFrame(({ clock }) => {
    if (!mesh.current) return
    const t = clock.elapsedTime
    sparks.forEach((p, i) => {
      const risen = (t * p.speed + p.phase * 3) % p.reach, left = 1 - risen / p.reach
      dummy.position.set(p.x + Math.sin(t * 0.9 + p.phase) * 0.4 * risen * 0.3, lava.current + risen, p.z + Math.cos(t * 0.7 + p.phase) * 0.4 * risen * 0.3)
      dummy.rotation.set(t * 3 + p.phase, t * 2, 0)
      dummy.scale.setScalar(p.size * left * (0.7 + 0.3 * Math.sin(t * 11 + p.phase)))
      dummy.updateMatrix()
      mesh.current!.setMatrixAt(i, dummy.matrix)
    })
    mesh.current.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh ref={mesh} args={[undefined, undefined, count]} frustumCulled={false} raycast={() => {}}>
    <boxGeometry args={[1, 1, 1]} />
    <meshBasicMaterial color="#ff7a2e" toneMapped={false} />
  </instancedMesh>
}
