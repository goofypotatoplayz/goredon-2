import type { VoiceKind } from './voice'

/**
 * WHO THE MONSTER IS. There is more than one, and everybody picks their own under Wear, on the watch. Whoever is drawn turns
 * into the one they picked. All of them grab, pull and punch the same way. Then Molten has one hand of iron, Dredge has an
 * anchor where one of his was, and neither of Coil's arms is an arm. The Gantry is wired to the mains, and its wires are short
 * and stay on. Gunner has lost an arm and found a shotgun. Subject-09 is the only one of them with legs that work, and The
 * Enforcer has tow-hooks: they go into anything, and they come away with somebody's head. The Outlaw
 * was hanged for shooting round corners, and built again. The Royal Knight does not do much himself. He has people for that.
 */
export const BEAST_IDS = ['peanut', 'molten', 'dredge', 'coil', 'gantry', 'gunner', 'subject09', 'enforcer', 'outlaw', 'guard'] as const
export type Beast = typeof BEAST_IDS[number]
export interface BeastFacts {
  name: string
  /** In capitals, for headlines, with "the" if it needs one */
  loud: string
  blurb: string
  /** How many times a player's size it is, and how much faster on its feet */
  size: number
  speed: number
  /** How much quicker it pulls things off than Mr. Peanut does */
  strength: number
  /** The level it takes. 1 is everybody. */
  level: number
  voice: VoiceKind
  /** Said once, as a match starts */
  hint: string
}
export const BEASTS: Record<Beast, BeastFacts> = {
  peanut: { name: 'Mr. Peanut', loud: 'MR. PEANUT', blurb: 'Fibreglass outside, claws inside. Has no legs. Quick enough.', size: 2, speed: 1.35, strength: 1, level: 1, voice: 'deep', hint: 'Grip takes hold. Trigger on a face takes an eye. Squeeze both to pull.\nA fast fist takes the teeth.' },
  molten: { name: 'Molten', loud: 'MOLTEN', blurb: 'A foundry hand who fell in the ladle and kept his mask on. One of his hands is iron. It gets hot.', size: 2.1, speed: 1.24, strength: 1.3, level: 20, voice: 'molten', hint: 'Hold a trigger and your iron hand heats up. When it glows, touch somebody.\nGrip still takes hold.' },
  dredge: { name: 'Dredge', loud: 'DREDGE', blurb: 'A diver who came back up on his own chain. Big, quick, and he throws the anchor.', size: 2.35, speed: 1.5, strength: 1, level: 40, voice: 'drowned', hint: 'Swing your right arm and pull the trigger to throw the anchor. Swing harder, throw further.\nYour left hand takes hold.' },
  coil: { name: 'Coil', loud: 'COIL', blurb: 'Half a face, half a jaw, and springs where the arms went. Wind one up and let go of it.', size: 2.5, speed: 1.56, strength: 1.15, level: 60, voice: 'sprung', hint: 'Hold a trigger and swing that arm to wind it. Point, and let go.\nHit somebody and they come to you. Hit a wall and you go to it.' },
  gantry: { name: 'The Gantry', loud: 'THE GANTRY', blurb: 'A cage, two cranes, and the head of a prize teddy bear on top. Both hands split and the wires come out. Stay close, or they let go.', size: 2.6, speed: 1.6, strength: 1.3, level: 80, voice: 'torn', hint: 'Get close and hold a trigger. The wires latch on.\nKeep them on for a second and a half. Grip still takes hold.' },
  gunner: { name: 'Gunner', loud: 'GUNNER', blurb: 'Went over the top. Most of him came back. His right arm is a trench gun now.', size: 2.3, speed: 1.55, strength: 1.2, level: 100, voice: 'deep', hint: 'Grab the pump with your left hand. Pull it back, push it forward, then pull the right trigger.\nIt reaches right across the map, and it is ready again in three seconds. Your left hand still takes hold.' },
  subject09: { name: 'Subject-09', loud: 'SUBJECT-09', blurb: 'Two hydraulic legs, one arm of its own, and a chainsaw where the other one was. It has no eyes. It does not seem to mind.', size: 2.75, speed: 1.5, strength: 1.1, level: 120, voice: 'torn', hint: 'Left stick runs. Click it to jump. Click the right stick to go down on all fours.\nRun at a wall to go up it. Hold the right trigger for the saw. Your left hand takes hold.' },
  enforcer: { name: 'The Enforcer', loud: 'THE ENFORCER', blurb: 'Half a skeleton in a traffic vest, with a parking meter for a head. Two tow-hooks on seventy metres of chain. They go into roofs, and then they go into you.', size: 2.4, speed: 1.55, strength: 1.2, level: 140, voice: 'deep', hint: 'Trigger fires both hooks, a very long way. Into a wall or a roof, they reel you in.\nInto a head: yank your hand back. Grip climbs.' },
  outlaw: { name: 'The Outlaw', loud: 'THE OUTLAW', blurb: 'They hanged him, so the bank built him again, out of the bank. No skin, no hair, and nothing below the belt but a burner. There is a revolver where his right hand would go, and it does not care what is between you.', size: 2.5, speed: 1.58, strength: 1.2, level: 160, voice: 'deep', hint: 'Press A. The gun goes round, the hammer comes back, and then it goes off wherever you are pointing it.\nIt comes off walls, six of them. You do not have to be able to see them. Your left hand still takes hold.' },
  guard: { name: 'The Royal Knight', loud: 'THE ROYAL KNIGHT', blurb: 'White helm, white plate, and wings you could read by. He used to stand outside Heaven, and he still looks the part. Then he slams the ground, and it opens, and you see who he has been keeping under it.', size: 2.45, speed: 1.56, strength: 1.25, level: 180, voice: 'deep', hint: 'Pull a trigger to slam the floor. It opens for fifteen seconds and they come out of it.\nHold A to fly wherever you are looking. Grip still takes hold.' },
}
/** Which of them runs about on legs, on a stick, instead of being thrown about by its arms */
export const runs = (id: Beast | null) => id === 'subject09'
/** Whose arms go off on their own and bring somebody back */
export const slings = (id: Beast) => id === 'coil'
/** Whose wires only reach as far as whoever is in front of them, and have to be kept there */
export const latches = (id: Beast) => id === 'gantry'
/** Whose hands have wires in them at all */
export const wired = (id: Beast) => id === 'gantry'
/** Whose right hand is a revolver, and whatever comes out of it does not stop at walls */
export const ricochets = (id: Beast | null) => id === 'outlaw'
/** Who slams the floor, and what comes up through it */
export const summons = (id: Beast | null) => id === 'guard'
/** Whose hands are tow-hooks: they hold on to anything, by either button, and one good yank takes a head off */
export const hooks = (id: Beast | null) => id === 'enforcer'
export const isBeast = (value: unknown): value is Beast => BEAST_IDS.some(id => id === value)
/** Somebody whose game is older than the others only ever means the first one. Whoever still has Jackpot on has The Gantry instead: it has his place, and his wires. */
export const readBeast = (value: unknown): Beast => isBeast(value) ? value : value === 'jackpot' ? 'gantry' : 'peanut'
export const beastOpen = (id: Beast, level: number) => level >= BEASTS[id].level
