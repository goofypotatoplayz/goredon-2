import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AddEquation, CustomBlending, DstColorFactor, Group, MathUtils, Mesh, OneFactor, Quaternion, SrcColorFactor, SRGBColorSpace, Vector3, ZeroFactor, type MeshBasicMaterial } from 'three'
import { blood } from '@/lib/blood'
import { ANCHOR_WIDE, FLAT_SWING, meantFor, Swing } from '@/lib/anchor'
import { CLAW_WIDE, FLAT_WIND, heat, HOT_ENOUGH, LEAST_WOUND } from '@/lib/spring'
import { BEASTS, hooks, latches, ricochets, runs, slings, summons, type Beast } from '@/lib/beasts'
import { TOW_REACH, TOW_WIDE, towards, winched } from '@/lib/towHook'
import { gunSays, letFly, readied, restHands, sixLong, sixMuzzleOf, sixSays, workGun, workSaw, workSix, workWires } from '@/lib/beastHands'
import { course, meet, muzzleClear, passedBy, Slug, SLUG, wayPast } from '@/lib/sixgun'
import { wreckage } from '@/lib/wreckage'
import { BLADE, lineGap } from '@/lib/runner'
import { BTM_REWARD, COUNTDOWN, EYES, HUNT_SECONDS, inMatch, isSolo, isTorn, isUp, NO_MATCH, OVERTIME, owed, pingAt, PULL, Referee, sees, tear, Victim, type Limb, type Match, type Maul, type TornOff, type Triple } from '@/lib/btm'
import { blink, jolt } from '@/lib/cameraFeel'
import { strike, targets, type Part, type PartShape } from '@/lib/duel'
import { firstPersonOnly } from '@/lib/filming'
import { from, playAnchorHitSound, playAnchorSound, playChainSound, playStruggleSound, playWinchSound, playClawSound, playGrabSound, playClampSound, playHeatSound, playZapSound, playSpringCreakSound, playSpringLaunchSound, playHurtSound, playHeartSound, playPingSound, playBoomSound, playPowerDownSound, playBuzzSound, playFleshHitSound, playSnapSound, playSnarlSound, playSquashSound, playSwipeSound } from '@/lib/gameSounds'
import { buzz, handOf } from '@/lib/haptics'
import { beating } from '@/lib/beating'
import { bobLook } from '@/lib/bob'
import { burst, smoke, sparks } from '@/lib/burstsOf'
import { carry, GRAB } from '@/lib/carry'
import { loose, hollow } from '@/lib/loose'
import { pushed } from '@/lib/moved'
import { brief, type Play } from '@/lib/playNews'
import { beatDummy, dropHead, holding, hurtDummy, isDummy, maimDummy, layOut, shootDummy, shotThings } from '@/lib/looseWork'
import { canDie, SANDBOX_SPAWNS } from '@/lib/sandbox'
import { carts } from '@/lib/carts'
import { sandboxMatch } from '@/lib/sandboxPlay'
import { buckshot, SHELL_REACH } from '@/lib/shotgun'
import { isWaiting, mallContact, mallFloor, spawnsOf, VENUES, waitingSpot, type Venue } from '@/lib/mall'
import { countVotes, DYING_MS, mallHud, mallRun, votesFor } from '@/lib/mallRun'
import { eyesOf, goneIn, limbs, seatOf, yawIn } from '@/lib/limbs'
import { headOff, takeOff, tidyUp } from '@/lib/limbWork'
import { vrMultiplayer } from '@/lib/multiplayer'
import { blowApart, burstApart, melt, pullOut, toTheBone, wallGore } from '@/lib/playerGore'
import { Grinder, SCRAPES, TO_BONE, wornBy } from '@/lib/grinding'
import { THEME } from '@/lib/theme'
import { toast } from 'sonner'
import { Mall, type Lobby, type Till } from './Mall'
import { FONTS, Text } from './GameText'
import { Stump } from './Gore'
import { Eyeball } from './Innards'
import { OwnTorn } from './OwnTorn'
import { Exploded } from './Exploded'
import { Melted } from './Melted'
import { Rope } from './Rope'
import { knuckle } from './Torn'
import { LiveEnds, spit, SpineTail } from './Wiring'
import { Splashes } from './Splashes'
import { mendFloor, Shadows, slamFloor, waveSays } from './Shadows'
import { playOvertimeSound, playPuffSound } from '@/lib/manorSounds'
import { SeveredHead } from './SeveredHead'
import { PLANS } from '@/lib/beastShapes'
import { either } from '@/lib/fleshTone'

const nothing = () => {}
/** How far an arm that long reaches, from a flat screen's eyes and from a tracked hand */
const REACH = 3.4, GRASP = 0.5, /** A hook goes round the back of a neck */ HOOK = 0.72, /** An iron hand only has to brush against somebody */ BRUSH = 0.34
/** What gets pulled on: anything but a mouth, which is only ever hit */
type Hung = keyof typeof PULL
/** How far off the middle of the view an eye or a mouth can be and still be what somebody was going for */
const NEAR_EYE = 0.1, NEAR_MOUTH = 0.13
const LIMB_OF: Record<Part, Hung> = { head: 'head', chest: 'torso', 'left-arm': 'left-arm', 'left-forearm': 'left-arm', 'left-hand': 'left-arm', 'right-arm': 'right-arm', 'right-forearm': 'right-arm', 'right-hand': 'right-arm' }
const PART_OF = { 'left-arm': 'left-arm', 'right-arm': 'right-arm', head: 'head', torso: 'chest' } as const
/** What a hook has hold of, for the screen */
const HOOKED = 'by the head', /** And what a hand with a whole person in it has */ CARRIED = 'by the shirt'
/** The parts of a Bob that come off if they are pulled */
const LOOSE = ['left-arm', 'right-arm', 'head'] as const
type LooseLimb = typeof LOOSE[number]
const comesOff = (limb: Limb): limb is LooseLimb => LOOSE.includes(limb as LooseLimb)
/** How near a fist has to be to the outside of somebody to count as having hit them there */
const LANDS = 0.2
export const LIMB_NAMES: Record<Limb, string> = { 'left-arm': 'an arm', 'right-arm': 'an arm', head: 'a head', torso: 'somebody in half', 'left-eye': 'an eye', 'right-eye': 'an eye', belly: 'guts', mouth: 'teeth' }

interface Hold { id: string; limb: Hung; told: number; /** When it first pulled it right off, if it has */ pulled: number; hand: 0 | 1; /** How far it has stretched: 1 and it comes off */ strain: number }
/** A tow-hook with somebody's head on it: who, where the hand was when it went in, and which way they were from him */
interface Hooked { id: string; from: Vector3; to: Vector3; since: number; told: number }
interface Remains { key: number; owner: string; colour: string; at: Vector3; /** Which way it was all going */ aim: Vector3; yaw: number; /** Ran down off their own bones, instead of all at once */ melted: boolean }
interface Piece { key: number; limb: Limb; owner: string; colour: string; hand: 0 | 1; born: number; at: Vector3; /** Whoever's hand it came away in */ fist: Vector3 }

/** Runs BTM for this player: the clock if theirs is the game keeping it, whatever they are doing to somebody, and whatever is being done to them. */
export function MallPlay({ sandbox = false, racking, active, controllers, fingerVisuals, pressing, tearing, playerColor, till, beast, onEarn, onSurvive, muted }: { /** No clock, no Monster drawn, and nobody stays dead */ sandbox?: boolean; /** R, once: what a flat screen has instead of a hand on the pump */ racking: () => boolean; /** Their own game saw them through to the end of a match, and paid for it */ onSurvive: () => void; muted: boolean; till: Till; /** Which one this player turns into */ beast: Beast; active: boolean; controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>>; /** Mouse or G held down */ pressing: () => boolean; /** G held down: on one whose mouse is a gun, or an anchor, that is the hand that is still a hand */ tearing: () => boolean; playerColor: string; onEarn: (dna: number, why: string) => void }) {
  const gl = useThree(s => s.gl), hud = useSyncExternalStore(mallHud.subscribe, mallHud.get, mallHud.get)
  const [referee] = useState(() => new Referee()), [pieces, setPieces] = useState<Piece[]>([]), [remains, setRemains] = useState<Remains[]>([]), [others, setOthers] = useState(1)
  const s = useRef({ keeping: false, slammed: true, gnawed: 0, /** When the saw last had something other than a person in it */ chewed: 0, shared: 0, ticked: 0, seen: NO_MATCH as Match, paid: 0, pinged: 0, told: 0, key: 0, holds: [null, null] as [Hold | null, Hold | null], swung: [0, 0], spent: false, shut: [0, 0], closed: [false, false], pressed: 0, turn: 1 as 0 | 1, last: [new Vector3(), new Vector3()], ready: [false, false], heldSound: 0, counted: 0, trigger: false, winch: 0, crushed: new Set<string>(), /** Who the anchor is after */ after: null as string | null, ticking: 0, creaked: [0, 0], reeled: [0, 0], local: [new Vector3(), new Vector3()], roared: 0, hotTold: 0, melted: new Map<string, number>(), /** Who the saw has already been through, and when */ sawn: new Map<string, number>(), wired: [0, 0], hooked: [null, null] as [Hooked | null, Hooked | null], /** Whether a trigger has already sent the long ones off, and how fast each hand is going */ towing: false, speeds: [0, 0], dropped: false, fried: 0, /** When a machine last failed to kill it */ shrugged: 0, /** Whether that press is with a bare hand, on one that has something better to do with the mouse */ bare: false, wasBare: false, /** The mouse, for whatever is on the end of its arm */ firing: false, grind: [new Grinder(), new Grinder()] as const, /** When a wall was last heard about */ scraped: 0 })
  const v = useMemo(() => ({ head: new Vector3(), aim: new Vector3(), at: new Vector3(), move: new Vector3(), arm: new Vector3(), turn: new Quaternion(), swing: new Swing(), out: new Vector3(), go: new Vector3(), look: new Vector3() }), [])
  const earn = useRef(onEarn), survived = useRef(onSurvive)
  useEffect(() => { earn.current = onEarn; survived.current = onSurvive })
  useEffect(() => { mallRun.picked = beast }, [beast])
  // Being one changes how the others sound from in there
  useEffect(() => { vrMultiplayer.retune() }, [hud.form, hud.role])

  useEffect(() => { mallRun.sandbox = sandbox; if (!sandbox) vrMultiplayer.arriveAtMall(); return () => { mallRun.sandbox = false; mallRun.reset(); vrMultiplayer.retune() } }, [sandbox])

  /** What everybody sees when part of somebody goes */
  const show = (owner: string, torn: TornOff) => {
    const at = new Vector3(...torn.at), aim = new Vector3(...torn.aim), loud = Math.max(0, 1 - v.head.distanceTo(at) / 34) ** 1.2
    if (torn.blown || torn.melted) {
      const floor = mallFloor(at)
      if (torn.pressed) { burst(at); from({ x: at.x, y: at.y, z: at.z }, () => playBoomSound(Math.max(0.12, 1 - v.head.distanceTo(at) / 90))); jolt(Math.max(0, 1.2 - v.head.distanceTo(at) / 16)); for (const t of [40, 110]) smoke(at, new Vector3(0, t / 60, 0), { many: 18, size: 0.3, grows: 1.6, life: 2.6, colour: [0.09, 0.08, 0.08], alpha: 0.6, wide: 0.5 }) }
      if (torn.melted) melt(at, floor, loud); else burstApart(at, aim, floor, loud)
      setRemains(now => [...now.slice(-7), { key: ++s.current.key, owner, colour: vrMultiplayer.players.get(owner)?.color ?? playerColor, at: new Vector3(at.x, floor, at.z), aim: aim.clone(), yaw: Math.atan2(aim.x, aim.z), melted: !!torn.melted }])
      return
    }
    if (torn.smothered) { smoke(at, new Vector3(0, 0.6, 0), { many: 44, size: 0.42, grows: 1.5, life: 2.8, colour: [0.012, 0.01, 0.018], alpha: 0.85, wide: 0.6 }); blood.burst(at, 34, 3, 0.018); from({ x: at.x, y: at.y, z: at.z }, () => { playPuffSound(loud); playFleshHitSound(loud * 0.7) }); return }
    if (torn.fried) { sparks(at, aim, 46, 5); smoke(at, new Vector3(0, 1, 0), { many: 14, size: 0.2, grows: 1, life: 3, colour: [0.1, 0.1, 0.1], alpha: 0.5, wide: 0.3 }); from({ x: at.x, y: at.y, z: at.z }, () => { playZapSound(loud); playFleshHitSound(loud * 0.6) }); return }
    if (torn.ground) { toTheBone(at, aim, loud); return }
    if (torn.shot) { blood.burst(at, 70, 5.5, 0.024); blood.spray(at, aim, { count: 60, speed: 9, spread: 0.45, size: 0.022 }); from({ x: at.x, y: at.y, z: at.z }, () => playFleshHitSound(loud)); return }
    if (torn.ripped) { blood.burst(at, 80, 5.5, 0.024); blood.spray(at, new Vector3(0, 1, 0), { count: 120, speed: 7, spread: 0.28, size: 0.022 }); blood.spray(at, aim, { count: 40, speed: 5, spread: 0.4, size: 0.02 }); from({ x: at.x, y: at.y, z: at.z }, () => { playSnapSound(loud); playFleshHitSound(loud) }); return }
    if (torn.sawn) { blood.burst(at, 60, 5, 0.022); blood.spray(at, new Vector3(aim.x * 0.4, 1, aim.z * 0.4), { count: 70, speed: 7, spread: 0.6, size: 0.02 }); from({ x: at.x, y: at.y, z: at.z }, () => { playSquashSound(loud * 0.8); playFleshHitSound(loud) }) }
    if (!torn.limb) {
      // Another one in a mouth that has already had enough
      blood.burst(at, 20, 2.2, 0.013); blood.spray(at, aim, { count: 22, speed: 3.6, spread: 0.5, size: 0.014 })
      from({ x: at.x, y: at.y, z: at.z }, () => playClawSound(loud * 0.8))
      return
    }
    if (torn.limb in PART_OF) blowApart(PART_OF[torn.limb as keyof typeof PART_OF], at, aim, { fresh: true, dead: torn.dead, loud, muffled: false })
    else pullOut(torn.limb === 'belly' || torn.limb === 'mouth' ? torn.limb : 'eye', at, aim, loud)
    if (torn.limb === 'mouth') return
    const who = vrMultiplayer.players.get(owner), piece: Piece = { key: ++s.current.key, limb: torn.limb, owner, colour: isDummy(owner) ? bobLook(owner).colour : who?.color ?? playerColor, hand: torn.hand, born: performance.now(), at, fist: mallRun.clawNear(torn.hand, at) }
    setPieces(now => [...now.slice(-9), piece])
  }
  /** Votes for somewhere, or changes this player's mind. Whoever keeps the match does the counting. */
  const vote = (venue: Venue) => {
    if (vrMultiplayer.matchKeeper() !== vrMultiplayer.localId) return vrMultiplayer.askToGo(venue)
    if (referee.match.n < mallRun.match.n) referee.match = mallRun.match
    referee.vote(vrMultiplayer.localId, venue)
  }
  const handlers = useRef({ show }), /** What this player has done, seen the same way as when anybody else does it */ hearing = useRef<(who: string, play: Play) => void>(nothing), /** Every bullet anybody has said they let go of lately, and where they said it was going */ slugs = useRef<{ who: string; path: Triple[]; at: number }[]>([]), /** And this player's own, still going */ mine = useRef<Slug[]>([])
  useEffect(() => { handlers.current = { show } })

  useEffect(() => {
    vrMultiplayer.onMatchStart = (who, venue) => { if (vrMultiplayer.matchKeeper() === vrMultiplayer.localId) referee.vote(who, venue) }
    vrMultiplayer.onTorn = (who, torn) => handlers.current.show(who, torn)
    const hear = (who: string, play: Play) => {
      if (play.kind === 'beaten' && (who === play.id || play.id === vrMultiplayer.localId || isDummy(play.id))) {
        const { id, part, at, hard } = play; beating.hit(id, part, at, hard, performance.now()); if (id === vrMultiplayer.localId) vrMultiplayer.play(play)
      } else if (play.kind === 'slug') { const now = performance.now(); slugs.current = [...slugs.current.filter(one => now - one.at < 4000), { who, path: play.path, at: now }] }
      else if (play.kind === 'grind') { const to = new Vector3(...play.to), facing = new Vector3(...play.facing), near = v.head.distanceTo(to) < 40; if (near) wallGore(new Vector3(...play.from), to, facing, play.raw); if (near && play.raw >= 1) toTheBone(to.addScaledVector(facing, 0.3), facing, Math.max(0, 1 - v.head.distanceTo(to) / 34)) }
      else if (play.kind === 'maim' && isDummy(play.id)) handlers.current.show(play.id, { n: 0, limb: play.limb, at: play.at, aim: play.aim, dead: false, hand: play.hand })
    }
    hearing.current = hear; vrMultiplayer.onPlay.add(hear)
    vrMultiplayer.onMaul = (who: string, maul: Maul) => {
      const { match, victim } = mallRun, beast = sandbox ? vrMultiplayer.players.get(who)?.hunt?.as : who === match.monster ? match.beast : undefined
      // In the sandbox whoever is one can do what it does to whoever is not. Nothing in there kills a monster, another monster included.
      if (match.phase !== 'hunt' || !beast || maul.match !== match.n || mallRun.burstUntil || (sandbox ? !!mallRun.form : mallRun.role !== 'survivor')) return
      // Behind the line in there, nobody is out to get anybody
      if (sandbox && !canDie(v.head)) return
      // Nor in a cart, so long as it keeps going. Stop, and they are anybody's.
      if (carts.outrun()) return
      const monster = vrMultiplayer.players.get(who), now = performance.now(), hand = (mallRun.sandbox ? mallRun.grips.get(who) : null)?.[maul.hand] ?? mallRun.hands[maul.hand]
      if (!monster) return
      // What has already gone is lying about somewhere, and there is no having it off them twice
      const shoulder = maul.limb === 'left-arm' ? 0 : maul.limb === 'right-arm' ? 1 : null, whole = limbs.here
      if ((maul.act === 'hold' || maul.act === 'tear' || maul.act === 'rip') && whole && (shoulder !== null && !limbs.arms[shoulder] || maul.limb === 'head' && limbs.head)) return
      // One at a time. Whoever has hold of somebody has to let go before anybody else can.
      if (sandbox && mallRun.holder !== who && maul.act !== 'blast' && maul.act !== 'saw' && maul.act !== 'slug') { if (victim.held(now)) return; mallRun.holder = who }
      if (maul.act === 'grind' && carry.by?.who !== who && !victim.held(now)) return
      const metres = Math.min(v.head.distanceTo(v.at.set(...monster.head.position)), v.head.distanceTo(hand)), before = victim.held(now), chain = beast === 'dredge' ? monster.hunt?.anchor : undefined, claw = slings(beast) || hooks(beast) ? monster.hunt?.claws?.[maul.hand] : undefined
      // Each of them can only do what it can do
      if (maul.act === 'rip' && !hooks(beast) || maul.act === 'wire' && !latches(beast) || maul.act === 'blast' && beast !== 'gunner' || maul.act === 'slug' && !ricochets(beast) || maul.act === 'saw' && !runs(beast) || maul.act === 'crush' && beast !== 'dredge' || maul.act === 'melt' && beast !== 'molten' || (maul.act === 'snatch' || maul.act === 'snap') && !slings(beast)) return
      const from = v.at.copy(v.head), toHead = (x: number, y: number, z: number) => Math.min(from.distanceTo(v.go.set(x, y, z)), from.distanceTo(v.go.set(x, y + 1, z)))
      // Wherever the thing that did it was last heard to be, or last seen
      const near = maul.act === 'slug' ? slugs.current.filter(one => one.who === who).reduce<{ far: number; path: Triple[] | null }>((best, one) => { const far = Math.min(passedBy(one.path, from), passedBy(one.path, v.go.copy(from).setY(from.y - 0.6))); return far < best.far ? { far, path: one.path } : best }, { far: Infinity, path: null }) : null
      const anchor = near ? near.far : chain ? toHead(...chain.at) : maul.act === 'melt' || maul.act === 'saw' ? Math.min(toHead(...monster.rightHand.position), toHead(hand.x, hand.y, hand.z)) : maul.act === 'snatch' ? Math.min(claw ? toHead(...claw.at) : Infinity, toHead(hand.x, hand.y, hand.z)) : Infinity
      // One of the long hooks is a good deal nearer than whoever is on the other end of the chain
      const done = victim.take(maul, now, hooks(beast) && claw ? Math.min(metres, toHead(...claw.at)) : metres, { strength: BEASTS[beast].strength, anchor, clock: whole })
      if (done === 'nothing') return
      if (carts.mine) carts.snatched()
      if (maul.act === 'grind') {
        // Only if there is a hand it could have been done with
        const hard = maul.strain, away = v.move.copy(v.head).sub(v.at.set(...monster.head.position)).setY(0).normalize().clone()
        if (now - s.current.scraped > 420) { s.current.scraped = now; playHurtSound(); jolt(0.25 + hard * 0.35) } buzz('both', 0.55 + hard * 0.45, 130)
        if (done === 'ground') {
          const at = v.at.copy(v.head).setY(v.head.y - 0.45), news: TornOff = { n: ++s.current.told, limb: null, at: brief(at), aim: brief(away), dead: true, hand: maul.hand, ground: true }
          vrMultiplayer.shareTorn(news); handlers.current.show(vrMultiplayer.localId, news); carts.wreck(); jolt(1); buzz('both', 1, 900); mallRun.burstUntil = now + (sandbox ? 1500 : DYING_MS); layOut(v.head, v.turn, away.clone().multiplyScalar(0.6), { torn: victim.torn, raw: 1 })
        }
        mallHud.set({ hurt: mallHud.get().hurt + 1, health: Math.ceil(victim.health), torn: victim.torn, dying: victim.dead, worn: wornBy(victim.raw), ...(victim.dead && { held: false, pulled: 0 }) })
        return
      }
      if (maul.act === 'beat') {
        // There, and everybody can see it
        const part = maul.part ?? 'chest', spot = maul.at ?? [0, 0, -0.24], hard = maul.strain, away = v.move.copy(v.head).sub(v.at.set(...monster.head.position)).setY(0).normalize().clone(), at = v.at.copy(v.head).addScaledVector(away, -0.2).setY(v.head.y - (part === 'head' ? 0 : 0.5)).clone()
        beating.hit(vrMultiplayer.localId, part, spot, hard, now); vrMultiplayer.play({ kind: 'beaten', id: vrMultiplayer.localId, part, at: spot, hard })
        blood.spray(at, away, { count: 10 + Math.round(hard * 16), speed: 3, spread: 0.6, size: 0.014 }); playHurtSound(); playFleshHitSound(0.5 + hard * 0.4); jolt(0.35 + hard * 0.4); buzz('both', 0.6 + hard * 0.4, 160)
        if (!carry.by && !before) pushed.by.addScaledVector(away, 1.4 + hard * 2.2)
        if (victim.dead) { const news: TornOff = { n: ++s.current.told, limb: null, at: brief(at), aim: brief(away), dead: true, hand: maul.hand }; vrMultiplayer.shareTorn(news); handlers.current.show(vrMultiplayer.localId, news); carts.wreck(); mallRun.burstUntil = now + (sandbox ? 900 : DYING_MS); layOut(v.head, v.turn, away.clone().multiplyScalar(4).setY(2), { torn: victim.torn }) }
        mallHud.set({ hurt: mallHud.get().hurt + 1, health: Math.ceil(victim.health), torn: victim.torn, dying: victim.dead })
        return
      }
      // Off, and still them: an arm that will go back on, or a head with six seconds left in it
      if (whole && !victim.dead && (done === 'ripped' || done === 'torn' && (shoulder !== null || maul.limb === 'head'))) {
        const far = Math.min(9, v.head.distanceTo(v.at.set(...monster.head.position))), towards = v.move.copy(claw ? v.at.set(...monster.head.position) : hand).sub(v.head).setY(0).normalize().clone(), going = towards.clone().multiplyScalar(done === 'ripped' ? 2.6 + far * 0.5 : 1.6).setY(done === 'ripped' ? 3.2 : 1.8)
        if (shoulder === null) { headOff(v.head.clone(), v.turn, null, going); limbs.by = monster.username; blink() }
        else { victim.mend(maul.limb); takeOff(shoulder, seatOf(shoulder, v.head, v.turn, yawIn(v.turn), v.go).clone(), v.turn, towards.clone().setY(0.2).normalize(), null, going) }
        playHurtSound(); playSnapSound(1); jolt(1); buzz('both', 1, 420); mallHud.set({ hurt: mallHud.get().hurt + 1, health: Math.ceil(victim.health), torn: victim.torn, held: false, pulled: 0 }); return
      }
      const dying = sandbox ? 900 : DYING_MS, gone = () => { carts.wreck(); mallHud.set({ hurt: mallHud.get().hurt + 1, health: 0, torn: victim.torn, dying: true, held: false, pulled: 0 }) }
      if (done === 'live') { if (!before && now - s.current.fried > 700) { playZapSound(1); playHurtSound(); jolt(0.8) } if (now - s.current.fried > 240) { playBuzzSound(0.9); jolt(0.2) } s.current.fried = now; buzz('both', 0.5 + 0.5 * victim.frying(now), 120); return }
      if (done === 'fried' || done === 'shot') {
        const aim = near?.path ? v.move.copy(wayPast(near.path, v.head)) : v.move.copy(v.head).sub(v.at.set(...monster.head.position)).setY(0).normalize(), at = v.at.copy(v.head).setY(v.head.y - (maul.act === 'slug' && maul.limb === 'head' ? 0 : 0.5))
        const news: TornOff = { n: ++s.current.told, limb: null, at: [at.x, at.y, at.z], aim: [aim.x, aim.y, aim.z], dead: true, hand: maul.hand, [done]: true }
        vrMultiplayer.shareTorn(news); handlers.current.show(vrMultiplayer.localId, news); layOut(v.head, v.turn, aim.clone().multiplyScalar(done === 'shot' ? 9 : 1.2).setY(done === 'shot' ? 3.4 : 1.6), { torn: victim.torn, burnt: done === 'fried' })
        playHurtSound(); jolt(1); buzz('both', 1, 700); mallRun.burstUntil = now + dying; gone()
        return
      }
      if (done === 'sawn') {
        // Across the middle. Half of it goes one way.
        const aim = v.move.copy(v.head).sub(v.at.set(...monster.head.position)).setY(0.25).normalize(), at = v.at.copy(v.head).setY(v.head.y - 0.42)
        const news: TornOff = { n: ++s.current.told, limb: 'torso', at: [at.x, at.y, at.z], aim: [aim.x, aim.y, aim.z], dead: true, hand: 1, sawn: true }
        vrMultiplayer.shareTorn(news); handlers.current.show(vrMultiplayer.localId, news); layOut(v.head, v.turn, aim.clone().multiplyScalar(5).setY(3), { torn: victim.torn })
        playHurtSound(); jolt(1); buzz('both', 1, 700); mallRun.burstUntil = now + dying; gone()
        return
      }
      if (done === 'ripped') {
        // Off, and towards whoever pulled. The rest of them is a moment behind.
        const far = claw ? v.head.distanceTo(v.at.set(...monster.head.position)) : 0, aim = v.move.copy(claw ? v.at.set(...monster.head.position) : hand).sub(v.head).setY(0).normalize(), at = v.at.copy(v.head).setY(v.head.y - 0.14)
        const news: TornOff = { n: ++s.current.told, limb: 'head', at: [at.x, at.y, at.z], aim: [aim.x, aim.y, aim.z], dead: true, hand: maul.hand, ripped: true }
        vrMultiplayer.shareTorn(news); handlers.current.show(vrMultiplayer.localId, news)
        dropHead(v.head.clone().addScaledVector(aim, 0.3), aim.clone().multiplyScalar(Math.max(4.2, Math.min(11, far * 0.9))).setY(3.4), playerColor, v.turn); layOut(v.head, v.turn, aim.clone().multiplyScalar(1.8).setY(0.4), { torn: victim.torn })
        playHurtSound(); jolt(1); buzz('both', 1, 700); mallRun.burstUntil = now + dying; gone()
        return
      }
      if (done === 'crushed') {
        // Everywhere, but mostly along the way the chain was going
        const aim = v.move.set(...chain!.aim).normalize(), at = v.at.copy(v.head).setY(v.head.y - 0.7)
        const news: TornOff = { n: ++s.current.told, limb: null, at: [at.x, at.y, at.z], aim: [aim.x, aim.y, aim.z], dead: true, hand: 1, blown: true }
        vrMultiplayer.shareTorn(news); handlers.current.show(vrMultiplayer.localId, news)
        jolt(1); buzz('both', 1, 700); mallRun.burstUntil = now + dying; layOut(v.head, v.turn, aim.clone().multiplyScalar(6).setY(4), { torn: tear(tear(tear(victim.torn, 'head'), 'left-arm'), 'right-arm') })
        gone()
        return
      }
      if (done === 'melted') {
        const aim = v.move.set(...monster.head.position).sub(v.head).setY(0).normalize(), at = v.at.copy(v.head).setY(v.head.y - 0.5)
        const news: TornOff = { n: ++s.current.told, limb: null, at: [at.x, at.y, at.z], aim: [aim.x, aim.y, aim.z], dead: true, hand: 1, melted: true }
        vrMultiplayer.shareTorn(news); handlers.current.show(vrMultiplayer.localId, news)
        playHurtSound(); jolt(0.8); buzz('both', 1, 1400); mallRun.burstUntil = now + dying + (sandbox ? 600 : 1600)
        gone()
        return
      }
      if (done === 'held' && maul.act === 'snatch') { if (!before) { playClampSound(1); playHurtSound(); jolt(1); buzz('both', 1, 420) } return }
      if (done === 'held') { if (!before) { playGrabSound(true); playSnarlSound(0.9); jolt(0.5); buzz('both', 0.8, 240) } return }
      // Away from it, and a bit up: where most of this ends up
      const aim = near?.path ? v.move.copy(wayPast(near.path, v.head)).setY(0.2).normalize() : v.move.copy(v.head).sub(v.at.set(...monster.head.position)).setY(0.2).normalize(), limb = maul.limb, side = limb.startsWith('left') ? -1 : limb.startsWith('right') ? 1 : 0
      const [x, y, z] = limb.endsWith('eye') ? [side * 0.07, 0.2, -0.24] : limb === 'mouth' ? [0, 0.09, -0.25] : limb === 'belly' ? [0, -0.64, -0.24] : [side * 0.3, limb === 'head' ? 0.1 : -0.34, limb === 'head' ? 0 : -0.1]
      const at = v.at.set(x, y, z).applyQuaternion(v.turn).add(v.head)
      const news: TornOff = { n: ++s.current.told, limb: done === 'torn' ? limb : null, at: [at.x, at.y, at.z], aim: [aim.x, aim.y, aim.z], dead: victim.dead, hand: maul.hand }
      vrMultiplayer.shareTorn(news); handlers.current.show(vrMultiplayer.localId, news)
      jolt(done === 'torn' ? 1 : 0.6); buzz('both', 1, 400)
      playHurtSound(); if (done === 'torn' && limb !== 'mouth') playSnapSound(1)
      if (victim.dead) { carts.wreck(); mallRun.burstUntil = now + dying; layOut(v.head, v.turn, aim.clone().multiplyScalar(2.4), { torn: victim.torn }) }
      mallHud.set({ hurt: mallHud.get().hurt + 1, health: Math.ceil(victim.health), torn: victim.torn, dying: victim.dead, held: false, pulled: 0 })
    }
    mallRun.hurt = (hard, how, going) => {
      const { victim } = mallRun, now = performance.now(); if (!sandbox || mallRun.burstUntil || victim.dead || hard <= 0 || !canDie(v.head)) return
      // A monster feels it, and that is all. It can sit in the grinder all day.
      if (mallRun.form) { if (now - s.current.shrugged > 500) { s.current.shrugged = now; jolt(Math.min(0.5, 0.15 + hard / 300)); buzz('both', 0.5, 120); playSnarlSound(0.5); sparks(v.at.copy(v.head).setY(v.head.y - 0.5 * mallRun.size), going.clone().normalize(), 14, 3) } return }
      victim.health = Math.max(0, victim.health - hard); playHurtSound(); jolt(Math.min(1, 0.2 + hard / 80)); buzz('both', Math.min(1, 0.3 + hard / 90), 220)
      if (victim.health > 0) { mallHud.set({ hurt: mallHud.get().hurt + 1, health: Math.ceil(victim.health) }); return }
      // Nothing whole comes out of any of the machines. A fist, or a brick, leaves somebody to pick up.
      const aim = going.clone().setY(going.y + 0.3).normalize(), at = v.at.copy(v.head).setY(v.head.y - 0.6), whole = how === 'fist' || how === 'saw', torn = whole ? how === 'saw' ? tear(0, 'left-arm') : 0 : tear(tear(tear(0, 'head'), 'left-arm'), 'right-arm')
      victim.dead = true; const news: TornOff = { n: ++s.current.told, limb: null, at: [at.x, at.y, at.z], aim: [aim.x, aim.y, aim.z], dead: true, hand: 1, [whole ? 'shot' : 'blown']: true }
      vrMultiplayer.shareTorn(news); handlers.current.show(vrMultiplayer.localId, news); layOut(v.head, v.turn, going.clone().clampLength(0, 12), { torn, burnt: how === 'boom' })
      mallRun.burstUntil = now + 900; mallHud.set({ hurt: mallHud.get().hurt + 1, health: 0, torn: 0, dying: true, held: false, pulled: 0 })
    }
    /** Whether anybody is keeping score of this player at all just now */
    const counted = () => { const { match, me, role } = mallRun; return sandbox || match.phase === 'hunt' && inMatch(match, me) && role !== 'watching' }
    mallRun.wound = (hard, aim) => {
      const { victim } = mallRun; if (mallRun.burstUntil || victim.dead) return false; if (!counted()) return null
      victim.health = Math.max(0, victim.health - hard); mallHud.set({ hurt: mallHud.get().hurt + 1, health: Math.ceil(victim.health) })
      blood.spray(v.at.copy(v.head).setY(v.head.y - 0.5 * mallRun.size), aim, { count: 16, speed: 3, spread: 0.6, size: 0.015 }); return victim.health <= 0
    }
    mallRun.slay = (how, aim, head) => {
      const { victim } = mallRun, x = s.current; if (mallRun.burstUntil || victim.dead || !counted()) return false
      const burst = how === 'burst', at = v.at.copy(v.head).setY(v.head.y - 0.5 * mallRun.size), torn = victim.torn | limbs.gone | (head ? tear(0, 'head') : 0)
      victim.dead = true; victim.health = 0; if (burst) victim.blown = true; else victim[how] = true; x.holds = [null, null]; x.hooked = [null, null]
      const news: TornOff = { n: ++x.told, limb: how === 'sawn' ? 'torso' : null, at: brief(at), aim: brief(aim), dead: true, hand: 1, [burst ? 'blown' : how]: true }
      vrMultiplayer.shareTorn(news); handlers.current.show(vrMultiplayer.localId, news); carts.wreck()
      if (!burst && !mallRun.shape) layOut(v.head, v.turn, aim.clone().multiplyScalar(how === 'shot' ? 8 : 3).setY(3), { torn, burnt: how === 'fried' })
      if (mallRun.shape) mallRun.still()
      playHurtSound(); jolt(1); buzz('both', 1, 700); mallRun.burstUntil = performance.now() + (sandbox ? 1500 : DYING_MS); mallHud.set({ hurt: mallHud.get().hurt + 1, health: 0, torn: 0, dying: true, held: false, pulled: 0 }); return true
    }
    mallRun.smother = hard => {
      const { victim } = mallRun, now = performance.now(); if (mallRun.burstUntil || victim.dead) return
      victim.health = Math.max(0, victim.health - hard); if (now - s.current.gnawed > 900) { s.current.gnawed = now; playHurtSound(); mallHud.set({ hurt: mallHud.get().hurt + 1 }) }
      if (victim.health > 0) return
      // Under a heap of them, and when they have gone, so has he
      victim.dead = victim.smothered = true; const at = v.at.copy(v.head).setY(v.head.y - 0.6), news: TornOff = { n: ++s.current.told, limb: null, at: brief(at), aim: [0, 1, 0], dead: true, hand: 1, smothered: true }
      vrMultiplayer.shareTorn(news); handlers.current.show(vrMultiplayer.localId, news); carts.wreck(); layOut(v.head, v.turn, v.move.set(Math.random() - 0.5, 0.6, Math.random() - 0.5).clone(), { torn: victim.torn }); jolt(1); buzz('both', 1, 900)
      mallRun.burstUntil = now + (sandbox ? 900 : DYING_MS); mallHud.set({ hurt: mallHud.get().hurt + 1, health: 0, torn: victim.torn, dying: true, held: false, pulled: 0 })
    }
    mallRun.selfDestruct = () => {
      const { match, victim } = mallRun
      if (sandbox || match.phase !== 'hunt' || !inMatch(match, mallRun.me) || match.dead.includes(mallRun.me) || mallRun.burstUntil || !victim.selfDestruct()) return false
      const x = s.current, at = v.at.copy(v.head).setY(v.head.y - 0.5 * mallRun.size); x.holds = [null, null]; x.hooked = [null, null]
      const news: TornOff = { n: ++x.told, limb: null, at: [at.x, at.y, at.z], aim: [0, 1, 0], dead: true, hand: 1, blown: true, pressed: true }
      vrMultiplayer.shareTorn(news); handlers.current.show(vrMultiplayer.localId, news); jolt(1); buzz('both', 1, 900); mallRun.still(); mallRun.burstUntil = performance.now() + DYING_MS
      mallHud.set({ hurt: mallHud.get().hurt + 1, health: 0, torn: 0, dying: true, held: false, pulled: 0 })
      return true
    }
    carts.onCrash = (hard, going, under) => { if (under && mallRun.form) return; mallRun.hurt(under ? 28 + hard * 5 : Math.max(0, hard - 3) * 9, 'fist', going); blink() }
    // Whatever got one of them in a cart got the lot
    carts.onWreck = () => { mallRun.hurt(999, 'boom', v.move.set((Math.random() - 0.5) * 4, 3, (Math.random() - 0.5) * 4)); if (mallRun.burstUntil) toast('It got one of you, so it got all of you.', { description: 'That is how carts work.', duration: 2600 }) }
    return () => { vrMultiplayer.onPlay.delete(hear); carts.onCrash = () => {}; carts.onWreck = () => {}; mallRun.hurt = () => {}; mallRun.smother = () => {}; mallRun.wound = () => null; mallRun.slay = () => false; mallRun.selfDestruct = () => false; vrMultiplayer.onMatchStart = null; vrMultiplayer.onTorn = null; vrMultiplayer.onMaul = null }
  }, [v, referee, sandbox, playerColor])

  /** A new match, a new part of one, or the end of it */
  const turnOver = (was: Match, m: Match) => {
    const me = mallRun.me, x = s.current, myPlace = m.roster.find(([id]) => id === me)
    if (m.phase === 'hunt' && (was.n !== m.n || was.phase !== 'hunt')) {
      // Nobody takes anything into a match but what they were born with, and nobody leaves any of it behind
      tidyUp(true); mallRun.victim = new Victim(); mallRun.burstUntil = 0; mallRun.still(); x.holds = [null, null]; x.hooked = [null, null]; x.pinged = 0; x.pressed = 0; x.crushed.clear(); x.melted.clear(); x.sawn.clear(); mendFloor()
      blood.clear(); beating.clear(); setPieces([]); setRemains([])
      // Somebody who walks in halfway waits with the dead
      if (myPlace && m.left > HUNT_SECONDS - 20) { blink(); mallRun.place(spawnsOf(m.venue)[myPlace[1]]); playPowerDownSound(0.7) }
      else if (myPlace) mallRun.victim.dead = true
    }
    if (m.phase === 'over' && was.phase === 'hunt') {
      const won = owed(m, me)
      if (won && x.paid !== m.n) { x.paid = m.n; earn.current(won, m.monster === me ? 'for eating everybody' : 'for still being you') }
      mallHud.set({ won: won ? BTM_REWARD : 0 })
      playPowerDownSound(0.6)
      if (won && m.monster !== me) survived.current()
    }
    if (m.phase === 'waiting') { tidyUp(true); mallRun.victim = new Victim(); mallRun.burstUntil = 0; x.holds = [null, null]; mallRun.still(); if (was.phase !== 'waiting' && !isWaiting(v.head.z)) { blink(); mallRun.place(waitingSpot(Math.floor(Math.random() * 8))) } }
    vrMultiplayer.retune()
  }

  const tell = (id: string, act: Maul['act'], limb: Limb, hand: 0 | 1, strain = 0, more: Pick<Maul, 'part' | 'at'> = {}) => isDummy(id) ? hurtDummy(id, act, v.head) : vrMultiplayer.tellMaul(id, { ...more, n: Date.now() * 4 + ++s.current.counted % 4, match: mallRun.match.n, act, limb, hand, strain })
  /** Somebody it is allowed to touch */
  const fair = (id: string) => isDummy(id) || isUp(mallRun.match, id) && id !== mallRun.me && !(them => them?.hunt?.dead || them?.hunt?.burst || sandbox && them && !canDie({ x: them.head.position[0], z: them.head.position[2] }) || sandbox && them?.hunt?.as || carts.safe(them))(vrMultiplayer.players.get(id))
  /** Everybody it could do something to from a distance, which in the sandbox takes in the dummies */
  const quarry = () => [...targets].filter(([id]) => fair(id))
  const prey = () => quarry().filter(([id]) => !isDummy(id))
  const has = (id: string, limb: Limb) => isDummy(id) ? comesOff(limb) && !isTorn(loose.things.get(id)?.torn, limb) : (them => !isTorn((them?.hunt?.torn ?? 0) | goneIn(them?.limbs), limb) && !(limb === 'head' && them?.limbs?.head))(vrMultiplayer.players.get(id))
  /** Whoever is in that hand, all of them, the way anybody would carry a cup */
  const inHand = (hand: 0 | 1) => carry.mine[hand] ?? (t => t?.kind === 'gordon' ? t.id : null)(holding(hand))
  /** If that has already gone, whatever is next to it. Somebody's middle has a belly on the front of it, and that gives first. */
  const left = (id: string, limb: Hung): Hung => limb === 'torso' && has(id, 'belly') ? 'belly' : has(id, limb) ? limb : (['left-arm', 'right-arm', 'belly', 'head'] as const).find(l => has(id, l)) ?? 'head'
  /** The nearest part of anybody to a point */
  const touching = (point: Vector3, within: number, all = false, also: string | null = null) => {
    let best: { id: string; part: Part } | null = null, close = within
    for (const [id, shapes] of all ? quarry() : also && isDummy(also) ? [...prey(), ...quarry().filter(([id]) => id === also)] : prey()) for (const shape of shapes) { const metres = gap(point, shape); if (metres < close) { close = metres; best = { id, part: shape.part } } }
    return best as { id: string; part: Part } | null
  }
  /** Who a flat screen's Monster is going for: whatever is in the middle of the view, or else whoever is nearest to it */
  const ahead = () => {
    const hit = strike(v.head, v.aim, REACH, prey())
    if (hit) return { id: hit.id, part: hit.part }
    // Everybody is half its height, so only which way it faces counts, not how far over their heads it is looking
    let best: { id: string; part: Part } | null = null, most = 0.78
    const flat = Math.hypot(v.aim.x, v.aim.z) || 1
    for (const [id, shapes] of prey()) { const chest = shapes.find(p => p.part === 'chest') ?? shapes[0], away = v.move.copy(chest.a).sub(v.head), metres = away.length(); if (metres > REACH) continue; const across = Math.hypot(away.x, away.z), straight = across < 0.6 ? 1 : (away.x * v.aim.x + away.z * v.aim.z) / across / flat; if (straight > most) { most = straight; best = { id, part: 'left-arm' } } }
    return best
  }
  /** How far the middle of the view misses something on the front of somebody's face, if it can be seen from here */
  const misses = (id: string, spot: Vector3) => {
    const face = mallRun.faces.get(id)
    if (!face || v.move.copy(spot).sub(v.head).dot(face.ahead) > 0) return Infinity
    const along = v.move.dot(v.aim)
    return along > 0 && along < REACH ? v.move.addScaledVector(v.aim, -along).length() : Infinity
  }
  /** The eye of somebody's nearest to wherever is being asked about, out of the ones they have left */
  const eyeNear = (id: string, within: number, far: (eye: Vector3) => number) => {
    let best: Hung | null = null, close = within
    EYES.forEach((eye, i) => { const face = mallRun.faces.get(id), metres = face && has(id, eye) ? far(face.eyes[i]) : Infinity; if (metres < close) { close = metres; best = eye } })
    return best as Hung | null
  }
  const mouthNear = (within: number, far: (id: string, mouth: Vector3) => number) => {
    let best: string | null = null, close = within
    for (const [id] of prey()) { const face = mallRun.faces.get(id), metres = face ? far(id, face.mouth) : Infinity; if (metres < close) { close = metres; best = id } }
    return best as string | null
  }
  const seize = (hand: 0 | 1, id: string, limb: Hung) => { s.current.spent = false; s.current.holds[hand] = { id, limb, told: 0, pulled: 0, hand, strain: 0 } }
  const drop = (hand: 0 | 1) => { s.current.holds[hand] = null; mallRun.strain[hand] = 0 }
  /** Keeps hold, and stretches whatever it has for as long as there is a reason to */
  const keep = (hand: 0 | 1, now: number, pull: boolean, dt: number) => {
    const hold = s.current.holds[hand]
    if (!hold) return
    const them = vrMultiplayer.players.get(hold.id), other = s.current.holds[hand ? 0 : 1], both = other?.id === hold.id || inHand(hand ? 0 : 1) === hold.id
    if (isDummy(hold.id)) {
      // Nobody has to be asked. He stretches, he spits, and it is off.
      const t = loose.things.get(hold.id), fist = mallRun.hands[hand]; if (!t || !comesOff(hold.limb) || !has(hold.id, hold.limb) || !both) { s.current.spent = true; return drop(hand) }
      hold.strain = MathUtils.clamp(hold.strain + dt * (pull ? mallRun.beast.strength * 2 / PULL[hold.limb] : -0.3), 0, 1); mallRun.strain[hand] = hold.strain
      const joint = t.doll?.at[hold.limb === 'head' ? 0 : hold.limb === 'left-arm' ? 5 : 7]; joint?.lerp(fist, 0.5); if (hold.strain > 0.34 && Math.random() < dt * (3 + hold.strain * 9)) { spit(v.move.copy(t.at).lerp(fist, 0.6), v.head, 7); blood.spray(v.move, v.out.set(0, -1, 0), { count: 3, speed: 1.4, size: 0.014 }) }
      if (hold.strain < 1) return
      const play = maimDummy(hold.id, hold.limb, joint ?? fist, v.out.copy(fist).sub(t.at).normalize(), hand); if (play) handlers.current.show(hold.id, { n: 0, limb: play.limb, at: play.at, aim: play.aim, dead: false, hand }); playSnapSound(1); playSnarlSound(0.8); buzz('both', 1, 260); s.current.spent = true; return drop(hand)
    }
    // It has come away. Whatever is next takes letting go first.
    if (!has(hold.id, hold.limb)) { s.current.spent = true; return drop(hand) }
    if (!fair(hold.id) || !them || hold.pulled && now - hold.pulled > 1500 || mallRun.hands[hand].distanceTo(v.move.set(...them.head.position)) > 4.6) return drop(hand)
    hold.strain = MathUtils.clamp(hold.strain + dt * (pull ? mallRun.beast.strength * (both ? 2 : 1) / PULL[hold.limb] : -0.3), 0, 1); mallRun.strain[hand] = hold.strain
    if (now - hold.told < 120) return
    hold.told = now
    tell(hold.id, 'hold', hold.limb, hand, hold.strain)
    // Said again until their game agrees, in case it never heard
    if (hold.strain >= 1) { tell(hold.id, 'tear', hold.limb, hand, 1); if (!hold.pulled) { hold.pulled = now; playSnarlSound(0.8); buzz('both', 1, 260) } }
  }
  /** Anywhere at all on somebody, by whatever part of them is under the fist */
  const beat = (id: string, part: Part, point: Vector3, hand: 0 | 1, now: number, hard: number) => {
    s.current.swung[hand] = now; const at = beating.spotOf(id, part, point), k = MathUtils.clamp(hard, 0.2, 1)
    if (isDummy(id)) beatDummy(id, part, at, v.head, k); else tell(id, 'beat', 'torso', hand, k, { part, at: at ?? [0, 0, -0.24] })
    blood.spray(point, v.out.copy(v.head).sub(point).normalize(), { count: 6 + Math.round(k * 12), speed: 2.4, spread: 0.7, size: 0.013 }); from({ x: point.x, y: point.y, z: point.z }, () => playFleshHitSound(0.45 + k * 0.5)); playSwipeSound(0.4); jolt(0.12 + k * 0.12)
  }
  /** Nobody there, but there might be a building. The bigger the fist, the less of a building there is afterwards. */
  const pound = (from: Vector3, way: Vector3, hand: 0 | 1, now: number) => {
    for (let d = 0.2; d < REACH; d += 0.12) if (mallContact(v.go.copy(from).addScaledVector(way, d))) { s.current.swung[hand] = now; playSwipeSound(0.6); return wreckage.strike(v.go.clone(), way.clone(), 0.75 + mallRun.size * 0.24) }
    return false
  }
  const punch = (id: string, hand: 0 | 1, now: number) => { s.current.swung[hand] = now; tell(id, 'punch', 'mouth', hand); playSwipeSound(0.8); jolt(0.2) }

  // ---- The Enforcer's hooks
  /** In behind somebody's ear, if there is an ear near enough */
  const hookOn = (hand: 0 | 1, id: string, now: number) => {
    const { hooked } = s.current, at = mallRun.hands[hand]; hooked[hand] = { id, from: at.clone(), to: at.clone().sub(v.head).setY(0).normalize(), since: now, told: 0 }; drop(hand)
    playClampSound(0.8); playGrabSound(true); jolt(0.25); buzz(hand ? 'right' : 'left', 1, 160)
  }
  const unhook = (hand: 0 | 1) => { s.current.hooked[hand] = null; mallRun.strain[hand] = 0 }
  /** Off it comes. Said a few times over: there is no second go at this. */
  const rip = (hand: 0 | 1) => {
    const hook = s.current.hooked[hand]; if (!hook) return
    const { id } = hook; unhook(hand); if (isDummy(id)) tell(id, 'rip', 'head', hand); else for (const wait of [0, 80, 190, 340]) setTimeout(() => { if (fair(id)) tell(id, 'rip', 'head', hand) }, wait)
    playSnarlSound(1); playSwipeSound(0.9); jolt(0.6); buzz('both', 1, 360)
  }
  /** Keeps it in, says so, and says how far it has come back. `speed` is how fast the hand is going, in the world. */
  const hang = (hand: 0 | 1, now: number, speed: number, tug: boolean) => {
    const hook = s.current.hooked[hand]; if (!hook) return
    if (!fair(hook.id)) return unhook(hand)
    const back = v.go.copy(hook.from).sub(mallRun.hands[hand]).dot(hook.to) / (mallRun.size / 2), pull = Math.max(0, back) / 0.6; mallRun.strain[hand] = Math.min(0.9, pull)
    if (now - hook.told > 110 && !isDummy(hook.id)) { hook.told = now; tell(hook.id, 'hold', 'head', hand, Math.min(0.6, pull)) }
    // Back, and quickly, or back so far that there is no other explanation
    if (tug && now - hook.since > 170 && (back > 0.16 && speed > 1.5 * mallRun.size || back > 0.62)) rip(hand)
  }
  /** Everybody's head that can be seen from here */
  const heads = () => quarry().flatMap(([id, shapes]) => { const at = (shapes.find(p => p.part === 'head') ?? shapes[0])?.a; return at && clear(v.head, at) ? [{ id, at }] : [] })
  /** Whatever is in the middle of a flat screen, however far off it is */
  const middle = () => { for (let d = 1; d < TOW_REACH; d += 0.4) if (mallContact(v.move.copy(v.head).addScaledVector(v.aim, d))) break; return v.move }
  const off = (hand: 0 | 1) => {
    const id = mallRun.tow[hand].rip(); if (!id) return
    mallRun.strain[hand] = 0; if (isDummy(id)) tell(id, 'rip', 'head', hand); else for (const wait of [0, 80, 190, 340]) setTimeout(() => { if (fair(id)) tell(id, 'rip', 'head', hand) }, wait)
    playSnarlSound(1); playSwipeSound(0.9); playSnapSound(0.8); jolt(0.7); buzz('both', 1, 360)
  }
  /** Both of them, on all the chain there is. Any trigger sends both, each the way its own hand points, and they stay in for as long as one is held. */
  const tow = (dt: number, now: number, held: boolean, hunting: boolean, vr: boolean) => {
    const x = s.current
    if (!hunting) { x.towing = false; for (const hook of mallRun.tow) if (hook.out) hook.reset(); return }
    const fire = held && !x.towing, everybody = fire ? heads() : []; x.towing = held; let sent = false
    for (const hand of [0, 1] as const) {
      if (mallRun.lacks(hand)) { mallRun.hands[hand].copy(mallRun.fists[hand]); continue }
      const hook = mallRun.tow[hand], fist = mallRun.fists[hand], side = hand ? 'right' : 'left'
      if (fire && !hook.out && !x.holds[hand] && !x.hooked[hand] && !mallRun.hung[hand]) {
        const aim = vr ? v.out.set(0, 0, -1).applyQuaternion(mallRun.aims[hand]) : v.out.copy(middle()).sub(fist)
        towards(fist, aim, everybody); if (hook.shoot(fist, aim)) { sent = true; buzz(side, 1, 200) }
      }
      // A headset has to yank. A flat screen only has to let go.
      if (!held && hook.holding) { if (!vr && hook.state === 'bitten' && hook.time > 260) off(hand); else { hook.drop(); mallRun.strain[hand] = 0 } }
      const news = hook.step(dt, fist, at => !!mallContact(at), at => { const got = touching(at, TOW_WIDE, true); return got && mallRun.tow[hand ? 0 : 1].prey !== got.id ? got.id : null })
      if (news === 'caught') { hook.sink(fist, v.head); x.reeled[hand] = 0; playClampSound(1); playGrabSound(true); playSnarlSound(0.7); jolt(0.5); buzz(side, 1, 320) }
      if (news === 'bit-wall') { const { x: a, y: b, z: c } = hook.at; from({ x: a, y: b, z: c }, () => playAnchorHitSound(0.6)); playClampSound(0.8); buzz(side, 0.9, 200); wreckage.strike(hook.at.clone(), v.go.copy(hook.at).sub(fist).normalize().clone(), 1.5) }
      if (news === 'home') { playClampSound(0.3); buzz(side, 0.6, 90) }
      if (hook.state === 'bitten' && hook.prey) {
        const id = hook.prey, bob = isDummy(id) ? targets.get(id)?.find(p => p.part === 'head')?.a : null; if (bob) hook.at.copy(bob)
        if (!fair(id)) { hook.drop(); mallRun.strain[hand] = 0 } else {
          const pull = Math.max(0, hook.pulled(fist, v.head, mallRun.size)); mallRun.strain[hand] = vr ? Math.min(0.9, pull / 0.55) : Math.min(0.9, hook.time / 900)
          if (now - x.reeled[hand] > 110) { x.reeled[hand] = now; if (!isDummy(id)) tell(id, 'hold', 'head', hand, Math.min(0.6, pull)); buzz(side, 0.35 + mallRun.strain[hand] * 0.5, 80) }
          if (vr && hook.yanked(fist, v.head, mallRun.size, x.speeds[hand])) off(hand)
        }
      }
      if (hook.state === 'latched' && now - x.winch > 420 && mallRun.haul.length() > 3) { x.winch = now; playWinchSound(0.6); buzz(side, 0.3, 80) }
      mallRun.hands[hand].copy(hook.out ? hook.at : fist)
    }
    if (sent) { playAnchorSound(0.8); playChainSound(0.6); jolt(0.35) }
  }

  /** Lets go of the anchor. `swing` is which way his arm was going, and how hard. */
  const chestOf = (id: string) => (shapes => (shapes?.find(p => p.part === 'chest') ?? shapes?.[0])?.a ?? null)(targets.get(id))
  /** Whether there is anything but air between two places */
  const clear = (a: Vector3, b: Vector3) => { const n = Math.ceil(a.distanceTo(b) / 0.4); for (let i = 2; i < n; i++) if (mallContact(v.go.lerpVectors(a, b, i / n))) return false; return true }
  const throwIt = (from: Vector3, swing: Vector3) => {
    const people = quarry().flatMap(([id]) => { const chest = chestOf(id); return chest && clear(v.head, chest) ? [{ id, chest }] : [] }), look = v.look.set(0, 0, -1).applyQuaternion(v.turn), meant = meantFor(from, swing, look, people)
    if (!mallRun.anchor.launch(from, swing, meant?.chest)) return false
    s.current.after = meant?.id ?? null; s.current.crushed.clear(); drop(1); playAnchorSound(0.9); jolt(0.35)
    return true
  }
  /** Wherever it is now: through somebody, into a wall, or on its way home */
  const flyAnchor = (dt: number, now: number, hunting: boolean) => {
    const anchor = mallRun.anchor, x = s.current
    if (mallRun.match.beast !== 'dredge') return
    if (!hunting && anchor.out) { anchor.reset(); return }
    const news = anchor.step(dt, v.arm.copy(mallRun.hands[1]), at => !!mallContact(at), at => {
      const got = touching(at, ANCHOR_WIDE, true)
      if (!got || x.crushed.has(got.id)) return false
      // Said a few times over: there is no second go at this, and packets do go missing
      x.crushed.add(got.id); const id = got.id; for (const wait of [0, 90, 200]) setTimeout(() => { if (fair(id)) tell(id, 'crush', 'torso', 1) }, wait)
      playAnchorHitSound(1); jolt(0.9); buzz('both', 1, 420)
      return true
    }, x.after && fair(x.after) ? chestOf(x.after) : null)
    if (news === 'hit-wall') { from({ x: anchor.at.x, y: anchor.at.y, z: anchor.at.z }, () => playAnchorHitSound(0.9)); buzz('right', 0.8, 160); wreckage.strike(anchor.at.clone(), anchor.aim.clone(), 3.4) }
    if (news === 'end-of-chain') { playWinchSound(0.8); buzz('right', 0.5, 90) }
    if (news === 'home') { playAnchorHitSound(0.35); buzz('right', 0.7, 120) }
    if (anchor.state === 'reeling' && now - x.winch > 380) { x.winch = now; playWinchSound(0.7); buzz('right', 0.25, 80) }
    mallRun.thrown.out = anchor.out; mallRun.thrown.at.copy(anchor.at); mallRun.thrown.aim.copy(anchor.aim)
  }

  /** Molten's right hand: `held` is any trigger at all. Once it is glowing, it goes through whoever it touches. */
  const forge = (dt: number, now: number, held: boolean, hunting: boolean, reach: () => string | null) => {
    const x = s.current, was = mallRun.hot, hot = mallRun.hot = heat(was, held && hunting, dt)
    if (held && hunting && now - x.roared > (hot < 1 ? 620 : 1500)) { x.roared = now; playHeatSound(0.35 + hot * 0.5) }
    if (hot > 0.15) buzz('right', hot * (hot >= HOT_ENOUGH ? 0.34 : 0.18), 60)
    if (was < HOT_ENOUGH && hot >= HOT_ENOUGH) { jolt(0.12); buzz('right', 0.9, 160) }
    if (!hunting || hot < HOT_ENOUGH) return
    const id = reach()
    if (!id || now - (x.melted.get(id) ?? -9999) < 900) return
    // Said more than once: it only counts when their game hears it
    x.melted.set(id, now); drop(0); drop(1); for (const wait of [0, 80, 190, 340]) setTimeout(() => { if (fair(id)) tell(id, 'melt', 'torso', 1) }, wait)
    jolt(0.6); buzz('both', 1, 700); playSnarlSound(0.7)
  }
  /** One of Coil's arms, wherever it has got to. `held` is that hand's trigger, and `speed` how fast that hand is going. */
  const spring = (hand: 0 | 1, dt: number, now: number, held: boolean, speed: number | null, hunting: boolean, aim: Vector3) => {
    const x = s.current, arm = mallRun.coil[hand], side = hand ? 'right' : 'left', fist = mallRun.fists[hand], was = arm.wound
    if (!hunting) { arm.reset(); return }
    if (held && !arm.out) {
      if (speed === null) arm.wound = Math.min(1, arm.wound + FLAT_WIND * dt); else arm.wind(dt, speed)
      const tighter = (arm.wound - was) / Math.max(dt, 0.001)
      // It only complains while it is being made to
      if (tighter > 0.12 && now - x.creaked[hand] > 330 - 150 * arm.wound) { x.creaked[hand] = now; playSpringCreakSound(0.35 + 0.65 * arm.wound); buzz(side, 0.22 + 0.7 * arm.wound, 150) } else if (arm.wound > 0.1) buzz(side, 0.1 + 0.22 * arm.wound, 40)
    } else if (!held && arm.wound > 0) {
      const hard = arm.wound
      if (arm.release(fist, aim)) { drop(hand); playSpringLaunchSound(0.45 + 0.55 * hard); jolt(0.2 + 0.4 * hard); buzz(side, 1, 200) } else if (hard > LEAST_WOUND / 2) playStruggleSound()
    }
    const news = arm.step(dt, v.arm.copy(fist), at => !!mallContact(at), at => { const got = touching(at, CLAW_WIDE, true); return got && mallRun.coil[hand ? 0 : 1].prey !== got.id ? got.id : null })
    if (news === 'caught') { playClampSound(1); playSnarlSound(0.9); jolt(0.5); buzz(side, 1, 380); x.reeled[hand] = 0 }
    if (news === 'bit-wall') { from({ x: arm.at.x, y: arm.at.y, z: arm.at.z }, () => playClampSound(0.9)); buzz(side, 0.9, 220); wreckage.strike(arm.at.clone(), v.go.copy(arm.at).sub(fist).normalize().clone(), 1.4); if (arm.state === 'hauling') { playSpringLaunchSound(0.5); jolt(0.4) } }
    if (news === 'arrived') { jolt(0.35); buzz(side, 0.7, 160) }
    if (news === 'home') { playClampSound(0.3); buzz(side, 0.6, 110) }
    if (arm.state === 'reeling' && arm.prey) {
      const id = arm.prey
      if (!fair(id)) arm.drop(); else if (now - x.reeled[hand] > 110) { x.reeled[hand] = now; tell(id, 'snatch', 'torso', hand); buzz(side, 0.45, 90) }
    }
    if (news === 'delivered' && arm.prey) { const id = arm.prey; arm.prey = null; for (const wait of [0, 90, 210, 380]) setTimeout(() => { if (fair(id)) tell(id, 'snap', 'torso', hand) }, wait); playSnarlSound(1); jolt(0.7); buzz('both', 1, 420) }
    mallRun.hands[hand].copy(arm.out ? arm.at : fist)
  }
  /** What The Gantry's wires could get to from here */
  const close = () => quarry().flatMap(([id]) => { const chest = chestOf(id); return chest && clear(v.head, chest) ? [{ id, chest }] : [] })
  const wires = (i: 0 | 1, dt: number, now: number, held: boolean, aim: Vector3) => {
    const id = workWires(i, { at: mallRun.fists[i], aim, held, now, dt, near: close })
    if (id && now - s.current.wired[i] > 110) { s.current.wired[i] = now; tell(id, 'wire', 'torso', i) }
    if (id) drop(i)
  }
  /** Everything in front of the gun, as far as the first wall */
  const spray = (at: Vector3, aim: Vector3) => {
    const hit = new Set<string>()
    for (const way of buckshot(aim)) { const got = strike(at, way, SHELL_REACH, quarry()), far = got?.at ?? SHELL_REACH; let open = true; for (let d = 0.4; d < far && open; d += 0.35) open = !mallContact(v.go.copy(at).addScaledVector(way, d)); if (got && open) hit.add(got.id); if (!open) wreckage.strike(v.go.clone(), way, 0.6) }
    // Said a few times over, like everything there is no second go at
    for (const id of hit) for (const wait of [0, 90, 200]) setTimeout(() => { if (fair(id)) tell(id, 'blast', 'torso', 1) }, wait)
    shotThings(at, aim, SHELL_REACH)
    if (hit.size) playSnarlSound(0.6)
  }
  /** Everybody there is to hit, and a bit round the outside of them: it is a very big bullet */
  const fat = () => quarry().map(([id, shapes]) => [id, shapes.map(shape => ({ ...shape, r: shape.r + SLUG.wide }))] as const)
  /** The Outlaw's. All of where it is going is settled before it leaves, except who will be standing there. */
  const shoot = (from: Vector3, aim: Vector3) => { const legs = course(from, aim, mallContact); letFly(legs); mine.current.push(new Slug(legs)) }
  const slugging = (dt: number) => {
    if (!mine.current.length) return
    const people = fat()
    for (const slug of mine.current) slug.step(dt, {
      body: (from, way, most, but) => { const hit = strike(from, way, most, people.filter(([id]) => !but.has(id))); return hit && { id: hit.id, at: hit.at } },
      hurt: (id, at, way, power) => {
        const shapes = targets.get(id), part = shapes && strike(v.go.copy(at).addScaledVector(way, -0.6), way, 2, [[id, shapes.map(shape => ({ ...shape, r: shape.r + SLUG.wide }))]])?.part, limb = LIMB_OF[part ?? 'chest']
        if (isDummy(id)) shootDummy(id, at, way, 2.6 * power)
        else { blood.spray(at, way, { count: 26, speed: 7, spread: 0.35, size: 0.018 }); from({ x: at.x, y: at.y, z: at.z }, () => playFleshHitSound(0.8)); for (const wait of [0, 90, 200]) setTimeout(() => { if (fair(id)) tell(id, 'slug', limb, 1, power) }, wait) }
        playSnarlSound(0.5)
      },
      wall: (at, way, _out, power) => { wreckage.strike(at, way, 2.4 * power) },
      went: (from, way, far) => shotThings(from, way, far, 0),
    })
    mine.current = mine.current.filter(slug => !slug.done)
  }
  /** Whatever Subject-09's saw is in, all the way along it. There is no arguing with it: it only has to touch them. */
  const carve = (dt: number, now: number, held: boolean, vr: boolean) => {
    const at = mallRun.fists[1], scale = mallRun.size / BEASTS.subject09.size, aim = v.out.set(0, 0, -1).applyQuaternion(vr ? mallRun.aims[1] : v.turn); if (!vr) mallRun.aims[1].copy(v.turn)
    if (!workSaw({ at, aim, held, scale, contact: mallContact, now, dt })) return
    const tip = v.look.copy(at).addScaledVector(aim, BLADE.long * scale), wide = BLADE.wide * Math.max(0.7, scale)
    // Timber is only people who stand still
    if (now - s.current.chewed > 130) for (const t of [1, 0.66, 0.36]) if (mallContact(v.go.lerpVectors(at, tip, t))) { s.current.chewed = now; wreckage.strike(v.go.clone(), aim.clone(), 0.6); break }
    for (const [id, shapes] of quarry()) {
      if (now - (s.current.sawn.get(id) ?? -9999) < 700) continue
      // A flat screen has no arm to reach down with, so there it takes whoever is right in front of it
      const chest = chestOf(id); let hit = shapes.some(p => lineGap(at, tip, p.a, p.b) - p.r < wide)
      if (!hit && !vr && chest) { const away = v.move.copy(chest).sub(v.head), flat = Math.hypot(away.x, away.z) || 0.01, look = Math.hypot(v.aim.x, v.aim.z) || 1; hit = flat < 2.1 * Math.max(0.75, scale) && Math.abs(away.y) < 2.4 && (flat < 0.5 || (away.x * v.aim.x + away.z * v.aim.z) / flat / look > 0.8) }
      if (!hit || chest && !clear(v.head, chest)) continue
      s.current.sawn.set(id, now); for (const wait of [0, 80, 190, 340]) setTimeout(() => { if (fair(id)) tell(id, 'saw', 'torso', 1) }, wait)
      playSnarlSound(0.8); jolt(0.5); buzz('both', 1, 420)
    }
  }
  /** Both springs can have hold of the building at once. He goes between them. */
  const haul = () => { let any = 0; v.go.set(0, 0, 0); for (const arm of mallRun.coil) if (arm.haul(v.head, v.out)) { v.go.add(v.out); any++ } mallRun.haul.copy(any ? v.go.divideScalar(any) : v.go) }

  useFrame(({ camera }, delta) => {
    const dt = Math.min(delta, 0.1), now = performance.now(), x = s.current, me = mallRun.me = vrMultiplayer.localId, keeper = vrMultiplayer.matchKeeper()
    eyesOf(camera, v.head); camera.getWorldQuaternion(v.turn); v.aim.set(0, 0, -1).applyQuaternion(v.turn)
    if (!active) return
    // ---- The clock
    const before = mallRun.match, heard = vrMultiplayer.sharedMatch
    if (sandbox) mallRun.match = sandboxMatch(before, me, mallRun.form, vrMultiplayer.players.values())
    else if (keeper === me) {
      // Picks up wherever whoever had it left off
      if (!x.keeping) referee.match = before
      x.keeping = true
      const present = new Map<string, boolean>()
      for (const p of vrMultiplayer.players.values()) if (p.map === 'mall' && p.id !== me) present.set(p.id, p.hunt?.match === referee.match.n && p.hunt.dead)
      present.set(me, mallRun.victim.dead)
      const was = referee.match
      // By the wall clock, or a slow machine would hand everybody a longer hunt
      referee.update(Math.min(1.5, x.ticked ? (now - x.ticked) / 1000 : dt), present, { beastOf: id => id === me ? mallRun.picked : vrMultiplayer.players.get(id)?.beast ?? 'peanut' })
      x.ticked = now
      const m = referee.match
      if (now - x.shared > 250 || m.phase !== was.phase || m.n !== before.n || m.votes !== before.votes || m.dead.length !== was.dead.length) { x.shared = now; vrMultiplayer.shareMatch(m) }
      mallRun.match = m
    } else {
      x.keeping = false; x.ticked = 0
      if (heard && heard.from === keeper && heard.match.n >= before.n) mallRun.match = { ...heard.match, left: Math.max(0, heard.match.left - (Date.now() - heard.heard) / 1000) }
      else if (before.phase !== 'waiting') mallRun.match = { ...before, left: Math.max(0, before.left - dt) }
    }
    const m = mallRun.match
    if (!sandbox && (m.n !== x.seen.n || m.phase !== x.seen.phase)) turnOver(x.seen, m)
    x.seen = m
    // ---- Waking up again next to the counter
    if (mallRun.burstUntil && now > mallRun.burstUntil) { mallRun.burstUntil = 0; blink(); if (sandbox) { mallRun.victim = new Victim(); mallRun.still(); mallRun.place(SANDBOX_SPAWNS[Math.floor(Math.random() * SANDBOX_SPAWNS.length)]) } else mallRun.place(waitingSpot(Math.floor(Math.random() * 8))) }
    if (sandbox && !mallRun.victim.dead && mallRun.victim.health < 100) mallRun.victim.health = Math.min(100, mallRun.victim.health + dt * 4)
    // It comes back, in there, if they are left alone for long enough
    if (sandbox && mallRun.victim.raw && !mallRun.victim.dead && !carry.by) mallRun.victim.raw = Math.max(0, mallRun.victim.raw - dt * 0.02)

    // ---- Being the Monster
    const monster = mallRun.isMonster, hunting = monster && m.phase === 'hunt' && !mallRun.burstUntil, vr = gl.xr.isPresenting, dredge = monster && m.beast === 'dredge', molten = monster && m.beast === 'molten', coil = monster && slings(m.beast), gantry = monster && latches(m.beast), short = [monster && mallRun.lacks(0), monster && mallRun.lacks(1)] as const, gunner = monster && m.beast === 'gunner' && !short[1], outlaw = monster && ricochets(m.beast), sawing = monster && runs(m.beast) && !short[1], towing = monster && hooks(m.beast), guard = monster && summons(m.beast)
    if (!hunting && !x.dropped) { x.dropped = true; restHands() } else if (hunting) x.dropped = false
    let squeezed = false, slam = false
    // Whatever was on the end of that is not doing anything any more
    for (const hand of [0, 1] as const) if (short[hand]) { drop(hand); x.hooked[hand] = null; mallRun.coil[hand].reset(); mallRun.tow[hand].reset(); mallRun.reach[hand] = 0 }
    if (dredge) flyAnchor(dt, now, hunting)
    // ---- Whose eye it would be. It comes out a bit, so nobody has to guess.
    for (const hand of [0, 1] as const) {
      const was = mallRun.peek[hand], able = hunting && !x.holds[hand] && !gantry && (vr ? x.ready[hand] && !(hand === 1 && (gunner || outlaw || sawing || dredge)) && !(gunner && mallRun.gun.gripped) : hand === 1 && !coil && !gunner && !outlaw && !sawing && !towing && !dredge), got = !able ? null : vr ? touching(mallRun.hands[hand], GRASP) : ahead()
      const eye = got?.part === 'head' ? eyeNear(got.id, vr ? 0.6 : NEAR_EYE, spot => vr ? spot.distanceTo(mallRun.hands[hand]) : misses(got.id, spot)) : null, which = eye === 'right-eye' ? 1 : 0
      mallRun.peek[hand] = got && eye ? was?.id === got.id && was.eye === which ? was : { id: got.id, eye: which } : null
      if (mallRun.peek[hand] && mallRun.peek[hand] !== was) buzz(hand ? 'right' : 'left', 0.25, 30)
    }
    if (vr) controllers.forEach((controller, index) => {
      const source = controller.userData.inputSource as XRInputSource | undefined, buttons = source?.gamepad?.buttons, hand = source?.handedness === 'left' ? 0 : 1, grip = buttons?.[1]?.value ?? 0, trigger = buttons?.[0]?.value ?? 0
      if (trigger > 0.4) squeezed = true
      if (trigger > 0.55 && grip < 0.4 && !x.holds[hand]) slam = true
      // Its thumb is the lower button, its front two fingers the trigger, and its back two the grip
      if (source?.handedness === 'left' || source?.handedness === 'right') mallRun.curl[hand] = [buttons?.[4]?.pressed ? 1 : buttons?.[4]?.value ?? 0, trigger, grip]
      if (!monster || !controller.visible) { x.ready[hand] = false; return }
      controller.getWorldPosition(v.at)
      const speed = x.ready[hand] ? v.move.copy(v.at).sub(x.last[hand]).length() / Math.max(delta, 0.001) : 0
      x.last[hand].copy(v.at); x.ready[hand] = true; x.speeds[hand] = speed; mallRun.hands[hand].copy(v.at); mallRun.reach[hand] = MathUtils.clamp(Math.max(grip, trigger), 0, 1); mallRun.fists[hand].copy(v.at); controller.getWorldQuaternion(mallRun.aims[hand])
      if (coil) {
        // Swung through his own space, so being carried along does not count as winding
        const swung = v.move.copy(controller.position).sub(x.local[hand]).length() * mallRun.beast.size / Math.max(delta, 0.001); x.local[hand].copy(controller.position)
        spring(hand, dt, now, trigger > (mallRun.coil[hand].wound > 0 ? 0.3 : 0.55), swung, hunting, v.out.set(0, 0, -1).applyQuaternion(mallRun.aims[hand]))
        const arm = mallRun.coil[hand]; if (arm.out) mallRun.curl[hand] = arm.state === 'flying' ? [0, 0, 0] : [0.8, 0.8, 0.8]; else if (arm.wound) mallRun.curl[hand] = [0.35, 0.3, 0.3]
        if (arm.out || arm.wound > 0.05) { x.closed[hand] = true; return }
      }
      if (!hunting) return
      if (short[hand]) { x.closed[hand] = true; return }
      // A whole cart, which leaves no room for anything else
      if (carts.lifting(hand)) { drop(hand); mallRun.curl[hand] = [0.7, 0.75, 0.75]; x.closed[hand] = true; return }
      // Or a whole person. The other hand is the one with something to do.
      if (inHand(hand)) { drop(hand); mallRun.curl[hand] = [0.7, 0.8, 0.8]; x.closed[hand] = true; return }
      if (gantry) { wires(hand, dt, now, trigger > 0.45, v.out.set(0, 0, -1).applyQuaternion(mallRun.aims[hand])); if (mallRun.coil[hand].wound > 0.4) { mallRun.curl[hand] = [0.2, 0.1, 0.1]; if (grip < 0.6) { x.closed[hand] = false; return } } }
      // One hand is a gun, and for as long as the other is on the pump it is not doing anything else
      if (gunner && (hand === 1 || mallRun.gun.gripped)) { x.closed[hand] = true; return }
      if (outlaw && hand === 1) { x.closed[hand] = true; return }
      if (sawing && hand === 1) { x.closed[hand] = true; return }
      if (dredge && hand === 1) {
        // There is no hand on the end of this one. It is thrown, and it hits things.
        v.swing.add(v.move.copy(controller.position), now / 1000)
        const down = trigger > 0.55, fresh = down && !x.trigger
        x.trigger = down ? true : trigger < 0.3 ? false : x.trigger
        if (fresh && !mallRun.anchor.out) {
          // His play space may have been turned round, so which way that was is worked out in the world
          const swing = v.swing.speed, hard = swing.length()
          v.aim.copy(swing); if (controller.parent) v.aim.transformDirection(controller.parent.matrixWorld)
          if (throwIt(v.at, v.aim.multiplyScalar(hard))) buzz('right', 1, 260); else { playStruggleSound(); buzz('right', 0.3, 60) }
          v.aim.set(0, 0, -1).applyQuaternion(v.turn)
          return
        }
        if (!mallRun.anchor.out && speed > 3 && now - x.swung[hand] > 550) { const id = mouthNear(0.6, (_, mouth) => mouth.distanceTo(v.at)); if (id) { punch(id, hand, now); buzz('right', 1, 140) } else { const got = touching(v.at, 0.45, true); if (got) { beat(got.id, got.part, v.at, hand, now, speed / 9); buzz('right', 1, 140) } } }
        return
      }
      // The iron one and both springs use their triggers for something else
      const shut = grip > 0.6 || trigger > 0.6 && !coil && !gantry && !towing && !guard && !(molten && hand === 1), held = x.holds[hand]
      if (shut && !x.closed[hand]) x.shut[hand] = now
      x.closed[hand] = shut
      if (towing) {
        // Out on its chain, there is nothing on the end of that arm
        if (mallRun.tow[hand].out) { x.closed[hand] = true; return }
        // A head, by either hand, with a grip. Anything else of theirs, he takes hold of like anybody.
        if (!shut) unhook(hand); else if (x.hooked[hand]) { hang(hand, now, speed, true); return }
        else if (!mallRun.hung[hand] && !held) { const got = touching(v.at, HOOK, true); if (got && inHand(hand ? 0 : 1) !== got.id && (got.part === 'head' || isDummy(got.id))) { hookOn(hand, got.id, now); return } }
      }
      if (!shut) drop(hand)
      else if (held) {
        // By dragging it about, or with the whole hand shut on it, or with the other one helping
        keep(hand, now, speed > 0.4 || trigger > 0.6 && grip > 0.6 || (coil || guard) && grip > 0.9 || x.holds[hand ? 0 : 1]?.id === held.id || inHand(hand ? 0 : 1) === held.id && speed > 0.15, dt)
        if (Math.random() < dt * 9) buzz(handOf(controller), 0.2 + held.strain * 0.7, 60)
        return
      } else if (now - x.shut[hand] < 280) {
        // Only as it closes, so a fist that was already shut can hit somebody
        const other = inHand(hand ? 0 : 1), got = touching(v.at, GRASP, false, other), chest = got && chestOf(got.id)
        // All of its fingers, on the front of a shirt, and up they come. With the trigger as well, it is after what is in there.
        if (got && chest && other !== got.id && got.part === 'chest' && trigger < 0.5 && !carry.mine.includes(got.id) && chest.distanceTo(v.at) < GRAB * Math.max(1, mallRun.size)) return
        // Two fingers take an eye. All of them take the head.
        if (got) { seize(hand, got.id, (got.part === 'head' && grip < 0.6 ? eyeNear(got.id, 0.6, eye => eye.distanceTo(v.at)) : null) ?? left(got.id, LIMB_OF[got.part])); buzz(handOf(controller), 0.8, 120); return }
      }
      if (speed > 3 && now - x.swung[hand] > 550) { const id = mouthNear(0.34, (_, mouth) => mouth.distanceTo(v.at)); if (id) { punch(id, hand, now); buzz(handOf(controller), 1, 140) } else { const got = touching(v.at, LANDS, true); if (got) { beat(got.id, got.part, v.at, hand, now, speed / 9); buzz(handOf(controller), 1, 140) } } }
    })
    if (vr && towing) tow(dt, now, squeezed, hunting, true)
    if (!vr) {
      const press = hunting && !(short[0] && short[1]) && !carts.lifting(1) && pressing(), hand = x.turn, prize = hunting ? inHand(1) : null, armed = dredge || molten || coil || gantry || gunner || outlaw || sawing || towing
      x.bare = press && (x.bare || !x.pressed) && armed && !prize && tearing(); const own = press && !prize && !x.bare
      squeezed = own && now - x.pressed > 160
      if (press && !x.pressed) { x.pressed = now; x.turn = dredge || prize || x.bare ? 0 : molten || sawing || outlaw ? 1 : hand === 0 ? 1 : 0; if (short[x.turn]) x.turn = x.turn ? 0 : 1; if (!dredge) x.swung[x.turn] = now }
      const using = x.turn, held = x.holds[using], wasBare = x.wasBare; x.wasBare = press ? x.bare : false; x.firing = own
      if (coil) for (const i of [0, 1] as const) spring(i, dt, now, own && i === using && now - x.pressed > 160, null, hunting, v.out.copy(v.head).addScaledVector(v.aim, 14).sub(mallRun.fists[i]))
      if (gantry) for (const i of [0, 1] as const) if (!short[i]) wires(i, dt, now, hunting && own && now - x.pressed > 120, v.aim)
      // Held down, both hooks go where he is looking. Let go, and they come out: with the head, if there was one.
      if (towing) tow(dt, now, own && now - x.pressed > 120, hunting, false)
      if (press && now - x.pressed > 230 && !x.spent && (prize || x.bare || !coil && !gantry && !gunner && !outlaw && !sawing && !towing)) {
        // With one of them in the other hand, it is only a question of which bit comes off first
        if (!held && prize) { const limb = LOOSE.find(l => has(prize, l)); if (limb) seize(using, prize, limb) } else if (!held) { const got = ahead(); if (got) seize(using, got.id, (got.part === 'head' ? eyeNear(got.id, NEAR_EYE, eye => misses(got.id, eye)) : null) ?? left(got.id, LIMB_OF[got.part])) }
        keep(using, now, true, dt)
      } else if (!press && x.pressed) {
        // A quick one is a punch, if there is a mouth in front of it. Anywhere else, nobody even notices.
        if (dredge && !prize && !wasBare && hunting && now - x.pressed <= 230) {
          // A flat screen has no arm to swing, so it goes where he is looking
          if (!x.spent && throwIt(mallRun.hands[1], v.move.copy(v.head).addScaledVector(v.aim, 12).sub(mallRun.hands[1]).setLength(FLAT_SWING))) x.swung[1] = now
        } else if (hunting && !gunner && !outlaw && !sawing && now - x.pressed <= 230) { const id = mouthNear(NEAR_MOUTH, misses); if (id) punch(id, using, now); else { const hit = strike(v.head, v.aim, REACH, quarry()), near = hit ? null : ahead(), chest = near && chestOf(near.id); if (hit) beat(hit.id, hit.part, v.look.copy(v.head).addScaledVector(v.aim, hit.at), using, now, 0.6); else if (near && chest) beat(near.id, 'chest', v.look.copy(chest).addScaledVector(v.aim, -0.24), using, now, 0.6); else if (!pound(v.head, v.aim, using, now)) playSwipeSound(0.4) } }
        x.pressed = 0; x.spent = false; drop(0); drop(1)
      }
      for (const i of [0, 1] as const) {
        const out = monster && (i === 1 && (prize || carts.lifting(1)) ? 1 : x.pressed && i === using ? 1 : now - x.swung[i] < 260 ? 1 : 0), fist = x.holds[i] || i === 1 && (prize || carts.lifting(1)) ? 0.85 : now - x.swung[i] < 260 ? 1 : 0.1
        mallRun.reach[i] = MathUtils.damp(mallRun.reach[i], Number(out), out ? 20 : 9, dt); const arm = mallRun.coil[i], bent = coil && arm.out ? (arm.state === 'flying' ? 0 : 0.8) : coil && arm.wound ? 0.3 : fist; mallRun.curl[i] = [bent, bent, bent]
      }
    }

    if (molten) forge(dt, now, squeezed, hunting, () => vr ? touching(mallRun.hands[1], BRUSH, true)?.id ?? null : squeezed ? ahead()?.id ?? null : null)
    if (sawing) carve(dt, now, hunting && (vr ? mallRun.curl[1][1] > 0.45 : x.firing), vr)
    if (towing && !hunting) { unhook(0); unhook(1) }
    if (coil) haul(); else if (towing) winched(mallRun.tow, v.head, mallRun.size, mallRun.haul); else if (monster) mallRun.haul.set(0, 0, 0)
    if (gunner && hunting) {
      const at = mallRun.fists[1], [left, right] = mallRun.curl
      if (!vr) mallRun.aims[1].copy(v.turn)
      if (workGun({ at, turn: mallRun.aims[1], long: 1.5 * PLANS.gunner.scale * mallRun.size / BEASTS.gunner.size, hand: vr ? mallRun.fists[0] : null, grip: left[2] > 0.55, trigger: vr ? right[1] > 0.55 : x.firing, rack: !vr && racking(), now, dt, lethal: true })) { if (vr) spray(at, v.out.set(0, 0, -1).applyQuaternion(mallRun.aims[1])); else spray(v.head, v.aim) }
    }
    if (outlaw && hunting) {
      const at = mallRun.fists[1], turn = mallRun.aims[1], long = sixLong(mallRun.size, BEASTS.outlaw.size); if (!vr) turn.copy(v.turn)
      // A, in a headset, and the trigger puts six more in it. A flat screen has the mouse, and R.
      if (workSix({ at, turn, long, pull: vr ? mallRun.curl[1][0] > 0.9 : x.firing, load: vr ? mallRun.curl[1][1] > 0.8 : racking(), now, dt })) {
        const muzzle = muzzleClear(vr ? at : v.head, sixMuzzleOf(at, turn, long, v.look), mallContact), aim = v.out.set(0, 0, -1).applyQuaternion(turn)
        // On a flat screen it goes from the gun to whatever is in the middle of the picture, unless that is nearer than the end of the gun
        if (!vr) { const far = Math.min(meet(v.head, v.aim, 120, mallContact).far, strike(v.head, v.aim, 120, fat())?.at ?? Infinity); aim.copy(v.aim); if (far > v.head.distanceTo(muzzle) + 0.8) aim.multiplyScalar(far).add(v.head).sub(muzzle).normalize(); else muzzle.copy(v.head) }
        shoot(muzzle.clone(), aim.clone())
      }
    }
    // Either trigger, by itself, or R. Both arms go down with it on a flat screen, where he has not got any of his own.
    if (guard && hunting) { if (!vr) slam = racking(); if (slam && !x.slammed && !inHand(0) && !inHand(1)) { if (slamFloor(v.head, v.aim, now)) { if (!vr) x.swung = [now, now]; jolt(0.7); buzz('both', 1, 420) } else buzz('both', 0.2, 50) } x.slammed = slam } else x.slammed = true
    slugging(dt)
    // ---- Somebody in one hand, and a wall. Whichever way it drags them, some of them stays behind.
    for (const hand of [0, 1] as const) {
      const hold = x.holds[hand], loosely = holding(hand), /** In the sandbox anybody can do it, as long as it is to somebody who does not mind */ id = !hunting ? sandbox && loosely && hollow(loosely.kind) ? loosely.id : null : inHand(hand) ?? (loosely?.kind === 'body' ? loosely.id : hold && !isDummy(hold.id) ? hold.id : null), bob = id ? loose.things.get(id) ?? null : null
      const scrape = hand && id && id === (inHand(0) ?? x.holds[0]?.id) ? null : x.grind[hand].step(now, bob && bob.raw >= 1 ? null : id, bob ? bob.at : id ? chestOf(id) : null, mallContact); if (!scrape || !id) continue
      const raw = bob ? Math.min(1, bob.raw + scrape.metres / TO_BONE) : Math.min(0.99, (vrMultiplayer.players.get(id)?.hunt?.raw ?? 0) + scrape.metres / TO_BONE), play: Play = { kind: 'grind', id, from: brief(scrape.from), to: brief(scrape.to), facing: brief(scrape.facing), raw: Math.round(raw * 1000) / 1000 }
      loose.hear(me, play); hearing.current(me, play); vrMultiplayer.play(play); if (!bob) tell(id, 'grind', 'torso', hand, scrape.metres / SCRAPES.most)
      buzz(hand ? 'right' : 'left', 0.45 + Math.min(0.5, scrape.metres), 110); jolt(0.06 + scrape.metres * 0.1); if (hunting && now - x.scraped > 1500) { x.scraped = now; playSnarlSound(0.45) }
    }
    mallRun.drag = (gantry && mallRun.coil.some(arm => arm.wound > 0.5) ? 0.72 : 1) * mallRun.slowed
    mallRun.busy[0] = !!x.holds[0] || !!x.hooked[0] || towing && mallRun.tow[0].out || gunner && mallRun.gun.gripped || gantry && mallRun.coil[0].wound > 0.4 || coil && mallRun.coil[0].out; mallRun.busy[1] = !!x.holds[1] || !!x.hooked[1] || towing && mallRun.tow[1].out || gunner || outlaw || dredge || sawing || molten && mallRun.hot > 0.3 || gantry && mallRun.coil[1].wound > 0.4 || coil && mallRun.coil[1].out

    // ---- Every thirty seconds nobody is hiding
    const ping = pingAt(m.left), pinging = m.phase === 'hunt' && ping.showing && inMatch(m, me)
    if (pinging && x.pinged !== ping.n) { x.pinged = ping.n; playPingSound(0.8) }
    // Ten, nine, eight
    const count = m.phase === 'waiting' && m.votes.length ? Math.ceil(m.left) : 0
    if (count !== x.ticking) { if (count > 0) playPingSound(count <= 3 ? 0.55 : 0.22); x.ticking = count }
    const victim = mallRun.victim, role = mallRun.role, counts = mallRun.counts(), grabbed = x.holds[0] ?? x.holds[1]
    if (victim.held(now) && now - x.heldSound > 700) { x.heldSound = now; buzz('both', 0.5, 200) }
    mallHud.set({
      phase: m.phase, venue: m.venue, rounds: m.rounds, beast: m.beast, votes: countVotes(m.votes), mine: m.votes.find(([id]) => id === me)?.[1] ?? null, countdown: m.phase === 'waiting' && m.votes.length ? Math.max(1, Math.ceil(m.left)) : 0, role, left: Math.ceil(m.left), health: Math.ceil(victim.health), torn: role === 'survivor' || mallRun.burstUntil ? victim.torn : 0, held: victim.held(now), pulled: mallRun.pulled, dying: mallRun.burstUntil > 0,
      alive: counts.alive, prey: counts.prey, pinging, nextPing: ping.next, winner: m.winner, monster: m.monster, match: m.n, grabbing: x.hooked[0] || x.hooked[1] || mallRun.tow.some(h => h.state === 'bitten') ? HOOKED : grabbed ? LIMB_NAMES[grabbed.limb] : hunting && (inHand(0) || inHand(1)) ? CARRIED : null, stretched: grabbed ? Math.min(2, Math.floor(grabbed.strain * 3)) : 0, solo: isSolo(m),
      ...(m.phase === 'hunt' && { won: 0 }), sandbox, form: mallRun.form, gun: gunner && hunting ? gunSays(now) : outlaw && hunting ? sixSays() : guard && hunting ? waveSays(now) : '', overtime: !!m.overtime && m.phase === 'hunt', worn: role === 'survivor' || mallRun.burstUntil ? wornBy(victim.raw) : 0,
    })
    const here = [...vrMultiplayer.players.values()].filter(p => p.map === (sandbox ? 'sandbox' : 'mall') && p.id !== me).length + 1
    if (here !== others) setOthers(here)
  })

  const lobby: Lobby = {
    busy: hud.phase !== 'waiting', rounds: hud.rounds, countdown: hud.countdown, votes: venue => votesFor(hud.votes, venue), mine: hud.mine,
    label: venue => hud.phase !== 'waiting' && venue !== hud.venue ? 'NOT NOW' : hud.phase === 'hunt' ? `HUNTING  ${clock(hud.left)}` : hud.phase === 'over' ? 'MOPPING UP' : hud.mine === venue ? 'YOUR VOTE' : hud.mine ? 'CHANGE TO THIS' : 'VOTE FOR THIS',
    note: hud.phase === 'hunt' ? `${hud.alive} OF ${hud.prey} STILL IN ONE PIECE` : hud.phase === 'over' ? 'BACK IN A MOMENT' : hud.countdown ? `LEAVING IN` : others > 1 ? `${others} IN THE SHOP. ONE GETS CHANGED.` : 'NEEDS 2 FOR DNA. BRING FRIENDS.',
    vote: venue => { if (hud.phase !== 'waiting') return; if (others < 2 && !hud.countdown) toast(`Just you, then. ${COUNTDOWN} seconds.`, { description: 'Have a wander. Nobody to beat, so no DNA.' }); vote(venue) },
  }
  return <>
    <Mall muted={muted} sandbox={sandbox} pressing={pressing} beast={beast} controllers={controllers} fingerVisuals={fingerVisuals} lobby={lobby} till={till} />
    {pieces.map(piece => <TornPiece key={piece.key} piece={piece} />)}
    {remains.map(({ key, melted, ...one }) => melted ? <Melted key={key} {...one} /> : <Exploded key={key} {...one} />)}
    <OwnTorn color={playerColor} />
    <Splashes muted={muted} />
    <Shadows sandbox={sandbox} controllers={controllers} pressing={pressing} />
    <Overtime />
    <Pings />
    <Blindness torn={hud.torn} />
    <HeadsetHud />
  </>
}
export const clock = (left: number) => `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`

const ab = new Vector3(), ap = new Vector3()
/** How far a point is from the outside of a part of somebody */
function gap(point: Vector3, { a, b, r }: PartShape) {
  ab.copy(b).sub(a); ap.copy(point).sub(a)
  const long = ab.lengthSq(), t = long > 1e-8 ? MathUtils.clamp(ap.dot(ab) / long, 0, 1) : 0
  return ap.addScaledVector(ab, -t).length() - r
}

/** One of them left. The light goes red, the clock goes to thirty, and everybody can hear somebody's heart. */
function Overtime() {
  const hud = useSyncExternalStore(mallHud.subscribe, mallHud.get, mallHud.get), root = useRef<Group>(null), pane = useRef<MeshBasicMaterial>(null), s = useRef({ in: 0, next: 0, beat: 0 }), v = useMemo(() => new Vector3(), []), on = hud.overtime && hud.role !== 'watching' || hud.overtime && hud.dying
  useEffect(() => { if (!on) return; playOvertimeSound(); jolt(0.35); buzz('both', 0.8, 500); s.current = { in: 0, next: performance.now() + 900, beat: 0 } }, [on])
  useFrame(({ camera }, delta) => {
    const n = root.current, x = s.current, now = performance.now(); if (!n || !on) return
    camera.getWorldPosition(n.position); camera.getWorldQuaternion(n.quaternion); x.in = Math.min(1, x.in + delta * 1.4); x.beat = Math.max(0, x.beat - delta * 2.6)
    // Whoever is left hears their own, and it goes by how near he is. He hears it as well, a good deal quieter.
    const hunted = hud.role === 'survivor', him = hunted && mallRun.match.monster ? vrMultiplayer.players.get(mallRun.match.monster) : null, fear = hunted ? Math.max(0.45, him ? 1 - v.set(...him.head.position).distanceTo(n.position) / 32 : 0.45) : 0.4
    if (now > x.next) { x.next = now + MathUtils.lerp(720, 330, fear); x.beat = 1; playHeartSound(hunted ? 0.55 + fear * 0.45 : 0.25); if (hunted) buzz('both', 0.25 + fear * 0.4, 50) }
    const k = x.in * (0.86 + 0.14 * x.beat); pane.current?.color.setRGB(MathUtils.lerp(0.5, 0.66 + 0.1 * x.beat, k), MathUtils.lerp(0.5, 0.21, k), MathUtils.lerp(0.5, 0.19, k), SRGBColorSpace)
  })
  // Twice whatever is behind it, times this: so half is no change at all, and red comes out redder instead of only darker
  return on ? <group ref={firstPersonOnly.ref}><group ref={root} name="overtime"><mesh position={[0, 0, -0.4]} renderOrder={940} frustumCulled={false} raycast={nothing}><planeGeometry args={[6, 6]} /><meshBasicMaterial ref={pane} color="#808080" transparent blending={CustomBlending} blendEquation={AddEquation} blendSrc={DstColorFactor} blendDst={SrcColorFactor} blendSrcAlpha={ZeroFactor} blendDstAlpha={OneFactor} depthTest={false} depthWrite={false} fog={false} toneMapped={false} /></mesh></group></group> : null
}

/** A black pane in front of one eye of a headset. Each eye only draws its own layer, so the other one never knows. */
function Blindness({ torn }: { torn: number }) {
  const root = useRef<Group>(null), gl = useThree(s => s.gl), [left, right] = sees(torn)
  useFrame(({ camera }) => { const n = root.current; if (!n) return; n.visible = gl.xr.isPresenting; camera.getWorldPosition(n.position); camera.getWorldQuaternion(n.quaternion) })
  return <group ref={firstPersonOnly.ref}><group ref={root} visible={false} name="blindness">
    {([[left, 1], [right, 2]] as const).map(([fine, eye]) => fine ? null : <mesh key={eye} ref={node => { node?.layers.set(eye) }} name={eye === 1 ? 'blind-left' : 'blind-right'} position={[0, 0, -0.4]} renderOrder={953} frustumCulled={false} raycast={nothing}>
      <planeGeometry args={[6, 6]} /><meshBasicMaterial color="#010208" transparent depthTest={false} depthWrite={false} fog={false} toneMapped={false} />
    </mesh>)}
  </group></group>
}

/** Something that was part of somebody a moment ago. Hangs out of whichever hand has it, then goes on the floor with everything else. */
const TornPiece = ({ piece }: { piece: Piece }) => piece.limb === 'belly' ? <TornGuts piece={piece} /> : <TornLimb piece={piece} />
/** A few metres of them, swinging from a fist, and then not */
function TornGuts({ piece }: { piece: Piece }) {
  const age = () => (performance.now() - piece.born) / 1000
  return <>{[0, 1].map(i => <Rope key={i} kind="gut" links={24} link={0.055} r={0.044 - i * 0.011} floor={mallFloor} fling={out => out.set((Math.random() - 0.5) * 1.6, Math.random() * 0.8, (Math.random() - 0.5) * 1.6)} tie={from => { from.copy(piece.fist); from.x += i * 0.05; return age() < 1.6 + i * 0.5 ? 'start' : 'loose' }} />)}</>
}
function TornLimb({ piece }: { piece: Piece }) {
  const node = useRef<Group>(null), s = useRef({ speed: new Vector3(), last: piece.at.clone(), spin: 0, down: false }), eye = piece.limb.endsWith('eye'), skin = <meshStandardMaterial color={piece.colour} roughness={0.42} />
  useFrame((_, delta) => {
    const n = node.current, x = s.current, dt = Math.min(delta, 0.05), age = (performance.now() - piece.born) / 1000
    if (!n) return
    if (age < 1.5) {
      n.position.lerp(ab.copy(piece.fist).setY(piece.fist.y - (piece.limb === 'head' ? 0.12 : eye ? 0.04 : 0.25)), 1 - Math.exp(-14 * dt))
      x.speed.copy(n.position).sub(x.last).divideScalar(Math.max(dt, 0.001)).clampLength(0, 3); x.last.copy(n.position); n.rotation.z = Math.sin(age * 9) * 0.35 * (1.5 - age)
      if (Math.random() < dt * 26) blood.spray(n.position, ap.set(0, -1, 0), { count: 2, speed: 0.7, size: 0.014 })
      return
    }
    if (x.down) return
    x.speed.y -= 9.81 * dt; n.position.addScaledVector(x.speed, dt)
    const rest = mallFloor(ap.copy(n.position)) + (piece.limb === 'head' ? 0.24 : piece.limb === 'torso' ? 0.24 : eye ? 0.06 : 0.09)
    n.rotation.x += dt * 5
    if (n.position.y < rest) {
      n.position.y = rest
      if (x.speed.y > -1.4) { x.down = true; n.rotation.x = piece.limb === 'head' || eye ? n.rotation.x : Math.PI / 2; blood.pool(n.position, eye ? 0.16 : 0.4); return }
      x.speed.multiplyScalar(0.4); x.speed.y = Math.abs(x.speed.y) * 0.5
    }
  })
  if (eye) return <><group ref={node} position={piece.at} name={`torn-${piece.limb}`}><Eyeball radius={0.062} nerve={false} /></group><Rope kind="nerve" links={9} link={0.036} r={0.011} floor={mallFloor} tie={from => { from.copy(node.current?.position ?? piece.at); return 'start' }} /></>
  return <><group ref={node} position={piece.at} name={`torn-${piece.limb}`}>
    {piece.limb === 'head' ? <SeveredHead who={piece.owner} color={piece.colour} r={0.26} hat={isDummy(piece.owner) ? bobLook(piece.owner).hat : undefined} />
      : piece.limb === 'torso' ? <><mesh raycast={nothing}><capsuleGeometry args={[0.24, 0.12, 8, 18]} />{skin}</mesh>{[1, -1].map(up => <group key={up} position={[0, up * 0.24, 0]} rotation={[up > 0 ? 0 : Math.PI, 0, 0]}><Stump radius={0.15} skinColor={piece.colour} /></group>)}</>
        : <><mesh position={[0, 0.12, 0]} raycast={nothing}><capsuleGeometry args={[0.078, 0.24, 6, 12]} />{skin}</mesh><mesh position={[0, -0.05, 0]} raycast={nothing}><sphereGeometry args={[0.085, 12, 10]} /><meshStandardMaterial color="#53605e" metalness={0.7} /></mesh><group position={[0, -0.05, 0]} rotation={[0.5, 0, 0]}><mesh position={[0, -0.17, 0]} raycast={nothing}><capsuleGeometry args={[0.066, 0.22, 6, 12]} />{skin}</mesh><mesh position={[0, -0.36, 0]} scale={[1, 1.1, 0.6]} raycast={nothing}><sphereGeometry args={[0.085, 14, 10]} />{skin}</mesh>{[-0.045, 0, 0.045].map(x => <mesh key={x} position={[x, -0.46, 0]} raycast={nothing}><capsuleGeometry args={[0.022, 0.07, 4, 8]} />{skin}</mesh>)}</group><group position={[0, 0.3, 0]}><Stump radius={0.085} skinColor={piece.colour} /><LiveEnds radius={0.08} /></group></>}
  </group>{piece.limb === 'head' && <SpineTail joint={knuckle()} floor={mallFloor} neck={(at, down) => { const n = node.current; if (!n) return false; down.set(0, -1, 0).applyQuaternion(n.quaternion); at.copy(n.position).addScaledVector(down, 0.22); return true }} />}</>
}

/** Where everybody is, through every wall in the place, for five seconds in every thirty */
function Pings() {
  const hud = useSyncExternalStore(mallHud.subscribe, mallHud.get, mallHud.get)
  if (!hud.pinging) return null
  const { match, me } = mallRun
  return <group ref={firstPersonOnly.ref} name="pings">{match.roster.filter(([id]) => id !== me && isUp(match, id)).map(([id]) => <Ping key={id} id={id} monster={id === match.monster} />)}</group>
}
function Ping({ id, monster }: { id: string; monster: boolean }) {
  const node = useRef<Group>(null), ring = useRef<Mesh>(null), colour = monster ? THEME.warn : THEME.screen, [metres, setMetres] = useState(0), v = useMemo(() => new Vector3(), []), name = vrMultiplayer.players.get(id)?.username ?? '?'
  useFrame(({ camera, clock: time }) => {
    const live = vrMultiplayer.players.get(id), n = node.current
    if (!live || !n) return
    n.visible = !live.unseen
    n.position.set(...live.head.position); camera.getWorldPosition(v)
    const away = v.distanceTo(n.position)
    camera.getWorldQuaternion(n.quaternion); n.scale.setScalar(Math.max(0.6, away) * 0.055)
    if (ring.current) { const beat = time.elapsedTime * 0.9 % 1; ring.current.scale.setScalar(0.6 + beat * 1.6); (ring.current.material as { opacity: number }).opacity = 1 - beat }
    if (Math.abs(away - metres) > 0.6) setMetres(Math.round(away))
  })
  const paint = { color: colour, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false } as const
  return <group ref={node}>
    <mesh ref={ring} renderOrder={950} raycast={nothing}><ringGeometry args={[0.62, 0.7, 36]} /><meshBasicMaterial {...paint} /></mesh>
    <mesh renderOrder={951} rotation={[0, 0, Math.PI / 4]} raycast={nothing}><ringGeometry args={[0.26, 0.4, 4, 1, Math.PI / 4]} /><meshBasicMaterial {...paint} /></mesh>
    <Text renderOrder={952} position={[0, 1.02, 0]} fontSize={0.5} color={colour} anchorX="center" anchorY="middle" outlineWidth={0.03} outlineColor="#050505" material-depthTest={false} material-fog={false} material-toneMapped={false} raycast={nothing}>{`${monster ? BEASTS[mallRun.match.beast].loud : name}  ${metres}m`}</Text>
  </group>
}

/** The clock, how much of you is left, and anything urgent, in front of a headset. Hangs behind the eyes a little rather than being nailed to them. */
function HeadsetHud() {
  const hud = useSyncExternalStore(mallHud.subscribe, mallHud.get, mallHud.get), root = useRef<Group>(null), gl = useThree(s => s.gl), v = useMemo(() => ({ at: new Vector3(), turn: new Quaternion() }), []), monster = hud.role === 'monster', size = monster ? hud.sandbox ? mallRun.size : BEASTS[hud.beast].size : 1
  useFrame(({ camera }, delta) => {
    const n = root.current
    if (!n) return
    n.visible = gl.xr.isPresenting && (hud.phase !== 'waiting' || hud.countdown > 0)
    if (!n.visible) return
    camera.getWorldQuaternion(v.turn); n.quaternion.slerp(v.turn, 1 - Math.exp(-9 * delta)); camera.getWorldPosition(v.at); n.position.copy(v.at); n.scale.setScalar(size)
  })
  const words = headline(hud), hint = monster && !hud.sandbox && hud.phase === 'hunt' && !hud.solo && hud.left > HUNT_SECONDS - 14, text = { anchorX: 'center', anchorY: 'middle', 'material-depthTest': false, 'material-fog': false, 'material-toneMapped': false, renderOrder: 960, raycast: nothing } as const
  return <group ref={firstPersonOnly.ref}><group ref={root} visible={false}>
    <group position={[0, 0.36, -1.3]}><Text {...text} font={FONTS.stencil} fontSize={0.09} color={hud.left <= 30 ? THEME.warn : THEME.text}>{hud.phase === 'hunt' && !hud.sandbox ? clock(hud.left) : ''}</Text>{hud.phase === 'hunt' && !hud.sandbox && hud.role !== 'watching' && <Text {...text} position={[0, -0.075, 0]} fontSize={0.036} color={THEME.quiet}>{hud.overtime ? 'OVERTIME' : `PING IN ${hud.nextPing}`}</Text>}</group>
    {words && <Text {...text} position={[0, 0.1, -1.3]} font={FONTS.stencil} fontSize={0.075} maxWidth={1.5} textAlign="center" color={words.bad ? THEME.warn : THEME.text}>{words.title}</Text>}
    {words?.below && <Text {...text} position={[0, 0.0, -1.3]} fontSize={0.04} maxWidth={1.3} textAlign="center" color={THEME.text}>{words.below}</Text>}
    {hud.gun && <Text {...text} position={[0, -0.36, -1.3]} font={FONTS.stencil} fontSize={0.05} color={readied(hud.gun) ? THEME.screen : THEME.warn}>{hud.gun}</Text>}
    {hint && <Text {...text} position={[0, -0.28, -1.3]} fontSize={0.036} lineHeight={1.35} maxWidth={1.5} textAlign="center" color={THEME.quiet}>{BEASTS[hud.beast].hint}</Text>}
    {hud.phase === 'hunt' && hud.role === 'survivor' && <group position={[0, -0.46, -1.25]}>
      <mesh renderOrder={955} raycast={nothing}><planeGeometry args={[0.5, 0.045]} /><meshBasicMaterial color="#0a0c0d" transparent opacity={0.75} depthTest={false} fog={false} toneMapped={false} /></mesh>
      <mesh renderOrder={956} position={[-0.245 * (1 - hud.health / 100), 0, 0.001]} scale={[Math.max(0.001, hud.health / 100), 1, 1]} raycast={nothing}><planeGeometry args={[0.49, 0.034]} /><meshBasicMaterial color={hud.health <= 30 ? '#c9442f' : either('#b3262a', '#3f6fd0')} transparent depthTest={false} fog={false} toneMapped={false} /></mesh>
    </group>}
  </group></group>
}

const HAS: readonly (readonly [Limb, string])[] = [['head', 'By the head. It was not made to stretch.'], ['torso', 'By both halves. For now it is one.'], ['belly', 'Those are yours. They go on for ages.'], ['left-eye', 'By your left eye.'], ['right-eye', 'By your right eye.'], ['left-arm', 'By your left arm. It is getting longer.'], ['right-arm', 'By your right arm. It is getting longer.']]
/** The one thing worth saying in large letters right now */
export function headline(hud: ReturnType<typeof mallHud.get>): { title: string; below?: string; bad?: boolean } | null {
  if (hud.dying && mallRun.victim.melted) return { title: 'YOU MELTED', below: 'It was a warm handshake. Back to the shop with you.', bad: true }
  if (hud.dying && mallRun.victim.fried) return { title: 'YOU ARE COOKED', below: 'A second and a half of it. Well done.', bad: true }
  if (hud.dying && mallRun.victim.drilled) return { title: 'YOU WERE IN THE WAY', below: 'It was on its way to a wall. It has gone on without you.', bad: true }
  if (hud.dying && mallRun.victim.shot) return { title: 'YOU GOT BOTH BARRELS', below: 'It only has the one. It felt like both.', bad: true }
  if (hud.dying && mallRun.victim.sawn) return { title: 'YOU ARE IN HALF', below: 'Both halves did very well.', bad: true }
  if (hud.dying && mallRun.victim.ground) return { title: 'YOU ARE DOWN TO THE BONE', below: 'Most of you is on the wall. It is quite a good likeness.', bad: true }
  if (hud.dying && mallRun.victim.ripped) return { title: 'YOU LOST YOUR HEAD', below: 'It is about here somewhere. Somebody will pick it up.', bad: true }
  if (hud.dying && mallRun.victim.smothered) return { title: 'YOU WERE SMOTHERED', below: 'They only wanted to hold on. All of them, at once.', bad: true }
  if (hud.dying && mallRun.victim.pressed) return { title: 'YOU PRESSED IT', below: hud.role === 'monster' ? 'It did what it said. They win.' : 'It did what it said. Back to the shop with you.', bad: true }
  if (hud.dying) return hud.health <= 0 && hud.beast === 'dredge' && mallRun.victim.blown ? { title: 'YOU EXPLODED', below: 'That was his good arm. You are on the ceiling.', bad: true } : { title: 'YOU CAME APART', below: hud.sandbox ? 'Have another go.' : 'Back to the shop with you.', bad: true }
  if (hud.phase === 'over') {
    const mine = hud.won ? `${hud.won} DNA. Do not spend it all on hats.` : hud.solo ? 'No DNA for playing with yourself. Bring friends.' : 'No DNA for that. Go again.'
    return hud.winner === 'monster' ? { title: 'NOBODY GOT OUT', below: mine, bad: hud.role !== 'monster' } : hud.winner === 'survivors' && hud.monster && mallRun.match.dead.includes(hud.monster) ? { title: hud.role === 'monster' ? 'YOU BLEW YOURSELF UP' : 'THE MONSTER BLEW UP', below: hud.role === 'monster' ? mine : `It pressed the button. ${mine}`, bad: hud.role === 'monster' } : hud.winner === 'survivors' ? { title: 'TIME. SOMEBODY LIVED.', below: mine, bad: hud.role === 'monster' } : { title: hud.venue === 'silo' ? 'LAUNCH SCRUBBED' : hud.venue === 'warzone' ? 'CEASEFIRE' : hud.venue === 'arcade' ? 'GAME OVER' : hud.venue === 'laboratory' ? 'EXPERIMENT ABANDONED' : hud.venue === 'liner' ? 'ALL ASHORE' : hud.venue === 'park' ? 'EVERYBODY OUT OF THE POOL' : 'CLOSING TIME', below: mine }
  }
  if (hud.phase === 'waiting' && hud.countdown) return { title: String(hud.countdown), below: hud.mine ? `You want ${VENUES[hud.mine].name}. You can still change your mind.` : 'Vote for a map before it gets to nothing.' }
  if (hud.phase !== 'hunt') return null
  if (hud.role === 'survivor' && carry.by && mallRun.victim.raw > 0.02) return { title: 'THAT IS THE WALL', below: ['It is only skin. For now.', 'Those are your arms. Under there.', 'There is not a lot of you left to come off.', ''][hud.worn], bad: true }
  if (hud.role === 'survivor' && mallRun.victim.frying(performance.now()) > 0) return { title: 'YOU ARE LIVE', below: 'Get out from under it. You have about a second.', bad: true }
  if (hud.role === 'survivor' && !hud.held && mallRun.slowed < 1) return { title: 'GET THEM OFF', below: 'Hit them. Or get to a light.', bad: true }
  if (hud.held && mallRun.victim.snatched(performance.now()) !== null) return { title: 'REELED IN', below: 'He is on the other end of this.', bad: true }
  if (hud.held) return { title: 'HE HAS YOU', below: HAS.find(([limb]) => isTorn(hud.pulled, limb))?.[1] ?? 'He is choosing.', bad: true }
  if (hud.grabbing === HOOKED) return { title: 'HOOKED', below: 'By the head. Yank it back. On a keyboard, let go.' }
  if (hud.grabbing === CARRIED) return { title: 'GOT ONE', below: 'Pull an arm off with the other hand, or hold G. Or put them against a wall and keep walking.' }
  if (hud.grabbing) return { title: `PULLING ${hud.grabbing.toUpperCase()}`, below: ['It stretches. Keep going.', 'The skin has gone. Keep going.', 'Nearly. Do not let go.'][hud.stretched] }
  if (!hud.sandbox && hud.left > HUNT_SECONDS - 7 && hud.role !== 'watching') return hud.role === 'monster' ? { title: `YOU ARE ${BEASTS[hud.beast].loud}`, below: hud.solo ? `Nobody here to eat. Enjoy ${VENUES[hud.venue].the}.` : 'Eat everybody before the clock runs out.', bad: true } : { title: hud.solo ? 'YOU ARE ALONE IN HERE' : 'ONE OF THEM TURNED', below: hud.solo ? 'Probably.' : 'Three minutes. Hide somewhere he does not fit.' }
  if (hud.role === 'survivor' && !sees(hud.torn).includes(true)) return { title: 'YOU HAVE NO EYES', below: 'He still does. Listen for him.', bad: true }
  if (hud.overtime && hud.left > OVERTIME - 6) return hud.role === 'monster' ? { title: 'ONE LEFT', below: 'Thirty seconds. You can see where.', bad: true } : hud.role === 'survivor' ? { title: 'LAST ONE STANDING', below: 'Thirty seconds. He can see you. Run.', bad: true } : { title: 'OVERTIME', below: 'One of them left. Thirty seconds.', bad: true }
  if (hud.pinging) return { title: 'EVERYBODY SEES EVERYBODY', bad: hud.role === 'survivor' }
  if (hud.role === 'survivor' && isTorn(hud.torn, 'left-arm') && isTorn(hud.torn, 'right-arm')) return { title: 'NO ARMS. NO GOING ANYWHERE.', bad: true }
  return null
}
