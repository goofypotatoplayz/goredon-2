import { dnaText } from '@/lib/owner'
import { useEffect, useState, useSyncExternalStore } from 'react'
import type { CSSProperties } from 'react'
import { cargoHud, CRITICAL_HEALTH, FULL_HEALTH } from '@/lib/cargoRun'
import { FEEL } from '@/lib/tuning'
import { PromptBadge } from './PromptBadge'
import { either, gore } from '@/lib/fleshTone'

/** Where each set of claw marks went across the visor, clear of the middle where the aiming is done */
const CLAWED = ['right-[3%] top-[16%] rotate-[14deg]', 'left-[2%] top-[22%] -rotate-[20deg]', 'right-[20%] bottom-[2%] rotate-[62deg]']
const GASHES = [[8, 14, 88, 7], [32, 2, 98, 9], [57, 6, 92, 8], [80, 22, 80, 6]] as const
function VisorScratch({ place }: { place: string }) {
  return <svg aria-hidden viewBox="0 0 110 110" className={`visor-scratch absolute w-[clamp(7rem,17vw,15rem)] ${place}`}>
    {GASHES.map(([x, top, low, wide], i) => {
      const cut = (grow: number) => `M${x} ${top} Q${x + 7 + wide / 2 + grow} ${(top + low) / 2} ${x + 14} ${low} Q${x + 7 - wide / 2 - grow} ${(top + low) / 2} ${x} ${top}Z`
      return <g key={i}><path d={cut(3)} fill={gore('#dfe9f5')} opacity="0.5" /><path d={cut(0)} fill={gore('#0a2186')} opacity="0.88" /><path d={cut(-3)} fill={gore('#030a26')} opacity="0.9" /><path d={`M${x + 11} ${low - 16} v${14 + i * 5}`} stroke={gore('#10359c')} strokeWidth="2.2" strokeLinecap="round" opacity="0.85" /></g>
    })}
  </svg>
}

/** Health, gun and warnings on a flat screen. Headsets get theirs in 3D. */
export function CargoHud({ dna }: { dna: number | null }) {
  const hud = useSyncExternalStore(cargoHud.subscribe, cargoHud.get, cargoHud.get)
  const [aiming, setAiming] = useState(false)
  useEffect(() => {
    const change = () => setAiming(!!document.pointerLockElement)
    document.addEventListener('pointerlockchange', change)
    return () => document.removeEventListener('pointerlockchange', change)
  }, [])
  if (hud.dying) return null
  const critical = hud.health <= CRITICAL_HEALTH, low = hud.health <= 30
  return <div data-testid="cargo-hud" className="pointer-events-none absolute inset-0 z-20 select-none">
    {/* A fresh key restarts the flash on every blow */}
    {hud.hurt > 0 && <div key={hud.hurt} className="cargo-hurt absolute inset-0" />}
    {/* Whatever got hold of them left its marks */}
    {CLAWED.slice(0, hud.scratches).map(place => <VisorScratch key={place} place={place} />)}
    {critical && <>
      <div data-testid="critical-haze" className="cargo-critical absolute inset-0" />
      <p role="alert" className="cargo-warning absolute inset-x-0 top-[24%] px-4 text-center font-stencil text-4xl text-[#e2543f] [text-shadow:0_2px_3px_#0e100f] sm:text-6xl">WARNING: CRITICAL DAMAGE</p>
    </>}
    {hud.grip && <div data-testid="grip-prompt" style={{ '--plate': FEEL.grapple.plate } as CSSProperties} className="prompt absolute inset-x-0 bottom-48 mx-auto lg:bottom-36 w-[min(25rem,calc(100vw-2.5rem))] !px-5 !pb-4 !pt-3 text-center">
      <p className="text-lg leading-tight text-[#e9e4d6]">{hud.grip.name} would like a hug</p>
      <p className="mt-1 text-3xl font-semibold leading-tight">Mash <kbd className="cargo-key prompt-key hot px-3">A</kbd> to break free</p>
      <div role="meter" aria-label="Breaking free" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(hud.grip.effort * 100)} className="gauge mt-3 h-4"><div className="h-full w-full origin-left bg-[var(--screen)] transition-transform duration-100" style={{ transform: `scaleX(${hud.grip.effort})` }} /></div>
    </div>}
    {!hud.hidden && !hud.grip && hud.gun && <div aria-hidden className={`absolute left-1/2 top-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full ${hud.gun.locked ? 'bg-[#c8562c]' : 'bg-[#f1ead8]'} shadow-[0_0_3px_#0e100f]`} />}
    {hud.prompt && !hud.grip && <div className="absolute inset-x-0 top-[62%] px-4"><PromptBadge prompt={hud.prompt} /></div>}

    {/* A blood gauge off the medical locker. What is in it is the player's own. */}
    <div className="steel absolute bottom-20 left-5 w-[min(19rem,calc(100vw-2.5rem))] px-4 pb-3.5 pt-3 sm:left-8 lg:left-10">
      {hud.gun && !hud.grip && <div className="mb-3 border-b border-[#d9d0b8]/20 pb-3">
        <div className="flex items-baseline justify-between text-base leading-none text-[#dcb84a]"><span className="font-semibold">{hud.gun.name}</span><span className={hud.gun.locked ? 'text-[#e08258]' : 'text-[#b9b3a1]'}>{hud.gun.locked ? `Too hot, ${hud.gun.wait}s` : 'Mouse or G'}</span></div>
        <div className="gauge mt-2 h-2"><div className="h-full w-full origin-left" style={{ transform: `scaleX(${1 - hud.gun.heat})`, background: hud.gun.locked ? '#c8562c' : '#c9a227' }} /></div>
      </div>}
      <div className="flex items-end justify-between leading-none"><span className={`font-stencil text-4xl ${low ? 'text-[#e2543f]' : 'text-[#f1ead8]'}`}>{hud.health}<span className="ml-1 text-lg">HP</span></span><span className={`pb-0.5 text-base ${hud.safe ? 'text-[#dcb84a]' : 'text-[#b9b3a1]'}`}>{hud.hidden ? 'Locked in. It cannot open doors. Wave.' : hud.safe ? hud.health < FULL_HEALTH ? 'Behind the gate, walking it off' : 'Behind the gate' : dna === null ? '' : `${dnaText(dna)} DNA`}</span></div>
      <div role="meter" aria-label="Health" aria-valuemin={0} aria-valuemax={FULL_HEALTH} aria-valuenow={hud.health} className="gauge marked mt-2 h-5"><div className="h-full w-full origin-left transition-transform duration-200" style={{ transform: `scaleX(${hud.health / FULL_HEALTH})`, background: low ? 'linear-gradient(#e8893f,#8e2f22)' : either('linear-gradient(#c8403a,#6b0d10)', 'linear-gradient(#5b86d9,#1f3f96)') }} /></div>
    </div>

    {!aiming && !hud.grip && <p className="absolute inset-x-0 bottom-24 hidden text-center text-base text-[#d9d0b8] [text-shadow:0_1px_3px_#0e100f] sm:block">Click to look around with the mouse</p>}
  </div>
}
