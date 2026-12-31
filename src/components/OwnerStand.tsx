import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { type Group, type MeshStandardMaterial } from 'three'
import { toast } from 'sonner'
import { playKeypadSound, playWrongCodeSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { FACES, OWNER_STAND, PAD, type PadKey } from '@/lib/modStand'
import { owner, OWNER_CODE, OWNER_KEY, spaced } from '@/lib/owner'
import { THEME } from '@/lib/theme'
import { FONTS, Text } from './GameText'
import { PushKey } from './ModCodeStand'
import { OwnerCrown } from './OwnerCrown'
import { TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'

const GOLD = '#f2b92e', nothing = () => {}, FORGETS = 20_000
type Says = 'NO.' | 'CHECKING' | 'TAKEN' | 'SLOW DOWN' | 'NO ANSWER'

/** Next to the moderators' one, and a good deal keener to be looked at. It works once, for whoever gets there first, and after that it is furniture. */
export function OwnerStand({ controllers, fingerVisuals, onOwner }: { controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>>; /** Puts it on them */ onOwner: () => void }) {
  const touchables = useMemo(() => new Set<Touchable>(), []), { yes, on, key } = useSyncExternalStore(owner.subscribe, owner.get, owner.get)
  const [code, setCode] = useState(''), [says, setSays] = useState<Says | null>(null), [telling, setTelling] = useState(false), entry = useRef(''), checking = useRef(false), here = useRef(true), crown = useRef<Group>(null), rim = useRef<MeshStandardMaterial>(null)
  useFingertips(controllers, fingerVisuals, touchables)
  useEffect(() => { here.current = true; return () => { here.current = false } }, [])
  useEffect(() => {
    if (!code && (!says || says === 'CHECKING')) return
    const timer = setTimeout(() => { if (checking.current) return; setSays(null)
      // Only half a code that has been left there. Never one somebody has just started.
      if (code && entry.current === code) show('') }, code ? FORGETS : 2200)
    return () => clearTimeout(timer)
  }, [code, says])
  useEffect(() => { if (!telling) return; const timer = setTimeout(() => setTelling(false), 15_000); return () => clearTimeout(timer) }, [telling])
  useFrame(({ clock }) => { const t = clock.elapsedTime; if (crown.current) { crown.current.rotation.y = t * 0.7; crown.current.position.y = 3.62 + Math.sin(t * 1.6) * 0.03 } if (rim.current) rim.current.emissiveIntensity = 0.45 + 0.25 * Math.sin(t * 2.2) })

  const show = (next: string) => { entry.current = next; setCode(next) }
  const refuse = (why: Says) => { show(''); setSays(why); playWrongCodeSound(1); buzz('both', 0.35, 180) }
  const enter = async () => {
    const digits = entry.current; if (!digits) return
    if (digits.length !== OWNER_CODE && digits.length !== OWNER_KEY) { refuse('NO.'); return }
    checking.current = true; setSays('CHECKING'); const answer = await owner.enter(digits); checking.current = false
    // Walking off while it thinks about it does not make them any less the owner
    if (answer === 'owner') { playKeypadSound(0.8, true); buzz('both', 1, 400); onOwner(); toast.success('You are the owner.', { description: 'There is only the one, and it is you. The crown is on. 8 on a keyboard, or your right wrist, has the rest.', duration: 9000 }) }
    if (!here.current) return
    if (answer === 'owner') { show(''); setSays(null) }
    else { refuse(answer === 'taken' ? 'TAKEN' : answer === 'busy' ? 'SLOW DOWN' : answer === 'lost' ? 'NO ANSWER' : 'NO.'); if (answer === 'taken') toast('Somebody already owns this place.', { description: 'There is only ever one, and they got here first.' }); if (answer === 'lost') toast.error('Nobody answered.', { description: 'It has to ask outside whether the job has gone. Try it again in a moment.' }) }
  }
  const hit = (key: PadKey) => {
    if (checking.current || yes) return
    if (key === 'enter') { void enter(); return }
    setSays(null); show(key === 'clear' ? '' : entry.current.length < OWNER_KEY ? entry.current + key : entry.current)
  }

  const line = says ?? (yes ? telling && key ? spaced(key) : on ? 'OWNER' : 'JUST A PLAYER' : '*'.repeat(code.length)), dark = <meshStandardMaterial color="#17120a" metalness={0.6} roughness={0.42} />, gilt = <meshStandardMaterial color={GOLD} emissive="#7a4a00" emissiveIntensity={0.35} metalness={0.85} roughness={0.25} />
  return <TouchContext.Provider value={touchables}>
    <group name="owner-stand" position={[OWNER_STAND.x, OWNER_STAND.y, OWNER_STAND.z]} rotation={[0, OWNER_STAND.yaw, 0]} scale={OWNER_STAND.scale}>
      <mesh position={[0, 0.06, -0.12]} castShadow receiveShadow><boxGeometry args={[1.7, 0.12, 0.8]} />{gilt}</mesh>
      <mesh position={[0, 1.33, -0.12]} castShadow receiveShadow><boxGeometry args={[1.46, 2.5, 0.3]} />{dark}</mesh>
      {[-1, 1].map(side => <mesh key={side} position={[side * 0.71, 1.33, 0.035]}><boxGeometry args={[0.05, 2.5, 0.05]} />{gilt}</mesh>)}
      <mesh position={[0, 1.33, 0.035]}><boxGeometry args={[1.36, 2.4, 0.02]} /><meshStandardMaterial color="#1c0a10" roughness={0.5} /></mesh>
      <mesh position={[0, 2.97, -0.06]} castShadow><boxGeometry args={[1.7, 0.8, 0.12]} /><meshStandardMaterial ref={rim} color={GOLD} emissive="#c27a00" emissiveIntensity={0.5} metalness={0.8} roughness={0.25} /></mesh>
      <mesh position={[0, 2.97, 0.005]}><planeGeometry args={[1.58, 0.68]} /><meshStandardMaterial color="#4a0716" roughness={0.6} /></mesh>
      <Text raycast={nothing} font={FONTS.stencil} position={[0, 3.08, 0.012]} fontSize={0.26} letterSpacing={0.06} color="#ffd86b" anchorX="center" anchorY="middle">OWNER</Text>
      <Text raycast={nothing} font={FONTS.stencil} position={[0, 2.88, 0.012]} fontSize={0.12} color="#ffe9b8" anchorX="center" anchorY="middle">SECRET CODE</Text>
      <Text raycast={nothing} font={FONTS.marker} position={[0, 2.73, 0.012]} rotation={[0, 0, -0.02]} fontSize={0.105} color="#ff9d8a" anchorX="center" anchorY="middle">First one in gets it. Only one.</Text>
      <group ref={crown} position={[0, 3.62, -0.06]} scale={0.72}><OwnerCrown /></group>

      <mesh position={[0, 2.28, 0.055]}><boxGeometry args={[1.24, 0.3, 0.03]} /><meshStandardMaterial color="#0c0806" roughness={0.3} /></mesh>
      <Text raycast={nothing} position={[0, says || yes ? 2.28 : 2.25, 0.075]} fontSize={telling && yes ? 0.12 : says || yes ? 0.13 : code.length > 8 ? 0.13 : 0.17} color={says && says !== 'CHECKING' ? THEME.warn : '#ffd86b'} anchorX="center" anchorY="middle">{line || ' '}</Text>
      {PAD.map((k, i) => <PushKey key={k} x={(i % 3 - 1) * 0.42} y={1.93 - Math.floor(i / 3) * 0.29} width={0.37} height={0.24} label={k.toUpperCase()} size={k.length > 1 ? 0.095 : 0.15} cap={FACES[k]?.cap ?? '#5a3f0c'} ink={FACES[k]?.ink ?? '#ffe9b8'} lit={yes ? 0.05 : 0.35} onPress={() => hit(k)} />)}

      <PushKey x={0} y={0.67} width={1.24} height={0.3} label={yes && !on ? 'BE THE OWNER AGAIN' : 'DISABLE / JUST A PLAYER'} size={0.1} cap={!yes ? '#262019' : on ? '#8a2f22' : '#b57c12'} ink={yes ? THEME.text : '#7d705a'} lit={yes ? 0.45 : 0} onPress={() => { if (yes) owner.use(!on) }} />
      <PushKey x={0} y={0.35} width={1.24} height={0.19} label={telling && yes ? 'PUT IT AWAY' : 'SHOW MY OWNER KEY'} size={0.08} cap={yes ? '#5a3f0c' : '#262019'} ink={yes ? '#ffe9b8' : '#7d705a'} lit={yes ? 0.3 : 0} onPress={() => { if (!yes) return; if (!telling) toast('That is how it knows you.', { description: 'Type those twelve digits in here on anything else you play on. Anybody who has them is you.', duration: 9000 }); setTelling(!telling) }} />
    </group>
  </TouchContext.Provider>
}
