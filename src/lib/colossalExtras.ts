import { Quaternion, Vector3 } from 'three'
import { Builder, BLUEPRINTS, blueprint, roomFor, sizeOf, type Blueprint, type Laid, type Plot } from './blueprints'
import { colossal, colossalHud, MOST_BRICKS, type MiniPlay } from './colossal'
import { seatAt, seatTurn, type Brick } from './colossalBricks'
import type { ExtraNews } from './extraNews'
import { FANS, POWER, TACK, TACKS, TOASTER, TOASTS, TOWER } from './extraRoom'
import { game } from './colossalGame'
import { gap, type Moving } from './colossalMoving'
import { fight, HARM } from './colossalFight'

/** THE BLUEPRINTS, THE TOASTER, THE PC AND THE DRAWING PINS, and everybody in the room agreeing about them. */
export interface ExtraShow { toast(what: 'down' | 'up', slot: number): void; /** This player was stood on it */ launched(): void; fan(which: number, own: boolean): void; power(on: boolean): void; plan(which: Blueprint, own: boolean): void; full(why: 'busy' | 'room' | 'bricks'): void; /** A drawing pin going in */ pin(at: Vector3): void }
const quiet: ExtraShow = { toast() {}, launched() {}, fan() {}, power() {}, plan() {}, full() {}, pin() {} }
const v = new Vector3(), still = new Quaternion()
/** How high the bread is, so long after somebody stood on it. Room metres, over the floor. */
export function breadAt(ms: number): number { const { down, cooks, up } = TOASTS, { sits, sinks } = TOASTER, drop = sits - sinks; return ms < 0 || ms >= down + cooks + up + 160 ? sits : ms < down ? sits - drop * (ms / down) ** 2 : ms < down + cooks ? sinks : ms < down + cooks + up ? sinks + (drop + 0.05) * (ms - down - cooks) / up : sits + 0.05 * (1 - (ms - down - cooks - up) / 160) }
/** Whichever giant that is a piece of */
function whose(at: Vector3, reach = 0.05): string | undefined { let who: string | undefined, near = reach; for (const part of colossal.moving.parts.values()) { const id = part.id.slice(0, part.id.lastIndexOf(':')), them = game.players.get(id); if (!them || them.tiny) continue; const d = gap(part, at, v); if (d < near) { near = d; who = id } } return who }
/** Which slot somebody is stood in, if they are in one, however far down it has got */
export function slotUnder(feet: { x: number; y: number; z: number }): number { if (Math.abs(feet.z - TOASTER.z) > TOASTER.long || feet.y < TOASTER.sinks - 0.03 || feet.y > TOASTER.top + 0.03) return -1; return TOASTER.slots.findIndex(x => Math.abs(feet.x - TOASTER.x - x) < TOASTER.wide) }
/** Which way it throws something: up, leaning anything to 45 degrees along the wall and 45 out from it. It gets its own roll of the dice every time. */
export function tossed(speed: number, out = new Vector3(), roll: () => number = Math.random) {
  const lean = () => (roll() * 2 - 1) * TOASTS.leans * Math.PI / 180, pitch = lean(), yaw = lean()
  return out.set(Math.tan(yaw), 1, Math.tan(pitch)).setLength(speed)
}
/** Whether both slots of it are doing something, or getting over it */
const LONG = TOASTS.down + TOASTS.cooks + TOASTS.up + TOASTS.rests
/** How long a bit of board is kept for whoever said they were about to build on it */
const KEPT = 9000
export const extras = {
  show: quiet, builder: new Builder(), /** When each slot went down */ since: [-1e9, -1e9] as [number, number], sprung: [true, true] as [boolean, boolean], pc: { on: true, /** What colour it is stuck on, or nothing, and it goes through all of them */ hue: 0 },
  plots: [] as (Plot & { until: number })[], laid: [] as Brick[], bounced: 0, pricked: 0, stuck: 0,
  reset() { extras.builder.stop(); extras.since = [-1e9, -1e9]; extras.sprung = [true, true]; extras.pc = { on: true, hue: 0 }; extras.plots = []; extras.laid = []; extras.bounced = extras.pricked = extras.stuck = 0; extras.pinned = [false, false]; extras.climbing = false },

  // ---- Blueprints
  /** Presses one of the three. It says why not, if not. */
  build(which: Blueprint, now: number): boolean {
    const { bricks } = colossal; if (extras.builder.busy) { extras.show.full('busy'); return false } const laid = blueprint(which); extras.plots = extras.plots.filter(p => p.until > now); const at = roomFor(bricks, laid, extras.plots); if (!at) { extras.show.full('room'); return false }
    // Whatever is lying about makes way for it. Whatever anybody has built does not.
    const over = bricks.all.size + laid.length - MOST_BRICKS; if (over > 0) { const loose = [...bricks.all.values()].filter(b => !b.set && b.hand === null).sort((a, b) => a.born - b.born).slice(0, over); if (loose.length < over) { extras.show.full('bricks'); return false } game.gone(loose.map(b => b.id)) }
    const [w, d] = sizeOf(laid); extras.builder.start(which, laid, at); extras.plots.push({ i: at[0], j: at[1], w, d, until: now + KEPT }); game.send({ kind: 'plan', which: BLUEPRINTS.indexOf(which), at }); extras.show.plan(which, true); return true
  },
  lay({ kind, tint, seat }: Laid, now: number) { const b = colossal.bricks.add({ id: `${game.me}:${++game.made}:${Math.floor(now).toString(36)}`, kind, tint, by: game.me, born: now, set: seat, at: seatAt(kind, seat), turn: seatTurn(seat[3]) }); extras.laid.push(b); game.show.click(b.at) },
  flush() { const list = extras.laid.filter(b => colossal.bricks.all.has(b.id)); extras.laid = []; if (list.length) game.tell(list) },

  // ---- The toaster
  /** Down it goes: somebody is stood on it, or somebody large is leaning on the lever */
  toast(slot: 0 | 1 | 2, now: number) { const which = slot === 2 ? [0, 1] : [slot]; const free = which.filter(i => now - extras.since[i] > LONG); if (!free.length) return; for (const i of free) { extras.since[i] = now; extras.sprung[i] = false; extras.show.toast('down', i) } game.send({ kind: 'toast', slot: free.length === 2 ? 2 : free[0] as 0 | 1 }) },
  pop(i: number, me: Vector3) {
    extras.sprung[i] = true; extras.show.toast('up', i); const free = colossal.tiny && !colossal.by && !colossal.gut && !colossal.ride
    if (free && slotUnder(me) === i) { const going = tossed(TOASTS.throws); colossal.out = { at: null, going }; colossal.aloft = true; game.tumble(going); extras.show.launched() }
    for (const b of colossal.bricks.all.values()) if (b.by === game.me && !b.set && b.hand === null && slotUnder(b.at) === i) { b.rest = false; b.still = 0; b.told = null; tossed(TOASTS.bricks, b.going); b.spin.set(b.going.z * 2, 2, -b.going.x * 2); game.tell([b]) }
  },

  // ---- The PC
  power() { const { pc } = extras; if (!pc.on) { pc.on = true; pc.hue = 0 } else if (++pc.hue > 4) pc.on = false; extras.show.power(pc.on); extras.tell() },
  tell(to?: string) { game.send({ kind: 'pc', on: extras.pc.on, hue: extras.pc.on ? extras.pc.hue : 0 }, to) },
  /** What the air is doing to somebody there, in their own metres: how fast it would like them to be going up. Nothing, if they are not over a fan. */
  updraught(feet: Vector3): { which: number; near: number; kicks: number } | null { if (!extras.pc.on) return null; for (const [i, f] of FANS.entries()) { const up = feet.y - f.y, far = Math.hypot(feet.x - TOWER.x - f.x, feet.z - TOWER.z - f.z); if (far < f.r && up > -0.02 && up < f.high) return { which: i, near: 1 - Math.max(0, up) / f.high, kicks: f.kicks } } return null },
  blow(feet: Vector3, dt: number, now: number) {
    if (!colossal.tiny || colossal.by || colossal.gut || colossal.ride) return; const air = extras.updraught(feet); if (!air) return; const f = FANS[air.which]
    if (feet.y < f.y + 0.022 && now - extras.bounced > 260 && colossal.speed.y < 4) { extras.bounced = now; const slow = v.copy(colossal.speed).setY(0).multiplyScalar(0.6); colossal.out = { at: null, going: new Vector3(slow.x, air.kicks, slow.z) }; extras.show.fan(air.which, true) } else if (colossal.speed.y < air.kicks * 0.5) colossal.wind.y += 9.81 * 0.45 * air.near * dt
  },

  // ---- Drawing pins
  /** Anything within reach of somebody small on foot, other than what everybody else looks after */
  handy(feet: Vector3): { at: Vector3; text: string; go: () => void } | null {
    const tin = extras.tin(feet, TACK.near); if (tin) return { at: new Vector3(tin.x, tin.y + 0.075, tin.z), text: extras.pins ? 'to put the drawing pins back' : 'for a drawing pin in each hand. For climbing', go: () => extras.arm(!extras.pins) }
    return Math.hypot(feet.x - POWER.x, feet.z - POWER.z) < 0.12 && Math.abs(feet.y - POWER.y) < 0.08 ? { at: new Vector3(POWER.x, POWER.y + 0.05, POWER.z), text: extras.pc.on ? 'for another colour, or to turn it off' : 'to turn it on', go: extras.power } : null
  },
  /** The nearest tin of them */
  tin: (at: Vector3, reach: number = TACK.reach) => TACKS.find(t => Math.abs(t.y - at.y) < 0.12 && Math.hypot(t.x - at.x, t.z - at.z) < reach),
  /** How many hands have one in */
  get pins() { return colossal.tiny ? colossal.tools.filter(t => t === 'tack').length : 0 },
  pinned: [false, false] as [boolean, boolean], /** Going up something, with a keyboard */ climbing: false,
  /** Whether that hand is shut on whatever is there, going by the pin in it. It goes in when it gets there hard enough, and stays in until its trigger says otherwise. */
  shut(hand: 0 | 1, touching: boolean, lets: boolean): boolean {
    const h = colossal.hands[hand]; if (!colossal.tiny || colossal.tools[hand] !== 'tack' || lets || !touching) return extras.pinned[hand] = false
    if (!extras.pinned[hand] && h.on && h.going.length() * colossal.K > PIN.stabs) { extras.pinned[hand] = true; extras.pin(h.at, performance.now(), whose(h.at)) } return extras.pinned[hand]
  },
  /** One going in, somewhere. A giant feels it. */
  pin(at: Vector3, now: number, who?: string) { extras.show.pin(at); if (who && who !== game.me && now - extras.pricked > PIN.every) { extras.pricked = now; game.send({ kind: 'prick', who }) } },
  arm(on: boolean) { colossal.tools = on ? ['tack', 'tack'] : [null, null]; colossalHud.set({ tools: [...colossal.tools] }) },

  // ---- What `game` asks of anything that joins in
  solid(moving: Moving) { const now = performance.now(); TOASTER.slots.forEach((x, i) => { moving.put(`toast:${i}`, 'slab', v.set(TOASTER.x + x, breadAt(now - extras.since[i]) - TOASTER.thick / 2, TOASTER.z), still, [TOASTER.wide - 0.003, TOASTER.thick / 2, TOASTER.long - 0.004]) }) },
  hear(from: string, play: MiniPlay | ExtraNews, now: number) {
    switch (play.kind) {
      case 'bricks-please': if (game.eldest(from) === game.me) extras.tell(from); break
      case 'plan': { const which = BLUEPRINTS[play.which], [w, d] = sizeOf(blueprint(which)); extras.plots = extras.plots.filter(p => p.until > now).slice(-8); extras.plots.push({ i: play.at[0], j: play.at[1], w, d, until: now + KEPT }); extras.show.plan(which, false); break }
      case 'toast': for (const i of play.slot === 2 ? [0, 1] : [play.slot]) if (now - extras.since[i] > TOASTS.down + TOASTS.cooks) { extras.since[i] = now; extras.sprung[i] = false; extras.show.toast('down', i) } break
      case 'prick': if (play.who === game.me && !colossal.tiny) fight.harm(HARM.tack, now); break
      case 'pc': { const was = extras.pc.on; extras.pc = { on: play.on, hue: play.hue }; if (was !== play.on) extras.show.power(play.on); break }
    }
  },
  step(dt: number, now: number, me: { head: Vector3; feet: Vector3 }) {
    if (extras.builder.busy) { extras.builder.step(dt, colossal.bricks, b => extras.lay(b, now)); if (extras.laid.length >= 5 || !extras.builder.busy) extras.flush() }
    const free = colossal.tiny && !colossal.by && !colossal.gut && !colossal.ride; if (free) { const slot = slotUnder(me.feet); if (slot >= 0 && me.feet.y > TOASTER.sits - 0.025 && me.feet.y < TOASTER.sits + 0.03) extras.toast(slot as 0 | 1, now) }
    for (const i of [0, 1]) if (!extras.sprung[i] && now - extras.since[i] >= TOASTS.down + TOASTS.cooks) extras.pop(i, me.feet)
    extras.blow(me.feet, dt, now)
    if (extras.climbing && extras.pins && now - extras.stuck > PIN.every) { extras.stuck = now; const at = me.head.clone(); extras.pin(at, now, whose(at, 0.14)) } extras.climbing = false
  },
}
/** How fast a hand has to be going for a pin to go in by itself, how much faster it is than going up on fingertips, how much more shaking it takes to get somebody off, and milliseconds between one prick and the next */
export const PIN = { stabs: 1.1, quick: 1.75, holds: 3, every: 420 } as const
