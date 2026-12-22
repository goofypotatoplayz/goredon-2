import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Billboard, Text } from '@react-three/drei'
import { Euler, Group, Quaternion, Vector3 } from 'three'
import type { Mesh } from 'three'
import type { NetworkPlayer } from '@/lib/multiplayer'
import { FaceDrawing } from './RobotAvatar'
import type { Cosmetic } from './RobotAvatar'

interface RemoteVRPlayersProps {
  players: Map<string, NetworkPlayer>
  localId: string
  currentMap: string
  blocked: Set<string>
  muted: Set<string>
}

export function RemoteVRPlayers({
  players,
  localId,
  currentMap,
  blocked,
  muted,
}: RemoteVRPlayersProps) {
  const remoteList = useMemo(() => {
    const list: NetworkPlayer[] = []
    players.forEach((p, id) => {
      if (id !== localId && !blocked.has(id) && p.map === currentMap) {
        list.push(p)
      }
    })
    return list
  }, [players, localId, blocked, currentMap])

  return (
    <group name="remote-vr-players">
      {remoteList.map(player => (
        <SingleRemoteVRPlayer key={player.id} player={player} isMuted={muted.has(player.id)} />
      ))}
    </group>
  )
}

function SingleRemoteVRPlayer({
  player,
  isMuted,
}: {
  player: NetworkPlayer
  isMuted: boolean
}) {
  const headRef = useRef<Group>(null)
  const leftHandRef = useRef<Group>(null)
  const rightHandRef = useRef<Group>(null)
  const bodyRef = useRef<Group>(null)

  // Target vectors for smooth network interpolation
  const targetHeadPos = useMemo(() => new Vector3(), [])
  const targetHeadQuat = useMemo(() => new Quaternion(), [])
  const targetLeftHandPos = useMemo(() => new Vector3(), [])
  const targetLeftHandQuat = useMemo(() => new Quaternion(), [])
  const targetRightHandPos = useMemo(() => new Vector3(), [])
  const targetRightHandQuat = useMemo(() => new Quaternion(), [])

  useFrame((_, delta) => {
    const lerpFactor = Math.min(1, delta * 24)

    // Update target transforms from network packet
    targetHeadPos.set(...player.head.position)
    targetHeadQuat.set(...player.head.rotation)

    targetLeftHandPos.set(...player.leftHand.position)
    targetLeftHandQuat.set(...player.leftHand.rotation)

    targetRightHandPos.set(...player.rightHand.position)
    targetRightHandQuat.set(...player.rightHand.rotation)

    // Interpolate head position & orientation
    if (headRef.current) {
      headRef.current.position.lerp(targetHeadPos, lerpFactor)
      headRef.current.quaternion.slerp(targetHeadQuat, lerpFactor)

      // Torso follows head position and yaw smoothly
      if (bodyRef.current) {
        bodyRef.current.position.set(
          headRef.current.position.x,
          headRef.current.position.y - 0.72,
          headRef.current.position.z
        )
        // Extract yaw from head quaternion
        const headEuler = new Euler().setFromQuaternion(headRef.current.quaternion, 'YXZ')
        bodyRef.current.quaternion.slerp(
          new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), headEuler.y),
          lerpFactor * 0.5
        )
      }
    }

    // Interpolate hands
    if (leftHandRef.current) {
      leftHandRef.current.position.lerp(targetLeftHandPos, lerpFactor)
      leftHandRef.current.quaternion.slerp(targetLeftHandQuat, lerpFactor)
      leftHandRef.current.visible = player.leftHand.visible !== false
    }

    if (rightHandRef.current) {
      rightHandRef.current.position.lerp(targetRightHandPos, lerpFactor)
      rightHandRef.current.quaternion.slerp(targetRightHandQuat, lerpFactor)
      rightHandRef.current.visible = player.rightHand.visible !== false
    }
  })

  const glow = (player.neonGlow ?? 0) * 2.2

  return (
    <group>
      {/* VR Headset Tracked Head & 3D Nametag */}
      <group ref={headRef} position={player.head.position} quaternion={player.head.rotation}>
        {/* Floating 3D Username Nametag Billboard */}
        <Billboard position={[0, 0.62, 0]}>
          {/* Nametag Background Pill */}
          <mesh position={[0, 0, -0.01]}>
            <planeGeometry args={[Math.max(1.1, player.username.length * 0.08 + 0.3), 0.22]} />
            <meshBasicMaterial color="#0a1518" transparent opacity={0.85} depthWrite={false} />
          </mesh>
          <Text
            position={[0, 0, 0.01]}
            fontSize={0.11}
            color={isMuted ? '#ff7788' : '#c5ffd3'}
            anchorX="center"
            anchorY="middle"
          >
            {isMuted ? `[MUTED] ${player.username}` : player.username}
          </Text>
        </Billboard>

        {/* Head Mesh */}
        <mesh castShadow>
          <sphereGeometry args={[0.34, 24, 20]} />
          <meshStandardMaterial
            color={player.color}
            metalness={0.2}
            roughness={0.48}
            emissive={player.color}
            emissiveIntensity={glow}
          />
        </mesh>

        {/* Animated Face Drawing with blinking and speech tracking */}
        <FaceDrawing speaking={isMuted ? 0 : player.speaking} radius={0.344} />

        {/* Remote Player's Equipped Cosmetic */}
        <group position={[0, 0.32, 0]}>
          <RemoteCosmetic item={player.cosmetic} />
        </group>
      </group>

      {/* Procedural Torso following Head */}
      <group ref={bodyRef}>
        <mesh position={[0, 0.22, 0]} castShadow>
          <capsuleGeometry args={[0.26, 0.44, 8, 16]} />
          <meshStandardMaterial
            color={player.color}
            metalness={0.35}
            roughness={0.5}
            emissive={player.color}
            emissiveIntensity={glow}
          />
        </mesh>
        <mesh position={[0, 0.28, 0.2]} scale={[1, 1, 0.35]}>
          <sphereGeometry args={[0.22, 16, 12]} />
          <meshStandardMaterial
            color={player.color}
            metalness={0.4}
            emissive={player.color}
            emissiveIntensity={glow}
          />
        </mesh>
      </group>

      {/* VR Left Hand / Controller */}
      <group ref={leftHandRef} position={player.leftHand.position} quaternion={player.leftHand.rotation}>
        <mesh castShadow scale={[0.8, 1.2, 0.5]}>
          <boxGeometry args={[0.12, 0.14, 0.09]} />
          <meshStandardMaterial
            color={player.color}
            roughness={0.3}
            emissive={player.color}
            emissiveIntensity={glow}
          />
        </mesh>
        {/* Thumb & Fingers */}
        <mesh position={[0, 0.03, 0.05]} rotation={[0.4, 0, 0]}>
          <capsuleGeometry args={[0.018, 0.05, 4, 8]} />
          <meshStandardMaterial color={player.color} emissive={player.color} emissiveIntensity={glow} />
        </mesh>
        {[-0.03, 0, 0.03].map((fx, i) => (
          <mesh key={i} position={[fx, -0.07, 0.02]} rotation={[-0.3, 0, 0]}>
            <capsuleGeometry args={[0.017, 0.05, 4, 8]} />
            <meshStandardMaterial color={player.color} emissive={player.color} emissiveIntensity={glow} />
          </mesh>
        ))}
      </group>

      {/* VR Right Hand / Controller */}
      <group ref={rightHandRef} position={player.rightHand.position} quaternion={player.rightHand.rotation}>
        <mesh castShadow scale={[0.8, 1.2, 0.5]}>
          <boxGeometry args={[0.12, 0.14, 0.09]} />
          <meshStandardMaterial
            color={player.color}
            roughness={0.3}
            emissive={player.color}
            emissiveIntensity={glow}
          />
        </mesh>
        {/* Thumb & Fingers */}
        <mesh position={[0, 0.03, 0.05]} rotation={[0.4, 0, 0]}>
          <capsuleGeometry args={[0.018, 0.05, 4, 8]} />
          <meshStandardMaterial color={player.color} emissive={player.color} emissiveIntensity={glow} />
        </mesh>
        {[-0.03, 0, 0.03].map((fx, i) => (
          <mesh key={i} position={[fx, -0.07, 0.02]} rotation={[-0.3, 0, 0]}>
            <capsuleGeometry args={[0.017, 0.05, 4, 8]} />
            <meshStandardMaterial color={player.color} emissive={player.color} emissiveIntensity={glow} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function RemoteCosmetic({ item }: { item: Cosmetic }) {
  if (!item || item === 'none' || item === 'plushie') return null

  if (item === 'cap') {
    return (
      <group scale={0.75}>
        <mesh position={[0, 0.06, 0]} scale={[1, 0.6, 1]}>
          <sphereGeometry args={[0.32, 24, 16, 0, Math.PI * 2, 0, Math.PI / 2]} />
          <meshStandardMaterial color="#376c83" roughness={0.74} />
        </mesh>
        <mesh position={[0, 0.03, 0]}>
          <cylinderGeometry args={[0.32, 0.32, 0.05, 24]} />
          <meshStandardMaterial color="#263d50" roughness={0.8} />
        </mesh>
      </group>
    )
  }

  if (item === 'crown') {
    return (
      <group scale={0.75}>
        <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.26, 0.045, 8, 32]} />
          <meshStandardMaterial color="#d6aa55" metalness={0.85} roughness={0.25} />
        </mesh>
        {Array.from({ length: 5 }).map((_, i) => (
          <mesh
            key={i}
            position={[
              Math.sin((i * Math.PI * 2) / 5) * 0.24,
              0.16,
              Math.cos((i * Math.PI * 2) / 5) * 0.24,
            ]}
          >
            <coneGeometry args={[0.06, 0.22, 4]} />
            <meshStandardMaterial color="#f1d08b" metalness={0.78} roughness={0.22} />
          </mesh>
        ))}
      </group>
    )
  }

  if (item === 'antenna') {
    return (
      <group scale={0.75}>
        <mesh position={[0, 0.2, 0]}>
          <cylinderGeometry args={[0.015, 0.02, 0.32, 8]} />
          <meshStandardMaterial color="#8a9998" metalness={0.8} />
        </mesh>
        <mesh position={[0, 0.38, 0]}>
          <sphereGeometry args={[0.06, 12, 10]} />
          <meshStandardMaterial color="#a8efe2" emissive="#2b726c" emissiveIntensity={1.2} />
        </mesh>
      </group>
    )
  }

  return (
    <group scale={0.75}>
      <mesh position={[0, 0.24, 0]}>
        <coneGeometry args={[0.22, 0.44, 20]} />
        <meshStandardMaterial color="#e77e75" roughness={0.7} />
      </mesh>
    </group>
  )
}
