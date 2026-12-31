import { Vector3 } from 'three'
import { colossal, type CellNews } from './colossal'
import { game, VACUUM } from './colossalGame'
import { chest, stomach, tide, GUT, gut } from './colossalGut'

/**
 * THE WHITE ONES. Somebody's own private police, each about the size of a beach ball to whoever they are after, and with no interest in
 * hearing about it. They come out of the walls of a chest one after another, and after a while they come and look in the stomach.
 * Each lot is after one person, and it is that person's game that thinks for them. In the metres of whoever is in there.
 */
export interface Cell { n: number; at: Vector3; going: Vector3; left: number; /** Until it can do that again */ bite: number; /** How long it has been there, and since it was last hit */ age: number; hit: number; to: Vector3 | null }
export const CELL = { r: 0.46, left: 3, /** How fast, and how quickly it changes its mind */ speed: 2.5, turns: 1.7, /** How much of somebody goes in one of those, how often, and how near it has to be */ takes: 0.085, every: 0.95, near: 0.82, /** How long before another, how many at once, and how long before the first */ chest: { every: 3.4, most: 5, first: 4 }, stomach: { every: 11, most: 2, first: 26 } } as const
const v = new Vector3(), w = new Vector3(), EVERY = 0.12
export interface CellShow { made(at: Vector3): void; bit(own: boolean): void; popped(at: Vector3): void; squashed(at: Vector3): void }
export const cells = {
  show: { made() {}, bit() {}, popped() {}, squashed() {} } as CellShow, luck: Math.random,
  mine: [] as Cell[], theirs: new Map<string, { when: number; list: Cell[] }>(), made: 0, wait: 0, told: 0, was: false,
  reset() { cells.mine = []; cells.theirs.clear(); cells.wait = 0; cells.was = false },
  /** Every one of them in here, and who each is after */
  *all(): Generator<{ of: string; one: Cell }> { for (const one of cells.mine) yield { of: game.me, one }; for (const [of, { list }] of cells.theirs) for (const one of list) yield { of, one } },
  near(at: Vector3, reach: number) { let best: { of: string; n: number; at: Vector3 } | null = null, close = reach + CELL.r; for (const { of, one } of cells.all()) { const d = one.at.distanceTo(at); if (d < close) { close = d; best = { of, n: one.n, at: one.at } } } return best },
  along(from: Vector3, way: Vector3, far: number, thick: number) { let best: { of: string; n: number; at: Vector3 } | null = null, close = far; for (const { of, one } of cells.all()) { const t = v.copy(one.at).sub(from).dot(way); if (t < 0 || t > close + CELL.r) continue; if (w.copy(from).addScaledVector(way, t).distanceTo(one.at) < CELL.r + thick) { close = t; best = { of, n: one.n, at: one.at } } } return best },
  strike(of: string, n: number, hard: number, now: number) { if (of === game.me) cells.struck(n, hard, now); else { const one = cells.theirs.get(of)?.list.find(c => c.n === n); if (one) { one.hit = 0; cells.show.squashed(one.at) } game.send({ kind: 'mini-cell-hit', of, n, hard }, of) } },
  struck(n: number, hard: number, _now: number) { const one = cells.mine.find(c => c.n === n); if (!one) return; one.left -= hard; one.hit = 0; one.bite = Math.max(one.bite, 0.5); one.going.multiplyScalar(-0.8); if (one.left > 0) { cells.show.squashed(one.at); return } cells.mine = cells.mine.filter(c => c !== one); cells.show.popped(one.at.clone()) },
  hear(from: string, play: { kind: string } & Record<string, unknown>, now: number) {
    if (play.kind === 'mini-cell-hit' && play.of === game.me) { cells.struck(play.n as number, play.hard as number, now); return } if (play.kind !== 'mini-cells') return
    const g = colossal.gut; if (!g || g.who !== play.in || g.chest !== play.chest) { cells.theirs.delete(from); return } let had = cells.theirs.get(from); if (!had) cells.theirs.set(from, had = { when: now, list: [] }); had.when = now; const list = play.list as CellNews[]
    for (const one of had.list) if (!list.some(c => c[0] === one.n)) cells.show.popped(one.at.clone()); had.list = list.map(([n, x, y, z, left]) => { const one = had.list.find(c => c.n === n) ?? { n, at: new Vector3(x, y, z), going: new Vector3(), left, bite: 0, age: 0, hit: 9, to: null }; one.to = new Vector3(x, y, z); if (left < one.left) one.hit = 0; one.left = left; return one })
  },
  /** Somewhere along the wall of it that nobody is stood next to */
  spring(head: Vector3): Cell | null {
    const g = colossal.gut!, bag = g.chest ? chest : stomach, at = new Vector3(); for (let tries = 0; tries < 14; tries++) { const r = bag.middle((g.chest ? 5 : 20) + cells.luck() * (bag.end.along - (g.chest ? 8 : 28)), at); at.add(v.set(cells.luck() - 0.5, cells.luck() - 0.4, cells.luck() - 0.5).multiplyScalar(r * 1.1)); if (bag.wall(at) > -CELL.r * 1.1 || at.distanceTo(head) < 3.4 || !g.chest && at.y < GUT.y + tide(gut.clock) + 0.6) continue; return { n: ++cells.made, at: at.clone(), going: new Vector3(), left: CELL.left, bite: 0.6, age: 0, hit: 9, to: null } } return null
  },
  step(dt: number, now: number, me: { head: Vector3 }) {
    const g = colossal.gut; for (const [of, one] of cells.theirs) if (now - one.when > 900 || !g) cells.theirs.delete(of)
    for (const { list } of cells.theirs.values()) for (const c of list) { c.age += dt; c.hit += dt; if (c.to) c.at.lerp(c.to, Math.min(1, dt * 11)) }
    if (!g || g.way || g.ends || g.who === VACUUM) { if (cells.mine.length || cells.was) { cells.mine = []; cells.was = false } cells.wait = 0; return }
    const rule = g.chest ? CELL.chest : CELL.stomach, head = w.copy(me.head).multiplyScalar(colossal.K).clone(); if (!cells.was) { cells.was = true; cells.wait = rule.first } if ((cells.wait -= dt) <= 0) { cells.wait = rule.every; if (cells.mine.length < rule.most) { const one = cells.spring(head); if (one) { cells.mine.push(one); cells.show.made(one.at) } } }
    const bag = g.chest ? chest : stomach; for (const c of cells.mine) {
      c.age += dt; c.hit += dt; c.bite -= dt; const far = v.copy(head).sub(c.at).setY(head.y - 0.25 - c.at.y).length(); v.multiplyScalar(1 / Math.max(far, 1e-3)); const away = c.hit < 0.35 ? -0.6 : c.bite > 0 && far < CELL.near ? -0.35 : 1, fast = CELL.speed * (g.chest ? 1 : 0.62) * away
      v.multiplyScalar(fast).add(new Vector3(Math.sin(c.age * 2.1 + c.n), Math.sin(c.age * 1.7 + c.n * 2) * 0.8, Math.cos(c.age * 1.9 + c.n * 3)).multiplyScalar(0.75)); c.going.lerp(v, Math.min(1, dt * CELL.turns)); c.at.addScaledVector(c.going, dt)
      for (const o of cells.mine) if (o !== c) { v.copy(c.at).sub(o.at); const d = v.length(); if (d < CELL.r * 1.9 && d > 1e-3) c.at.addScaledVector(v, (CELL.r * 1.9 - d) / d * 0.5) }
      const out = bag.wall(c.at) + CELL.r * 0.9; if (out > 0) { bag.inward(c.at, v); c.at.addScaledVector(v, Math.min(out, 0.4)); const into = c.going.dot(v); if (into < 0) c.going.addScaledVector(v, -into) }
      if (c.bite <= 0 && c.at.distanceTo(head) < CELL.near + 0.3) { c.bite = CELL.every; g.gone = Math.min(1, g.gone + CELL.takes); cells.show.bit(true); if (g.gone >= 1) game.dissolve('cells') }
    }
    if ((cells.told += dt) > EVERY && game.inside(g.who).length) { cells.told = 0; const f = (n: number) => Math.round(n * 100) / 100; game.send({ kind: 'mini-cells', in: g.who, chest: g.chest, list: cells.mine.map((c): CellNews => [c.n, f(c.at.x), f(c.at.y), f(c.at.z), c.left]) }) }
  },
}
