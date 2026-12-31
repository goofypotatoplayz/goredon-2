/**
 * SMALL MERCY, FROM ABOVE. Where everything stands, how tall it is and what colour somebody painted it, for the two people who
 * need to know without going: whoever drew the map on the stand, and whoever made the model behind it.
 */
export interface Plot { x: readonly [number, number]; z: readonly [number, number]; high: number; tint: string; /** What the map calls it. Some of them it does not bother with. */ words?: string; /** Runs along x, along z, or is flat with a front that says otherwise */ roof: 'x' | 'z' | 'front' }
const plot = (x0: number, x1: number, z0: number, z1: number, high: number, tint: string, roof: Plot['roof'], words?: string): Plot => ({ x: [x0, x1], z: [z0, z1], high, tint, roof, words })
export const PLOTS: readonly Plot[] = [
  plot(-72, -58, -21.4, -10.6, 4.4, '#d8b48c', 'front', 'JAIL'), plot(-54, -34, -27, -10.6, 9.4, '#b0523c', 'front', 'DRY THROAT'), plot(-30, -18, -23, -10.6, 7.6, '#6f8a86', 'z', 'STORE'), plot(-15.5, -5, -23, -10.6, 7.2, '#d2c5ac', 'front', 'BANK'),
  plot(8, 24, -25, -10.6, 12.6, '#d0b27a', 'front', 'LONG REST'), plot(28, 37, -21, -10.6, 6, '#6a6660', 'z', 'COFFINS'), plot(42, 59, -32, -12, 8.6, '#a8543c', 'z', 'LIVERY'),
  plot(-70, -56, 10.6, 21.4, 5.4, '#cfc8b4', 'front', 'NEWS'), plot(-50, -26, 10.6, 30.6, 10.4, '#3f7a74', 'front', 'LUCKY STIFF'), plot(-22, -12, 10.6, 23, 6, '#d8d2c2', 'front', 'SHAVES'), plot(-8.4, 3.6, 12, 23, 5, '#7d6a54', 'x', 'FORGE'), plot(13, 23, 10.6, 21.6, 5.8, '#c0904c', 'front', 'TEETH'), plot(28, 46, 12, 29.8, 4.2, '#e0b080', 'front', 'CANTINA'),
  plot(-12, 14, 42, 51.6, 7, '#c8a05a', 'x', 'STATION'), plot(-101, -83, -5.6, 5.6, 8.8, '#dcd6c8', 'x', 'CHURCH'), plot(-68, -58, -48, -40, 4.6, '#8f7353', 'x', 'NOBODY HOME'),
]
/** The two forts: how far each goes, and where on it the bridge is, going which way */
export const FORTS = [{ x: [-30, 26], z: [-97, -58], tint: '#8a6a48', words: 'FORT REGRET', bridge: [-2, -54.6] }, { x: [83, 119], z: [-32, 20], tint: '#d8a878', words: 'FORT PARTING', bridge: [78, -6] }] as const
/** What goes past the station: how far along each one starts and stops, and its colour */
export const TRAIN = [[13.6, 22.2, '#2f3030'], [7.6, 12.8, '#3a3a36'], [-5.8, 6.2, '#8a3a2a'], [-18.6, -6.6, '#4f6a4a']] as const
