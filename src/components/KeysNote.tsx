import { useEffect, useState, useSyncExternalStore } from 'react'
import type { Cosmetic, GearId } from '@/lib/cosmetics'
import type { Beast } from '@/lib/beasts'
import { mallHud } from '@/lib/mallRun'
import { mod } from '@/lib/mod'
import { owner } from '@/lib/owner'
import type { Level } from '@/lib/soundscape'

/** Pieces of yourself. Nobody else can have them off you, unless they are a monster. */
const OWN_LIMBS = [['Hold , or .', 'your left arm, or your right. It stretches, and then it comes off'], ['Hold /', 'your head comes off, and you stay in it, for six seconds. / by your neck puts it back. If it is on backwards, hold it again'], ['; holding an arm', 'puts it on. Room for four. Look down for the bottom two. With empty hands, takes the last one off'], ["'", 'be the arm you dropped: WASD, F picks up, click slaps. Once to go, once more to come back'], ['\\', 'with an arm on both of the bottom two: stand up on them, and run. Again to get down'], [']', 'spare arms take what you are holding, or let go']] as const
/** And of monsters, where anybody can do anything to anybody with them */
const LIMB_KEYS = [...OWN_LIMBS, ['Click or G', 'saw, shotgun, claw, hook or glove, if you are wearing one. They work on people']] as const
const KEYS: Record<Exclude<Level, 'silo' | 'arcade' | 'liner' | 'park' | 'warzone' | 'laboratory' | 'stripmall' | 'wildwest' | 'manor' | 'shop'>, readonly (readonly [string, string])[]> = {
  ship: [['WASD', 'walk'], ['Drag', 'or ← and →, to look round'], ['Q then E', 'swing your arms, like you mean it'], ['C', 'slide'], ['Space', 'jump'], ['Hold Space', 'facing a wall: climb it. With S, back down'], ['R', 'hit the dummy (he forgives you)'], ['F', 'pick up anything, or anybody. F again throws it'], ...LIMB_KEYS, ['Y', 'torch'], ['V', 'video camera']],
  cargo: [['WASD', 'walk'], ['C', 'slide'], ['F', 'lockers (nothing can open yours), gun rack, and anything lying about upstairs'], ['F or click', 'in the office upstairs: whichever button you are looking at'], ['Click', 'upstairs with no gun: a punch'], ['Hold Space', 'facing a wall: climb it. With S, back down'], ['F by a cart', 'get in, or press the button for one'], ['Driving', 'WASD, Space stops it, G honks, R is the radio. F gets out'], ['1 to 6', 'belt'], ['Hold mouse', 'fire'], ['A', 'fight it off, politely or not'], ['Up close', 'to a monster, hold , or . for its arm. Long ones reach further. Two on the bottom run faster'], ['Spare arms', 'on the table in the safe zone. All five work on what is out there'], ...LIMB_KEYS, ['; by the trophies', 'in the lobby, holding a bit of a monster: hang it up'], ['Y', 'torch'], ['Esc', 'free the mouse']],
  mall: [['WASD', 'walk (needs arms)'], ['Q then E', 'swing them, while you have them'], ...LIMB_KEYS, ['Space', 'jump'], ['Hold Space', 'facing a wall: climb it. With S, back down'], ['In water', 'Space up, C down'], ['Click', 'a stand to vote, a keypad, a shop gate, a parked car. In the castle: books, chains, gold, the bell rope'], ['F', 'pick up anything, or anybody. F again throws it'], ['Hold Backspace', 'self-destruct. It means it'], ['Y', 'torch'], ['Esc', 'free the mouse']],
  sandbox: [['WASD', 'walk'], ['Mouse', 'look'], ...LIMB_KEYS, ['Hold Space', 'facing a wall: climb it. With S, back down'], ['Click', 'buttons and levers. Past the line, a punch'], ['F by a cart', 'get in, or press the button for one'], ['Bricks', 'F picks one up, click puts it on, R turns it. SHIFT and click breaks things'], ['Built it?', 'F by the seat, E starts it, WASD, SPACE and C, SHIFT for jets, click for darts'], ['Driving', 'WASD, Space stops it, G honks, R is the radio. F gets out'], ['F', 'pick up anything, or anybody. F again throws it'], ['Y', 'torch'], ['Esc', 'free the mouse']],
  colossal: [['WASD', 'walk'], ['Mouse', 'look'], ['F', 'whatever you are looking at: bricks, buttons, levers, cars, small people. F again lets go, or throws'], ['Hold F', 'on a brick that is on: pull it off'], ['R', 'turn the brick'], ['Hold mouse', 'or G, then Q or E: swing. Bricks come off, and so do vehicles'], ['Holding somebody', 'T throws them. Hold X to eat them. Hold the mouse three seconds to squeeze'], ['B', 'winds up a robot to go and shoot small people'], ['Small, F by a rack', 'a knife, then a gun. The mouse uses them. The tin next to it is drawing pins, for climbing'], ['Blue paper', 'by the brick machine, F: a castle, a ramp or a fort, and it builds itself'], ['A seat you built', 'small: F gets in and out, E starts it. WASD drives, Space up and C down if there is a rotor, Shift for jets, the mouse for darts'], ['On a giant', 'knife, eight times in the one place on the front of them, then F to climb in'], ['Small, F by anything', 'with a motor in it: get in. F gets out'], ['Driving', 'WASD, R is the radio. If it flies, Space up, C down. If it has a gun, the mouse'], ['Hold Space', 'facing a wall, or a giant: climb it'], ['In the airliner', 'walk about, like you paid for it. F at the front flies it'], ['Holding food', 'X eats bricks and vehicles as well'], ['F by a window', 'slides it, or pulls the cord on the blinds. Throw something for the rest'], ...OWN_LIMBS, ['Eaten', 'hold F on the teeth, quickly. If it swallows, climb the bootlace and try again, or F on all three sore places'], ['Hoovered', 'up the circuit boards, and hold F on the flap. Or walk into the fan'], ['Esc', 'free the mouse']],
  lastcall: [['Mouse', 'look'], ...OWN_LIMBS, ['F', 'take the cup you are looking at, when he says so. F again drinks it'], ['R', 'put it back, and think'], ['B', 'hit the bell. Whoever has not drunk has three seconds. Once a round'], ['T', 'your brass token: he swaps two cups. You get one'], ['Dead', 'WASD, Q and E drift about. Nobody can hear you'], ['Esc', 'free the mouse']],
  clouds: [['WASD', 'walk'], ['Hold , or .', 'your left arm, or your right. Both have to come off'], ['F then ;', 'a wing off the rack, and into the shoulder. Twice'], ['Jump off', 'with both on, and you fly where you look. W dives, S pulls up, A and D bank'], ['R', 'your hands turn into wings, and back into hands'], ['Space', 'flaps. With your wings out, it lights the jets'], ['Click or F', 'levers, chests, whatever is stood over them, and stones out of anything you are stood on'], ['Hoops', 'through the first one starts the clock'], ['B', 'brings the storm on early'], ['J', 'brings the big wind on early'], ['F', 'pick up anything. F again throws it'], ...OWN_LIMBS.slice(1), ['Y', 'torch'], ['Esc', 'free the mouse']],
  challenge: [['WASD', 'walk'], ['Space', 'jump'], ['C', 'slide'], ['F', 'press the button at the top, or pick up an arm. F again throws it'], ...OWN_LIMBS, ['Y', 'torch']],
}
type Key = readonly [string, string]
/** There is one of those wherever anybody is */
const BOX_KEYS: readonly Key[] = [['DNA machine', 'click its buttons. A box with your name on it: click that, and the tag comes off']]
const MONSTER_KEYS: readonly Key[] = [['WASD', 'walk'], ['Space', 'jump. Held against a wall, climb it'], ['Hold mouse', 'or G: grab and pull. Aim at an arm, an eye, a belly, a head'], ['Click', 'a mouth, to punch it'], ['F, then a wall', 'pick somebody up, and walk along the wall with them against it. It takes them down to the bone'], ['Hold , or .', 'pull your own arm off, and leave it for somebody. Nobody can do it for you']]
/** What only one of them can do. Nobody needs to read about the rest. */
const BEAST_KEYS: Record<Beast, readonly Key[]> = {
  peanut: [], molten: [['Hold mouse', 'heats the iron hand. Let go to use it']], dredge: [['Click', 'throws the anchor']], coil: [['Hold mouse', 'winds a spring. Let go to fire it']], gantry: [['Hold mouse', 'up close, runs its wires']],
  gunner: [['R', 'works the pump'], ['Click', 'fires']],
  subject09: [['WASD', 'flat out, straight up walls, and on across the ceiling. Let go to drop'], ['C', 'on all fours'], ['Space', 'leaps'], ['Hold mouse', 'the saw']],
  enforcer: [['Hold mouse', 'at a wall or roof, however far: both hooks, and reel yourself in'], ['Hold mouse', 'at somebody, however far: hook their head. Let go to rip it off']],
  outlaw: [['Click', 'spins the gun, and then it goes off (A, in a headset)'], ['R', 'six more, whenever you like'], ['Aim at', 'walls. It comes off them, six times']],
  guard: [['Hold Space', 'flies, wherever you are looking (A, in a headset)'], ['R', 'slams the floor. It opens, and they come out (either trigger, in a headset)']],
}
/** One who has put it all away */
const OWNER_KEYS: readonly Key[] = [['8', 'owner menu']]
const MOD_KEYS: readonly Key[] = [['8', 'moderator menu'], ['Flying', 'WASD where you look, Space up, C down']]
const AFTER: readonly Key[] = [['Hold Backspace', 'self-destruct. They win'], ['F', 'bodies, and whatever else is about'], ['Y', 'torch']]
/** Whose mouse button is something other than a hand. All of them still have one of those, and it is on G. */
const ARMED: readonly Beast[] = ['molten', 'dredge', 'coil', 'gantry', 'gunner', 'subject09', 'enforcer', 'outlaw'], BARE_HAND: Key = ['Hold G', 'your bare hand: takes hold, and pulls until it comes off. Aim at an arm, an eye, a belly, a head']
/** Subject-09 has its own way of getting about */
const monsterKeys = (beast: Beast) => [...(beast === 'subject09' ? MONSTER_KEYS.slice(4) : ARMED.includes(beast) ? [...MONSTER_KEYS.slice(0, 2), ...MONSTER_KEYS.slice(4)] : MONSTER_KEYS), ...(ARMED.includes(beast) ? [BARE_HAND] : []), ...BEAST_KEYS[beast], ...AFTER]
const GEAR_KEYS: Record<GearId, readonly (readonly [string, string])[]> = { shadowpet: [], toybus: [['7', 'the toy bus, out and away again'], ['Hold click', 'it honks, and drives where you look']], guitar: [['U', 'bass off your back, and back again'], ['Click or G', 'play it. You know one song']], bubblegun: [['Hold X', 'bubbles. They do nothing']], moltenglove: [['Hold Z', 'the glove glows. That is all it does']], anchorfidget: [['N', 'anchor into your hand, and back on your arm'], ['Click', 'swing it']], minijackpot: [['K', 'toy monster off your arm, and back on it'], ['Hold click', 'he flies. Let go and he comes back']], babyap3x: [['L', 'Baby Apex down off your shoulder, and back up on it'], ['I', 'pick him up by the arm. I again throws him'], ['Hold O', 'hold your hand out to him'], ['Hold M', 'lay your hand flat. He climbs onto it']], shrinkwatch: [['0', 'the watch: a tenth of the size, or back. Not during a round']], poisonbottle: [['9', 'bottle and cup out, and away again'], ['Hold 9', 'pours. Tap it to drink. You will be fine']], longboard: [], flowerboard: [], redboard: [] }
/** Comes with the driver's cap */
const PUNCH_KEYS: readonly Key[] = [['6', 'ticket puncher, out and away again'], ['Click', 'clack']]
const SEEN = 'ap3x-keys-hidden'

/** A note taped to the corner of the screen. H takes it down and puts it back. */
export function KeysNote({ level, gear, hat }: { level: keyof typeof KEYS | 'monster'; gear: readonly GearId[]; hat?: Cosmetic }) {
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(SEEN) !== '1' } catch { return true } })
  const { beast, form, role, sandbox } = useSyncExternalStore(mallHud.subscribe, mallHud.get, mallHud.get)
  const moderating = useSyncExternalStore(mod.subscribe, () => mod.get().on, () => false), owns = useSyncExternalStore(owner.subscribe, () => owner.get().yes, () => false)
  const change = (next: boolean) => { setOpen(next); try { localStorage.setItem(SEEN, next ? '0' : '1') } catch { /* This visit only */ } }
  useEffect(() => {
    const pressed = (event: KeyboardEvent) => {
      if (event.repeat || event.key.toLowerCase() !== 'h' || event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return
      change(!open)
    }
    window.addEventListener('keydown', pressed)
    return () => window.removeEventListener('keydown', pressed)
  })
  const keys = [...gear.flatMap(id => GEAR_KEYS[id]), ...(hat === 'buscap' ? PUNCH_KEYS : [])]
  if (!open) return <button type="button" onClick={() => change(true)} className="pointer-events-auto bg-[#161813]/80 px-3 py-1.5 text-sm text-[#d9d0b8] transition-colors hover:bg-[#2e2c22]">H for keys</button>
  return <div className="paper pointer-events-auto w-60 rotate-[1.1deg] px-4 pb-3 pt-4 text-[#231f17]">
    <span aria-hidden className="tape absolute -top-2 left-1/2 h-5 w-20 -translate-x-1/2 -rotate-2" />
    <dl className="grid max-h-[calc(100dvh-15rem)] overflow-y-auto grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[0.95rem] leading-snug">
      {[...(moderating ? MOD_KEYS : owns ? OWNER_KEYS : []), ...(level === 'monster' ? monsterKeys(role === 'monster' && !sandbox ? beast : form ?? beast).filter(([key]) => !sandbox || key !== 'Hold Backspace') : [...KEYS[level], ...BOX_KEYS, ...keys])].map(([key, what]) => <div key={`${key}${what}`} className="contents"><dt className="font-semibold">{key}</dt><dd>{what}</dd></div>)}
    </dl>
    <button type="button" onClick={() => change(false)} className="mt-2 text-sm underline underline-offset-2 hover:text-[#26418f]">H takes this down</button>
  </div>
}
