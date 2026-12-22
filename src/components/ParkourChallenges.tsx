import { useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture, Text, Billboard } from '@react-three/drei'
import {
  CanvasTexture,
  Color,
  DoubleSide,
  Group,
  InstancedMesh,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  RepeatWrapping,
  Vector3,
} from 'three'
import platformTextureUrl from '@/assets/platform-metal-plate.jpg'
import { uiClick } from '@/lib/uiAudio'
import {
  type ChallengeDifficulty,
  CHALLENGE_REWARDS,
  claimChallengeReward,
} from '@/lib/dailyReset'
import {
  getChallengePlatforms,
  BOTTOM_LAVA_Y,
  TOWER_RADIUS,
} from '@/lib/challengeWorld'
import { toast } from 'sonner'

interface ParkourChallengesProps {
  difficulty: ChallengeDifficulty
  playerPosition: React.MutableRefObject<Vector3>
  onComplete: (difficulty: ChallengeDifficulty, awardedDna: number, cosmeticUnlocked: boolean) => void
  onExitToShip: () => void
}

interface PlatformDef {
  pos: [number, number, number]
  size: [number, number, number]
  rot?: [number, number, number]
}

export function ParkourChallenges({
  difficulty,
  playerPosition,
  onComplete,
  onExitToShip,
}: ParkourChallengesProps) {
  // Course layout with floating spawn platform surrounded by open air pit
  const course = useMemo(() => {
    return getChallengePlatforms(difficulty)
  }, [difficulty])

  // Load brushed steel metallic panel texture with corner bolts from uploaded user asset
  const platformSource = useTexture(platformTextureUrl)

  const platformTexture = useMemo(() => {
    const tex = platformSource.clone()
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
    tex.repeat.set(1, 1)
    tex.needsUpdate = true
    return tex
  }, [platformSource])

  // Procedural futuristic white grid texture for challenge tower walls
  const whiteGridTexture = useMemo(() => {
    if (typeof document === 'undefined') return null
    const canvas = document.createElement('canvas')
    canvas.width = 512
    canvas.height = 512
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    // Deep space dark background
    ctx.fillStyle = '#060912'
    ctx.fillRect(0, 0, 512, 512)

    // Glowing white grid lines
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'
    ctx.lineWidth = 3
    ctx.shadowColor = '#ffffff'
    ctx.shadowBlur = 6

    const step = 64
    for (let x = 0; x <= 512; x += step) {
      ctx.beginPath()
      ctx.moveTo(x, 0)
      ctx.lineTo(x, 512)
      ctx.stroke()
    }
    for (let y = 0; y <= 512; y += step) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(512, y)
      ctx.stroke()
    }

    // Glowing intersection nodes
    ctx.fillStyle = '#ffffff'
    for (let x = 0; x <= 512; x += step) {
      for (let y = 0; y <= 512; y += step) {
        ctx.beginPath()
        ctx.arc(x, y, 2.5, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    const tex = new CanvasTexture(canvas)
    tex.wrapS = RepeatWrapping
    tex.wrapT = RepeatWrapping
    tex.repeat.set(12, Math.max(6, Math.round(course.summitHeight / 3.2)))
    tex.needsUpdate = true
    return tex
  }, [course.summitHeight])

  const lavaY = useRef(BOTTOM_LAVA_Y)
  const [lavaDisplayY, setLavaDisplayY] = useState(BOTTOM_LAVA_Y)
  const [buttonPressed, setButtonPressed] = useState(false)
  const lastLavaBurn = useRef(0)

  // Lava mechanics across all challenges (hazard bottom pit on Easy/Hard + rising lava on Impossible)
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05)

    if (difficulty === 'impossible') {
      // Lava rises at a calibrated, beatable speed (0.26 m/s)
      lavaY.current = Math.min(course.summitHeight - 1.5, lavaY.current + 0.26 * dt)
      setLavaDisplayY(lavaY.current)
    }

    // Check player contact with either rising lava or bottom lava pit
    const dangerY = difficulty === 'impossible' ? Math.max(lavaY.current, BOTTOM_LAVA_Y) : BOTTOM_LAVA_Y
    const playerY = playerPosition.current.y
    if (playerY <= dangerY + 0.42) {
      const now = state.clock.elapsedTime
      if (now - lastLavaBurn.current > 1.0) {
        lastLavaBurn.current = now
        uiClick()
        toast.error('🔥 LAVA HAZARD! Fell into the lava pit — reset to spawn platform!', {
          duration: 3500,
        })
        // Reset player safely onto floating spawn platform
        playerPosition.current.set(0, 0.45, 0)
        // Reset rising lava to bottom on Impossible
        lavaY.current = BOTTOM_LAVA_Y
        setLavaDisplayY(BOTTOM_LAVA_Y)
      }
    }
  })

  const handleSummitButton = () => {
    if (buttonPressed) return
    setButtonPressed(true)
    uiClick()

    const { dnaAwarded, cosmeticUnlocked } = claimChallengeReward(difficulty)
    onComplete(difficulty, dnaAwarded, cosmeticUnlocked)

    setTimeout(() => {
      onExitToShip()
    }, 400)
  }

  return (
    <group name={`challenge-course-${difficulty}`}>
      {/* Surrounding White Grid Tower Enclosure */}
      <mesh position={[0, course.summitHeight / 2, 0]}>
        <cylinderGeometry args={[8.5, 8.5, course.summitHeight + 8, 24, 1, true]} />
        <meshStandardMaterial
          map={whiteGridTexture ?? undefined}
          color="#ffffff"
          roughness={0.2}
          metalness={0.7}
          side={DoubleSide}
        />
      </mesh>

      {/* Floating Purple Particles throughout the challenge tower */}
      <FloatingPurpleParticles height={course.summitHeight} radius={7.8} />

      {/* Course Accent Cyan Vertical Guide Lights */}
      {[0, 1, 2, 3].map(i => {
        const a = (i * Math.PI) / 2
        return (
          <mesh
            key={i}
            position={[Math.cos(a) * 8.4, course.summitHeight / 2, Math.sin(a) * 8.4]}
          >
            <cylinderGeometry args={[0.04, 0.04, course.summitHeight + 8, 8]} />
            <meshBasicMaterial color="#05cdff" />
          </mesh>
        )
      })}

      {/* All Parkour Platforms Textured with User's Brushed Steel Metal Plate */}
      {course.platforms.map((p, idx) => (
        <group key={idx} position={p.pos} rotation={p.rot || [0, 0, 0]}>
          <mesh castShadow receiveShadow>
            <boxGeometry args={p.size} />
            <meshStandardMaterial
              map={platformTexture}
              roughness={0.24}
              metalness={0.92}
            />
          </mesh>
          {/* Subtle neon edge bevel accent */}
          <mesh position={[0, p.size[1] / 2 + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[p.size[0] * 0.99, p.size[2] * 0.99]} />
            <meshBasicMaterial color="#a855f7" wireframe transparent opacity={0.35} />
          </mesh>
        </group>
      ))}

      {/* Permanent Bottom Lava Hazard Pool across ALL challenges */}
      <group position={[0, BOTTOM_LAVA_Y, 0]}>
        {/* Molten Base Lava Disk */}
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <circleGeometry args={[8.4, 32]} />
          <meshStandardMaterial
            color="#ff2200"
            emissive="#ff3300"
            emissiveIntensity={2.2}
            roughness={0.15}
          />
        </mesh>
        {/* Bubbling Lava Crust Rings */}
        <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.5, 8.3, 24]} />
          <meshBasicMaterial color="#ff9900" />
        </mesh>
        <pointLight color="#ff3300" intensity={20} distance={15} />
      </group>

      {/* Rising Lava Surface for Impossible Difficulty */}
      {difficulty === 'impossible' && lavaDisplayY > BOTTOM_LAVA_Y + 0.2 && (
        <group position={[0, lavaDisplayY, 0]}>
          {/* Core Molten Lava Plane */}
          <mesh rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[8.4, 32]} />
            <meshStandardMaterial
              color="#ff2200"
              emissive="#ff4400"
              emissiveIntensity={2.5}
              roughness={0.1}
            />
          </mesh>
          {/* Bubbling Lava Crust */}
          <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.5, 8.3, 24]} />
            <meshBasicMaterial color="#ffaa00" />
          </mesh>
          {/* Heat glow light */}
          <pointLight color="#ff4400" intensity={25} distance={14} />
        </group>
      )}

      {/* Summit Platform Completion Button */}
      <group position={[0, course.summitHeight + 0.25, 0]}>
        {/* Floating Summit Billboard Header */}
        <Billboard position={[0, 2.4, 0]}>
          <Text
            fontSize={0.28}
            color="#05cdff"
            anchorX="center"
            anchorY="middle"
          >
            {`SUMMIT // ${CHALLENGE_REWARDS[difficulty].label.toUpperCase()}`}
          </Text>
          <Text
            position={[0, -0.32, 0]}
            fontSize={0.16}
            color="#c5ffd3"
            anchorX="center"
            anchorY="middle"
          >
            PRESS COMPLETION BUTTON TO CLAIM REWARD & RETURN
          </Text>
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

        {/* Glowing Halo Ring */}
        <mesh position={[0, 0.92, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.5, 0.58, 24]} />
          <meshBasicMaterial color="#05cdff" />
        </mesh>

        {/* Physical 3D Completion Button */}
        <group
          position={[0, 0.95, 0]}
          onClick={e => {
            e.stopPropagation()
            handleSummitButton()
          }}
          onPointerDown={e => {
            e.stopPropagation()
            handleSummitButton()
          }}
        >
          <mesh castShadow position={[0, buttonPressed ? -0.06 : 0, 0]}>
            <cylinderGeometry args={[0.42, 0.42, 0.16, 20]} />
            <meshStandardMaterial
              color="#05cdff"
              emissive="#05cdff"
              emissiveIntensity={1.2}
              roughness={0.2}
            />
          </mesh>
          <Text
            position={[0, buttonPressed ? 0.03 : 0.09, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            fontSize={0.09}
            color="#050505"
            anchorX="center"
            anchorY="middle"
          >
            COMPLETE
          </Text>
        </group>
      </group>
    </group>
  )
}

function FloatingPurpleParticles({ height, radius = 8 }: { height: number; radius?: number }) {
  const count = 120
  const particles = useMemo(() => {
    return Array.from({ length: count }, () => {
      const angle = Math.random() * Math.PI * 2
      const dist = 1.0 + Math.random() * (radius - 1.2)
      return {
        baseX: Math.cos(angle) * dist,
        y: Math.random() * (height + 4),
        baseZ: Math.sin(angle) * dist,
        speed: 0.25 + Math.random() * 0.45,
        driftSpeed: 0.5 + Math.random() * 1.2,
        driftPhase: Math.random() * Math.PI * 2,
        scale: 0.06 + Math.random() * 0.09,
      }
    })
  }, [height, radius])

  const instRef = useRef<InstancedMesh>(null)
  const dummy = useMemo(() => new Object3D(), [])

  useFrame(state => {
    if (!instRef.current) return
    const t = state.clock.elapsedTime
    particles.forEach((p, i) => {
      const curY = (p.y + t * p.speed) % (height + 5)
      const curX = p.baseX + Math.sin(t * p.driftSpeed + p.driftPhase) * 0.45
      const curZ = p.baseZ + Math.cos(t * p.driftSpeed + p.driftPhase) * 0.45
      dummy.position.set(curX, curY, curZ)
      const pulse = p.scale * (1 + Math.sin(t * 2.5 + p.driftPhase) * 0.3)
      dummy.scale.setScalar(pulse)
      dummy.updateMatrix()
      instRef.current?.setMatrixAt(i, dummy.matrix)
    })
    instRef.current.instanceMatrix.needsUpdate = true
  })

  return (
    <instancedMesh ref={instRef} args={[undefined, undefined, count]} frustumCulled={false}>
      <sphereGeometry args={[1, 8, 6]} />
      <meshBasicMaterial color="#c084fc" transparent opacity={0.78} toneMapped={false} />
    </instancedMesh>
  )
}
