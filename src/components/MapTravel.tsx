import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Mesh, MeshBasicMaterial, Vector3 } from 'three'

export type GameMap = 'ship' | 'park' | 'challenge-easy' | 'challenge-hard' | 'challenge-impossible'

const TravelContext = createContext({
  map: 'ship' as GameMap,
  busy: false,
  travel: () => {},
  teleportToMap: (_target: GameMap) => {},
  respawnToShip: () => {},
  fade: { current: 0 },
  audio: { current: null as AudioContext | null },
})

export const useMapTravel = () => useContext(TravelContext)

export function MapTravelProvider({ children }: { children: ReactNode }) {
  const [map, setMap] = useState<GameMap>('ship')
  const busyRef = useRef(false)
  const [busy, setBusy] = useState(false)
  const fade = useRef(0)
  const locked = useRef(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const audio = useRef<AudioContext | null>(null)

  useEffect(() => () => {
    timers.current.forEach(clearTimeout)
    void audio.current?.close()
  }, [])

  const teleportToMap = (target: GameMap) => {
    timers.current.forEach(clearTimeout)
    locked.current = true
    setBusy(true)
    fade.current = performance.now()

    timers.current = [
      setTimeout(() => {
        setMap(target)
      }, 700),
      setTimeout(() => {
        fade.current = 0
        locked.current = false
        setBusy(false)
        timers.current = []
      }, 1600),
    ]
  }

  const travel = () => {
    if (locked.current) return
    locked.current = true
    setBusy(true)
    fade.current = performance.now()

    if (!audio.current) audio.current = new AudioContext()
    const ctx = audio.current
    void ctx.resume().catch(() => {})

    // Descending engine, landing thump, then arrival chime.
    ;[
      [65, 28, 2.1, 0.12, 0],
      [95, 36, 0.45, 0.18, 1.35],
      [660, 880, 0.5, 0.035, 2.3],
    ].forEach(([from, to, duration, volume, delay]) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      const start = ctx.currentTime + delay
      osc.type = delay > 2 ? 'sine' : 'triangle'
      osc.frequency.setValueAtTime(from, start)
      osc.frequency.exponentialRampToValueAtTime(to, start + duration)
      gain.gain.setValueAtTime(0.001, start)
      gain.gain.linearRampToValueAtTime(volume, start + 0.1)
      gain.gain.exponentialRampToValueAtTime(0.001, start + duration)
      osc.connect(gain).connect(ctx.destination)
      osc.start(start)
      osc.stop(start + duration + 0.05)
      osc.onended = () => {
        osc.disconnect()
        gain.disconnect()
      }
    })

    timers.current = [
      setTimeout(() => setMap(m => (m === 'ship' ? 'park' : 'ship')), 1100),
      setTimeout(() => {
        fade.current = 0
        locked.current = false
        setBusy(false)
        timers.current = []
      }, 3100),
    ]
  }

  // Instant emergency respawn back to ship upon suit destruction
  const respawnToShip = () => {
    timers.current.forEach(clearTimeout)
    locked.current = true
    setBusy(true)
    fade.current = performance.now()

    timers.current = [
      setTimeout(() => {
        setMap('ship')
      }, 800),
      setTimeout(() => {
        fade.current = 0
        locked.current = false
        setBusy(false)
        timers.current = []
      }, 2400),
    ]
  }

  return (
    <TravelContext.Provider value={{ map, busy, travel, teleportToMap, respawnToShip, fade, audio }}>
      {children}
    </TravelContext.Provider>
  )
}

export function MapSlots() {
  const { map, busy, travel } = useMapTravel()
  return (
    <div className="mt-4 grid gap-2">
      {[0, 1, 2].map(i => (
        <button
          key={i}
          type="button"
          disabled={busy || i > 0}
          onClick={travel}
          className="rounded-md border border-[#c5ffd3]/40 p-3 text-left text-xs disabled:opacity-40"
        >
          <span className="block font-mono">SLOT {i + 1}</span>
          {i ? 'Coming soon' : busy ? 'Travelling…' : map === 'park' ? 'Call ship' : 'Park'}
        </button>
      ))}
    </div>
  )
}

/**
 * Fullscreen black transition overlay covering the entire screen during map travels
 */
export function FullScreenTransitionOverlay() {
  const { fade } = useMapTravel()
  const [opacity, setOpacity] = useState(0)

  useEffect(() => {
    let frame = 0
    const update = () => {
      const elapsed = fade.current ? (performance.now() - fade.current) / 1000 : -1
      const alpha =
        elapsed < 0
          ? 0
          : elapsed < 0.9
          ? elapsed / 0.9
          : elapsed < 2.1
          ? 1
          : Math.max(0, 1 - (elapsed - 2.1))
      setOpacity(alpha)
      frame = requestAnimationFrame(update)
    }
    frame = requestAnimationFrame(update)
    return () => cancelAnimationFrame(frame)
  }, [fade])

  if (opacity <= 0.005) return null

  return (
    <div
      className="pointer-events-none fixed inset-0 z-50 bg-[#000000]"
      style={{ opacity }}
    />
  )
}

// Geometry, not HTML: rendered once per eye by WebXR. Oversized plane covers both eye frusta.
export function VisorOverlay({ submerged }: { submerged: React.MutableRefObject<boolean> }) {
  const mesh = useRef<Mesh>(null)
  const material = useRef<MeshBasicMaterial>(null)
  const { fade } = useMapTravel()
  const point = useRef(new Vector3())

  useFrame(({ camera, gl }) => {
    if (!mesh.current || !material.current) return
    const view = gl.xr.isPresenting ? gl.xr.getCamera() : camera
    view.getWorldPosition(mesh.current.position)
    view.getWorldQuaternion(mesh.current.quaternion)
    point.current.set(0, 0, -0.18).applyQuaternion(mesh.current.quaternion)
    mesh.current.position.add(point.current)

    const elapsed = fade.current ? (performance.now() - fade.current) / 1000 : -1
    const alpha =
      elapsed < 0
        ? 0
        : elapsed < 0.9
        ? elapsed / 0.9
        : elapsed < 2.1
        ? 1
        : Math.max(0, 1 - (elapsed - 2.1))

    material.current.color.set(alpha > 0 ? '#000000' : '#056da3')
    material.current.opacity = alpha > 0 ? alpha : submerged.current ? 0.38 : 0
    mesh.current.visible = material.current.opacity > 0
  })

  return (
    <mesh ref={mesh} renderOrder={10000} frustumCulled={false}>
      <planeGeometry args={[8, 8]} />
      <meshBasicMaterial
        ref={material}
        transparent
        opacity={0}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  )
}
