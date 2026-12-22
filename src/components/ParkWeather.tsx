import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, Group, MathUtils, Vector3 } from 'three'
import type { BufferAttribute, Points } from 'three'
import { parkHeight } from '@/lib/parkWorld'

/**
 * Dynamic Rain Weather System:
 * - Automatically triggers rain randomly every 1 to 5 minutes (60s to 300s)
 * - Rain lasts for exactly 2 minutes (120s)
 * - Synthesizes realistic soothing rain acoustics using Web Audio API
 */
export function ParkRain() {
  const [isRaining, setIsRaining] = useState(false)
  const rainTimer = useRef(0)
  const nextRainInterval = useRef(75) // First rain starts after 75s
  const rainDuration = 120 // 2 minutes
  const pointsRef = useRef<Points>(null)

  // Web Audio procedural rain sound
  const audioCtx = useRef<AudioContext | null>(null)
  const rainGain = useRef<GainNode | null>(null)
  const rainSource = useRef<AudioBufferSourceNode | null>(null)

  useEffect(() => {
    try {
      const ctx = new AudioContext()
      audioCtx.current = ctx

      // Create seamless looping filtered rain noise buffer
      const bufferSize = ctx.sampleRate * 4
      const buffer = ctx.createBuffer(2, bufferSize, ctx.sampleRate)
      const left = buffer.getChannelData(0)
      const right = buffer.getChannelData(1)

      let b0 = 0, b1 = 0, b2 = 0
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1
        b0 = 0.99765 * b0 + white * 0.0990460
        b1 = 0.96300 * b1 + white * 0.2965164
        b2 = 0.57000 * b2 + white * 1.0526913
        const pink = (b0 + b1 + b2 + white * 0.5362) * 0.05
        left[i] = pink + (Math.random() * 2 - 1) * 0.015
        right[i] = pink + (Math.random() * 2 - 1) * 0.015
      }

      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true

      // Rain frequency filter (gentle soothing rain sound)
      const filter = ctx.createBiquadFilter()
      filter.type = 'lowpass'
      filter.frequency.setValueAtTime(1400, ctx.currentTime)

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0, ctx.currentTime)

      source.connect(filter).connect(gain).connect(ctx.destination)
      source.start()

      rainSource.current = source
      rainGain.current = gain

      const unlock = () => {
        if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
      }
      window.addEventListener('pointerdown', unlock)
      window.addEventListener('keydown', unlock)

      return () => {
        window.removeEventListener('pointerdown', unlock)
        window.removeEventListener('keydown', unlock)
        source.stop()
        source.disconnect()
        gain.disconnect()
        void ctx.close()
      }
    } catch {
      // Audio optional
    }
  }, [])

  // Rain particle positions (1600 vertical falling raindrops)
  const dropCount = 1600
  const speeds = useRef<Float32Array>(new Float32Array(dropCount))

  const [positions] = useMemo(() => {
    const data = new Float32Array(dropCount * 3)
    for (let i = 0; i < dropCount; i++) {
      data[i * 3] = (Math.random() - 0.5) * 110
      data[i * 3 + 1] = Math.random() * 45
      data[i * 3 + 2] = (Math.random() - 0.5) * 110
      speeds.current[i] = 34 + Math.random() * 18
    }
    return [data]
  }, [dropCount])

  useFrame((_, delta) => {
    rainTimer.current += delta

    if (!isRaining) {
      if (rainTimer.current >= nextRainInterval.current) {
        // Start rain
        setIsRaining(true)
        rainTimer.current = 0
        if (rainGain.current && audioCtx.current) {
          // Smoothly fade in rain sound
          rainGain.current.gain.setTargetAtTime(0.045, audioCtx.current.currentTime, 1.5)
        }
      }
    } else {
      // Raining phase: lasts 2 minutes (120s)
      if (rainTimer.current >= rainDuration) {
        // Stop rain
        setIsRaining(false)
        rainTimer.current = 0
        // Set next random rain interval between 1 and 5 minutes (60s to 300s)
        nextRainInterval.current = 60 + Math.random() * 240
        if (rainGain.current && audioCtx.current) {
          // Smoothly fade out rain sound
          rainGain.current.gain.setTargetAtTime(0, audioCtx.current.currentTime, 1.5)
        }
      }

      // Animate vertical falling rain drops
      if (pointsRef.current) {
        const posAttr = pointsRef.current.geometry.attributes.position as BufferAttribute
        const array = posAttr.array as Float32Array

        for (let i = 0; i < dropCount; i++) {
          array[i * 3 + 1] -= speeds.current[i] * delta
          if (array[i * 3 + 1] < -2) {
            array[i * 3 + 1] = 45
            array[i * 3] = (Math.random() - 0.5) * 110
            array[i * 3 + 2] = (Math.random() - 0.5) * 110
          }
        }
        posAttr.needsUpdate = true
      }
    }
  })

  if (!isRaining) return null

  return (
    <group name="rain-system">
      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[positions, 3]}
            count={dropCount}
            itemSize={3}
          />
        </bufferGeometry>
        <pointsMaterial
          color="#1ea8ff"
          size={0.2}
          sizeAttenuation
          transparent
          opacity={0.82}
          depthWrite={false}
        />
      </points>
    </group>
  )
}

/**
 * Dead player robot models with completely black eyes, glowing blue synthetic blood puddles, and spilled mechanical guts
 */
export function DeadPlayerModels() {
  const corpses = [
    // Near lake shore rocks
    { x: 25, z: -16, rot: 0.8 },
    // In dark pine woods clearing
    { x: -32, z: -18, rot: -0.4 },
    // Near southwest bridge overlook
    { x: -38, z: 28, rot: 1.2 },
  ]

  return (
    <group name="dead-players">
      {corpses.map((c, i) => {
        const y = parkHeight(c.x, c.z) + 0.05
        return (
          <group key={i} position={[c.x, y, c.z]} rotation={[0, c.rot, 0]}>
            {/* Pool of glowing neon cyan-blue synthetic blood */}
            <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
              <circleGeometry args={[1.15, 18]} />
              <meshStandardMaterial
                color="#05cdff"
                emissive="#028cb2"
                emissiveIntensity={0.65}
                roughness={0.2}
                metalness={0.8}
                polygonOffset
                polygonOffsetFactor={-1}
              />
            </mesh>
            {/* Splatter sub-puddles */}
            {[
              [0.75, 0.45, 0.45],
              [-0.65, -0.4, 0.38],
              [0.2, -0.7, 0.32],
            ].map(([sx, sz, sr], sIdx) => (
              <mesh key={sIdx} position={[sx, 0.016, sz]} rotation={[-Math.PI / 2, 0, 0]}>
                <circleGeometry args={[sr, 12]} />
                <meshStandardMaterial
                  color="#05cdff"
                  emissive="#028cb2"
                  emissiveIntensity={0.65}
                  roughness={0.2}
                  polygonOffset
                  polygonOffsetFactor={-1}
                />
              </mesh>
            ))}

            {/* Fractured Robot Torso collapsed on its back */}
            <mesh position={[0, 0.28, 0]} rotation={[Math.PI / 2, 0.2, 0.4]} castShadow>
              <capsuleGeometry args={[0.34, 0.55, 8, 16]} />
              <meshStandardMaterial color="#c2c7c8" metalness={0.4} roughness={0.5} />
            </mesh>

            {/* Ruptured Chassis with spilled mechanical guts / copper coils / wires */}
            <group position={[0.08, 0.32, -0.05]}>
              {/* Internal chassis breach */}
              <mesh>
                <boxGeometry args={[0.38, 0.18, 0.22]} />
                <meshStandardMaterial color="#1a2224" metalness={0.8} />
              </mesh>
              {/* Blue synthetic organ conduits / coils */}
              {[-0.12, 0, 0.12].map((gx, gIdx) => (
                <mesh key={gIdx} position={[gx, 0.08, (gIdx - 1) * 0.08]} rotation={[0.4, gIdx, 0]}>
                  <torusGeometry args={[0.06, 0.02, 6, 12]} />
                  <meshStandardMaterial color="#05cdff" emissive="#0092b8" emissiveIntensity={0.8} />
                </mesh>
              ))}
              {/* Copper power wires / guts */}
              {[-0.08, 0.08].map((wx, wIdx) => (
                <mesh key={`wire-${wIdx}`} position={[wx, 0.09, 0.14]} rotation={[0, 0, 0.6 * (wIdx ? 1 : -1)]}>
                  <cylinderGeometry args={[0.015, 0.015, 0.24, 6]} />
                  <meshStandardMaterial color="#d47228" metalness={0.8} />
                </mesh>
              ))}
            </group>

            {/* Severed Arms lying in blood */}
            <mesh position={[-0.55, 0.14, 0.25]} rotation={[0, 0.5, Math.PI / 2]} castShadow>
              <capsuleGeometry args={[0.11, 0.42, 6, 12]} />
              <meshStandardMaterial color="#b5bcbd" metalness={0.4} />
            </mesh>
            <mesh position={[0.62, 0.14, -0.2]} rotation={[0, -0.7, -Math.PI / 2]} castShadow>
              <capsuleGeometry args={[0.11, 0.38, 6, 12]} />
              <meshStandardMaterial color="#b5bcbd" metalness={0.4} />
            </mesh>

            {/* Dead Robot Head turned sideways */}
            <group position={[0, 0.26, -0.58]} rotation={[0.3, 0.5, 0.2]}>
              <mesh castShadow>
                <sphereGeometry args={[0.42, 20, 16]} />
                <meshStandardMaterial color="#cfd4d5" metalness={0.2} roughness={0.5} />
              </mesh>
              {/* COMPLETELY BLACK EYES: eerie, hollow, dead robot eye sockets */}
              {[-0.14, 0.14].map((ex, eIdx) => (
                <mesh key={eIdx} position={[ex, 0.08, 0.4]}>
                  <circleGeometry args={[0.12, 20]} />
                  <meshBasicMaterial color="#000000" />
                </mesh>
              ))}
              {/* Crushed jaw with blue coolant stain */}
              <mesh position={[0, -0.16, 0.4]}>
                <boxGeometry args={[0.22, 0.08, 0.04]} />
                <meshStandardMaterial color="#05cdff" emissive="#028cb2" emissiveIntensity={0.5} />
              </mesh>
            </group>
          </group>
        )
      })}
    </group>
  )
}
