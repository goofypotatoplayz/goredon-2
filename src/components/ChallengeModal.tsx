import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { CHALLENGE_REWARDS, isChallengeRewardClaimable, type ChallengeDifficulty } from '@/lib/dailyReset'
import { payFor, timesFor } from '@/lib/curses'
import { CursePicker, useClimb } from './Curses'
import type { GameMap } from './MapTravel'

const CHALLENGES: { id: ChallengeDifficulty; name: string; detail: string }[] = [
  { id: 'easy', name: 'Easy', detail: 'Wide pads, short hops. A warm-up.' },
  { id: 'hard', name: 'Hard', detail: 'Small pads, long gaps, melt rising. The ones with a red X drop soon after you land.' },
  { id: 'impossible', name: 'Impossible', detail: 'Every pad drops and the melt is quick. There are demon horns at the top.' },
]

interface ChallengeModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  destination: GameMap
  selected: ChallengeDifficulty | null
  onSelect: (difficulty: ChallengeDifficulty) => void
  onReturnToShip: () => void
}

export function ChallengeModal({ open, onOpenChange, destination, selected, onSelect, onReturnToShip }: ChallengeModalProps) {
  const times = timesFor(useClimb().wanted)
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[60] bg-[#020407]/80 backdrop-blur-sm data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <Dialog.Content
          // Keep game movement keys (including Space) from hijacking the menu's own keyboard controls.
          onKeyDown={event => event.stopPropagation()}
          className="fixed left-1/2 top-1/2 z-[60] max-h-[calc(100dvh-2rem)] w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto unit p-5 text-[var(--text)] outline-none data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 sm:p-6"
        >
          <div className="flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="font-stencil text-3xl leading-none text-[var(--screen)]">The lift shaft</Dialog.Title>
              <Dialog.Description className="mt-1 text-sm text-[var(--quiet)]">Nobody turned the smelter off. Slap the button at the top and it pays.</Dialog.Description>
            </div>
            <Dialog.Close aria-label="Close" className="-mr-1 -mt-1 grid size-10 shrink-0 place-items-center rounded-[2px] text-[var(--quiet)] transition hover:bg-[#f1ead8]/10 hover:text-[#f1ead8] focus-visible:outline-2 focus-visible:outline-[#f1ead8]">
              <X className="size-5" />
            </Dialog.Close>
          </div>

          <div className="mt-5"><CursePicker /></div>
          <div className="mt-3 grid gap-3">
            {CHALLENGES.map(({ id, name, detail }) => {
              const isSelected = selected === id
              const isHere = destination === `challenge-${id}`
              const lava = id === 'impossible'
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onSelect(id)}
                  className={`key flex w-full items-center justify-between gap-4 !p-4 text-left ${lava ? 'key-warn' : ''}`}
                >
                  <span>
                    <span className={`block font-stencil text-xl leading-tight`}>{name}</span>
                    <span className="mt-1 block text-sm opacity-80">{detail}</span>
                  </span>
                  <span className="shrink-0 text-right text-sm">
                    <span className="block font-semibold">{open && !isChallengeRewardClaimable(id) ? 'Paid today' : `${payFor(id, times)} DNA`}</span>
                    <span className="mt-1 block">{isHere ? 'You are in it' : isSelected ? 'Last climbed' : `${CHALLENGE_REWARDS[id].height} m`}</span>
                  </span>
                </button>
              )
            })}
          </div>

          {destination !== 'ship' && (
            <button
              type="button"
              onClick={onReturnToShip}
              className="key key-warn mt-4 w-full !py-3 font-stencil text-lg"
            >
              Return to ship
            </button>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
