import type { BufferGeometry } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Joiner, type Surface } from './mallLook'
import { WING_POLES } from './park'
import { bank, chute, cradle, trim } from './parkMould'
import type { RoomId } from './parkPlan'
import { parkDice } from './parkTools'
import { WINGS } from './parkWings'

/** One thing to draw: what it is made of, and which rooms somebody has to be able to see into before it is worth drawing */
export interface Part { skin: Surface; shape: BufferGeometry; rooms: readonly RoomId[] }
/** Slides that go through a wall */
const THROUGH: Record<string, readonly RoomId[]> = { burrow: ['drop', 'caves'] }
/** Which room each slide is in, by where it starts */
const ROOM_OF: Record<string, RoomId> = { gully: 'caves', main: 'plant', return: 'plant', spare: 'plant', gangplank: 'kids', tongue: 'kids', worm: 'kids' }
/** Everything in the newer wings that is too thin or too bent to be a block, a room at a time so that whatever nobody can see is left out */
export function wingParts(): Part[] {
  const piles = new Map<string, { rooms: readonly RoomId[]; kit: Joiner; own: { skin: Surface; shape: BufferGeometry }[] }>()
  const pile = (rooms: readonly RoomId[]) => { const key = rooms.join(), has = piles.get(key); if (has) return has; const made = { rooms, kit: new Joiner(600 + piles.size * 7, true), own: [] }; piles.set(key, made); return made }
  WINGS.slides.forEach((s, k) => {
    const { kit, own } = pile(THROUGH[s.id] ?? [ROOM_OF[s.id] ?? 'drop'])
    for (const shape of chute(s, 131 + k * 19)) own.push({ skin: 'fibre', shape })
    trim(kit, s, parkDice(77 + k)); for (const p of WING_POLES) if (p.slide === k) cradle(kit, s, p)
  })
  for (const b of WINGS.banks) { const { own } = pile([b.room]), { wall, top } = bank(b.line, b.inward, b.low, 0.05, b.wide, b.mid); own.push({ skin: b.skin === 'bunker' || b.skin === 'brick' ? b.skin : 'pooltile', shape: wall }, { skin: b.skin ?? 'paving', shape: top }) }
  for (const { room, draw } of WINGS.drawings) { const { kit, own } = pile([room]); draw(kit, (skin, shape) => own.push({ skin, shape })) }
  return [...piles.values()].flatMap(({ rooms, kit, own }) => {
    const all = [...kit.build(), ...own], skins = [...new Set(all.map(o => o.skin))]
    return skins.map((skin): Part => {
      // Some have corners counted twice and some do not: they have to be the same before they can be put together
      const shapes = all.filter(o => o.skin === skin).map(o => o.shape); for (const g of shapes) for (const name of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(name)) g.deleteAttribute(name)
      const shape = shapes.length > 1 ? mergeGeometries(shapes) : shapes[0]; if (shapes.length > 1) shapes.forEach(g => g.dispose()); return { skin, shape, rooms }
    })
  })
}
