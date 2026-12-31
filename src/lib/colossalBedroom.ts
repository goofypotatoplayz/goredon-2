import { Vector3 } from 'three'
import { colossal, type MiniPlay } from './colossal'
import { game } from './colossalGame'
import { home, punched, throughWindow, WINDOW } from './colossalHome'

/** THE BEDROOM, and everybody in it finding out about it: who has opened what, what has gone through it, and what that sounded like. */
export interface HomeShow { shatter(pane: number, at: Vector3, own: boolean): void; moved(what: 'sash' | 'cord' | 'tape' | 'tv', pane: number): void }
const quiet: HomeShow = { shatter() {}, moved() {} }
const middle = (i: number) => new Vector3(WINDOW.x[i], (WINDOW.low + WINDOW.high) / 2, -5.98)
export const bedroom = {
  show: quiet,
  reset() { home.reset(); game.outside = bedroom.outside },
  tell(to?: string) { game.send(home.news(), to) },
  slide(i: number) { home.slide(i); bedroom.show.moved('sash', i); bedroom.tell() }, cord(i: number) { home.cord(i); bedroom.show.moved('cord', i); bedroom.tell() },
  play() { home.play(); bedroom.show.moved('tape', -1); bedroom.tell() }, next() { home.next(); bedroom.show.moved('tape', -1); bedroom.tell() }, channel() { home.channel(); bedroom.show.moved('tv', -1); bedroom.tell() },
  smash(i: number, at: Vector3) { const p = home.panes[i]; if (!p || p.broken) return; p.broken = true; bedroom.show.shatter(i, at.clone(), true); bedroom.tell() },
  /** Something on its way out, by way of the glass if it has to be */
  outside(at: Vector3, going: Vector3, dt: number): boolean { const how = throughWindow(at, going, dt); if (!how) return false; if (how.smash) bedroom.smash(how.pane, at); return true },
  hear(from: string, play: MiniPlay) {
    if (play.kind === 'bricks-please') { if (game.eldest(from) === game.me) bedroom.tell(from) }
    else if (play.kind === 'home') { const was = { tape: home.tape, tv: home.tv, open: home.panes.map(p => p.open), slats: home.panes.map(p => p.slats) }; for (const i of home.learn(play)) bedroom.show.shatter(i, middle(i), false); home.panes.forEach((p, i) => { if (p.open !== was.open[i]) bedroom.show.moved('sash', i); if (p.slats !== was.slats[i]) bedroom.show.moved('cord', i) }); if (home.tape !== was.tape) bedroom.show.moved('tape', -1); if (home.tv !== was.tv) bedroom.show.moved('tv', -1) }
  },
  step(dt: number) { home.step(dt); if (!colossal.tiny) for (const h of colossal.hands) { if (!h.on) continue; const i = punched(h.at, h.going.length()); if (i >= 0) bedroom.smash(i, h.at) } },
}
