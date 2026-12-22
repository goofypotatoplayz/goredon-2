import { useMemo, useState } from 'react'
import type { RefObject } from 'react'
import { Vector3 } from 'three'
import { useBelt } from '@/hooks/useBeltItems'
import { parkHeight, houses } from '@/lib/parkWorld'
import { playEatAppleSound } from '@/lib/parkAudioEffects'
import { toast } from 'sonner'

interface ParkItemsProps {
  player: RefObject<Vector3>
  active: boolean
  onHeal: (amount: number) => void
}

interface GroundItem {
  id: string
  type: 'rock' | 'twig'
  x: number
  z: number
  y: number
  rot: number
}

interface CabinApple {
  id: string
  houseIdx: number
  x: number
  y: number
  z: number
}

export function ParkItems({ player, active, onHeal }: ParkItemsProps) {
  const belt = useBelt()

  // 14 grabbable rocks scattered across park paths and scenic clearings
  const initialRocks = useMemo<GroundItem[]>(() => {
    const coords = [
      { x: -2, z: 3 },
      { x: 3, z: 5 },
      { x: -5, z: -10 },
      { x: 7, z: -14 },
      { x: 12, z: -18 },
      { x: -16, z: 10 },
      { x: 18, z: 2 },
      { x: -22, z: -6 },
      { x: 24, z: 12 },
      { x: -12, z: -25 },
      { x: 5, z: 24 },
      { x: -28, z: 18 },
      { x: 30, z: -8 },
      { x: -8, z: 35 },
    ]
    return coords.map((c, i) => ({
      id: `rock-${i}`,
      type: 'rock' as const,
      x: c.x,
      z: c.z,
      y: parkHeight(c.x, c.z) + 0.08,
      rot: i * 0.7,
    }))
  }, [])

  // 14 grabbable twigs scattered under trees and along paths
  const initialTwigs = useMemo<GroundItem[]>(() => {
    const coords = [
      { x: 1, z: 4 },
      { x: -4, z: 2 },
      { x: 6, z: -8 },
      { x: -10, z: -14 },
      { x: 14, z: -12 },
      { x: -14, z: 6 },
      { x: 16, z: 8 },
      { x: -20, z: 12 },
      { x: 8, z: 16 },
      { x: -18, z: -18 },
      { x: 22, z: -15 },
      { x: -26, z: 24 },
      { x: 10, z: 28 },
      { x: -4, z: -32 },
    ]
    return coords.map((c, i) => ({
      id: `twig-${i}`,
      type: 'twig' as const,
      x: c.x,
      z: c.z,
      y: parkHeight(c.x, c.z) + 0.04,
      rot: i * 1.1,
    }))
  }, [])

  // Apples on dining tables inside all 8 cabins
  const initialApples = useMemo<CabinApple[]>(() => {
    return houses.flatMap((h, idx) => {
      const hw = h.w / 2
      const hd = h.d / 2
      const tableX = h.x - hw + 1.6
      const tableZ = h.z - hd + 1.6
      const tableY = 1.05 // Height on top of table
      return [
        { id: `apple-${idx}-1`, houseIdx: idx, x: tableX - 0.12, y: tableY, z: tableZ - 0.08 },
        { id: `apple-${idx}-2`, houseIdx: idx, x: tableX + 0.14, y: tableY, z: tableZ + 0.1 },
      ]
    })
  }, [])

  const [collectedItems, setCollectedItems] = useState<Set<string>>(() => new Set())

  const handleGrabGroundItem = (item: GroundItem) => {
    if (!active) return
    const pos = new Vector3(item.x, item.y, item.z)
    if (player.current.distanceTo(pos) > 3.2) {
      toast.info(`Walk closer to pick up ${item.type}`)
      return
    }
    const success = belt.addItem?.(item.type)
    if (success) {
      setCollectedItems(prev => new Set(prev).add(item.id))
    }
  }

  const handleInteractApple = (apple: CabinApple) => {
    if (!active) return
    const pos = new Vector3(apple.x, apple.y, apple.z)
    if (player.current.distanceTo(pos) > 3.2) {
      toast.info('Walk closer to interact with apple')
      return
    }

    // Play eating sound and heal +5 HP
    playEatAppleSound()
    onHeal(5)
    setCollectedItems(prev => new Set(prev).add(apple.id))
    toast.success('+5 HP · Ate fresh orchard apple')
  }

  return (
    <group name="park-interactive-items">
      {/* Grabbable Rocks */}
      {initialRocks.map(
        r =>
          !collectedItems.has(r.id) && (
            <group
              key={r.id}
              position={[r.x, r.y, r.z]}
              rotation={[0, r.rot, 0]}
              onClick={e => {
                e.stopPropagation()
                handleGrabGroundItem(r)
              }}
            >
              <mesh castShadow receiveShadow scale={[1.25, 0.45, 1]}>
                <sphereGeometry args={[0.11, 8, 6]} />
                <meshStandardMaterial color="#4e4d48" roughness={0.92} />
              </mesh>
              {/* Invisible interaction hit target */}
              <mesh visible={false}>
                <sphereGeometry args={[0.35, 6, 6]} />
                <meshBasicMaterial />
              </mesh>
            </group>
          )
      )}

      {/* Grabbable Twigs */}
      {initialTwigs.map(
        t =>
          !collectedItems.has(t.id) && (
            <group
              key={t.id}
              position={[t.x, t.y, t.z]}
              rotation={[0.1, t.rot, 0]}
              onClick={e => {
                e.stopPropagation()
                handleGrabGroundItem(t)
              }}
            >
              <mesh rotation={[0, 0, Math.PI / 2]} castShadow>
                <cylinderGeometry args={[0.02, 0.025, 0.45, 5]} />
                <meshStandardMaterial color="#51361e" roughness={0.9} />
              </mesh>
              {/* Little green leaf attached to twig */}
              <mesh position={[0.1, 0.03, 0.02]} rotation={[0, 0.4, 0.4]}>
                <coneGeometry args={[0.03, 0.07, 4]} />
                <meshStandardMaterial color="#44752a" />
              </mesh>
              {/* Hit target */}
              <mesh visible={false}>
                <sphereGeometry args={[0.35, 6, 6]} />
                <meshBasicMaterial />
              </mesh>
            </group>
          )
      )}

      {/* Grabbable and Edible Apples in Cabins */}
      {initialApples.map(
        a =>
          !collectedItems.has(a.id) && (
            <group
              key={a.id}
              position={[a.x, a.y, a.z]}
              onClick={e => {
                e.stopPropagation()
                handleInteractApple(a)
              }}
            >
              {/* Red apple body */}
              <mesh castShadow>
                <sphereGeometry args={[0.09, 14, 12]} />
                <meshStandardMaterial color="#d9241a" roughness={0.28} metalness={0.1} />
              </mesh>
              {/* Stem */}
              <mesh position={[0, 0.095, 0]} rotation={[0.12, 0, 0.1]}>
                <cylinderGeometry args={[0.008, 0.01, 0.04, 4]} />
                <meshStandardMaterial color="#422a15" />
              </mesh>
              {/* Leaf */}
              <mesh position={[0.025, 0.1, 0]} rotation={[0, 0, -0.6]}>
                <coneGeometry args={[0.02, 0.05, 3]} />
                <meshStandardMaterial color="#328a27" />
              </mesh>
              {/* Hit target */}
              <mesh visible={false}>
                <sphereGeometry args={[0.25, 6, 6]} />
                <meshBasicMaterial />
              </mesh>
            </group>
          )
      )}
    </group>
  )
}
