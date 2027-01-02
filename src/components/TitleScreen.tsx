import type { ReactNode, RefObject } from 'react'
import { Mic, MicOff } from 'lucide-react'
import { NameForm } from './PlayerName'

/** The way in: a boarding docket with one tear-off slip for each place worth going. */
export function TitleScreen({ playerName, nameDraft, nameMissing, nameInput, onNameChange, onNameSave, micWanted, onMic, vr, onEnter }: {
  playerName: string
  nameDraft: string
  nameMissing: boolean
  nameInput: RefObject<HTMLInputElement | null>
  onNameChange: (name: string) => void
  onNameSave: () => void
  micWanted: boolean
  onMic: () => void
  vr: boolean
  onEnter: (where: 'ship' | 'cargo' | 'mall' | 'sandbox' | 'colossal' | 'lastcall' | 'clouds') => void
}) {
  return <div className="pointer-events-auto w-full max-w-[33rem]">
    <h1 className="title-rise sprayed font-stencil whitespace-nowrap w-max text-[clamp(3.4rem,16.5vw,7.75rem)] [@media(max-height:820px)]:text-[clamp(3.4rem,16.5vw,5.25rem)] leading-[0.8] text-[#d9d0b8]">GORE-DON</h1>
    <p className="title-rise mt-5 [@media(max-height:820px)]:mt-3 max-w-[24rem] text-balance text-2xl leading-tight text-[#d9d0b8] [animation-delay:90ms] sm:text-[1.7rem]">Three crates came aboard.<br />We signed for two.</p>

    <div className="title-rise paper relative mt-8 [@media(max-height:820px)]:mt-4 -rotate-[0.8deg] px-5 pb-5 pt-4 [@media(max-height:820px)]:pb-3 [@media(max-height:820px)]:pt-3 text-[#231f17] [animation-delay:180ms] sm:px-6">
      <div className="flex items-end justify-between border-b-2 border-[#231f17]/70 pb-2">
        <p className="font-stencil text-xl leading-none">Boarding docket</p>
        <p className="text-sm leading-none">CS-07, dock gate 3</p>
      </div>

      <div className="border-b border-dashed border-[#231f17]/45 py-4 [@media(max-height:820px)]:py-2">
        {playerName
          ? <p className="flex items-baseline gap-3"><span className="text-sm">Hand</span><span data-testid="docket-name" className="min-w-0 truncate font-marker text-3xl leading-none text-[#26418f]">{playerName}</span></p>
          : <NameForm paper input={nameInput} value={nameDraft} error={nameMissing} onChange={onNameChange} onSave={onNameSave} />}
      </div>

      <button type="button" onClick={onMic} aria-pressed={micWanted} className="group flex w-full items-center gap-3 border-b border-dashed border-[#231f17]/45 py-3 [@media(max-height:820px)]:py-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#26418f]">
        <span className="grid size-8 shrink-0 place-items-center border-2 border-[#231f17]/80 transition-colors group-hover:bg-[#231f17]/10">{micWanted ? <Mic className="size-4 text-[#26418f]" /> : <MicOff className="size-4" />}</span>
        <span className="leading-tight"><span className="block text-base font-semibold">{micWanted ? 'Radio on' : 'Radio off'}</span><span className="block text-sm text-[#231f17]/80">{micWanted ? 'Everyone in your room will hear you scream.' : 'Nobody hears you. You still hear them.'}</span></span>
      </button>

      <div className="mt-4 grid gap-3 [@media(max-height:820px)]:mt-2.5 [@media(max-height:820px)]:gap-2 sm:grid-cols-[1.25fr_1fr]">
        <Slip enter="cargo" onClick={() => onEnter('cargo')} title="Cargo hold" tone="bg-[#8e3524] text-[#f1e6cf] hover:bg-[#a33d29]">Three of them loose. Hide, shoot, bring back their DNA. Bring back yours too.</Slip>
        <Slip enter="ship" onClick={() => onEnter('ship')} title="Crew deck" tone="bg-[#c9a227] text-[#1c1a12] hover:bg-[#dab33a]">Jerry's shop, your belt, and a dummy who did nothing wrong.</Slip>
        <Slip enter="mall" onClick={() => onEnter('mall')} title="Be the Monster" tone="bg-[#2b1a1c] text-[#f1e6cf] hover:bg-[#40252a]">Vote for a dead mall, an arcade, a silo, a war, a laboratory, a strip mall, a whole Wild West town, a castle with something wrong with it, or something with water in it. Three minutes. One of you turns, at twice the size. Bring people.</Slip>
        <Slip enter="sandbox" onClick={() => onEnter('sandbox')} title="Sandbox" tone="bg-[#34553f] text-[#f1e6cf] hover:bg-[#40684d]">No clock. Be any monster, build a mess, climb in the cannon.</Slip>
        <Slip enter="colossal" onClick={() => onEnter('colossal')} title="Colossal" tone="bg-[#1f5f9c] text-[#f1f4f6] hover:bg-[#2970b4] sm:col-span-2">A bedroom in 1986, full of bricks. Build at your proper size, drawbridges and all, or press the button and live in it at a tenth of that. The giants can be climbed. They can also eat you. So can the hoover.</Slip>
        <Slip enter="lastcall" onClick={() => onEnter('lastcall')} title="Last Call" tone="bg-[#17110f] text-[#e9dcc3] hover:bg-[#2a1c17] sm:col-span-2">Dinner for up to twenty, in the dark, round one table. Three cups come out each round and one of them is poisoned. If the Waiter points at you, drink. If you would rather not, he has another way. Last one sat up wins.</Slip>
        <Slip enter="clouds" onClick={() => onEnter('clouds')} title="Clouds" tone="bg-[#7f8a8d] text-[#16191a] hover:bg-[#8f9a9c] sm:col-span-2">What is at the bottom of the hole in the cargo dock. Pull your arms off, put wings on, and see who has locked what in a chest. If the sky goes dark, something in it has five stones stuck in its back.</Slip>
      </div>
    </div>

    <p className="title-rise mt-5 text-base text-[#b9b3a1] [animation-delay:270ms]"><span className="font-semibold text-[var(--screen)]">{vr ? 'VR HEADSET MODE: ready' : 'VR HEADSET MODE: no headset found'}</span><br />{vr ? 'Pick a slip and it opens in the headset. You move with your arms. Your legs were not in the budget.' : 'A mouse and keyboard work too. They bite less.'}</p>
  </div>
}

function Slip({ enter, title, tone, onClick, children }: { enter: 'ship' | 'cargo' | 'mall' | 'sandbox' | 'colossal' | 'lastcall' | 'clouds'; title: string; tone: string; onClick: () => void; children: ReactNode }) {
  return <button type="button" data-enter={enter} onClick={onClick} className={`slip relative px-4 pb-3 pt-3 [@media(max-height:820px)]:py-2 text-left transition-[background-color,transform] duration-150 hover:-translate-y-0.5 active:translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#26418f] ${tone}`}>
    <span className="block font-stencil text-2xl leading-none">{title}</span>
    <span className="mt-1.5 block text-[0.95rem] leading-snug">{children}</span>
  </button>
}
