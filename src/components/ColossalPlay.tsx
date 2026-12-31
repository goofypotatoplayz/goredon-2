import { useEffect, useMemo, useRef, useSyncExternalStore, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { toast } from 'sonner'
import { Mesh, Quaternion, Vector3, type Group, type PerspectiveCamera } from 'three'
import { specks } from '@/lib/burstsOf'
import { isTorn } from '@/lib/btm'
import { blink, jolt } from '@/lib/cameraFeel'
import type { Prompt } from '@/lib/cargoRun'
import { ARMS, HEALTH, WOUND } from '@/lib/colossalFight'
import { brickNear, builtNear, colossal, colossalContact, colossalFloor, colossalHud, MOST_HITS, PINCH, rideNear, SWIPE, THROW, type MiniPlay, type Tool } from '@/lib/colossal'
import { BOARD, drives, gapTo, HALF, PLANS, TINTS, works, type Brick, type BrickKind, type Seat } from '@/lib/colossalBricks'
import { bedroom, bots, cells, extras, fight, game, rigs, vac } from '@/lib/colossalAll'
import { ringEars } from '@/lib/audioOutput'
import { shock } from '@/lib/colossalBody'
import { home } from '@/lib/colossalHome'
import { heldAt, insides } from '@/lib/colossalInside'
import { jaws } from '@/lib/colossalJaw'
import { boombox } from '@/lib/colossalRoom'
import { stains } from '@/lib/colossalStains'
import { BLAST, eyesIn, HOLD, LITTER, looksAt, resting, type Someone } from '@/lib/colossalGame'
import { gap } from '@/lib/colossalMoving'
import { CUT, gut, ORGAN, ORGANS, SORE, SORES, type Organ } from '@/lib/colossalGut'
import { GUNS, HOMES, RIDE, type Stick } from '@/lib/colossalRides'
import { hushMusic } from '@/lib/gameMusic'
import { Radios, tuneOf } from '@/lib/radio'
import { ARM_NAMES, bodyLook, eyesOf, limbs, yawIn } from '@/lib/limbs'
import { shrink } from '@/lib/shrinkWatch'
import { leverNear, leverSays } from '@/lib/colossalWorks'
import { MACHINE, RACK, RACKS, WORKSHOP } from '@/lib/colossalRoom'
import { GARAGE } from '@/lib/extraRoom'
import { pilot } from '@/lib/rigPilot'
import { CartHum, from, playBelchSound, playBoomSound, playCrankSound, playHoistSound, playMotorEndSound, playMotorStuckSound, playSoreSound, playSproingSound, playSquelchSound, playStudSound, playSwallowSound, playBrickLandSound, playBrickOffSound, playBrickOnSound, playGiantStepSound, playGrabSound, playMiniBurstSound, playBotDownSound, playCellBiteSound, playCellPopSound, playCellSquashSound, playDartSound, playFelledSound, playGooSound, playMiniGunSound, playMiniJetSound, playMiniShellSound, playPlasticSound, playStabSound, playWindUpSound, playPressSound, playResizeSound, playRotorSound, playTearSound, playPaneSound, playSashSound, playBlindSound, playTapeSound, playFarBoomSound, playSlurpSound, playFlameSound, playBoneSound, playVacEndSound, playStrainSound } from '@/lib/gameSounds'
import { buzz, handOf } from '@/lib/haptics'
import { vrMultiplayer } from '@/lib/multiplayer'
import { ColossalBricks, ColossalMaws, ColossalMess, ColossalRides, ghost, mess, swallowing } from './ColossalBits'
import { ColossalArms, fx, onRack, Racks, Vitals } from './ColossalArms'
import { ColossalGut } from './ColossalGut'
import { ColossalBin, ColossalRoomba } from './ColossalRoomba'
import { roomba } from '@/lib/colossalRoomba'
import { ColossalGore, gore, ScreenGore } from './ColossalGore'
import { ColossalBedroom, shards } from './ColossalBedroom'
import { ColossalToys } from './ColossalToys'
import { ColossalRoom, daylight, knobs, machine } from './ColossalRoom'
import { ColossalWorks, hearMotors, Workshop } from './ColossalWorks'
import { BrickVehicles, PilotKeys, RigPilot, type World } from './BrickVehicles'
import { ColossalExtras } from './ColossalExtras'
import { HeadsetBadge, PromptBadge } from './PromptBadge'
import { TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'

/**
 * COLOSSAL, as it is played. Whoever has the hands, what they are round, and what happens next (lib/colossalGame.ts keeps the score).
 *
 * In a headset: a grip holds a brick, or somebody; both triggers, both grips and a swing takes bricks off; with
 * somebody in one, both grips for three seconds is worse, and so is being held up to a mouth. A grip on a brick that is on, and a pull, has it off. A grip on
 * a car lifts it. Small people hang on to whatever they can reach, and that includes giants, and a trigger is a trigger. With a mouse: F, R,
 * T to throw somebody, and hold the button down to mean it. What is on them stays on them: only they can take it off (./LimbPlay).
 */
const UP = new Vector3(0, 1, 0), SWING = 0.26, ENDS = { flat: ['Flattened.', 'By a brick. A small one, from where they were standing.'], crushed: ['Squeezed.', 'Three seconds. You had three whole seconds.'], headless: ['You have lost your head.', 'You can have it back. It was mostly wires.'], boom: ['Swatted.', 'Both seats. There were no airbags.'], 'run over': ['Hit by a car.', 'It was not being driven at the time.'], digested: ['Digested.', 'All of you. It took no time at all.'], burp: ['Better out than in.', 'Mind the drop.'], cut: ['Out through the front.', 'You left it how you found it, only with a hole in it.'], freed: ['There is no giant any more.', 'You were stood in the middle of one at the time.'], cells: ['Dealt with.', 'By something white, with no face, that was only doing its job.'], shot: ['Shot.', 'By a toy. It is a very small dart, and so were you.'], felled: ['That was all of you.', 'A hundred small holes, or five big ones. You are yourself again.'], crashed: ['Crashed.', 'Into something. It had been there the whole time.'],
  splat: ['Landed.', 'All at once. There was nothing left to come off.'], swept: ['Swept up.', 'By the brushes. They do edges as well.'], window: ['Out of the window.', 'Three floors, and it is 1986 down there.'], teeth: ['Out between the teeth.', 'Mind the lip.'], drove: ['Out through the front, with the engine running.', 'Keep driving. They will want that back.'], flap: ['Up and out.', 'You are stood on top of it. It has not noticed.'], chute: ['Out with the dust.', 'You will land in a moment.'], gone: ['There is nobody round you any more.', 'Whoever you were in has left, or shrunk. Do not think about it.'] } as const,
  /** Which of those leaves somebody the size they came in */ GROWN = new Set<string>(['flat', 'crushed', 'headless', 'boom', 'run over', 'digested', 'cells', 'shot', 'crashed', 'splat', 'swept', 'window']), FLINGS = 1.15, COUNTED = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'], NAMES: Record<Organ, string> = { heart: 'the heart', 'left-lung': 'a lung', 'right-lung': 'the other lung', liver: 'the liver', kidney: 'a kidney' }, FIST = 0.5
/** The middle of the board is the middle of everything in here */
const ROOMY: World = { get scale() { return colossal.K }, out: at => at.multiplyScalar(colossal.K), into: at => at.divideScalar(colossal.K) }
const RIDE_NAMES = { car: 'car', heli: 'helicopter', truck: 'monster truck', bike: 'motorcycle', tank: 'tank', jet: 'jet', fighter: 'fighter', plane: 'airliner' } as const
const near = (key: string, text: string, button: Prompt['button'] = 'key'): Prompt => ({ button, key, text })
export interface ColossalPlayProps { active: boolean; rig: RefObject<Group | null>; player: RefObject<Vector3>; camera: RefObject<PerspectiveCamera | null>; controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>>; keys: RefObject<Set<string>>; color: string; /** F, once each time; R the same; and whether the mouse is down */ grabbing: () => boolean; racking: () => boolean; pressing: () => boolean; busyHand: (index: number) => boolean }
export function ColossalPlay({ active, rig, player, camera: screen, controllers, fingerVisuals, keys, color, grabbing, racking, pressing, busyHand }: ColossalPlayProps) {
  const touchables = useMemo(() => new Set<Touchable>(), []), root = useRef<Group>(null), badge = useRef<Group>(null), fists = useRef<Array<Mesh | null>>([null, null]), { gl } = useThree(), hud = useSyncExternalStore(colossalHud.subscribe, colossalHud.get, colossalHud.get)
  useFingertips(controllers, fingerVisuals, touchables)
  const v = useMemo(() => ({ head: new Vector3(), room: new Vector3(), feet: new Vector3(), look: new Quaternion(), way: new Vector3(), side: new Vector3(), at: new Vector3(), to: new Vector3(), eye: new Vector3(), a: new Vector3(), b: new Vector3(), local: new Vector3(), turn: new Quaternion() }), [])
  const s = useRef({ was: [new Vector3(), new Vector3()], fresh: [true, true], grips: [false, false], face: [false, false], K: 1, hit: [0, 0], bricks: [null, null] as (null | { id: string; off: Vector3; turn: Quaternion; seat: string })[], quarter: 0, swing: null as null | { hand: 0 | 1; t: number }, pries: [null, null] as (null | { id: string; from: Vector3 })[], strain: 0, bite: 0, chewed: 0, crawl: 0, down: { q: false, e: false, b: false }, x: { head: new Vector3(), turn: 0, yaw: 0 }, riding: null as null | string, held: false, fist: new Vector3(), walks: new Map<string, { at: Vector3; far: number; foot: number }>(), tuned: '', blade: 0, roar: 0, hum: new CartHum(), radios: new Radios(), peak: [new Vector3(), new Vector3()], faces: [false, false], pulled: [false, false], reach: 0, slid: 0, threw: false, wound: false, shut: [false, false], asked: false, flame: 0, prised: 0, jawed: false, heave: 0, nibble: [0, 0] })
  const headAt = useRef(new Vector3())
  useEffect(() => {
    const quick = (at: Vector3, sound: (loud: number) => void, loud: number) => { const metres = at.distanceTo(headAt.current) * (colossal.tiny ? 1.6 : 1), k = Math.min(1, 1.15 / (0.8 + metres * 0.5)); from({ x: at.x * colossal.K, y: at.y * colossal.K, z: at.z * colossal.K }, () => sound(loud * k)) }
    const quiet = hearMotors((at, sound) => quick(at, sound, colossal.tiny ? 0.55 : 0.32)), stop = game.start(vrMultiplayer.localId, vrMultiplayer.players as unknown as ReadonlyMap<string, Someone>, (play, to) => vrMultiplayer.play(play, to), {
      click: at => quick(at, playBrickOnSound, 0.95), clack: (at, many) => { quick(at, playBrickOffSound, 0.75 + Math.min(0.35, many * 0.03)); if (many > 5) setTimeout(() => quick(at, playBrickOffSound, 0.6), 70); if (many > 14) setTimeout(() => quick(at, playBrickOffSound, 0.55), 150) }, land: (at, hard) => quick(at, playBrickLandSound, Math.min(0.9, hard * 0.22)),
      burst: (at, colour, own) => { mess.burst(at, colour); if (!colossal.gut) gore.got(at, headAt.current); quick(at, playMiniBurstSound, own ? 0.9 : 0.8); if (own) { blink(); jolt(0.7); buzz('both', 1, 260); playResizeSound(false) } },
      dissolve: own => { if (!own) return; buzz('both', 0.8, 700); jolt(0.5); playGooSound(1) },
      felled: (at, colour, own) => { mess.felled(at, colour); if (!colossal.gut) gore.got(at, headAt.current, 3); quick(at, playFelledSound, 1); jolt(own ? 1 : Math.min(1, 0.5 / (0.2 + at.distanceTo(headAt.current) * (colossal.tiny ? 0.5 : 1)))); if (own) { blink(); buzz('both', 1, 500) } },
      piece: (limb, at, aim, colour, who) => { mess.piece(limb, at, aim, colour, who); quick(at, playTearSound, 0.7) }, boom: (at, big = 1) => {
        if (colossal.gut) return; mess.boom(at, rideTintAt(at), big); const far = at.distanceTo(headAt.current) / big, near = 1 / (1 + (far / 0.6) ** 2), size = colossal.tiny ? 1 : 0.4; quick(at, playBoomSound, (colossal.tiny ? 1 : 0.5) * Math.min(1.3, 0.7 + big * 0.3)); if (far > 0.8 || big > 1) quick(at, playFarBoomSound, colossal.tiny ? 1 : 0.5)
        // Near enough, it is felt before it is heard, and after that nothing is heard at all for four seconds
        jolt(near * size); shock.shake(near * size); buzz('both', near * size, 200 + near * 300); const deaf = 1 - far / (BLAST.throws * 1.5); if (deaf > 0) ringEars(colossal.tiny ? 0.35 + deaf : deaf * 0.6)
      },
      plane: (at, how) => { if (colossal.gut) return; quick(at, how === 'hit' ? playPlasticSound : playMotorStuckSound, 1); if (how === 'hit') mess.hit(at); else { quick(at, playFelledSound, 0.7); const near = at.distanceTo(headAt.current); if (near < 0.6) { jolt(0.8); shock.shake(0.6); buzz('both', 1, 500) } if (near < 0.6 && colossal.tiny) toast('That was an engine.', { description: 'It had two. Hold on to something.', duration: 3200 }) } },
      gobble: (at, own) => { quick(at, playSwallowSound, own ? 0.7 : 0.85); if (own) buzz('both', 0.6, 160); else { const by = nearest(at); if (by) swallowing(by) } },
      landed: (how, fast) => { const k = Math.min(1, fast / 34); jolt(0.4 + k * 0.6); shock.shake(k * 0.5); buzz('both', 1, 160 + k * 260); if (how !== 'hurt') playBoneSound(0.6 + k * 0.4); gore.splash(how === 'torn' ? 5 : how === 'broken' ? 3 : how === 'hurt' ? 1 : 2); fx.flash = 0.4 + k * 0.4; stains.dab(headAt.current, 0.02 + k * 0.045); toast(how === 'torn' ? 'Something has come off.' : how === 'broken' ? 'That was a leg.' : how === 'knocked' ? 'You were stood too near that.' : 'That will bruise.', { description: how === 'torn' ? 'It is over there somewhere. So is some of you.' : 'You will be walking on it for a bit, not very fast.', duration: 2600, id: 'landed' }) },
      say: how => toast(ENDS[how][0], { description: `${ENDS[how][1]}${GROWN.has(how) ? ' You are your proper size again.' : ''}`, duration: 3400 }),
      motor: (at, what) => { quick(at, { lever: playCrankSound, end: playMotorEndSound, stuck: playMotorStuckSound, spring: playSproingSound }[what], what === 'end' ? 0.8 : 0.9); if (what === 'spring' && colossal.tiny && at.distanceTo(headAt.current) < 0.25) { jolt(0.5); buzz('both', 1, 160) } },
      creak: (at, how) => { quick(at, playStudSound, 0.5 + how * 0.5); buzz('both', 0.12 + how * 0.4, 24) },
      gulp: (at, who, own) => { const by = own ? colossal.gut?.who : nearest(at); if (by) swallowing(by); if (own) { blink(); jolt(1); buzz('both', 1, 420); playSwallowSound(1); toast('You are in a mouth.', { description: 'Those are teeth. Get hold of them and pull, before it swallows. After that it is all downhill.', duration: 5200 }) } else { quick(at, playSwallowSound, 0.9); if (by === game.me) { buzz('both', 0.9, 300); const name = (vrMultiplayer.players.get(who)?.username ?? 'Somebody'); toast(`${name}, whole.`, { description: 'They are still in there. They can do something about it.', duration: 3600 }) } } },
      sore: (which, inside) => { const own = colossal.gut?.who === inside; if (own) { const { at } = SORES[which]; from({ x: at.x, y: at.y, z: at.z }, () => playSoreSound(1)); jolt(0.5); buzz('both', 1, 130); const now = performance.now(), hit = colossal.gut!.sores.filter(t => t && now - t < SORE.within * 1000).length; if (hit < 3) toast(`${COUNTED[hit - 1]} of three.`, { description: 'It did not like that. Quick, the next one.', duration: 1800 }) } else if (inside === game.me) { playSoreSound(0.5); jolt(0.3); buzz('both', 0.8, 160) } },
      out: (how, at, colour, own) => { const sound = how === 'burp' ? playBelchSound : how === 'digested' || how === 'cells' ? playMiniBurstSound : playSquelchSound; quick(at, sound, 0.95); if (how === 'digested' || how === 'cells') mess.burst(at, colour); else if (how === 'cut' || how === 'freed') { mess.meat(at, 16, 0.008, 0.7); mess.spray(at, 26, 0.8) } else for (let i = 0; i < 46; i++) mess.cube(at, 0.7, 0.006, i % 3 ? '#2ea3ff' : '#0b5cff', 1.8); if (own) { blink(); jolt(0.8); buzz('both', 1, 300) } },
    }), nearest = (at: Vector3) => [...vrMultiplayer.players.values()].map(p => p as unknown as Someone).filter(p => p.map === 'colossal' && !p.tiny).sort((a, b) => game.bodies.mouth(a, 1, new Vector3()).distanceTo(at) - game.bodies.mouth(b, 1, new Vector3()).distanceTo(at))[0]?.id, hear = (who: string, play: { kind: string }) => game.hear(who, play as MiniPlay, performance.now(), headAt.current), x = s.current
    // ---- The fighting. What goes on inside of somebody is in the metres of whoever is in there, and everything out here is not.
    const real = (at: Vector3) => colossal.gut ? at.clone().divideScalar(colossal.K) : at
    fight.show = {
      shot: (what, start, to, flesh, own) => { const inside = own && !!colossal.gut, [a, b] = inside ? [real(start), real(to)] : [start, to]; if (!inside && colossal.gut) return; fx.shot(what, a, b, flesh); quick(a, what === 'shell' ? playMiniShellSound : playMiniGunSound, own ? what === 'jet' ? 0.4 : 0.7 : colossal.tiny ? 0.75 : 0.5); if (own) { buzz('both', what === 'shell' ? 1 : 0.45, what === 'shell' ? 130 : 34); if (what === 'shell') jolt(0.4) } if (flesh) setTimeout(() => quick(b, playStabSound, 0.35), 40) },
      stab: (at, flesh, own) => { if (!own && colossal.gut) return; const a = own ? real(at) : at; quick(a, flesh ? playStabSound : playPlasticSound, own ? 0.9 : 0.6); if (flesh) { mess.meat(a, 2, 0.0032, 0.3); mess.spray(a, 7, 0.35) } if (own) buzz('both', 0.7, 50) },
      hurt: (how, much) => { if (how === 'tiny') { jolt(0.6); buzz('both', 1, 130); playPlasticSound(0.9) } else { jolt(Math.min(0.5, 0.1 + much * 0.03)); buzz('both', Math.min(1, 0.25 + much * 0.06), 70); if (how === 'inside') playSoreSound(0.55) } fx.flash = Math.min(1, 0.4 + much * 0.05) },
      organ: (organ, gone, at, own) => { if (own && at) quick(real(at), playSoreSound, gone ? 1 : 0.6); if (own) { jolt(gone ? 0.9 : 0.25); buzz('both', 1, gone ? 320 : 90) } if (gone && (own || !colossal.tiny)) { playGooSound(own ? 1 : 0.7); toast(own ? `That was ${NAMES[organ]}.` : `Something has gone wrong with ${NAMES[organ]}.`, { description: own ? 'They will have felt that.' : 'There is somebody in there with a knife.', duration: 2600 }) } },
      opened: who => { const at = fight.holeIn(who, v.at.clone()); if (at) { quick(at, playSquelchSound, 0.9); mess.meat(at, 14, 0.007, 0.55); mess.spray(at, 26, 0.7) } if (who === game.me) { jolt(0.6); toast('There is a hole in you.', { description: 'It goes all the way through, and it is big enough for somebody small.', duration: 3600 }) } },
    }
    cells.show = { made: at => quick(real(at), playSquelchSound, 0.4), bit: own => { if (own) { jolt(0.55); buzz('both', 1, 160); playCellBiteSound(0.9) } }, popped: at => { const a = real(at); quick(a, playCellPopSound, 0.9); fx.pop(a) }, squashed: at => quick(real(at), playCellSquashSound, 0.8) }
    bots.show = { made: at => quick(at, playWindUpSound, 0.9), shot: at => { if (!colossal.gut) quick(at, playDartSound, colossal.tiny ? 0.8 : 0.4) }, hit: at => quick(at, playPlasticSound, 0.8), down: (_, at) => { if (!colossal.gut) quick(at, playBotDownSound, 0.9) }, stuck: at => { if (!colossal.gut) quick(at, playPlasticSound, 0.25) } }
    bedroom.show = {
      shatter: (i, at, own) => { shards.smash(i, at); if (!colossal.gut) quick(at, playPaneSound, own ? 1 : 0.85); if (own) { buzz('both', 1, 180); jolt(0.2) } },
      moved: (what, i) => { if (colossal.gut) return; const at = what === 'tape' ? boombox : what === 'tv' ? v.at.set(-6.6, 1, 2.6).clone() : v.at.set([-3.733, 0, 3.733][i] ?? 0, 1.6, -5.9).clone(); quick(at, what === 'sash' ? playSashSound : what === 'cord' ? playBlindSound : playTapeSound, 0.9) },
    }
    vac.show = {
      ate: (what, at, own) => { if (own) { blink(); jolt(1); buzz('both', 1, 420); playSlurpSound(1); toast('You have been hoovered.', { description: 'Mind the brushes. The boards on the wall go up to a flap, and the fan goes straight out of the back.', duration: 5600 }) } else if (!colossal.gut) quick(at, playSlurpSound, what === 'person' ? 1 : 0.6) },
      brushed: () => { jolt(0.6); buzz('both', 1, 200); playMotorStuckSound(0.5); fx.flash = 0.7; gore.splash(1) }, fanned: k => { if (k > 0.3) buzz('both', k * 0.4, 20) },
      left: (how, at, own) => { quick(at, how === 'chute' ? playVacEndSound : playSproingSound, own ? 1 : 0.8); gore.puff(at, how === 'chute' ? 1 : 0.4); if (own) { blink(); jolt(0.7); buzz('both', 1, 260) } }, slapped: at => { if (!colossal.gut) quick(at, playMotorStuckSound, 0.9) },
    }
    vrMultiplayer.onPlay.add(hear); if (import.meta.env.DEV) (window as unknown as { __colossal?: unknown }).__colossal = { colossal, game, hud: colossalHud, mess, knobs, fight, cells, bots, fx, gut, vac, extras, rigs, pilot, bedroom, home, jaws, gore, stains, shards, HOMES, rig, roomba }
    return () => { vrMultiplayer.onPlay.delete(hear); x.hum.stop(); x.radios.stop(); hushMusic(false); fx.clear(); mess.clear(); gore.clear(); stains.clear(); shards.clear(); ghost.now = null; colossal.holds = [false, false]; quiet(); stop(); vrMultiplayer.retune() }
  }, [])
  const resize = (tiny: boolean) => { if (colossal.tiny === tiny) return; for (const h of [0, 1] as const) letGo(h, null); game.drop(); blink(); playResizeSound(tiny); buzz('both', 0.8, 220); colossal.resize(tiny, performance.now()); toast(tiny ? 'A tenth of the size.' : 'Your proper size.', { description: tiny ? 'Bricks are shelter now. The green button in the corner puts you back.' : 'Watch where you put your feet.', duration: 3200 }) }
  /** A watch does it on the spot, and does not care where anybody was stood */
  const flip = (now: number, camera: { getWorldDirection(v: Vector3): Vector3 }) => {
    shrink.asked = false; const did = shrink.press(now, colossal.tiny, !!colossal.ride || !!colossal.by || !!colossal.gut); if (did === 'busy') { toast('Not just now.', { description: colossal.gut ? 'There is a lot in here that would like you to.' : 'Get loose first.', duration: 2000, id: 'shrink' }); return } if (typeof did !== 'boolean') return
    for (const h of [0, 1] as const) letGo(h, null); game.drop(); blink(); playResizeSound(did); buzz('both', 0.8, 220); const way = camera.getWorldDirection(new Vector3()), feet = headAt.current.clone(); feet.y = Math.max(0, feet.y - 1.6 / colossal.K); colossal.shift(did, feet, Math.atan2(-way.x, -way.z), now); toast(did ? 'A tenth of the size.' : 'Your proper size.', { duration: 1800, id: 'shrink' })
  }
  /** Whatever is in that hand, down: on, or thrown */
  const letGo = (h: 0 | 1, seat: Seat | null, going?: Vector3) => { const x = s.current, held = x.bricks[h], b = held && colossal.bricks.all.get(held.id); x.bricks[h] = null; if (!b || b.hand !== h || b.by !== game.me) return false; return game.put(b, seat, going, going && v.a.set(going.z * 2.2, (Math.random() - 0.5) * 3, -going.x * 2.2)) }
  const lift = (b: Brick, h: 0 | 1, at: Vector3, turn: Quaternion) => { const back = turn.clone().invert(); s.current.bricks[h] = { id: b.id, off: b.at.clone().sub(at).applyQuaternion(back), turn: back.multiply(b.turn), seat: '' }; game.take(b, h); playGrabSound(true) }

  const wind = () => { if (colossal.tiny) return; if (!bots.wind(performance.now())) toast('Six is plenty.', { description: 'Wait for somebody to break one.', duration: 2200 }) }
  const arm = (h: 0 | 1, tool: Tool | null) => { if (colossal.tools[h] === tool) return; colossal.tools[h] = tool; colossalHud.set({ tools: [...colossal.tools] }); playGrabSound(!!tool); buzz('both', 0.5, 50) }
  const make = (kind: BrickKind) => { if (colossal.tiny) return; game.make(kind, machine.tint, performance.now()); const [x, y, z] = drives(kind) ? GARAGE.tray : works(kind) ? WORKSHOP.tray : MACHINE.tray; from({ x, y, z }, () => playBrickLandSound(0.8)) }
  /** Whatever that hand has just shut on: a lever, something loose, a car, or a piece of somebody's house */
  const take = (h: 0 | 1, at: Vector3, turn: Quaternion, which: Parameters<typeof buzz>[0] | null) => {
    const buzzed = (hard: number, long: number) => { if (which) buzz(which, hard, long) }, lever = leverNear(colossal.bricks, at, 0.055); if (lever) { game.crank(lever.brick); buzzed(0.8, 90); return }
    const loose = brickNear(at); if (loose) { lift(loose, h, at, turn); buzzed(0.6, 60); return } const ride = rideNear(at, RIDE.grab, performance.now()); if (ride && game.hoist(ride.which, h, performance.now())) { playHoistSound(0.9); buzzed(0.9, 120); return }
    const built = builtNear(at, 0.05); if (built) { s.current.pries[h] = { id: built.id, from: at.clone() }; buzzed(0.35, 40) }
  }

  useFrame(({ camera }, delta) => {
    const space = rig.current, x = s.current, now = performance.now(), dt = Math.min(delta, 0.05), vr = gl.xr.isPresenting, { K } = colossal; if (!space) return
    root.current?.scale.setScalar(K); eyesOf(camera, v.head); bodyLook(camera, v.look); v.way.set(0, 0, -1).applyQuaternion(v.look); v.room.copy(v.head).divideScalar(K); headAt.current.copy(v.room)
    v.feet.set(v.head.x, Math.max(player.current.y, v.head.y - 1), v.head.z).divideScalar(K); v.side.set(1, 0, 0).applyQuaternion(v.look).setY(0).normalize()
    const pads = controllers.map(c => c.visible ? c.userData.inputSource as XRInputSource | undefined : undefined), pad = (h: 0 | 1) => pads.find(p => p?.handedness === (h ? 'right' : 'left'))?.gamepad, on = (...names: string[]) => names.some(name => keys.current.has(name)), tiny = colossal.tiny, mouse = !vr && active && !pilot.sat && pressing(), press = grabbing() && active, turn = racking() && active
    let prompt: Prompt | null = null; const spot = v.eye.set(0, 0, 0); let spotted = false; const say = (what: Prompt, at?: Vector3) => { prompt = what; if (at) { spot.copy(at); spotted = true } }
    if (shrink.asked && active) flip(now, camera)
    if (x.K !== K) { x.K = K; x.fresh = [true, true]; x.swing = null; x.pries = [null, null]; x.bite = 0; x.walks.clear() }

    // ---- Hands: where they are, and how fast they got there. One on the floor somewhere does not count.
    const seenAt = (h: 0 | 1) => isTorn(limbs.gone, ARM_NAMES[h]) ? -1 : pads.findIndex(p => p?.handedness === (h ? 'right' : 'left'))
    for (const h of [0, 1] as const) {
      const hand = colossal.hands[h], i = seenAt(h); hand.on = false
      if (vr) { if (i < 0) { x.fresh[h] = true; hand.going.set(0, 0, 0); continue } limbs.longer(h, controllers[i].getWorldPosition(v.at), eyesOf(camera, v.to), yawIn(v.look)).divideScalar(K); controllers[i].getWorldQuaternion(hand.turn); if (!x.fresh[h]) hand.going.lerp(v.to.copy(v.at).sub(x.was[h]).divideScalar(Math.max(delta, 1e-3)).clampLength(0, 9), 0.45); else hand.going.set(0, 0, 0); hand.at.copy(v.at); hand.on = true; x.fresh[h] = false }
      else { resting(v.room, v.look, h, hand.at); hand.turn.copy(v.look); hand.going.copy(hand.at).sub(x.was[h]).divideScalar(Math.max(delta, 1e-3)).clampLength(0, 4); hand.on = !tiny; if (tiny) hand.at.set(h ? 0.24 : -0.25, -0.21, -0.5).applyQuaternion(v.look).divideScalar(K).add(v.room) }
      x.was[h].copy(hand.at); if (hand.going.lengthSq() > x.peak[h].lengthSq()) x.peak[h].copy(hand.going); else x.peak[h].multiplyScalar(Math.exp(-dt * 7))
    }
    const { hands } = colossal; let stick: Stick | null = null

    if (tiny) {
      ghost.now = null
      // ---- Whichever buttons have only just gone down
      const faced = [false, false], other = [false, false], drawn = [false, false]; if (vr) for (const h of [0, 1] as const) { const g = pad(h), a = !!g?.buttons[4]?.pressed, b = !!g?.buttons[5]?.pressed, t = (g?.buttons[0]?.value ?? 0) > 0.55; faced[h] = a && !x.face[h]; other[h] = b && !x.faces[h]; drawn[h] = t && !x.pulled[h]; x.face[h] = a; x.faces[h] = b; x.pulled[h] = t }
      const { gut: g, tools } = colossal, eye = v.head, shut: [boolean, boolean] = [0, 1].map(h => vr && (pad(h as 0 | 1)?.buttons[1]?.value ?? 0) > (x.shut[h] ? 0.35 : 0.65)) as [boolean, boolean], caught: [boolean, boolean] = [shut[0] && !x.shut[0], shut[1] && !x.shut[1]]; x.shut = shut
      const up = (n = 0) => Math.abs(n) < 0.14 ? 0 : -n, busy = !!g && active && insides({ vr, eye, feet: v.a.copy(v.feet).multiplyScalar(K).clone(), shut, caught, press: press || faced[0] || faced[1], held: on('f') || mouse, go: vr ? Math.max(-1, Math.min(1, up(pad(0)?.axes[3] ?? pad(0)?.axes[1]) + up(pad(1)?.axes[3] ?? pad(1)?.axes[1]) + Number(x.pulled[0] || x.pulled[1]))) : Number(on('w', 'arrowup')) - Number(on('s', 'arrowdown')), say })
      const dazed = !!g && (busy || !!g.way || !!g.ends || vac.inside); if (g?.way && game.pulls > 0.1 && (x.heave -= dt) <= 0) { x.heave = 0.34 + Math.random() * 0.2; playStrainSound(0.4 + jaws.open(g.who) * 0.5); buzz('both', 0.3 + game.pulls * 0.4, 60) } if (vac.prying && (x.heave -= dt) <= 0) { x.heave = 0.3; playStudSound(0.8); buzz('both', 0.5, 50) }
      if (g && !dazed) {
        // ---- Inside. Hit whatever looks as if it would rather you did not. There is no door, unless they made one.
        let mark: Vector3 | null = null, close = vr ? 2 : 2.4, what = ''; const offer = (at: Vector3, r: number, words: string) => { const d = at.distanceTo(eye) - r; if (d < close && (vr || v.a.copy(at).sub(eye).normalize().dot(v.way) > (d < 0.6 ? 0.4 : 0.72))) { close = d; mark = at; what = words } }
        if (g.chest) { ORGANS.forEach((o, i) => { if (fight.organsOf(g.who)[i] > 0) offer(ORGAN[o].at, ORGAN[o].r, tools.includes('knife') || tools.includes('gun') ? `${NAMES[o]}, until it stops` : `${NAMES[o]}. A knife would help`) }) } else SORES.forEach((one, i) => { const hit = g.sores[i] && now - g.sores[i] < SORE.within * 1000; offer(one.at, 0, hit ? 'it again. The other two are the ones that matter' : 'where it is sore') })
        const out = g.chest && CUT.distanceTo(eye) < 2.3; if (out) { say(near(vr ? 'A' : 'F', 'to climb back out', vr ? 'face' : 'key'), v.at.copy(CUT).setY(CUT.y + 0.4).divideScalar(K)); if (press || faced[0] || faced[1]) game.emerge('cut', now) } else if (mark) say(near(vr ? g.chest ? 'STAB' : 'PUNCH' : 'MOUSE', what, vr ? 'grip' : 'key'), v.at.copy(mark as Vector3).lerp(eye, 0.4).divideScalar(K))
        if (colossal.gut && !vr && (press && !out || mouse)) { const tool = tools[1] === 'gun' && !press ? 'gun' : null, hard = tools[0] === 'knife' ? 1 : FIST; let hit = false; for (let t = 0.5; t <= 2.2 && !hit; t += 0.15) hit = fight.poke(v.a.copy(eye).addScaledVector(v.way, t), hard, 0, now); if (hit || !tool && now - fx.lunge > 380) fx.lunge = now; if (!hit && tool) fight.shoot(v.a.copy(hands[1].at).multiplyScalar(K), v.b.copy(eye).addScaledVector(v.way, 9).sub(v.a).normalize(), 1, now) }
      }
      // ---- Whatever is in either hand: a trigger is a trigger, and a knife only has to get there
      if (vr && !dazed && !colossal.by && !colossal.ride && !pilot.sat) for (const h of [0, 1] as const) {
        const hand = hands[h], tool = tools[h]; if (!hand.on) continue; const fast = hand.going.length() * K, ahead = v.a.set(0, 0, -1).applyQuaternion(hand.turn).clone(), scale = colossal.gut ? K : 1
        if (tool === 'tack') { if (faced[h]) arm(h, null); continue }
        if (tool === 'gun') { if (drawn[h] && fight.shoot(v.b.copy(hand.at).addScaledVector(ahead, 0.016).multiplyScalar(scale).clone(), ahead, h, now)) fx.kick[h] = 1 }
        else if (fast > SORE.smack) { const tip = v.b.copy(hand.at).addScaledVector(ahead, tool ? ARMS.knife.long : 0.004); if (colossal.gut) fight.poke(tip.multiplyScalar(K).clone(), tool ? 1 : FIST, h, now); else if (tool) fight.stab(tip.clone(), h, now) }
        if (faced[h] && tool && !(colossal.gut?.chest && CUT.distanceTo(eye) < 2.3)) arm(h, null)
      }
      if (!vr && mouse && !colossal.gut && !colossal.by && !colossal.ride) {
        let hit = false; if (tools[0] === 'knife') for (let t = 0.04; t <= 0.17 && !hit; t += 0.016) hit = fight.stab(v.a.copy(v.room).addScaledVector(v.way, t).clone(), 0, now, 0.014)
        if (hit || tools[0] === 'knife' && tools[1] !== 'gun' && now - fx.lunge > 380) fx.lunge = now
        // Out of the end of the gun, and at whatever is in the middle of the picture
        if (!hit && tools[1] === 'gun' && now - fight.shot[0] > 260) { const from = v.a.copy(hands[1].at).addScaledVector(v.way, 0.012).clone(), aim = v.b.copy(v.room).addScaledVector(v.way, Math.max(0.3, fx.range(v.room, v.way))).sub(from).normalize(); if (fight.shoot(from, aim.clone(), 1, now)) fx.kick[1] = 1 }
      }
      // ---- Small. There is a car, or a helicopter, or running.
      const ride = colossal.ride && colossal.rides[colossal.ride.which]; let out = !!ride && (faced[0] || faced[1])
      if (vr) controllers.forEach((c, i) => {
        const grip = (pads[i]?.gamepad?.buttons[1]?.value ?? 0) > 0.65, h = pads[i]?.handedness === 'right' ? 1 : 0
        if (!ride && !pilot.sat && !colossal.by && !colossal.gut && c.visible && grip && !x.grips[i] && !busyHand(i)) { const at = hands[h].at, lever = leverNear(colossal.bricks, at, 0.045); if (lever) { game.crank(lever.brick); buzz(handOf(c), 0.8, 90) } else { const tool = onRack(at, 0.034) ?? (extras.tin(at) ? 'tack' as const : null); if (tool) arm(h, tool); else { const r = rideNear(at, 0.15, now, true); if (r && game.board(r.which, now)) buzz(handOf(c), 0.7, 80) } } } x.grips[i] = grip
      })
      if (ride) {
        if (vr) { const l = pad(0), r = pad(1), dead = (n = 0) => Math.abs(n) < 0.14 ? 0 : n; stick = { steer: dead(l?.axes[2] ?? l?.axes[0]), go: -dead(l?.axes[3] ?? l?.axes[1]), lift: -dead(r?.axes[3] ?? r?.axes[1]) } }
        else stick = { go: Number(on('w', 'arrowup')) - Number(on('s', 'arrowdown')), steer: Number(on('d', 'arrowright')) - Number(on('a', 'arrowleft')), lift: Number(on(' ')) - Number(on('c')) }
        const driving = game.driver(ride.which) === game.me && !ride.held && !ride.thrown, triggers = vr ? x.pulled[0] || x.pulled[1] : mouse
        if (turn || other[0] || other[1]) { game.tune(ride.which); const on = tuneOf(ride.radio); playPressSound(0.4); toast(on ? on.name : 'Off.', { description: on ? `Now: ${on.what}.` : 'Listen to that. Nothing.', duration: 1700, id: 'radio' }) }
        if (driving && ride.kind === 'tank') { const want = Math.atan2(-v.way.x, -v.way.z) - ride.yaw - ride.turret, by = Math.atan2(Math.sin(want), Math.cos(want)); ride.turret = Math.atan2(Math.sin(ride.turret + Math.max(-2.2 * dt, Math.min(2.2 * dt, by))), Math.cos(ride.turret + Math.max(-2.2 * dt, Math.min(2.2 * dt, by)))) }
        if (driving && triggers && GUNS[ride.kind]) { const yaw = ride.yaw + ride.turret, flat = Math.sqrt(Math.max(0, 1 - v.way.y * v.way.y)); fight.gunnery(ride, v.to.set(-Math.sin(yaw) * flat, v.way.y, -Math.cos(yaw) * flat).clone(), now) }
        if (press) out = true; if (ride.held) say(near(vr ? 'A' : 'F', 'to get out. It is a long way down', vr ? 'face' : 'key'))
        if (out) { game.leave(at => colossalFloor(v.a.copy(at).multiplyScalar(K)) / K, at => !colossalContact(v.a.copy(at).multiplyScalar(K))); playGrabSound(false) }
      } else if (!colossal.by && !colossal.gut && !pilot.sat && !pilot.prompt) {
        const lever = leverNear(colossal.bricks, v.a.copy(v.feet).setY(v.feet.y + 0.075), 0.15), rack = lever ? undefined : RACKS.find(k => Math.abs(k.y - v.feet.y) < 0.1 && Math.hypot(k.x - v.feet.x, k.z - v.feet.z) < RACK.reach), hole = lever || rack ? null : fight.wayIn(v.room, WOUND.reach), r = lever || rack || hole ? null : rideNear(v.feet, RIDE.board, now, true), [a, b] = r ? game.riders(r.which) : [null, null], grow = knobs.get('grow'), extra = lever ? null : extras.handy(v.feet)
        if (lever) { say(near(vr ? 'GRIP' : 'F', leverSays(lever.brick), vr ? 'grip' : 'key'), v.at.copy(lever.at).setY(lever.at.y + 0.055)); if (press) game.crank(lever.brick) }
        else if (extra) { say(near(vr ? extras.tin(v.feet, 0.13) ? 'GRIP' : 'PRESS' : 'F', extra.text, vr ? 'grip' : 'key'), v.at.copy(extra.at)); if (press) { extra.go(); playGrabSound(true) } }
        else if (rack) { const next: Tool | null = tools[0] !== 'knife' ? 'knife' : tools[1] !== 'gun' ? 'gun' : null; say(near(vr ? 'GRIP' : 'F', vr ? 'a knife, or a gun. One to a hand' : next === 'knife' ? 'for a knife' : next ? 'for a gun, in the other hand' : 'to put them both back', vr ? 'grip' : 'key'), v.at.set(rack.x, rack.y + 0.165, rack.z)); if (press) { if (next) arm(next === 'gun' ? 1 : 0, next); else { arm(0, null); arm(1, null) } } }
        else if (hole) { say(near(vr ? 'HAND IN' : 'F', 'to climb in there', vr ? 'grip' : 'key'), v.at.copy(hole.at).setY(hole.at.y + 0.05)); const deep = vr && ([0, 1] as const).some(h => hands[h].on && hands[h].at.distanceTo(hole.at) < WOUND.hand); x.reach = deep ? x.reach + dt : 0; if (deep) buzz('both', 0.3, 30); if (press || x.reach > 0.35) { x.reach = 0; blink(); jolt(0.6); playSquelchSound(1); game.climbIn(hole.who); toast('Inside.', { description: 'That is a heart. Those white things are on its side.', duration: 4600 }) } }
        else if (r) { say(a && b ? near(vr ? 'GRIP' : 'F', 'does nothing. Both seats are taken', vr ? 'grip' : 'key') : near(vr ? 'GRIP' : 'F', a ? 'to get in with them' : RIDE[r.kind].does, vr ? 'grip' : 'key'), v.at.copy(r.at).setY(r.at.y + 0.19)); if (press && game.board(r.which, now)) playGrabSound(true) }
        else if (grow && v.to.copy(grow.at).setY(v.feet.y).distanceTo(v.feet) < 0.17) { say(near(vr ? 'PRESS' : 'F', grow.text, vr ? 'face' : 'key'), v.at.copy(grow.at).setY(grow.at.y + 0.03)); if (press) grow.press() }
      }
    } else {
      // ---- Big. Everything in here is about hands.
      const { has } = colossal, whom = has && game.players.get(has.who); let grips: [boolean, boolean] = [false, false]
      const held = (h: 0 | 1) => { const b = x.bricks[h] && colossal.bricks.all.get(x.bricks[h]!.id); if (x.bricks[h] && (!b || b.hand !== h || b.by !== game.me)) { x.bricks[h] = null; return null } return b || null }
      ghost.now = null
      if (vr) {
        const shut = ([0, 1] as const).map(h => (pad(h)?.buttons[1]?.value ?? 0) > (x.grips[h] ? 0.35 : 0.65)), triggers = ([0, 1] as const).every(h => (pad(h)?.buttons[0]?.value ?? 0) > 0.7), all = triggers && shut[0] && shut[1]; grips = [shut[0], shut[1]]
        for (const h of [0, 1] as const) {
          const hand = hands[h], i = seenAt(h), fast = hand.going.length(); if (i < 0) { letGo(h, null, new Vector3()); if (colossal.has?.hand === h) game.drop(); x.pries[h] = null; for (const r of colossal.rides) if (r.held?.by === game.me && r.held.hand === h) game.heave(r.which, new Vector3()); x.grips[h] = false; continue }
          const which = handOf(controllers[i]), lifted = colossal.rides.find(r => r.held?.by === game.me && r.held.hand === h)
          // Every trigger there is, all the way down, and mean it
          if (all && !colossal.has && fast > SWIPE && now - x.hit[h] > 70 && !x.bricks[h]) { const off = game.smash(hand.at, hand.going); if (off) { x.hit[h] = now; buzz(which, Math.min(1, 0.45 + off * 0.05), 90 + Math.min(160, off * 8)) } }
          if (colossal.has?.hand !== h && !lifted && (!shut[h] || all) && game.swat(hand.at, fast, now, v.room)) buzz(which, 1, 240)
          if (shut[h] && !x.grips[h] && !busyHand(i) && !triggers) {
            if (!colossal.has) { const p = game.near(hand.at, PINCH); if (p) { game.grab(p.id, h); playGrabSound(true); buzz(which, 0.9, 140) } else take(h, hand.at, hand.turn, which) }
            else if (!x.bricks[h]) take(h, hand.at, hand.turn, which)
          }
          const b = held(h), off = x.bricks[h]
          if (b && off) {
            b.turn.copy(hand.turn).multiply(off.turn); b.at.copy(off.off).applyQuaternion(hand.turn).add(hand.at); b.going.copy(hand.going); b.fast = fast; const seat = colossal.bricks.snap(b.kind, b.at, b.turn); if (seat) ghost.now = { kind: b.kind, seat, tint: b.tint }
            const name = seat?.join() ?? ''; if (name !== off.seat) { off.seat = name; if (seat) buzz(which, 0.22, 18) } if (!shut[h] && letGo(h, seat, hand.going.clone())) buzz(which, 0.95, 55)
          }
          // Still on, and being pulled at. It comes away a stud at a time.
          if (triggers) x.pries[h] = null; const pry = x.pries[h], stuck = pry && colossal.bricks.all.get(pry.id); if (pry && (!stuck?.set || !shut[h])) x.pries[h] = null
          else if (pry && stuck) { const share = game.pry(stuck, v.to.copy(hand.at).sub(pry.from), now); if (share > 0.06) buzz(which, 0.08 + share * 0.5, 22); if (share >= 1) { x.pries[h] = null; const fell = game.pluck(stuck, h, hand.going); x.bricks[h] = { id: stuck.id, off: stuck.at.clone().sub(pry.from).applyQuaternion(v.turn.copy(hand.turn).invert()), turn: hand.turn.clone().invert().multiply(stuck.turn), seat: '' }; buzz(which, 1, 90 + Math.min(200, fell * 14)) } }
          // Up to the mouth with it, whatever it is. A brick goes down easily. A car is more of a commitment, and there may be somebody in it.
          if (b && off && shut[h] || lifted && shut[h]) { const what = b ? b.at : lifted!.at, away = game.lips(what, v.room, v.look), close = b ? 0.12 : 0.2; if (away < close * 2.4 && away > close) buzz(which, 0.14, 20); x.nibble[h] = away < close ? x.nibble[h] + dt : 0; if (x.nibble[h] > 0.2) { x.nibble[h] = 0; x.chewed = now; if (b) { x.bricks[h] = null; game.munch(b) } else game.gulp(lifted!.which, now); buzz(which, 0.8, 140); x.grips[h] = shut[h]; continue } } else x.nibble[h] = 0
          if (lifted) { if (!shut[h]) { game.heave(lifted.which, fast > FLINGS ? hand.going.clone().multiplyScalar(1.15) : v.to.set(0, 0, 0)); buzz(which, fast > FLINGS ? 0.9 : 0.4, 90); playGrabSound(false) } else if (fast > 0.6) buzz(which, 0.14, 24) }
          if (!shut[h]) { if (colossal.has?.hand === h) { const flung = x.peak[h].length() > THROW.meant; game.drop(flung ? x.peak[h].clone() : undefined); playGrabSound(false); if (flung) { buzz(which, 0.9, 110); playSproingSound(0.35) } } }
          x.grips[h] = shut[h]
        }
        // ---- And if whoever it is gets as far as a mouth, that is what mouths are for
        if (colossal.has && whom) { const away = game.lips(v.at.copy(hands[colossal.has.hand].at).setY(v.at.y + HOLD), v.room, v.look); if (away < 0.3 && away > 0.12) buzz(colossal.has.hand ? 'right' : 'left', 0.12 + (0.3 - away) * 1.6, 24); x.bite = away < 0.12 ? x.bite + dt : 0; if (x.bite > 0.16) { x.bite = 0; x.chewed = now; game.eat(whom.id, now) } else if (away < 0.4) say(near('EAT', 'them. A bit nearer', 'grip'), game.headOf(whom, v.at).setY(v.at.y + 0.13)) }
        if (!colossal.has && !x.bricks[0] && !x.bricks[1]) for (const h of [0, 1] as const) { if (!hands[h].on) continue; const p = game.near(hands[h].at, PINCH); if (p) { say(near('GRIP', 'to pick them up', 'grip'), game.headOf(p, v.at).setY(v.at.y + 0.13)); break } const lever = leverNear(colossal.bricks, hands[h].at, 0.07); if (lever) { say(near('GRIP', leverSays(lever.brick), 'grip'), v.at.copy(lever.at).setY(lever.at.y + 0.08)); break } const r = rideNear(hands[h].at, RIDE.grab, now); if (r && !r.held && hands[h].going.length() < 0.5) { say(near('GRIP', 'to pick it up. Swing at it for the other thing', 'grip'), v.at.copy(r.at).setY(r.at.y + 0.22)); break } }
      } else if (active) {
        // ---- With a mouse: wherever they are looking is wherever their hand is going
        const b = held(1), far = 2.6; if (on('b') && !x.down.b && !has) wind(); x.down.b = on('b'); const look = (at: Vector3, r: number) => { const t = v.to.copy(at).sub(v.room).dot(v.way); if (t < 0.1 || t > far) return Infinity; const off = v.to.copy(v.room).addScaledVector(v.way, t).distanceTo(at); return off < r ? off / r + t * 0.12 : Infinity }
        /** Up to the mouth, for as long as X is down. True on the one that does it. */
        const bite = (long: number, drop: number) => { x.bite = on('x') ? x.bite + dt : Math.max(0, x.bite - dt * 2); if (x.bite <= 0) return false; const k = Math.min(1, x.bite / long); hands[1].at.lerp(v.a.set(0, 0.06 - drop, -0.24).applyQuaternion(v.look).add(v.room), k * k * (3 - 2 * k)); if (k < 1) return false; x.bite = 0; return true }
        if (has && whom) {
          say(near('F', 'to let go. T throws. X eats. Hold the mouse to squeeze')); const throws = on('t'); if (press) { game.drop(); playGrabSound(false) } else if (throws && !x.threw) { game.drop(v.to.copy(v.way).multiplyScalar(2.1).add(v.a.set(0, 0.35, 0)).clone()); playGrabSound(false); playSproingSound(0.35) } x.threw = throws
          // Up to the mouth, for as long as X is down. There is time to change their mind.
          x.bite = on('x') ? x.bite + dt : Math.max(0, x.bite - dt * 2); if (x.bite > 0) { const k = Math.min(1, x.bite / 0.62), s = k * k * (3 - 2 * k), lip = v.a.set(0, 0.082 - HOLD, -0.24).applyQuaternion(v.look).add(v.room); hands[1].at.lerp(lip, s); x.was[1].copy(hands[1].at); if (k >= 1) { x.bite = 0; x.chewed = now; game.eat(whom.id, now) } }
          grips = [mouse, mouse]
        } else {
          const lifted = colossal.rides.find(r => r.held?.by === game.me)
          if (lifted) {
            // A car, held out in front. Looking down puts it down. Looking anywhere else does not.
            const hit = looksAt(v.room, v.way, 1.7); hands[1].at.copy(v.room).addScaledVector(v.way, 0.6).addScaledVector(v.side, 0.1).y -= 0.04; say(near('F', `${hit ? 'to put it down there' : 'to throw it'}. X eats it`)); if (bite(0.75, 0.05)) { game.gulp(lifted.which, now); x.chewed = now } else if (press) { if (hit) { hands[1].at.copy(hit).setY(hit.y + RIDE.hangs + 0.03); lifted.at.copy(hit); lifted.pitch = lifted.roll = 0; game.heave(lifted.which, v.to.set(0, 0, 0)) } else game.heave(lifted.which, v.way.clone().multiplyScalar(5.6).add(v.to.set(0, 1.5, 0))); playGrabSound(false) }
          } else if (b) {
            if (turn) { x.quarter = (x.quarter + 1) % 4; playPressSound(0.3) } const hit = looksAt(v.room, v.way, 3.2), seat = hit && Math.abs(hit.x) < HALF && Math.abs(hit.z) < HALF ? colossal.bricks.top(b.kind, hit.x, hit.z, x.quarter) : null
            b.at.copy(v.room).addScaledVector(v.way, 0.62).addScaledVector(v.side, 0.2).y -= 0.17; b.turn.setFromAxisAngle(UP, x.quarter * Math.PI / 2); b.going.set(0, 0, 0); b.fast = 0; if (seat) ghost.now = { kind: b.kind, seat, tint: b.tint }
            say(near('F', seat ? 'to click it on. R turns it' : 'to throw it. Look at the board to build. X eats it')); if (bite(0.5, 0)) { x.bricks[1] = null; game.munch(b); x.chewed = now } else if (x.bite) b.at.lerp(v.to.set(0, -0.09, -0.16).applyQuaternion(v.look).add(v.room), Math.min(1, x.bite / 0.5)); if (press) letGo(1, seat, seat ? undefined : v.way.clone().multiplyScalar(2.6).add(v.at.set(0, 1, 0)))
          } else {
            // Whoever is small first, then whatever is loose, then anything with a button on it
            let best: { score: number; prompt: Prompt; go: () => void } | null = null; const offer = (score: number, what: string, go: () => void) => { if (score < (best?.score ?? 50)) best = { score, prompt: near('F', what), go } }
            for (const p of game.here()) if (p.tiny && !game.grips.has(p.id)) offer(look(game.headOf(p, v.at).setY(v.at.y - 0.03), 0.13) - 2, 'to pick them up', () => { game.grab(p.id, 1); playGrabSound(true) })
            for (const one of colossal.bricks.all.values()) if (!one.set && one.hand === null) { const t = v.to.copy(one.at).sub(v.room).dot(v.way); if (t < 0.1 || t > far) continue; const gap = gapTo(one, v.a.copy(v.room).addScaledVector(v.way, t)); if (gap < 0.05) offer(gap * 8 + t * 0.12 - 0.6, 'to pick it up', () => { x.quarter = 0; lift(one, 1, hands[1].at, hands[1].turn) }) }
            for (const r of colossal.rides) if (r.gone <= now && !r.held && !r.thrown) offer(look(v.at.copy(r.at).setY(r.at.y + 0.07), 0.13) - 0.4, `to pick the ${RIDE_NAMES[r.kind]} up`, () => { game.hoist(r.which, 1, now); playHoistSound(0.8) })
            // And then anything that is on: a lever, if that is what they are looking at, and otherwise the whole brick
            const wall = looksAt(v.room, v.way, 2.5); if (!wall) x.pries[1] = null; if (wall) { const lever = leverNear(colossal.bricks, wall, 0.06); if (lever) offer(-0.9, leverSays(lever.brick), () => game.crank(lever.brick)); const [at] = colossal.bricks.touching(wall, 0.012); if (x.pries[1] && (!keys.current.has('f') || x.pries[1].id !== at?.id)) x.pries[1] = null; if (at) { x.strain = x.pries[1]?.id === at.id ? x.strain + dt * 0.24 : 0; if (x.strain > 0) { const share = game.pry(at, v.to.copy(v.way).multiplyScalar(-x.strain).setY(x.strain * 0.6), now); say(near('F', share < 0.5 ? 'keep pulling' : 'it is coming')); if (share >= 1) { x.pries[1] = null; x.strain = 0; x.quarter = at.set![3]; const fell = game.pluck(at, 1, v.to.copy(v.way).multiplyScalar(-1)); x.bricks[1] = { id: at.id, off: new Vector3(), turn: new Quaternion(), seat: '' }; if (fell) jolt(0.2) } } else offer(at.kind === 'two-four' ? 2 : 1.9, 'and hold it, to pull that off', () => { x.pries[1] = { id: at.id, from: wall.clone() }; x.strain = 0.001 }) } }
            for (const k of knobs.values()) if (!k.tiny) offer(look(k.at, k.id === 'shrink' || k.id === 'tv' ? 0.16 : /^(sash|cord)/.test(k.id) ? 0.15 : 0.095), k.text, () => { k.press(); playPressSound(0.5) })
            const chosen = best as { prompt: Prompt; go: () => void } | null; if (chosen && !(x.strain > 0.002)) { say(chosen.prompt); if (press) chosen.go() }
          }
        }
        // ---- Hold the button and swing with Q or E, and whatever is in the way is not in the way
        const q = on('q'), e = on('e'); if (mouse && !colossal.has && !colossal.rides.some(r => r.held?.by === game.me) && !x.swing && (q && !x.down.q || e && !x.down.e)) x.swing = { hand: e && !x.down.e ? 1 : 0, t: 0 }; x.down.q = q; x.down.e = e
        if (x.swing) {
          const { hand } = x.swing, way = hand ? -1 : 1, hit = looksAt(v.room, v.way, 2.1) ?? v.a.copy(v.room).addScaledVector(v.way, 0.95), last = x.swing.t, at = hands[hand].at; x.swing.t = Math.min(1, last + dt / SWING); hands[hand].going.copy(v.side).multiplyScalar(way * 3.1)
          // However few frames there are of it, it goes through everywhere on the way
          for (let i = 1; i <= 4; i++) { const k = last + (x.swing.t - last) * i / 4; at.copy(hit).addScaledVector(v.side, way * (k * 2 - 1) * 0.4).addScaledVector(v.way, -0.02); at.y += 0.05 * (1 - Math.sin(k * Math.PI)); if (now - x.hit[hand] > 60 && game.smash(at, hands[hand].going, 0.075)) { x.hit[hand] = now; jolt(0.18) } game.swat(at, 3.1, now, v.room) }
          x.was[hand].copy(at); if (x.swing.t >= 1) x.swing = null
        }
      }
      // ---- Anybody small who has got as far as a mouth on their own is not going to be asked twice
      if (active && now - x.chewed > 900) for (const p of game.here()) { if (!p.tiny || p.gut || game.grips.has(p.id)) continue; if (v.a.set(0, 0.082, -0.232).applyQuaternion(v.look).add(v.room).distanceTo(game.headOf(p, v.at)) < 0.075) { x.chewed = now; game.eat(p.id, now); break } }
      // ---- And anybody on their way there can be felt
      if ((x.crawl -= dt) <= 0) { x.crawl = 0.16; for (const p of game.here()) { if (!p.tiny || p.gut || game.grips.has(p.id)) continue; game.headOf(p, v.at).y -= 0.05; for (const part of colossal.moving.parts.values()) if (part.id.startsWith(`${game.me}:`) && gap(part, v.at, v.a) < 0.045) { buzz(part.id.endsWith('0') ? 'left' : part.id.endsWith('1') ? 'right' : 'both', 0.16, 30); break } } }
      // ---- Somebody has got hold of these teeth from the wrong side
      const open = jaws.open(game.me); if (open > 0.02) { if (!x.jawed) { x.jawed = true; toast('Something has got hold of your teeth.', { description: 'From the inside.', duration: 2600 }) } if ((x.heave -= dt) <= 0) { x.heave = 0.3; buzz('both', 0.3 + open * 0.6, 60); playStrainSound(0.3 + open * 0.3) } } else x.jawed = false
      if (game.crush(grips[0] && grips[1], dt, now)) { buzz('both', 1, 420); jolt(0.5) } else if (colossal.has && grips[0] && grips[1]) buzz('both', 0.15 + game.squeeze.share * 0.6, 40)
    }
    for (const h of [0, 1] as const) colossal.holds[h] = !tiny && vr && (!!x.bricks[h] || colossal.has?.hand === h || !!x.pries[h] || colossal.rides.some(r => r.held?.by === game.me && r.held.hand === h) || ([0, 1] as const).every(i => (pad(i)?.buttons[0]?.value ?? 0) > 0.7))
    colossal.busy = !tiny && !vr && (!!colossal.has || mouse || colossal.rides.some(r => r.held?.by === game.me)); fists.current.forEach((m, h) => { if (!m) return; m.visible = !vr && !tiny && (x.swing?.hand === h || h === 1 && (!!x.pries[1] || colossal.rides.some(r => r.held?.by === game.me)) || !!colossal.has && h === 1); m.position.copy(hands[h].at) })

    // ---- The sums
    game.step(dt, now, { head: v.room, feet: v.feet }, stick)

    // ---- Being carried about: wherever that hand goes, they go
    const by = colossal.by && game.players.get(colossal.by.who)
    if (colossal.by && by) {
      game.handOf(by, colossal.by.hand, v.at).y += HOLD; v.at.multiplyScalar(K); if (!x.held) { x.held = true; x.fist.copy(v.at); blink(); jolt(0.6); buzz('both', 1, 200); playGrabSound(true) }
      game.fling.lerp(v.to.copy(v.at).sub(x.fist).divideScalar(Math.max(delta, 1e-3)).clampLength(0, 26), 0.2); x.fist.copy(v.at); space.position.add(v.to.copy(v.at).sub(v.head).multiplyScalar(Math.min(1, dt * 18))); player.current.copy(space.position); space.updateMatrixWorld(true)
      say(near('!', game.bodies.mouth(by, 1, v.a).distanceTo(v.room) < 0.4 ? 'That is a mouth' : 'Somebody has hold of you', 'grip'))
    } else if (x.held) { x.held = false; if (colossal.out && !colossal.aloft) colossal.out.going.clampLength(0, 14); if (colossal.aloft) { jolt(0.7); buzz('both', 1, 260); playSproingSound(0.5) } }
    // ---- Going down. There is a tongue, and then there is not.
    const { gut: down } = colossal; if (down?.way) { const quick = heldAt(v.at), k = Math.min(1, dt * quick); space.position.add(v.to.copy(v.at).sub(v.head).multiplyScalar(k)); player.current.copy(space.position); space.updateMatrixWorld(true); const gone = Math.floor(down.way.along / 2.1); if (gone !== x.slid) { x.slid = gone; if (down.way.wait <= 0) { playSquelchSound(0.6); jolt(0.16); buzz('both', 0.4, 60) } } }
    // ---- Sitting in one. The seat goes where it goes, the play space goes with the seat, and a head can still look round in it.
    const sat = colossal.ride && `${colossal.ride.which}:${colossal.ride.seat}`
    if (colossal.ride) {
      const r = colossal.rides[colossal.ride.which]; eyesIn(r, colossal.ride.seat, v.eye).multiplyScalar(K)
      if (x.riding !== sat) { if (vr) blink(); space.updateMatrixWorld(); space.worldToLocal(x.x.head.copy(v.head)); x.x.turn = Math.atan2(-v.way.x, -v.way.z) - space.rotation.y; x.x.yaw = r.yaw; if (!vr && screen.current && !x.riding) screen.current.rotation.set(-0.12, r.yaw, 0) }
      if (vr) { space.rotation.y = r.yaw - x.x.turn; v.local.copy(x.x.head).applyAxisAngle(UP, space.rotation.y); space.position.copy(v.eye).sub(v.local) } else { if (screen.current) screen.current.rotation.y += r.yaw - x.x.yaw; space.rotation.y = 0; space.position.copy(v.eye); space.position.y -= screen.current?.position.y ?? 0.85 }
      x.x.yaw = r.yaw; player.current.copy(space.position); space.updateMatrixWorld(true); prompt = r.ruin ? near('!', 'It is not going to stay up. Hold on') : r.held || r.thrown ? r.held ? prompt : null : !stick ? null : r.kind === 'heli' ? r.rotor < 0.72 ? near(vr ? 'STICK' : 'SPACE', vr ? 'right one, up. Give it a moment' : 'to go up, once it is going round', vr ? 'face' : 'key') : null : RIDE[r.kind].on === 'wings' && r.at.y < (r.kind === 'plane' ? 0.05 : BOARD + 0.02) ? r.speed > (RIDE[r.kind].stalls ?? 0) * 0.8 ? near(vr ? 'STICK' : 'SPACE', vr ? 'right one, up. Now' : 'to take off. Now', vr ? 'face' : 'key') : near(vr ? 'STICK' : 'W', vr ? 'left one, forward, and hold it there' : 'and hold it. It needs a run up', vr ? 'face' : 'key') : null
    } else if (x.riding && space.rotation.y) { space.worldToLocal(v.local.copy(v.head)); space.rotation.y = 0; if (colossal.tiny) { space.position.copy(v.head).sub(v.local); player.current.copy(space.position) } space.updateMatrixWorld(true) }
    x.riding = sat

    // ---- What it is like when somebody that size walks past. From inside of one, it is mostly the floor.
    if (colossal.gut) { const by = game.players.get(colossal.gut.who); if (by) { game.headOf(by, v.at); let w = x.walks.get(by.id); if (!w) x.walks.set(by.id, w = { at: v.at.clone(), far: 0, foot: 0 }); const went = Math.hypot(v.at.x - w.at.x, v.at.z - w.at.z); w.at.copy(v.at); if (went < 1) w.far += went; if (w.far > 0.62) { w.far = 0; playGiantStepSound(0.45); jolt(0.24); buzz('both', 0.3, 80) } } }
    const big = colossal.gut ? [] : game.here().filter(p => !p.tiny); if (!colossal.gut) for (const id of x.walks.keys()) if (!big.some(p => p.id === id)) x.walks.delete(id)
    if (colossal.tiny && !colossal.gut) for (const p of big) {
      game.headOf(p, v.at); let w = x.walks.get(p.id); if (!w) x.walks.set(p.id, w = { at: v.at.clone(), far: 0, foot: 0 }); const went = Math.hypot(v.at.x - w.at.x, v.at.z - w.at.z); w.at.copy(v.at); if (went < 1) w.far += went; if (w.far < 0.62) continue
      w.far = 0; w.foot ^= 1; const metres = Math.hypot(v.at.x - v.room.x, v.at.z - v.room.z), loud = 1.15 / (1 + metres * 0.55); from({ x: v.at.x * K, y: 0, z: v.at.z * K }, () => playGiantStepSound(loud)); jolt(Math.min(0.55, 0.5 / (1 + metres * 1.6))); buzz('both', Math.min(0.7, loud * 0.5), 90)
      for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; specks.add(v.to.set(v.at.x + Math.cos(a) * 0.09, 0.012 + (Math.abs(v.at.x) < HALF && Math.abs(v.at.z) < HALF ? BOARD : 0), v.at.z + Math.sin(a) * 0.09).multiplyScalar(K), v.b.set(Math.cos(a) * 1.6, 0.5, Math.sin(a) * 1.6), { life: 1.1, size: 0.18, grows: 0.7, drag: 2.4, colour: [0.72, 0.66, 0.56], alpha: 0.32 }) }
    }
    // ---- Engines
    let loudest = 0, car = -1, wing = -1, wash = 0; for (const r of colossal.rides) {
      if (r.gone > now || colossal.gut) continue; const metres = r.at.distanceTo(v.room), k = colossal.tiny ? 1 / (1 + metres * 1.4) : 0.4 / (1 + metres * 1.5), how = RIDE[r.kind].on
      if (how === 'wheels') { const l = k * Math.min(1, Math.abs(r.speed) * 4 + (r.kind === 'tank' ? Math.abs(r.steer) * 0.5 : 0)); if (l > loudest) { loudest = l; car = r.which } } else if (how === 'wings') { const l = k * (0.2 + r.rotor * 0.8); if (r.rotor > 0.05 && l > wash) { wash = l; wing = r.which } }
      else if (r.rotor > 0.15 && (x.blade -= dt * (0.4 + r.rotor * 0.6)) <= 0) { x.blade = 0.085; from({ x: r.at.x * K, y: r.at.y * K, z: r.at.z * K }, () => playRotorSound(k * (0.35 + r.rotor * 0.5))) }
    }
    const engine = colossal.rides[car < 0 ? 0 : car]; x.hum.update({ x: engine.at.x * K, y: engine.at.y * K, z: engine.at.z * K }, car < 0 ? 0 : (engine.kind === 'bike' ? 0.45 : engine.kind === 'car' ? 0.2 : 0.06) + Math.min(1, Math.abs(engine.speed) / RIDE[engine.kind].fast) * (engine.kind === 'truck' || engine.kind === 'tank' ? 0.45 : 0.8), loudest * (engine.kind === 'car' ? 1 : 1.3))
    if (wing >= 0 && (x.roar -= dt) <= 0) { x.roar = 0.17; const { at } = colossal.rides[wing]; from({ x: at.x * K, y: at.y * K, z: at.z * K }, () => playMiniJetSound(wash * 0.7)) }
    // ---- And what is on in each of them. Whoever is sat in one with the radio on has no need of any other music.
    const sets = new Map<string, { at: Vector3; on: number; loud: number }>(); if (!colossal.gut) for (const r of colossal.rides) if (r.radio && r.gone <= now) { const own = colossal.ride?.which === r.which, metres = r.at.distanceTo(v.room); sets.set(`mini-${r.which}`, { at: r.at.clone().multiplyScalar(K), on: r.radio, loud: own ? 0.8 : colossal.tiny ? 0.75 / (1 + metres * 3.2) : 0.42 / (1 + metres * 2.2) }) } if (home.tape && !colossal.gut) sets.set('boombox', { at: boombox.clone().multiplyScalar(K), on: home.tape, loud: colossal.tiny ? 0.9 / (1 + boombox.distanceTo(v.room) * 0.35) : 0.8 / (1 + boombox.distanceTo(v.room) * 0.3) }); x.radios.update(sets)
    // ---- Anything on fire
    if ((x.flame -= dt) <= 0) { x.flame = 0.4; for (const r of colossal.rides) if (r.ruin && r.gone <= now && !colossal.gut) quickly(r.at, K, 1 / (1 + r.at.distanceTo(v.room) * (colossal.tiny ? 0.9 : 1.6)), playFlameSound) }
    hushMusic(!!colossal.gut || home.tape > 0 || !!colossal.ride && colossal.rides[colossal.ride.which].radio > 0)
    // ---- How everybody sounds depends on how big they are, compared to this player
    const sizes = `${colossal.tiny}${colossal.gut?.who ?? ''}${game.here().map(p => p.id + !!p.tiny).join()}`; if (sizes !== x.tuned) { x.tuned = sizes; vrMultiplayer.retune() }
    if (pilot.prompt) { prompt = pilot.prompt; if (pilot.at) { spot.copy(pilot.at).divideScalar(K); spotted = true } }
    colossalHud.set({ prompt: active ? prompt : null }); if (badge.current) { badge.current.visible = vr && !!prompt && spotted; badge.current.position.copy(spot).multiplyScalar(K); badge.current.lookAt(v.head) }
  }, -2)
  return <TouchContext.Provider value={touchables}><RigPilot rigs={rigs} world={ROOMY} active={active} space={rig} player={player} screen={screen} controllers={controllers} keys={keys} pressing={pressing} busyHand={busyHand} />
    <group ref={root} name="colossal">
      <ColossalRoom onMake={make} onShrink={() => resize(true)} onGrow={() => resize(false)}><Workshop onMake={make} tint={() => TINTS[machine.tint]} /><ColossalBricks /><ColossalWorks /><BrickVehicles rigs={rigs} world={ROOMY} litter={LITTER} /><ColossalExtras onMake={make} tint={() => TINTS[machine.tint]} head={headAt} /><ColossalRides /><ColossalMaws /><Racks /><ColossalToys onWind={wind} /><ColossalRoomba /><ColossalBedroom /></ColossalRoom>
      <ColossalMess /><ColossalGore /><ColossalArms />
      {[0, 1].map(h => <mesh key={h} ref={m => { fists.current[h] = m }} visible={false} scale={[1, 0.82, 1.1]} castShadow><sphereGeometry args={[0.062, 20, 16]} /><meshStandardMaterial color={color} roughness={0.5} envMap={daylight()} envMapIntensity={0.3} /></mesh>)}
    </group>
    <Vitals /><ScreenGore />{hud.bin && <ColossalBin />}{hud.eaten && <ColossalGut key={String(hud.eaten.chest)} />}
    <group ref={badge} visible={false}>{hud.prompt && <HeadsetBadge prompt={hud.prompt} />}</group>
  </TouchContext.Provider>
}
const quickly = (at: Vector3, K: number, loud: number, sound: (loud: number) => void) => from({ x: at.x * K, y: at.y * K, z: at.z * K }, () => sound(loud))
const rideTintAt = (at: Vector3) => { let best = 0, close = Infinity; colossal.rides.forEach((r, i) => { const d = r.at.distanceTo(at); if (d < close) { close = d; best = i } }); return HOMES[best].tint }
const Bar = ({ k, colour }: { k: number; colour: string }) => <span className="mt-1.5 block h-2 bg-black/50"><span className="block h-full" style={{ width: `${Math.round(k * 100)}%`, background: colour }} /></span>
const EMPTY_BADGE = 'px-3 py-1.5 text-base text-[#dff1ff]'
/** On the page: what there is to press, and how long anybody has left */
export function ColossalPrompt() {
  const hud = useSyncExternalStore(colossalHud.subscribe, colossalHud.get, colossalHud.get), squeeze = hud.grip?.squeeze || hud.squeezing, { eaten, ride } = hud, on = tuneOf(hud.radio)
  return <><div className="pointer-events-none absolute inset-x-0 top-[62%] z-20 grid justify-items-center gap-2 px-4">
    {hud.prompt && <PromptBadge prompt={hud.prompt} />}
    {eaten && <div role="status" className="w-72 bg-[#04103a]/85 px-3 py-2 text-center text-base text-[#dff1ff]"><span>{eaten.gone > 0.66 ? 'There is not a lot of you left' : eaten.chest ? 'You are inside a chest' : eaten.gone > 0.02 ? 'You are being digested' : 'You are inside somebody'}</span><Bar k={1 - eaten.gone} colour="#39d5ff" />{!eaten.chest && <span className="mt-1 block text-sm tabular-nums text-[#9fd2ff]">{eaten.left} seconds, and then that is that</span>}</div>}
    {hud.bin && <div role="status" className="w-72 bg-[#2a2018]/85 px-3 py-2 text-center text-base text-[#f1e6cf]"><span>{hud.bin.pry > 0.02 ? 'It is coming' : 'You are inside the hoover'}</span>{hud.bin.pry > 0.02 && <Bar k={hud.bin.pry} colour="#ffb648" />}</div>}
    {hud.tiny && hud.lame && !eaten && <p role="status" className={`bg-[#04103a]/80 ${EMPTY_BADGE}`}>That leg is not right. Give it a few seconds</p>}
    {hud.full > 0 && <p role="status" className={`bg-[#04103a]/80 ${EMPTY_BADGE}`}>{hud.full === 1 ? 'Somebody is in your stomach' : `${COUNTED[hud.full - 1] ?? hud.full} people are in your stomach`}</p>}
    {hud.within > 0 && <p role="alert" className={`bg-[#3a0410]/85 ${EMPTY_BADGE}`}>{hud.within === 1 ? 'Somebody is in your chest, with a knife' : `${COUNTED[hud.within - 1] ?? hud.within} people are in your chest, with knives`}</p>}
    {squeeze > 0.02 && <div role="status" className="w-64 bg-[#161813]/85 px-3 py-2 text-center text-base text-[#f1e6cf]"><span>{hud.grip ? 'You are being squeezed' : 'Squeezing. Three seconds'}</span><Bar k={squeeze} colour="#2ea3ff" /></div>}
  </div>
  <div className="pointer-events-none absolute bottom-6 left-1/2 z-20 grid -translate-x-1/2 justify-items-center gap-1.5">
    <PilotKeys />{ride && <p className="bg-[#161813]/80 px-3 py-1 text-sm text-[#f1e6cf]"><kbd className="prompt-key">R</kbd> radio: {on ? `${on.name}, ${on.what}` : 'off'}{GUNS[ride.kind] && <> <kbd className="prompt-key">MOUSE</kbd> fires</>}{(RIDE[ride.kind].on !== 'wheels') && <> <kbd className="prompt-key">SPACE</kbd> up <kbd className="prompt-key">C</kbd> down</>}</p>}
    {hud.tiny && hud.tools.includes('tack') && <p className="bg-[#161813]/80 px-3 py-1 text-sm text-[#f1e6cf]"><kbd className="prompt-key">SPACE</kbd> up anything, nearly twice as fast. They are hard to shake off</p>}
    {hud.tiny && !ride && !eaten && hud.tools.some(t => t === 'knife' || t === 'gun') && <p className="bg-[#161813]/80 px-3 py-1 text-sm text-[#f1e6cf]"><kbd className="prompt-key">MOUSE</kbd> {hud.tools[0] && hud.tools[1] ? 'cuts what is near, and shoots what is not' : hud.tools[0] ? 'cuts. Get close, and do the front of them' : 'shoots'}</p>}
    {hud.tiny && hud.hits < MOST_HITS && <p role="status" className="bg-[#161813]/85 px-3 py-1.5 text-lg tracking-[0.2em] text-[#ff8a3c]" aria-label={`${hud.hits} of ${MOST_HITS} left`}>{'■'.repeat(hud.hits)}<span className="opacity-30">{'■'.repeat(MOST_HITS - hud.hits)}</span></p>}
    {!hud.tiny && hud.health < HEALTH && <div role="status" className="w-72 bg-[#161813]/85 px-3 py-2 text-center text-base text-[#f1e6cf]"><span className="tabular-nums">{hud.health < 30 ? `${hud.health} left. They are winning` : `${hud.health} of ${HEALTH}`}</span><Bar k={hud.health / HEALTH} colour={hud.health < 30 ? '#ff4b3a' : '#2ea3ff'} /></div>}
  </div></>
}
