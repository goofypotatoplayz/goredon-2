import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group } from 'three'
import { Faint } from '@/lib/faint'
import { firstPersonOnly } from '@/lib/filming'
import { mod, type Power } from '@/lib/mod'
import { owner, spaced } from '@/lib/owner'
import { FEEL } from '@/lib/tuning'
import { THEME } from '@/lib/theme'
import { Text } from './GameText'
import { BoardButton, TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'

const ROWS: readonly { power: Power; name: string; how: string }[] = [
  { power: 'fly', name: 'Fly', how: 'WASD where you look, Space up, C down' },
  { power: 'hover', name: 'Hover', how: 'No weight. Stop, and you stay there' },
  { power: 'noclip', name: 'Noclip', how: 'Through walls and locked doors' },
  { power: 'unseen', name: 'Invisible', how: 'Nobody else can see you' },
]
type HatProps = { hatOn: boolean; onHat: () => void; /** Only ever for the one person */ crownOn: boolean; onCrown: () => void }
const useMod = () => useSyncExternalStore(mod.subscribe, mod.get, mod.get), useOwner = () => useSyncExternalStore(owner.subscribe, owner.get, owner.get)
const GOLD = '#f2b92e', GOLD_DIM = '#4a340a'

/** On the inside of the right wrist: turn your palm up to read it, and press it with the other hand. The watch has the left one. */
export function ModWristMenu({ controllers, fingerVisuals, hatOn, onHat, crownOn, onCrown }: HatProps & { controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>> }) {
  const now = useMod(), { on: owning } = useOwner(), root = useRef<Group>(null), touchables = useMemo(() => new Set<Touchable>(), [])
  useFrame(({ gl }) => {
    const node = root.current; if (!node) return
    const right = gl.xr.isPresenting ? controllers.find(c => c.visible && (c.userData.inputSource as XRInputSource | null)?.handedness === 'right') : undefined
    node.visible = !!right
    if (right) { node.position.copy(right.position); node.quaternion.copy(right.quaternion) } else node.position.y = -100
  })
  useFingertips(controllers, fingerVisuals, touchables, 'left')
  if (!now.on) return null
  const rows = [...ROWS.map(({ power, name }) => ({ name, lit: now[power], gold: false, press: () => mod.toggle(power) })), { name: 'Mod hat', lit: hatOn, gold: false, press: onHat }, ...(owning ? [{ name: 'Owner crown', lit: crownOn, gold: true, press: onCrown }, { name: 'Owner', lit: true, gold: true, press: () => owner.use(false) }] : [])], tall = rows.length * 0.2 + 0.02
  return <TouchContext.Provider value={touchables}>
    <group ref={firstPersonOnly.ref}><group ref={root} visible={false} name="mod-menu">
      <mesh position={[0, 0, 0.11]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.052, 0.056, 0.045, 24, 1, true]} /><meshStandardMaterial color="#15181c" roughness={0.7} side={2} /></mesh>
      <group position={[0, -0.105, 0.075]} rotation={[Math.PI / 2, 0, Math.PI]} scale={0.3}>
        <BoardButton y={0} width={0.36} height={0.17} label={now.menu ? 'CLOSE' : owning ? 'OWNER' : 'MOD'} fontSize={0.075} color={now.menu ? THEME.screenDim : owning ? GOLD : THEME.screen} textColor={now.menu ? THEME.text : THEME.ink} onPress={() => mod.showMenu(!now.menu)} />
        {now.menu && <>
          <mesh position={[0, 0.12 + tall / 2, 0]}><planeGeometry args={[0.86, tall]} /><meshBasicMaterial color={THEME.glass} transparent opacity={0.8} depthWrite={false} /></mesh>
          {rows.map(({ name, lit, gold, press }, i) => <BoardButton key={name} y={0.23 + (rows.length - 1 - i) * 0.2} width={0.8} height={0.17} color={gold ? lit ? GOLD : GOLD_DIM : lit ? THEME.screen : THEME.screenDim} onPress={press}>
            <Text raycast={() => {}} position={[-0.36, 0, 0.015]} fontSize={0.085} color={lit ? THEME.ink : THEME.text} anchorX="left" anchorY="middle">{name.toUpperCase()}</Text>
            <Text raycast={() => {}} position={[0.36, 0, 0.015]} fontSize={0.07} color={lit ? THEME.ink : THEME.quiet} anchorX="right" anchorY="middle">{lit ? 'ON' : 'OFF'}</Text>
          </BoardButton>)}
        </>}
      </group>
    </group></group>
  </TouchContext.Provider>
}

/** The same thing for anybody without a wrist. 8 opens it. */
export function ModPanel({ hatOn, onHat, crownOn, onCrown }: HatProps) {
  const now = useMod(), { yes, on: owning, key } = useOwner(), [asleep, setAsleep] = useState(false), [telling, setTelling] = useState(false)
  const wasAsleep = useRef(false)
  useEffect(() => { wasAsleep.current = asleep }, [asleep])
  useEffect(() => {
    const pressed = (event: KeyboardEvent) => {
      if (event.repeat || event.key !== '8' || event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return
      // An owner who has put it all away still has to be able to get at the switch
      const open = !(mod.get().on ? mod.get().menu : wasAsleep.current); if (mod.get().on) mod.showMenu(open); else if (owner.get().yes) setAsleep(open); else return
      if (open && document.pointerLockElement) document.exitPointerLock()
    }
    window.addEventListener('keydown', pressed)
    return () => window.removeEventListener('keydown', pressed)
  }, [])
  useEffect(() => { setTelling(false); if (owning) setAsleep(false) }, [owning, now.menu])
  if (now.on ? !now.menu : !yes || !asleep) return null
  const shut = () => { if (now.on) mod.showMenu(false); else setAsleep(false) }
  return <section aria-label="Moderator" className="unit absolute left-5 top-28 z-20 max-h-[calc(100dvh-12rem)] w-60 overflow-y-auto p-3 sm:left-8 lg:left-10">
    <p className="flex items-end justify-between border-b border-[var(--screen)]/35 pb-2 leading-none"><span className="font-stencil text-xl text-[var(--screen)]" style={yes ? { color: GOLD } : undefined}>{yes ? 'Owner' : 'Moderator'}</span><button type="button" onClick={shut} className="text-sm text-[var(--quiet)] hover:text-[var(--text)]">8 closes this</button></p>
    {yes && <div className="mt-3 grid gap-1.5 border-b border-[#f2b92e]/35 pb-3">
      <button type="button" aria-pressed={owning} onClick={event => { owner.use(!owning); if (owning) setAsleep(true); else mod.showMenu(true); event.currentTarget.blur() }} className="key text-left" style={owning ? { background: GOLD, color: '#241501' } : undefined}>
        <span className="flex justify-between text-sm font-medium"><span>Being the owner</span><span>{owning ? 'On' : 'Off'}</span></span>
        <span className="block text-xs opacity-75">{owning ? 'Infinite DNA, every monster, and all of this' : 'Just a player. Everything is put away'}</span>
      </button>
      {owning && <button type="button" aria-pressed={crownOn} onClick={event => { onCrown(); event.currentTarget.blur() }} className="key text-left" style={crownOn ? { background: GOLD, color: '#241501' } : undefined}>
        <span className="flex justify-between text-sm font-medium"><span>Owner&rsquo;s crown</span><span>{crownOn ? 'On' : 'Off'}</span></span>
        <span className="block text-xs opacity-75">There is only one of these</span>
      </button>}
      <button type="button" onClick={event => { setTelling(!telling); event.currentTarget.blur() }} className="key text-left">
        <span className="flex justify-between text-sm font-medium"><span>Owner key</span><span>{telling ? 'Hide' : 'Show'}</span></span>
        <span className="block text-xs opacity-75">{telling && key ? <><b className="block select-all pointer-events-auto text-base tracking-wider">{spaced(key)}</b>Type it into the owner stand on anything else you play on. Tell nobody.</> : 'For playing on something else'}</span>
      </button>
    </div>}
    {now.on && <div className="mt-3 grid gap-1.5">
      {[...ROWS.map(({ power, name, how }) => ({ name, how, lit: now[power], press: () => mod.toggle(power) })), { name: 'Moderator Hat', how: 'So they know who to ask', lit: hatOn, press: onHat }].map(({ name, how, lit, press }) => (
        <button key={name} type="button" aria-pressed={lit} onClick={event => { press(); event.currentTarget.blur() }} className="key text-left">
          <span className="flex justify-between text-sm font-medium"><span>{name}</span><span>{lit ? 'On' : 'Off'}</span></span>
          <span className="block text-xs opacity-75">{how}</span>
        </button>
      ))}
    </div>}
  </section>
}

/** An invisible moderator can still make out their own hands, just about */
export function FaintHands() {
  const { unseen } = useMod(), faint = useMemo(() => new Faint(), []), wait = useRef(0)
  useEffect(() => { wait.current = 0; return () => faint.clear() }, [unseen, faint])
  useFrame((_, dt) => {
    // Sleeves and gloves come and go, so it looks again now and then
    if (!unseen || (wait.current -= dt) > 0) return
    wait.current = 0.3
    for (const part of firstPersonOnly) if (part.name === 'own-arms') faint.fade(part, FEEL.mod.faintHands, ['wrist-watch', 'shrink-watch'])
  })
  return null
}
