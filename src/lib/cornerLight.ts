/**
 * The light on each corner, as it sits in a file. Four empty bytes go in front: a file with no zero near its start gets taken for writing by whatever
 * saves or sends it, and every number over 127 comes back ruined. That happened to two of these.
 */
export const EMPTY = 4
export const packLight = (light: Uint8Array) => { const out = new Uint8Array(light.length + EMPTY); out.set(light, EMPTY); return out }
/** Just the light, when there is the right amount of it. A copy somebody's browser kept from before has nothing in front. */
export const cornerLight = (file: Uint8Array, wanted: number) => file.length === wanted + EMPTY ? file.subarray(EMPTY) : file.length === wanted ? file : null
