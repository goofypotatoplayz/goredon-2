import { useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { toast } from 'sonner'
import { CODE_LENGTH, codeFits, mod, typed } from '@/lib/mod'
import { owner, OWNER_KEY } from '@/lib/owner'
import { FACES, MOD_STAND, PAD, type PadKey } from '@/lib/modStand'
import { playKeypadSound, playWrongCodeSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { uiClick } from '@/lib/uiAudio'
import { THEME } from '@/lib/theme'
import { FONTS, Text } from './GameText'
import { TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'

/** Milliseconds. A finger rattling about on one key is one press. */
const RATTLE = 90
/** Half a code left on the screen is no good to anybody but the next person along */
const FORGETS = 20_000

/** A cap that goes in when it is pressed, by a fingertip or a pointer */
export function PushKey({ x, y, width, height, label, size, cap, ink, lit = 0.3, onPress }: { x: number; y: number; width: number; height: number; label: string; size: number; cap: string; ink: string; lit?: number; onPress: () => void }) {
  const group = useRef<Group>(null), top = useRef<Group>(null), sunk = useRef(0), last = useRef(-Infinity)
  const touchables = useContext(TouchContext), latest = useRef(onPress)
  const press = useMemo(() => () => {
    const now = performance.now(); if (now - last.current < RATTLE) return
    last.current = now; sunk.current = 1; uiClick(); latest.current()
  }, [])
  useEffect(() => { latest.current = onPress })
  useEffect(() => {
    const touchable: Touchable = { group, width, height, press }
    touchables.add(touchable)
    return () => { touchables.delete(touchable) }
  }, [touchables, width, height, press])
  useFrame((_, dt) => {
    if (!sunk.current || !top.current) return
    sunk.current = sunk.current < 0.01 ? 0 : sunk.current * Math.exp(-11 * dt)
    top.current.position.z = -0.045 * sunk.current
  })
  return <group ref={group} position={[x, y, 0.09]} onPointerDown={event => { event.stopPropagation(); press() }}>
    <group ref={top}>
      <mesh castShadow><boxGeometry args={[width, height, 0.07]} /><meshStandardMaterial color={cap} emissive={cap} emissiveIntensity={lit} roughness={0.55} /></mesh>
      <Text raycast={() => {}} position={[0, 0, 0.04]} fontSize={size} color={ink} anchorX="center" anchorY="middle">{label}</Text>
    </group>
  </group>
}

/** The keypad upstairs on the bus that everybody can see and nobody is supposed to mention. */
export function ModCodeStand({ controllers, fingerVisuals }: { controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>> }) {
  const touchables = useMemo(() => new Set<Touchable>(), []), { unlocked, on } = useSyncExternalStore(mod.subscribe, mod.get, mod.get)
  const [code, setCode] = useState(''), [says, setSays] = useState<'wrong' | 'checking' | null>(null)
  // Two keys can go down before the screen has drawn the first
  const entry = useRef(''), checking = useRef(false), here = useRef(true)
  useFingertips(controllers, fingerVisuals, touchables)
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  useEffect(() => {
    if (!code && says !== 'wrong') return
    const timer = setTimeout(() => { if (checking.current) return; setSays(null); if (code && entry.current === code) show('') }, code ? FORGETS : 1100)
    return () => clearTimeout(timer)
  }, [code, says])

  const show = (next: string) => { entry.current = next; setCode(next) }
  const refuse = () => { show(''); setSays('wrong'); playWrongCodeSound(1); buzz('both', 0.35, 180) }
  /** Not a moderator's code at all: the owner, on something they have not played on before. Anybody else is just wrong. */
  const isOwner = async (key: string) => {
    checking.current = true; setSays('checking'); const answer = await owner.restore(key); checking.current = false
    if (answer === 'owner') { playKeypadSound(0.8, true); buzz('both', 1, 400); toast.success('It is you.', { description: 'You are the owner on this as well. The switch is on your watch.', duration: 6000 }) }
    if (!here.current) return
    if (answer === 'owner') { show(''); setSays(null) } else refuse()
    if (answer === 'busy' || answer === 'lost') toast.error('Nobody answered.', { description: 'Try it again in a moment.' })
  }
  const enter = async () => {
    if (!entry.current) return
    if (entry.current.length === OWNER_KEY) { await isOwner(entry.current); return }
    if (entry.current.length < CODE_LENGTH) { refuse(); return }
    checking.current = true; setSays('checking')
    try {
      const fits = await codeFits(entry.current)
      if (!here.current) return
      if (fits) { show(''); setSays(null); playKeypadSound(0.6, true); buzz('both', 0.6, 120); mod.unlock(); toast('Moderator mode.', { description: 'It is on your right wrist, or 8 on a keyboard.', duration: 4000 }) }
      else refuse()
    } catch {
      if (here.current) { show(''); setSays(null); toast.error('The keypad needs a secure page to check a code.', { description: 'Open the game over https.' }) }
    } finally { checking.current = false }
  }
  const hit = (key: PadKey) => {
    if (checking.current || unlocked) return
    if (key === 'enter') { void enter(); return }
    setSays(null); show(typed(entry.current, key))
  }

  const line = says === 'wrong' ? 'NO.' : says === 'checking' ? 'CHECKING' : unlocked ? on ? 'MODERATOR' : 'NORMAL VIEW' : '*'.repeat(code.length)
  const steel = <meshStandardMaterial color="#2b2a23" metalness={0.5} roughness={0.7} />
  return <TouchContext.Provider value={touchables}>
    <group name="mod-stand" position={[MOD_STAND.x, MOD_STAND.y, MOD_STAND.z]} rotation={[0, MOD_STAND.yaw, 0]} scale={MOD_STAND.scale}>
      <mesh position={[0, 0.06, -0.12]} castShadow receiveShadow><boxGeometry args={[1.7, 0.12, 0.8]} />{steel}</mesh>
      <mesh position={[0, 1.33, -0.12]} castShadow receiveShadow><boxGeometry args={[1.46, 2.5, 0.3]} />{steel}</mesh>
      <mesh position={[0, 1.33, 0.035]}><boxGeometry args={[1.36, 2.4, 0.02]} /><meshStandardMaterial color={THEME.glass} roughness={0.5} /></mesh>
      <mesh position={[0, 2.97, -0.06]} castShadow><boxGeometry args={[1.7, 0.8, 0.12]} />{steel}</mesh>
      <mesh position={[0, 2.97, 0.005]}><planeGeometry args={[1.6, 0.7]} /><meshStandardMaterial color="#d9d0b8" roughness={0.85} /></mesh>
      <Text raycast={() => {}} font={FONTS.stencil} position={[0, 3.13, 0.012]} fontSize={0.17} color="#231f17" anchorX="center" anchorY="middle">MODERATOR</Text>
      <Text raycast={() => {}} font={FONTS.stencil} position={[0, 2.96, 0.012]} fontSize={0.17} color="#231f17" anchorX="center" anchorY="middle">SECRET CODE</Text>
      <Text raycast={() => {}} font={FONTS.marker} position={[0, 2.75, 0.012]} rotation={[0, 0, 0.02]} fontSize={0.13} color="#8a2f22" anchorX="center" anchorY="middle">Enter Here (Shhh)</Text>

      <mesh position={[0, 2.28, 0.055]}><boxGeometry args={[1.24, 0.3, 0.03]} /><meshStandardMaterial color="#0c0d0a" roughness={0.3} /></mesh>
      <Text raycast={() => {}} position={[0, says || unlocked ? 2.28 : 2.25, 0.075]} fontSize={says || unlocked ? 0.13 : 0.17} color={says === 'wrong' ? THEME.warn : THEME.screen} anchorX="center" anchorY="middle">{line || ' '}</Text>
      {PAD.map((key, i) => <PushKey key={key} x={(i % 3 - 1) * 0.42} y={1.93 - Math.floor(i / 3) * 0.29} width={0.37} height={0.24} label={key.toUpperCase()} size={key.length > 1 ? 0.095 : 0.15} cap={FACES[key]?.cap ?? '#24424a'} ink={FACES[key]?.ink ?? THEME.text} lit={unlocked ? 0.05 : 0.3} onPress={() => hit(key)} />)}

      <PushKey x={0} y={0.67} width={1.24} height={0.3} label={unlocked && !on ? 'BACK TO MODERATOR' : 'DISABLE / NORMAL VIEW'} size={0.1} cap={!unlocked ? '#262c2b' : on ? '#8a2f22' : THEME.screenDim} ink={unlocked ? THEME.text : '#6f8280'} lit={unlocked ? 0.45 : 0} onPress={() => mod.preview(on)} />
      <PushKey x={0} y={0.35} width={1.24} height={0.19} label="LOCK IT AGAIN" size={0.08} cap={unlocked ? THEME.warnDim : '#262c2b'} ink={unlocked ? '#ffb3a6' : '#6f8280'} lit={unlocked ? 0.3 : 0} onPress={() => mod.lock()} />
    </group>
  </TouchContext.Provider>
}
