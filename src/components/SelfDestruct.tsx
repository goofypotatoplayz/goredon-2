import { useEffect, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Group, MathUtils, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import { uiClick } from '@/lib/uiAudio'
import { firstPersonOnly } from '@/lib/filming'
import { buzz } from '@/lib/haptics'
import { mallHud, mallRun } from '@/lib/mallRun'
import { FONTS, Text } from './GameText'

/**
 * THE RED BUTTON. Everybody in a hunt has one on their wrist, whichever side they are on. Whoever leans on it for long enough
 * goes everywhere. A survivor is out of it; if it is the Monster, everybody still about has won. It has to be held, since
 * nobody ought to find out what it does by scratching their arm.
 */
const nothing = () => {}
/** Seconds of leaning on it */
export const ARMED_IN = 1.4
const live = () => { const hud = mallHud.get(); return hud.phase === 'hunt' && !hud.sandbox && hud.role !== 'watching' && !hud.dying }

/** On the page: how long it has been held, 0 to 1, and what starts and stops it */
function useLean() {
  const [held, setHeld] = useState(0), since = useRef(0), going = useRef(0)
  const stop = () => { since.current = 0; cancelAnimationFrame(going.current); setHeld(0) }
  const start = () => {
    if (since.current || !live()) return
    since.current = performance.now(); uiClick()
    const tick = () => { if (!since.current) return; const far = (performance.now() - since.current) / 1000 / ARMED_IN; if (far >= 1 || !live()) { stop(); if (far >= 1) mallRun.selfDestruct(); return } setHeld(far); going.current = requestAnimationFrame(tick) }
    going.current = requestAnimationFrame(tick)
  }
  useEffect(() => () => cancelAnimationFrame(going.current), [])
  return { held, start, stop }
}
/** On the flat watch */
export function SelfDestruct() {
  const { held, start, stop } = useLean()
  return <div className="mt-4 border border-[var(--warn)]/60 bg-black/60 p-4 text-center">
    <button type="button" data-own-click data-testid="self-destruct" aria-label="Self-destruct. Hold it down." onPointerDown={e => { if (e.button === 0) start() }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onBlur={stop} onContextMenu={e => e.preventDefault()} onKeyDown={e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) start() } }} onKeyUp={stop}
      className="relative mx-auto grid size-28 touch-none select-none place-items-center overflow-hidden rounded-full border-4 border-[#3b3a35] bg-[#a81c12] font-stencil text-2xl leading-none text-[#f6e9d8] shadow-[inset_0_-10px_0_#6d0f09] active:translate-y-1 active:shadow-[inset_0_-4px_0_#6d0f09]">
      <span aria-hidden className="absolute inset-x-0 bottom-0 bg-[#ff5a3c]" style={{ height: `${held * 100}%` }} /><span className="relative">BOOM</span>
    </button>
    <p className="mt-3 font-stencil text-2xl leading-none text-[var(--warn)]">SELF-DESTRUCT</p>
    <p className="mt-2 text-base text-[var(--quiet)]">{mallHud.get().role === 'monster' ? 'Hold it down. You blow up, and they win.' : 'Hold it down. You blow up, and you are out.'}</p>
  </div>
}
/** The same button, for a flat screen: held down with a loose mouse or a thumb, or with Backspace while the mouse is busy looking about */
export function SelfDestructKey() {
  const { held, start, stop } = useLean(), now = useRef({ start, stop })
  useEffect(() => { now.current = { start, stop } })
  useEffect(() => {
    const typing = (e: KeyboardEvent) => e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)
    const down = (e: KeyboardEvent) => { if (e.key !== 'Backspace' || e.repeat || typing(e)) return; e.preventDefault(); now.current.start() }, up = (e: KeyboardEvent) => { if (e.key === 'Backspace') now.current.stop() }, away = () => now.current.stop()
    window.addEventListener('keydown', down); window.addEventListener('keyup', up); window.addEventListener('blur', away)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', away) }
  }, [])
  return <><button type="button" data-own-click data-testid="self-destruct-corner" aria-label="Self-destruct. Hold it down, or hold Backspace." onPointerDown={e => { if (e.button === 0) start() }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={e => e.preventDefault()} className="pointer-events-auto absolute left-5 top-28 flex touch-none select-none items-center gap-3 text-left sm:left-8">
    <span aria-hidden className="block size-11 rounded-full border-4 border-[#d8a51e] bg-[#b51d12] shadow-[inset_0_-5px_0_#6d0f09]" /><span className="[text-shadow:0_1px_3px_#0e100f]"><span className="block font-stencil text-lg leading-none text-[#ff5a3c]">SELF-DESTRUCT</span><span className="block text-sm text-[#d9d0b8]">Hold it, or Backspace</span></span>
  </button>{held > 0 && <div role="status" data-testid="self-destructing" className="absolute inset-x-0 bottom-40 mx-auto w-64 text-center [text-shadow:0_1px_3px_#0e100f]"><p className="font-stencil text-3xl leading-none text-[#ff5a3c]">SELF-DESTRUCT</p><div className="mt-2 h-3 border border-[#ff5a3c]/70 bg-black/70"><div className="h-full bg-[#ff5a3c]" style={{ width: `${held * 100}%` }} /></div></div>}</>
}

/** On the wrist in a headset, next to the watch, or where a Monster's watch would be. The other hand leans on it. */
export function SelfDestructWatch({ controllers }: { controllers: Group[] }) {
  const root = useRef<Group>(null), cap = useRef<Mesh>(null), glow = useRef<MeshStandardMaterial>(null), gl = useThree(s => s.gl), [v] = useState(() => ({ at: new Vector3(), tip: new Vector3(), held: 0, spent: false, felt: 0, role: '' })), [words, setWords] = useState('')
  useFrame(({ clock }, delta) => {
    const n = root.current; if (!n) return
    const side = (name: string) => controllers.find(c => c.visible && (c.userData.inputSource as XRInputSource | undefined)?.handedness === name), left = side('left'), right = side('right')
    n.visible = gl.xr.isPresenting && live() && !!left; if (!n.visible || !left) { v.held = 0; return }
    const monster = mallHud.get().role === 'monster', size = mallRun.size, say = monster ? 'THEY WIN' : 'YOU ARE OUT'; if (say !== words) setWords(say)
    // Further up the arm than the watch, and on top of whatever a Monster has for a wrist
    left.updateWorldMatrix(true, false); n.position.set(0, monster ? 0.1 : 0.07, monster ? 0.12 : 0.125).applyMatrix4(left.matrixWorld); left.getWorldQuaternion(n.quaternion); n.scale.setScalar(size)
    const near = right ? v.tip.set(0, 0, -0.09).applyMatrix4(right.matrixWorld).distanceTo(n.position) / size : 9, on = near < 0.075
    if (!on) v.spent = false
    v.held = on && !v.spent ? v.held + delta / ARMED_IN : 0
    if (cap.current) cap.current.position.y = MathUtils.damp(cap.current.position.y, on ? 0.012 : 0.022, 20, delta)
    if (glow.current) glow.current.emissiveIntensity = v.held ? 1.2 + Math.sin(clock.elapsedTime * (12 + v.held * 40)) * 0.8 : 0.35
    if (v.held && clock.elapsedTime - v.felt > 0.13 - v.held * 0.07) { v.felt = clock.elapsedTime; buzz('both', 0.25 + v.held * 0.75, 40) }
    if (v.held >= 1) { v.held = 0; v.spent = true; mallRun.selfDestruct() }
  })
  return <group ref={firstPersonOnly.ref}><group ref={root} visible={false} name="self-destruct-watch">
    <mesh raycast={nothing}><boxGeometry args={[0.092, 0.016, 0.092]} /><meshStandardMaterial color="#d8a51e" roughness={0.7} /></mesh><mesh position={[0, 0.006, 0]} raycast={nothing}><cylinderGeometry args={[0.036, 0.038, 0.016, 20]} /><meshStandardMaterial color="#23231f" roughness={0.8} /></mesh>
    <mesh ref={cap} position={[0, 0.022, 0]} raycast={nothing}><cylinderGeometry args={[0.027, 0.03, 0.018, 20]} /><meshStandardMaterial ref={glow} color="#c01c10" emissive="#ff2a12" emissiveIntensity={0.35} roughness={0.45} /></mesh>
    <group position={[0, 0.0085, 0.047]} rotation={[-Math.PI / 2, 0, 0]}><Text raycast={nothing} position={[0, -0.006, 0]} font={FONTS.stencil} fontSize={0.0125} color="#ff5a3c" anchorX="center" anchorY="top" outlineWidth={0.001} outlineColor="#0b0a08">SELF-DESTRUCT</Text><Text raycast={nothing} position={[0, -0.021, 0]} fontSize={0.009} color="#d9d0b8" anchorX="center" anchorY="top" outlineWidth={0.0008} outlineColor="#0b0a08">{`HOLD. ${words}`}</Text></group>
  </group></group>
}
