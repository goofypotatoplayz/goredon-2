import { useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Lock } from 'lucide-react'
import type { Group } from 'three'
import { BEAST_IDS, BEASTS, beastOpen, type Beast } from '@/lib/beasts'
import { costTo, type Rank } from '@/lib/levels'
import { MonsterFigure, useBeast } from './TheMonster'

export const portraitOf = (id: Beast) => `/textures/btm/portrait-${id}.webp`
/** Turns on the spot, a little each way, so both hands get seen */
function Turning({ beast }: { beast: Beast }) {
  const root = useRef<Group>(null)
  useFrame(({ clock }) => { if (root.current) root.current.rotation.y = Math.sin(clock.elapsedTime * 0.42) * 0.55 })
  return <group ref={root} position={[0, beast === 'subject09' ? 0.42 : beast === 'outlaw' ? 0.12 : beast === 'enforcer' || beast === 'guard' ? 0.1 : -0.12, 0]} scale={beast === 'subject09' ? 0.6 : beast === 'outlaw' ? 0.84 : beast === 'enforcer' ? 0.86 : beast === 'guard' ? 0.72 : beast === 'dredge' || beast === 'coil' ? 0.92 : beast === 'gantry' ? 0.76 : beast === 'gunner' ? 0.9 : 1}><MonsterFigure beast={beast} /></group>
}
/** What level somebody is on, what the next one costs, and somewhere to pay */
export function LevelBar({ rank, onLevel, busy }: { rank: Rank; onLevel: (many: number) => void; busy?: boolean }) {
  const key = 'key !px-2 !py-2 text-center text-sm leading-tight disabled:cursor-not-allowed disabled:opacity-45'
  return <div>
    <p className="flex items-baseline justify-between gap-3"><span className="font-stencil text-2xl leading-none text-[var(--screen)]">Level {rank.level}</span><span className="text-xs text-[var(--quiet)]">{rank.price ? `${rank.coins.toLocaleString('en-GB')} DNA in the bank` : 'As far as it goes'}</span></p>
    <div role="progressbar" aria-label="DNA towards the next level" aria-valuemin={0} aria-valuemax={rank.price || 1} aria-valuenow={rank.price ? Math.min(rank.coins, rank.price) : 1} className="mt-2 h-2 overflow-hidden rounded-[1px] border border-[var(--screen)]/35 bg-black/50"><div className="h-full bg-[var(--screen)]" style={{ width: `${rank.share * 100}%` }} /></div>
    {!!rank.price && <div className="mt-2 grid grid-cols-2 gap-1.5">
      <button type="button" disabled={busy || rank.coins < rank.price} onClick={() => onLevel(1)} className={key}>Buy level {rank.level + 1}<span className="block text-xs text-[var(--screen)]">{rank.price} DNA</span></button>
      <button type="button" disabled={busy || rank.many < 2 || rank.coins < rank.manyPrice} onClick={() => onLevel(rank.many)} className={key}>Buy {rank.many} at once<span className="block text-xs text-[var(--screen)]">{rank.manyPrice.toLocaleString('en-GB')} DNA</span></button>
    </div>}
  </div>
}
/** Under Wear: who you turn into when it is your turn to be the Monster */
export function MonsterPicker({ rank, beast, onBeast, onLevel, ready }: { rank: Rank; beast: Beast; onBeast: (id: Beast) => void; onLevel: (many: number) => void; ready: boolean }) {
  // Looking at one that is locked does not put it on
  const [looking, setLooking] = useState<Beast | null>(null), shown = looking ?? beast, facts = BEASTS[shown], locked = !beastOpen(shown, rank.level), here = useBeast(shown)
  const pick = (id: Beast) => { if (beastOpen(id, rank.level)) { setLooking(null); onBeast(id) } else setLooking(id) }
  return <section aria-labelledby="monster-title" className="rounded-[2px] border border-[var(--screen)]/35 bg-black/35 p-3">
    <div className="flex items-end justify-between gap-3"><h2 id="monster-title" className="font-stencil text-2xl leading-none text-[var(--screen)]">Monster</h2><span className="text-sm text-[var(--quiet)]">You are level {rank.level}</span></div>
    <div className="relative mt-3 h-60 overflow-hidden rounded-[2px] border border-[var(--screen)]/20 bg-[#0c0d0c]">
      <Canvas dpr={[1, 1.5]} camera={{ position: [0, 0.3, 3.35], fov: 38, near: 0.1 }} onCreated={({ camera }) => camera.lookAt(0, 0.12, 0)}>
        <hemisphereLight args={['#aeb6b4', '#3a332a', 1.5]} /><directionalLight position={[3, 4, 3]} intensity={3.8} color="#ffeeda" /><directionalLight position={[-4, 2, -3]} intensity={2.6} color="#9fb6cc" />
        <group visible={!locked || here}><Turning key={shown} beast={shown} /></group>
      </Canvas>
      {!here && <p className="absolute inset-0 grid place-items-center text-sm text-[var(--quiet)]">Hauling it up</p>}
      <p className="absolute left-0 top-0 bg-[#0c0d0c]/85 px-2.5 py-1.5 text-sm text-[var(--text)]" aria-live="polite">{locked ? 'Not yours yet' : 'Equipped'}</p>
      <div className="absolute inset-x-0 bottom-0 bg-[#0c0d0c]/85 px-2.5 pb-2 pt-1.5"><p className="font-stencil text-xl leading-none text-[var(--text)]">{facts.name}</p><p className="mt-1 text-xs leading-snug text-[var(--text)]/80">{facts.blurb}</p></div>
    </div>
    <ul className="mt-2 grid grid-cols-3 gap-1.5">{BEAST_IDS.map(id => {
      const open = beastOpen(id, rank.level), on = id === beast
      return <li key={id}><button type="button" disabled={!ready} onClick={() => pick(id)} aria-pressed={on} aria-label={`${BEASTS[id].name}, ${on ? 'equipped' : open ? 'equip' : `locked until level ${BEASTS[id].level}`}`} className={`key block w-full !p-1 text-left ${id === shown && !on ? 'outline outline-1 outline-[var(--quiet)]' : ''}`}>
        <span className="relative block aspect-[4/5] overflow-hidden bg-[#0c0d0c]"><img src={portraitOf(id)} alt="" className={`size-full object-cover ${open ? '' : 'opacity-35 grayscale'}`} />{!open && <Lock aria-hidden className="absolute left-1/2 top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 text-[#f1ead8]" />}</span>
        <span className="mt-1.5 block truncate px-0.5 text-sm font-medium leading-tight">{BEASTS[id].name}</span><span className="block px-0.5 pb-0.5 text-xs leading-tight opacity-80">{on ? 'Equipped' : open ? 'Equip' : `Level ${BEASTS[id].level}`}</span>
      </button></li>
    })}</ul>
    {locked && <div className="mt-3"><LevelBar rank={rank} onLevel={onLevel} busy={!ready} /><p className="mt-2 text-xs text-[var(--text)]/80">{facts.name} opens at level {facts.level}. That is {costTo(rank.level, facts.level).toLocaleString('en-GB')} DNA from here.</p></div>}
    {!locked && <p className="mt-2 text-xs text-[var(--text)]/75">When it is your turn in Be the Monster, this is what you turn into.</p>}
  </section>
}
