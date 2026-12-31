import { MathUtils, Vector3 } from 'three'
import { ARRIVES, dangles, DRIVER, fromCart, LULL, MOST_CARTS, offCart, PARKED, roll, SEATS, TOSS, tumble, type Drive, type Ride, type Rolling, type Seat, type Tossed } from './cartMath'
import type { Prompt } from './cargoRun'
import type { Ground } from './ground'
import { vrMultiplayer, type NetworkPlayer } from './multiplayer'
import { brief, type Play } from './playNews'
import { STATIONS } from './radio'

/**
 * Every cart on whichever map this player is on, and which seat they are in, if they are in one. Everybody says for themselves
 * where they are sitting. Where a cart is, is up to whoever is driving it.
 */
export interface Cart extends Tossed { id: string; /** When it was last going anywhere */ went: number; /** The monster that has it, or has just thrown it, and is the one who says where it is */ boss: string | null; /** Which of its hands it is in, and which way round it was picked up */ held: { hand: 0 | 1; turn: number } | null; /** Off the ground, and nobody has it */ flying: boolean; /** When it started to turn up, by this game's clock */ born: number; /** Where it was last heard to be */ to: Vector3; toYaw: number; heard: number; /** How hard it has just hit something, for whatever shakes */ knocked: number; /** Metres rolled, for its wheels */ rolled: number; /** What the radio in it is tuned to. 0 is off. */ radio: number }
type GameMap = NetworkPlayer['map']
/** How long a monster can go without saying anything about a cart it has before it has not got it */
const FORGOT = 6000
/** How long after being pulled out of one somebody still counts as having been in it */
const LATELY = 20000
let count = 0, listeners = new Set<() => void>()
const changed = () => { carts.revision++; listeners.forEach(l => l()) }
const v = new Vector3(), w = new Vector3()
/** How far everybody else's hands were from their own head when they last said, so that they can be put back there wherever the cart has got to */
const moved = new WeakMap<NetworkPlayer, { head: readonly number[]; left: readonly number[]; right: readonly number[] }>()

export const carts = {
  all: new Map<string, Cart>(), map: '' as GameMap | '', revision: 0,
  mine: null as Ride | null,
  /** The seat they would get if they asked. `seat` is null for anybody who will not be getting one. */
  near: null as { id: string; seat: Seat | null } | null,
  last: null as { id: string; at: number } | null,
  /** Where their eyes were when it last looked */
  head: new Vector3(),
  told: 0,
  /** What whoever is driving is doing about it, from whatever they have in their hands */
  drive: null as Drive | null,
  /** Whether this player is somebody a cart will take, by the look of them */
  welcome: 'busy' as 'yes' | 'monster' | 'busy',
  /** F has been pressed, somewhere it means a cart */
  asked: false,
  /** Standing by the button for a new one */
  atButton: false,
  /** Where to stand them, now that they have got out */
  out: null as Vector3 | null,
  /** Whether F is about a cart just here, and not a locker, or somebody's chest */
  get wantsF() { return !!carts.mine || !!carts.lifting(1) || !!carts.near || carts.atButton },
  /** What to press, for the page and the visor */
  prompt: null as Prompt | null,
  say(prompt: Prompt | null) { if (JSON.stringify(prompt) !== JSON.stringify(carts.prompt)) { carts.prompt = prompt; changed() } },
  /** Somebody has leant on a horn */
  onHonk: (_cart: Cart) => {},
  /** What to do with the player when somebody else takes them out of it */
  onSnatched: () => {},
  /** It has come down, or into something, that hard, and this player was in it, or under it */
  onCrash: (_hard: number, _going: Vector3, _under: boolean) => {},
  /** What a kill does to everybody else who was in there */
  onWreck: (_who: string) => {},
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } },
  get cart() { return carts.mine ? carts.all.get(carts.mine.id) ?? null : null },
  get driving() { return carts.mine?.seat === DRIVER },
  moving(id = carts.mine?.id) { const cart = id === undefined ? undefined : carts.all.get(id); return !!cart && !cart.held && !cart.flying && Math.abs(cart.speed) > PARKED },
  /** Whether nothing can get at whoever is in that one, because it is going too fast to be got hold of. Stop, and that is that. */
  outrun(id = carts.mine?.id, now = performance.now()) { const cart = id === undefined ? undefined : carts.all.get(id); return !!cart && !cart.held && (carts.moving(id) || now - cart.went < LULL) },
  /** The same, of somebody else */
  safe(p: NetworkPlayer | undefined, now = performance.now()) { return !!p?.cart && carts.outrun(p.cart.id, now) },
  /** The cart this player has in that hand, if they are the sort of thing that picks up carts */
  lifting(hand: 0 | 1) { for (const cart of carts.all.values()) if (cart.held?.hand === hand && cart.boss === vrMultiplayer.localId) return cart; return null },
  /** Off the floor it comes, whoever is in it */
  lift(id: string, hand: 0 | 1, turn: number, now: number) { const cart = carts.all.get(id); if (!cart || cart.held || carts.mine?.id === id) return false; take(cart, vrMultiplayer.localId, hand, turn, now); vrMultiplayer.play({ kind: 'cart-lift', id, hand, turn: Math.round(turn * 1000) / 1000 }); return true },
  /** And off it goes */
  toss(hand: 0 | 1, going: Vector3, now: number) {
    const cart = carts.lifting(hand); if (!cart) return false; const way = going.clone().clampLength(0, TOSS), hard = way.length(), empty = carts.riders(cart.id).every(r => !r), s = Math.sin(cart.yaw), c = Math.cos(cart.yaw), k = hard < 2 ? 0 : empty ? 0.75 : 0.16
    fling(cart, vrMultiplayer.localId, way, { x: MathUtils.clamp((way.x * s + way.z * c) * k, -7, 7), z: MathUtils.clamp(-(way.x * c - way.z * s) * k, -7, 7) }, now)
    vrMultiplayer.play({ kind: 'cart-toss', id: cart.id, at: brief(cart.at), yaw: turned(cart.yaw), going: brief(cart.going), spin: [cart.spin.x, cart.spin.z].map(n => Math.round(n * 100) / 100) as [number, number] }); return true
  },
  /** Where that hand of whoever has a cart is, and their eyes, or nothing if they are not there any more. Filled in by whoever draws them. */
  handOf: (_who: string, _hand: 0 | 1, _at: Vector3, _eyes: Vector3) => false as boolean,
  /** Who is in each seat. If two of them sat down at once, the first name on the list has it. */
  riders(id: string): (string | null)[] {
    const seats: (string | null)[] = [null, null, null, null], sit = (who: string, ride: Ride | null | undefined) => { if (ride?.id === id && (seats[ride.seat] === null || who < seats[ride.seat]!)) seats[ride.seat] = who }
    for (const p of vrMultiplayer.players.values()) if (p.id !== vrMultiplayer.localId && p.map === carts.map) sit(p.id, p.cart); sit(vrMultiplayer.localId, carts.mine)
    return seats
  },
  put(id: string, at: Vector3, yaw: number, now: number, fresh: boolean): Cart { const cart: Cart = { id, at: at.clone(), to: at.clone(), yaw, toYaw: yaw, speed: 0, steer: 0, born: fresh ? now : now - ARRIVES * 1000 - 1, heard: now, knocked: 0, rolled: 0, went: -1e9, boss: null, held: null, flying: false, going: new Vector3(), tip: { x: 0, z: 0 }, spin: { x: 0, z: 0 }, radio: 0 }; carts.all.set(id, cart); changed(); return cart },
  remove(id: string) { if (carts.all.delete(id)) { if (carts.mine?.id === id) carts.mine = null; changed() } },
  /** Asks for a new one, there. Says why not, if not. */
  make(at: Vector3, yaw: number, now: number): 'made' | 'blocked' | 'full' {
    if ([...carts.all.values()].some(c => offCart(c, at.x, at.z) < 1.1)) return 'blocked'
    if (carts.all.size >= MOST_CARTS) { const spare = [...carts.all.values()].filter(c => carts.riders(c.id).every(r => !r)).sort((a, b) => a.born - b.born)[0]; if (!spare) return 'full'; carts.remove(spare.id); vrMultiplayer.play({ kind: 'cart-gone', id: spare.id }) }
    const cart = carts.put(`cart-${vrMultiplayer.localId.slice(0, 40).replace(/[^\w.-]/g, '')}-${++count}-${Math.floor(now)}`, at, yaw, now, true); vrMultiplayer.play(news(cart, true)); return 'made'
  },
  sit(id: string, seat: Seat) { carts.mine = { id, seat }; carts.near = null },
  /** Whatever is on next, for everybody in earshot. After the last one it is off. */
  tune(): Cart | null { const { cart } = carts; if (!cart) return null; cart.radio = (cart.radio + 1) % (STATIONS + 1); vrMultiplayer.play({ kind: 'cart-radio', id: cart.id, on: cart.radio }); return cart },
  /** Out, on their own two hands */
  leave() { const cart = carts.cart; if (cart && carts.driving) { cart.speed = 0; cart.steer = 0; vrMultiplayer.play(news(cart)) } carts.mine = null },
  /** Out, by the scruff of the neck */
  snatched() { if (!carts.mine) return; const { id, seat } = carts.mine; carts.last = { id, at: performance.now() }; if (seat === DRIVER) carts.leave(); else carts.mine = null; carts.onSnatched() },
  /** This player has just been killed by a monster. If they were in a cart, or were pulled out of one, that is everybody in it. */
  wreck() { const now = performance.now(), id = carts.mine?.id ?? (carts.last && now - carts.last.at < LATELY ? carts.last.id : null); carts.last = null; if (!id) return; if (carts.mine) carts.leave(); vrMultiplayer.play({ kind: 'wreck', id }) },
  hear(who: string, play: Play, now: number) {
    if (play.kind === 'cart') {
      const cart = carts.all.get(play.id), seats = cart ? carts.riders(play.id) : []
      // Only whoever is driving gets to say, unless nobody is
      if (cart && cart.boss) { if (cart.boss !== who) return; settle(cart) } else if (cart && (seats[DRIVER] ? seats[DRIVER] !== who : false)) return
      if (!cart) { if (carts.all.size >= MOST_CARTS + 2) return; carts.put(play.id, v.set(...play.at), play.yaw, now, play.fresh === true); return }
      cart.to.set(...play.at); cart.toYaw = play.yaw; cart.speed = play.speed; cart.steer = play.steer; cart.heard = now
      if (cart.to.distanceTo(cart.at) > 4) { cart.at.copy(cart.to); cart.yaw = cart.toYaw }
    } else if (play.kind === 'cart-lift') { const cart = carts.all.get(play.id); if (cart && !cart.held && beastly(who)) take(cart, who, play.hand, play.turn, now) }
    else if (play.kind === 'cart-toss') { const cart = carts.all.get(play.id); if (cart && cart.boss === who) { cart.at.set(...play.at); cart.yaw = play.yaw; fling(cart, who, v.set(...play.going).clampLength(0, TOSS), { x: play.spin[0], z: play.spin[1] }, now) } }
    else if (play.kind === 'honk') { const cart = carts.all.get(play.id); if (cart) carts.onHonk(cart) }
    else if (play.kind === 'cart-radio') { const cart = carts.all.get(play.id); if (cart) cart.radio = play.on }
    else if (play.kind === 'cart-gone') { if (carts.riders(play.id).every(r => !r)) carts.remove(play.id) }
    else if (play.kind === 'carts') { if (vrMultiplayer.eldest(carts.map as GameMap, who) === vrMultiplayer.localId) for (const cart of carts.all.values()) { vrMultiplayer.play(news(cart), who); if (cart.radio) vrMultiplayer.play({ kind: 'cart-radio', id: cart.id, on: cart.radio }, who) } }
    else if (play.kind === 'wreck') { if (carts.mine?.id === play.id) { carts.leave(); carts.last = null; carts.onWreck(who) } }
  },
  /** Somewhere else entirely, where there are other carts, or none */
  arrive(map: GameMap) { carts.all.clear(); carts.map = map; carts.mine = carts.near = carts.last = carts.drive = carts.out = carts.prompt = null; carts.asked = carts.atButton = false; changed() },
  /** All of them, before anything else has a look at where anybody is */
  step(dt: number, now: number, ground: Ground, head: Vector3) {
    const me = vrMultiplayer.localId, { drive, welcome } = carts; carts.head.copy(head)
    for (const cart of carts.all.values()) {
      const driven = carts.mine?.id === cart.id && carts.driving, before = v.copy(cart.at).clone(); cart.knocked = Math.max(0, cart.knocked - dt * 3); if (carts.moving(cart.id)) cart.went = now
      if (cart.boss) {
        const mine = cart.boss === me; if (!mine && (!vrMultiplayer.players.has(cart.boss) || now - cart.heard > FORGOT && cart.flying)) { if (cart.held) fling(cart, me, v.set(0, 0, 0), { x: 0, z: 0 }, now); else settle(cart) }
        if (cart.held) {
          if (!carts.handOf(cart.boss, cart.held.hand, w, hang)) { fling(cart, cart.boss, v.set(0, 0, 0), { x: 0, z: 0 }, now); continue }
          const to = dangles(w, hang, ground.floor(v.copy(cart.at).setY(cart.at.y + 0.4)), v), yaw = Math.atan2(-(w.x - hang.x), -(w.z - hang.z)) + cart.held.turn, k = 1 - Math.exp(-11 * dt)
          const swing = to.x - cart.at.x, sway = to.z - cart.at.z; cart.at.lerp(to, k); cart.yaw += (MathUtils.euclideanModulo(yaw - cart.yaw + Math.PI, Math.PI * 2) - Math.PI) * k; const s = Math.sin(cart.yaw), c = Math.cos(cart.yaw), calm = 1 - Math.exp(-7 * dt)
          cart.tip.x += (MathUtils.clamp((swing * s + sway * c) * 0.5, -0.4, 0.4) + 0.12 - cart.tip.x) * calm; cart.tip.z += (MathUtils.clamp(-(swing * c - sway * s) * 0.5, -0.4, 0.4) + 0.1 - cart.tip.z) * calm; cart.speed = 0; cart.to.copy(cart.at); cart.toYaw = cart.yaw
        } else if (cart.flying) {
          const quick = cart.going.clone(), { hit, done } = tumble(cart, dt, ground); cart.to.copy(cart.at); cart.toYaw = cart.yaw; if (hit) cart.knocked = Math.max(cart.knocked, Math.min(1, hit / 6))
          if (hit > 3 && carts.mine?.id === cart.id) carts.onCrash(hit, quick, false)
          else if (!carts.mine && quick.length() > 4 && offCart(cart, head.x, head.z) < 0.12 && head.y > cart.at.y && head.y - cart.at.y < 2.1) carts.onCrash(quick.length(), quick, true)
          if (done) { settle(cart); if (mine) vrMultiplayer.play(news(cart)) }
        }
        continue
      }
      if (driven && drive && now - cart.born > ARRIVES * 1000) {
        const hit = roll(cart, drive, dt, ground); if (hit) cart.knocked = Math.max(cart.knocked, Math.min(1, hit / 6))
        cart.to.copy(cart.at); cart.toYaw = cart.yaw
        if (now - carts.told > (Math.abs(cart.speed) > 0.05 ? 70 : 400)) { carts.told = now; vrMultiplayer.play(news(cart)) }
      } else if (!driven) {
        // Carries on the way it was going until it is heard from, and not for long
        if (now - cart.heard > 700) cart.speed *= Math.exp(-6 * dt)
        cart.to.x -= Math.sin(cart.toYaw) * cart.speed * dt; cart.to.z -= Math.cos(cart.toYaw) * cart.speed * dt
        if (now - cart.heard < 700) cart.toYaw -= cart.speed * dt / 1.7 * Math.tan(cart.steer * 0.62 * (1 - 0.06 * Math.abs(cart.speed)))
        const k = 1 - Math.exp(-13 * dt); cart.at.lerp(cart.to, k); cart.yaw += (MathUtils.euclideanModulo(cart.toYaw - cart.yaw + Math.PI, Math.PI * 2) - Math.PI) * k
      }
      const dx = cart.at.x - before.x, dz = cart.at.z - before.z; cart.rolled += -Math.sin(cart.yaw) * dx - Math.cos(cart.yaw) * dz
    }
    // ---- Everybody else who is in one goes wherever that has got to, and not wherever they were a moment ago
    for (const p of vrMultiplayer.players.values()) {
      const cart = p.id !== me && p.cart && p.map === carts.map ? carts.all.get(p.cart.id) : undefined; if (!cart) continue
      let from = moved.get(p); if (!from) moved.set(p, from = { head: [...p.head.position], left: [...p.leftHand.position], right: [...p.rightHand.position] })
      fromCart(cart, SEATS[p.cart!.seat], w); const x = w.x - from.head[0], y = w.y - from.head[1], z = w.z - from.head[2]; if (Math.hypot(x, y, z) > 9) continue
      p.head.position = [w.x, w.y, w.z]; p.leftHand.position = [from.left[0] + x, from.left[1] + y, from.left[2] + z]; p.rightHand.position = [from.right[0] + x, from.right[1] + y, from.right[2] + z]
    }
    // ---- Two of them in one seat: whoever is not on the list moves over, or gets out
    if (carts.mine) { const seats = carts.riders(carts.mine.id); if (!carts.all.has(carts.mine.id)) carts.mine = null; else if (seats[carts.mine.seat] !== me) { const free = seats.findIndex((r, i) => !r && i > 0); if (free > 0) carts.mine = { id: carts.mine.id, seat: free as Seat }; else carts.leave() } }
    carts.near = null
    if (carts.mine || welcome === 'busy') return
    let close = 1.15
    for (const cart of carts.all.values()) {
      const off = offCart(cart, head.x, head.z); if (off > close || Math.abs(head.y - cart.at.y - 1) > 1.6 * (welcome === 'monster' ? 2 : 1) || now - cart.born < ARRIVES * 1000 || carts.moving(cart.id) || cart.held || cart.flying) continue
      close = off; if (welcome === 'monster') { carts.near = { id: cart.id, seat: null }; continue }
      const seats = carts.riders(cart.id); let best: Seat | null = null, far = Infinity
      for (const i of [0, 1, 2, 3] as const) { if (seats[i]) continue; const d = fromCart(cart, SEATS[i], w).setY(head.y).distanceTo(head); if (d < far) { far = d; best = i } }
      if (best !== null) carts.near = { id: cart.id, seat: best }
    }
  },
}
const hang = new Vector3(), turned = (yaw: number) => Math.round(MathUtils.euclideanModulo(yaw, Math.PI * 2) * 1000) / 1000
/** Only a monster, and only where somebody has asked for one */
const beastly = (who: string) => carts.map === 'sandbox' && !!vrMultiplayer.players.get(who)?.hunt?.as
const take = (cart: Cart, boss: string, hand: 0 | 1, turn: number, now: number) => { cart.boss = boss; cart.held = { hand, turn }; cart.flying = false; cart.heard = now; cart.speed = 0; cart.going.set(0, 0, 0); changed() }
const fling = (cart: Cart, boss: string, going: Vector3, spin: { x: number; z: number }, now: number) => { cart.boss = boss; cart.held = null; cart.flying = true; cart.heard = now; cart.speed = 0; cart.going.copy(going); Object.assign(cart.spin, spin); changed() }
/** Down, and anybody's again */
const settle = (cart: Cart) => { cart.boss = null; cart.held = null; cart.flying = false; cart.going.set(0, 0, 0); cart.tip.x = cart.tip.z = cart.spin.x = cart.spin.z = 0; changed() }
const news = (cart: Cart, fresh = false): Play => ({ kind: 'cart', id: cart.id, at: brief(cart.at), yaw: Math.round(MathUtils.euclideanModulo(cart.yaw, Math.PI * 2) * 1000) / 1000, speed: Math.round(cart.speed * 100) / 100, steer: Math.round(cart.steer * 100) / 100, ...(fresh && { fresh: true }) })
