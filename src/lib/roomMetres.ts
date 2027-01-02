import type { Triple } from './btm'
import type { Play } from './playNews'

/**
 * Two people in Colossal can be ten times the size of each other, and each of them has metres of their own. What they say about a piece
 * that has come off somebody goes out in the metres of the room, and whoever hears it puts it back into theirs. `by` is how many
 * times bigger to make it. The mini-things are in room metres already (./colossal).
 */
export function scaled(play: Play, by: number): Play {
  if (by === 1) return play
  const big = (v: Triple): Triple => v.map(n => Math.round(n * by * 1e4) / 1e4) as Triple
  switch (play.kind) {
    case 'add': return { ...play, things: play.things.map(t => ({ ...t, at: big(t.at), going: big(t.going) })) }
    case 'drop': return { ...play, at: big(play.at), going: big(play.going) }
    case 'limb': return { ...play, at: big(play.at) }
    case 'dna': return play.what === 'made' ? { ...play, out: big(play.out), lands: big(play.lands) } : play
    default: return play
  }
}
