import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Mesh, MeshBasicMaterial, Vector3 } from 'three'
import { firstPersonOnly } from '@/lib/filming'

export type GameMap = 'ship' | 'cargo' | /** Everything there is to play BTM on */ 'mall' | 'sandbox' | /** A playroom, and people a tenth of the size */ 'colossal' | /** Dinner, in the dark */ 'lastcall' | /** Down the hole in the dock yard */ 'clouds' | 'challenge-easy' | 'challenge-hard' | 'challenge-impossible'

const TravelContext = createContext({
  map: 'ship' as GameMap,
  /** Where the player is heading; equals `map` unless a trip is in progress. */
  destination: 'ship' as GameMap,
  busy: false,
  teleportToMap: (_target: GameMap) => {},
  fade: { current: 0 },
})

export const useMapTravel = () => useContext(TravelContext)

export function MapTravelProvider({ children }: { children: ReactNode }) {
  const [map, setMap] = useState<GameMap>('ship')
  const [destination, setDestination] = useState<GameMap>('ship')
  const [busy, setBusy] = useState(false)
  const fade = useRef(0)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])

  // Nothing clears these on the way out. Anything still loading hides the whole page for a moment, which looks just like leaving it, and whoever had already set off never arrived.
  const teleportToMap = (target: GameMap) => {
    timers.current.forEach(clearTimeout)
    setDestination(target)
    setBusy(true)
    fade.current = performance.now()

    timers.current = [
      setTimeout(() => {
        setMap(target)
      }, 700),
      setTimeout(() => {
        fade.current = 0
        setBusy(false)
        timers.current = []
      }, 1600),
    ]
  }

  return (
    <TravelContext.Provider value={{ map, destination, busy, teleportToMap, fade }}>
      {children}
    </TravelContext.Provider>
  )
}

const SLOTS = [
  { name: 'Lift shaft', note: 'Climb it for DNA. Mind the melt.' },
  { name: 'Cargo hold', note: 'Three of them loose.' },
  { name: 'Be the Monster', note: 'BTM. One of you turns into it. A mall, a missile silo, a war. Vote, then three minutes.' },
  { name: 'Sandbox', note: 'No clock and nobody stays dead. Be any monster. Pull all the levers.' },
  { name: 'Colossal', note: 'A bedroom in 1986, a lot of bricks, and a button that makes you eleven centimetres tall. Mind the giants, and the hoover.' },
  { name: 'Last Call', note: 'A round table, one light, three cups, and one of them is poisoned. He would like you to drink up.' },
  { name: 'Clouds', note: 'There is a hole in the cargo dock. This is what is under it. Leave your arms at the top.' },
]

/** One plate for each way off the crew deck, numbered like the hatches themselves. The same slots are on the wrist watch. */
export function MapSlots({ onOpenChallenges, onCargo, onMonster, onSandbox, onColossal, onLastCall, onClouds }: { onOpenChallenges: () => void; onCargo: () => void; onMonster: () => void; onSandbox: () => void; onColossal: () => void; onLastCall: () => void; onClouds: () => void }) {
  const { busy, destination } = useMapTravel()
  const here = destination === 'cargo' ? 1 : destination === 'mall' ? 2 : destination === 'sandbox' ? 3 : destination === 'colossal' ? 4 : destination === 'lastcall' ? 5 : destination === 'clouds' ? 6 : destination.startsWith('challenge-') ? 0 : -1
  return (
    <div className="mt-4 grid gap-2">
      {SLOTS.map(({ name, note }, i) => (
        <button key={name} type="button" disabled={busy || i > 0 && i === here} aria-current={i === here || undefined} onClick={[onOpenChallenges, onCargo, onMonster, onSandbox, onColossal, onLastCall, onClouds][i]} className="key flex items-stretch gap-3 !py-2.5 text-left">
          <span className="grid w-14 shrink-0 place-content-center border-r border-current/25 pr-3 text-center text-sm leading-none">Slot<span className="mt-0.5 block font-stencil text-3xl leading-none">{i + 1}</span></span>
          <span className="min-w-0 self-center"><span className="block font-stencil text-xl leading-tight">{name}</span><span className="block text-sm leading-snug opacity-80">{busy ? 'On the way' : i === here ? 'You are in it.' : note}</span></span>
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
export function VisorOverlay() {
  const mesh = useRef<Mesh>(null)
  const material = useRef<MeshBasicMaterial>(null)
  const { fade } = useMapTravel()
  const point = useRef(new Vector3())

  useFrame(({ camera }) => {
    if (!mesh.current || !material.current) return
    camera.getWorldPosition(mesh.current.position)
    camera.getWorldQuaternion(mesh.current.quaternion)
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

    material.current.opacity = alpha
    mesh.current.visible = alpha > 0
  })

  return (
    <group ref={firstPersonOnly.ref}><mesh ref={mesh} renderOrder={10000} frustumCulled={false}>
      <planeGeometry args={[8, 8]} />
      <meshBasicMaterial
        ref={material}
        color="#000000"
        transparent
        opacity={0}
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh></group>
  )
}
