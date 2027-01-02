import type { Bay, V } from './sandKit'
import { INK } from './sandKit'

/**
 * THE WHITE ROOM. It is at the far side of the line in Bay 4. There is nothing in it, and it is very clean, and there is a drain in the middle of the floor.
 * Measured like everything else in there, from the middle of the bay. The walls are as far apart as it says on the inside.
 */
export const WHITE = {
  x: -2.6, z: -2.6, hx: 4, hz: 3.1, tall: 3.1, thick: 0.18,
  /** The way in, on the side towards the sofa: how far along from the middle of that wall it starts and stops */
  door: [1.7, 3.3] as const, head: 2.35,
  /** On the short wall by the door: one that fetches somebody, one that fetches somebody who can walk, and one that puts it all back how it was. How far along, from the middle. */
  levers: { body: 0.1, walker: 0.95, hose: 1.8 },
} as const
export type WhiteLever = keyof typeof WHITE.levers
const { x: X, z: Z, hx, hz, tall, thick: T, door: [D0, D1], head } = WHITE
/** Inside it, as opposed to anywhere near it. From the middle of the bay. */
export const inWhite = (x: number, y: number, z: number, more = 0) => Math.abs(x - X) < hx + more && Math.abs(z - Z) < hz + more && y > -0.5 && y < tall + more
/** What the light is like: even, and from nowhere. Anybody in there looks exactly how they look. */
export const WHITE_LIGHT = [1.32, 1.33, 1.3] as const
/** Where somebody lands when they are asked for */
export const DROP: V = [X + 0.6, 2.1, Z - 0.9]

/** What is holding it up, which is a good deal less clean than the inside of it */
export function whiteRoom(y: Bay) {
  const w = hx * 2 + T * 2, h = tall + T, mid = (a: number, b: number) => X + (a + b) / 2
  y.block([X, 0, Z - hz - T / 2], [w, h, T]).block([X - hx - T / 2, 0, Z], [T, h, hz * 2]).block([X + hx + T / 2, 0, Z], [T, h, hz * 2]).block([X, tall, Z], [w, T, hz * 2 + T * 2])
  y.block([mid(-hx - T, D0), 0, Z + hz + T / 2], [D0 + hx + T, h, T]).block([mid(D1, hx + T), 0, Z + hz + T / 2], [hx + T - D1, h, T]).block([mid(D0, D1), head, Z + hz + T / 2], [D1 - D0, h - head, T])
  y.cut(pen => {
    pen.stand(X, 0, Z); const ox = hx + T, oz = hz + T
    // Panels off something refrigerated, by the look of it, screwed to a frame
    pen.sheet('wall', [-ox, 0, -oz], [0, 0, oz * 2], [0, h, 0], '#b9bcae').sheet('wall', [ox, 0, oz], [0, 0, -oz * 2], [0, h, 0], '#b3b6a8').sheet('wall', [ox, 0, -oz], [-ox * 2, 0, 0], [0, h, 0], '#aeb1a3').sheet('over', [-ox, h, oz], [ox * 2, 0, 0], [0, 0, -oz * 2], '#77786a')
    pen.sheet('wall', [-ox, 0, oz], [D0 + ox, 0, 0], [0, h, 0], '#bcbfb1').sheet('wall', [D1, 0, oz], [ox - D1, 0, 0], [0, h, 0], '#bcbfb1').sheet('wall', [D0, head, oz], [D1 - D0, 0, 0], [0, h - head, 0], '#bcbfb1')
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pen.bevel('worn', [0.16, h + 0.14, 0.16], [sx * (ox + 0.02), (h + 0.14) / 2, sz * (oz + 0.02)], INK.dark, 0.03); for (const sz of [-1, 1]) pen.bevel('worn', [ox * 2, 0.14, 0.12], [0, h + 0.02, sz * (oz + 0.03)], INK.olive, 0.03); for (const sx of [-1, 1]) pen.bevel('worn', [0.12, 0.14, oz * 2], [sx * (ox + 0.03), h + 0.02, 0], INK.olive, 0.03)
    for (const x of [-2.1, -0.2]) pen.bevel('worn', [0.09, h, 0.08], [x, h / 2, oz + 0.03], INK.dark, 0.02); for (const z of [-1.1, 1]) for (const s of [-1, 1]) pen.bevel('worn', [0.08, h, 0.09], [s * (ox + 0.03), h / 2, z], INK.dark, 0.02)
    // The door it had. It is on the floor round the side.
    for (const x of [D0 - 0.05, D1 + 0.05]) pen.bevel('hazard', [0.12, head + 0.08, 0.3], [x, (head + 0.08) / 2, hz + T / 2], '#cdbd92', 0.02); pen.bevel('hazard', [D1 - D0 + 0.22, 0.12, 0.3], [(D0 + D1) / 2, head + 0.06, hz + T / 2], '#cdbd92', 0.02); pen.bevel('worn', [0.08, 2.3, 1.56], [ox + 0.36, 1.1, -1.5], '#a9ac9e', 0.03, [0, 0, 0.21]).pipe('worn', [[ox + 0.34, 1.3, -1.0], [ox + 0.46, 1.27, -1.0], [ox + 0.42, 1.0, -1.0], [ox + 0.3, 1.03, -1.0]], 0.022, INK.steel, 5, 0.03)
    // What keeps it fresh, what comes out of the drain, and a light somebody has wired up so that it is always on
    pen.loaf('worn', [1.5, 0.62, 1.1], [-2, h, -0.8], INK.slate, 0.08).turned('worn', [[0.4, 0], [0.4, 0.07], [0.3, 0.1], [0, 0.06]], [-2, h + 0.62, -0.8], INK.dark, 14).pipe('worn', [[-1.2, h + 0.3, -0.8], [0.7, h + 0.3, -0.8], [0.7, h + 0.02, -0.8]], 0.13, INK.steel, 8, 0.3).pipe('worn', [[1.4, h, 0.9], [1.4, h + 0.35, 0.9], [3, h + 0.35, 0.9], [3, h + 0.35, 2.6], [3, h + 0.35, oz + 0.14], [ox - 0.3, 0.1, oz + 0.14]], 0.05, INK.rust, 6, 0.2); pen.pipe('worn', [[-ox - 0.08, 0.12, 1.9], [-ox - 0.5, 0.12, 2.1], [-ox - 1.0, 0.05, 1.8]], 0.08, INK.rust, 7, 0.2)
    pen.pipe('worn', [[(D0 + D1) / 2, h - 0.1, oz], [(D0 + D1) / 2, h - 0.02, oz + 0.34], [(D0 + D1) / 2, h - 0.16, oz + 0.42]], 0.02, INK.black, 5, 0.1).turned('worn', [[0.16, 0], [0.05, 0.13]], [(D0 + D1) / 2, h - 0.3, oz + 0.42], INK.dark, 9).ball('glow', [0.06, 0.06, 0.06], [(D0 + D1) / 2, h - 0.3, oz + 0.42], '#fff4dc', 1)
  })
  y.lamp([mid(D0, D1), tall - 0.2, Z + hz + T + 0.5], [1.5, 1.42, 1.2], 4.6)
}
