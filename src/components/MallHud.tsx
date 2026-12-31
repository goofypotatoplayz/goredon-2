import { readied } from '@/lib/beastHands'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { isTorn, LIMBS, sees, type Limb } from '@/lib/btm'
import { VENUE_IDS, VENUES } from '@/lib/mall'
import { limbs } from '@/lib/limbs'
import { mallHud, votesFor } from '@/lib/mallRun'
import { clock, headline } from './MallPlay'
import { SelfDestructKey } from './SelfDestruct'
import { either } from '@/lib/fleshTone'

export const useMallHud = () => useSyncExternalStore(mallHud.subscribe, mallHud.get, mallHud.get)
/** A little drawing of what they have left, like the outline on a butcher's wall */
function Cuts({ torn }: { torn: number }) {
  const cut = (limb: Limb) => isTorn(torn, limb), whole = '#8fb0e8', gone = 'none', line = (limb: Limb) => ({ fill: cut(limb) ? gone : whole, stroke: cut(limb) ? '#e2543f' : 'none', strokeWidth: 1.6, strokeDasharray: '3 2' })
  return <svg role="img" aria-label={(['left-arm', 'right-arm', 'left-eye', 'right-eye', 'belly', 'mouth'] as const).filter(cut).map(l => `${l.replace('-', ' ')} gone`).join(', ') || 'All in one piece'} viewBox="0 0 60 46" className="h-12 w-16 shrink-0">
    <circle cx="30" cy="10" r="8.5" {...line('head')} /><rect x="19" y="21" width="22" height="22" rx="9" {...line('torso')} />
    {/* Seen from behind, like everything else of theirs, so left is left */}
    {(['left-eye', 'right-eye'] as const).map((eye, i) => cut(eye) ? <path key={eye} d={`M${24.4 + i * 7} 6.4l4 4m0-4l-4 4`} stroke="#b8321f" strokeWidth="1.7" /> : <circle key={eye} cx={26.4 + i * 7} cy="8.4" r="2" fill="#1b2338" />)}
    <path d={cut('mouth') ? 'M25 14.5l2-1.6 2 1.8 2-1.8 2 1.8 2-1.6' : 'M26 14.3h8'} fill="none" stroke={cut('mouth') ? '#b8321f' : '#1b2338'} strokeWidth="1.5" strokeLinecap="round" />
    {cut('belly') && <path d="M30 32c-4 0-4 4 0 4s4 4 0 4-3 3 1 5" fill="none" stroke="#b8321f" strokeWidth="2.6" strokeLinecap="round" />}
    <path d="M14 21a4 4 0 0 1 4 5l-6 16a4 4 0 0 1-8-3l6-15a4 4 0 0 1 4-3Z" {...line('left-arm')} /><path d="M46 21a4 4 0 0 0-4 5l6 16a4 4 0 0 0 8-3l-6-15a4 4 0 0 0-4-3Z" {...line('right-arm')} />
  </svg>
}
/** BTM on a flat screen. Headsets get theirs in the air in front of them. */
export function MallHud() {
  const hud = useMallHud(), [aiming, setAiming] = useState(false), words = hud.phase === 'waiting' ? null : headline(hud), low = hud.health <= 30
  useEffect(() => { const change = () => setAiming(!!document.pointerLockElement); document.addEventListener('pointerlockchange', change); return () => document.removeEventListener('pointerlockchange', change) }, [])
  const hunt = hud.phase === 'hunt'
  const lost = useSyncExternalStore(limbs.subscribe, () => limbs.gone | (limbs.head ? 1 << LIMBS.indexOf('head') : 0), () => 0)
  return <div data-testid="mall-hud" data-role={hud.role} data-phase={hud.phase} className="pointer-events-none absolute inset-0 z-20 select-none">
    {/* A flat screen has no lens for each eye, so each has half of it */}
    {hunt && hud.role === 'survivor' && sees(hud.torn).map((fine, i) => !fine && <div key={i} data-testid={i ? 'blind-right' : 'blind-left'} className="absolute inset-y-0 w-1/2 bg-[#010208]" style={i ? { right: 0 } : { left: 0 }} />)}
    {hud.hurt > 0 && hunt && <div key={hud.hurt} className="cargo-hurt absolute inset-0" />}
    {(hud.held || hud.dying) && <div className="cargo-critical absolute inset-0" />}
    {hunt && !hud.sandbox && <div className="absolute inset-x-0 top-[5.5rem] text-center lg:top-4">
      <p data-testid="mall-clock" className={`font-stencil text-5xl leading-none tabular-nums [text-shadow:0_2px_3px_#0e100f] ${hud.left <= 30 ? 'text-[#e2543f]' : 'text-[#f1ead8]'}`}>{clock(hud.left)}</p>
      <p className="mt-1 text-base text-[#d9d0b8] [text-shadow:0_1px_3px_#0e100f]">{hud.solo ? 'Looking round' : `${hud.alive} of ${hud.prey} still in one piece`}{hud.overtime ? '. Overtime' : hud.role !== 'watching' && !hud.solo && `. Ping in ${hud.nextPing}`}</p>
    </div>}
    {words && <div role="status" className="absolute inset-x-0 top-[34%] px-4 lg:top-[25%] text-center [text-shadow:0_2px_4px_#0e100f]"><p className={`font-stencil text-4xl leading-none lg:text-6xl ${words.bad ? 'text-[#e2543f]' : 'text-[#f1ead8]'}`}>{words.title}</p>{words.below && <p className="mt-3 text-xl text-[#e9e4d6]">{words.below}</p>}</div>}
    {hud.gun && <p data-testid="gun-says" className={`absolute inset-x-0 bottom-32 text-center font-stencil text-2xl [text-shadow:0_1px_3px_#0e100f] ${readied(hud.gun) ? 'text-[#f1ead8]' : 'text-[#e2543f]'}`}>{hud.gun}</p>}
    {hunt && (hud.role === 'monster' || hud.form) && <div aria-hidden className="absolute left-1/2 top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#e2543f] shadow-[0_0_3px_#0e100f]" />}
    {hunt && hud.role === 'survivor' && !hud.dying && <div className="steel absolute bottom-20 left-5 flex w-[min(21rem,calc(100vw-2.5rem))] items-center gap-3 px-4 pb-3.5 pt-3 sm:left-8 lg:left-10">
      <Cuts torn={hud.torn | lost} />
      <div className="min-w-0 flex-1">
        <p className={`font-stencil text-4xl leading-none ${low ? 'text-[#e2543f]' : 'text-[#f1ead8]'}`}>{hud.health}<span className="ml-1 text-lg">HP</span></p>
        <div role="meter" aria-label="Health" aria-valuemin={0} aria-valuemax={100} aria-valuenow={hud.health} className="gauge marked mt-2 h-4"><div className="h-full w-full origin-left transition-transform duration-200" style={{ transform: `scaleX(${hud.health / 100})`, background: low ? 'linear-gradient(#e8893f,#8e2f22)' : either('linear-gradient(#c8403a,#6b0d10)', 'linear-gradient(#5b86d9,#1f3f96)') }} /></div>
      </div>
    </div>}
    {hunt && !hud.sandbox && hud.role !== 'watching' && !hud.dying && <SelfDestructKey />}
    {hunt && hud.role === 'watching' && !hud.dying && <p className="absolute inset-x-0 bottom-32 px-4 text-center text-lg text-[#d9d0b8] [text-shadow:0_1px_3px_#0e100f]">You are out of this one. It ends when they are, or when the clock is.</p>}
    {hud.phase === 'waiting' && (hud.countdown ? <div data-testid="vote-countdown" role="timer" className="absolute inset-x-0 top-[5.5rem] px-4 text-center [text-shadow:0_2px_4px_#0e100f] lg:top-5">
      <p className="text-lg text-[#e9e4d6]">Leaving in</p><p className={`font-stencil text-7xl leading-none tabular-nums ${hud.countdown <= 3 ? 'text-[#e2543f]' : 'text-[#f1ead8]'}`}>{hud.countdown}</p>
      <p className="mt-1 text-base text-[#d9d0b8]">{VENUE_IDS.filter(v => votesFor(hud.votes, v)).map(v => `${VENUES[v].name} ${votesFor(hud.votes, v)}`).join(', ')}{hud.mine ? '. You can still change your mind.' : '. Vote before it goes.'}</p>
    </div> : <p className="absolute inset-x-0 bottom-32 px-4 text-center text-lg text-[#e9e4d6] [text-shadow:0_1px_3px_#0e100f]">Vote for a map. Press the red button on its stand. The first vote starts ten seconds.</p>)}
    {!aiming && !words && <p className="absolute inset-x-0 bottom-24 hidden text-center text-base text-[#d9d0b8] [text-shadow:0_1px_3px_#0e100f] sm:block">Click to look around with the mouse</p>}
  </div>
}
/** What a survivor's watch has to say for itself during a hunt */
export function NoInternet() {
  return <div data-testid="no-internet" className="grid place-items-center border border-[var(--warn)]/50 bg-black/60 px-4 py-10 text-center">
    <svg aria-hidden viewBox="0 0 64 48" className="h-16 text-[var(--warn)]"><g fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round"><path d="M6 18a38 38 0 0 1 52 0M16 28a24 24 0 0 1 32 0M26 37a10 10 0 0 1 12 0" opacity=".45" /><path d="M10 4l44 40" /></g></svg>
    <p className="mt-4 font-stencil text-4xl leading-none text-[var(--warn)]">NO INTERNET</p><p className="mt-2 text-base text-[var(--quiet)]">Try again when nothing is trying to eat you.</p>
  </div>
}
