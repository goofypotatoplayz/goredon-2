import { BufferAttribute, BufferGeometry, DoubleSide, MeshStandardMaterial, SkinnedMesh, Vector3, type BufferAttribute as Attribute, type Group } from 'three'
import { between, blade, flake, fresh, nail, places, plant, rag, spike, sword, tuft, type Bit, type Roll, type Spot } from './beastGrowths'
import { dice } from './cargoTextures'
import { finish } from './beastFinish'
import type { MonsterKind } from './monster'

/**
 * WHAT IS STUCK IN THE ONES IN THE HOLD. The same as happened to everything upstairs, only these have proper bones in them, so each thing hangs on by
 * whichever bones the skin under it does and goes wherever they go: an arm that comes off takes its own nails with it. One more thing to draw for each
 * of them, and made once. In metres, and with its arms held out, which is how they all stand before anybody wakes them up.
 */
interface Rule { many: number; room: number; may: (s: Spot) => boolean; make: (r: Roll, s: Spot, all: Spot[], i: number) => Bit; /** It hangs, rather than standing up */ hangs?: boolean }
const DOWN = new Vector3(0, -1, 0), flat = (s: Spot) => s.n.clone().setY(0.001).normalize(), body = (s: Spot, wide = 0.3) => Math.abs(s.at.x) < wide
const rags = (many: number, room: number, long: number, wide: number, a: string, b: string, may: Rule['may']): Rule => ({ many, room, may, hangs: true, make: (r, s) => rag(r, long * (0.5 + r() * 0.9), wide * (0.6 + r() * 0.8), a, b, DOWN, flat(s)) })
export const BURDENS: Record<MonsterKind, readonly Rule[]> = {
  // Nobody has serviced it. Somebody did try to stop it, with whatever there was.
  robot: [
    { many: 9, room: 0.14, may: s => s.at.y > 1.3 && s.n.z < 0.2 && body(s, 0.5), make: r => nail(r, 0.3 + r() * 0.42, 0.011, '#55453c', false) },
    { many: 30, room: 0.12, may: s => s.at.y > 0.3, make: r => flake(r, 0.07 + r() * 0.07, '#8c5a38', '#2e1a10') },
    { many: 16, room: 0.1, may: s => s.at.y > 1.15 && body(s, 0.55), hangs: true, make: (r, s, all, i) => between(r, s, all, i, 0.013, ['#7d1f16', '#1b1a19', '#8a6a22', '#2e4556'][i % 4], '#17110d', 0.3) },
    { many: 10, room: 0.13, may: s => s.at.y > 1.6 && s.n.y > 0.2, make: r => blade(r, 0.22 + r() * 0.24, 0.09, '#40352e', '#8d7460') }, rags(9, 0.1, 0.5, 0.1, '#5e5232', '#191510', s => s.at.y > 0.95 && s.at.y < 1.25 && body(s, 0.45)),
  ],
  // Its own ribs, and then some that were not
  creature: [
    { many: 20, room: 0.055, may: s => s.n.z < -0.35 && body(s, 0.2) && s.at.y > 1.05, make: r => spike(r, 0.16 + r() * 0.24, 0.018, '#7a4a3c', '#dcc8a4', 0.4) }, { many: 14, room: 0.07, may: s => s.n.y > 0.3 && s.at.y > 1.55 && Math.abs(s.at.x) > 0.1, make: r => spike(r, 0.1 + r() * 0.2, 0.016, '#7a3a34', '#dcc8a4', 0.5) },
    { many: 22, room: 0.1, may: s => Math.abs(s.at.x) > 0.3 && s.n.y > -0.2, make: r => spike(r, 0.05 + r() * 0.1, 0.011, '#7a3a34', '#dcc8a4', 0.5, 4) },
    rags(26, 0.05, 0.3, 0.06, '#a06a58', '#2b0809', s => s.at.y > 0.6 && s.at.y < 1.75 && body(s, 0.26)), { many: 10, room: 0.08, may: s => s.at.y > 1 && s.at.y < 1.5 && s.n.z > 0.1 && body(s, 0.25), hangs: true, make: (r, s, all, i) => between(r, s, all, i, 0.012, '#6a1a18', '#2b0809', 0.26) },
  ],
  // Pinned for a fitting. Whoever had the pins had not finished.
  mannequin: [
    { many: 70, room: 0.03, may: s => s.at.y > 0.5, make: r => nail(r, 0.06 + r() * 0.09, 0.0022, '#9a9c98') }, { many: 4, room: 0.16, may: s => s.at.y > 1.05 && s.at.y < 1.5 && body(s, 0.2) && s.n.z < 0.7, make: r => sword(r, 0.4 + r() * 0.14) },
    { many: 12, room: 0.035, may: s => s.at.y > 1.72 && s.n.y > -0.1 && s.n.z < 0.4, make: r => tuft(r, 7, 0.16 + r() * 0.16, 0.0028, '#2b211b', '#6a5646', 0.8) },
    rags(30, 0.04, 0.5, 0.075, '#8c8069', '#1d1713', s => s.at.y > 0.84 && s.at.y < 1.06 && body(s)), rags(12, 0.05, 0.22, 0.05, '#8c8069', '#1d1713', s => s.at.y > 1.28 && s.at.y < 1.46 && body(s, 0.22)),
  ],
  // None of it is its own, and it has started to come undone
  mimic: [
    { many: 46, room: 0.045, may: s => s.at.y > 0.7 && s.at.y < 1.95, make: r => tuft(r, 3, 0.06 + r() * 0.05, 0.0042, '#1a1210', '#4b3a30', 1) }, rags(30, 0.055, 0.28, 0.085, '#c09a82', '#4a1210', s => s.at.y > 0.55 && s.at.y < 1.8 && body(s, 0.34)),
    { many: 13, room: 0.05, may: s => s.n.z < -0.4 && body(s, 0.1) && s.at.y > 1.1, make: r => spike(r, 0.08 + r() * 0.13, 0.017, '#8a5a4a', '#e2d2b0', 0.3) }, { many: 9, room: 0.05, may: s => s.at.y > 2.12 && s.n.y > -0.1 && s.n.z < 0.3, make: r => tuft(r, 9, 0.2 + r() * 0.22, 0.003, '#15100e', '#3e3129', 0.9) },
    { many: 9, room: 0.1, may: s => s.at.y > 1.1 && s.at.y < 1.8 && s.n.z > 0 && body(s), hangs: true, make: (r, s, all, i) => between(r, s, all, i, 0.006, '#201512', '#5a4638', 0.1) },
  ],
}
/** Puts it all in, by the bones */
export function burden(kind: MonsterKind, scene: Group) {
  let found: SkinnedMesh | null = null; scene.traverse(node => { if (node instanceof SkinnedMesh) found ??= node }); const skin = found as SkinnedMesh | null; if (!skin?.parent || !skin.geometry.index) return null
  const r = dice(7103 + kind.length * 31 + kind.charCodeAt(0)), all = fresh(), bones: number[] = [], pull: number[] = [], on = skin.geometry.getAttribute('skinIndex') as Attribute, by = skin.geometry.getAttribute('skinWeight') as Attribute, way = new Vector3()
  for (const rule of BURDENS[kind]) {
    const spots = places([{ skin: 'plain', shape: skin.geometry }], null, r, rule.many, rule.room, rule.may)
    spots.forEach((s, i) => { const was = all.at.length / 3, bit = rule.make(r, s, spots, i); plant(all, bit, s.at, rule.hangs ? null : way.copy(s.n).add(new Vector3(r() - 0.5, r() - 0.35, r() - 0.5).multiplyScalar(0.55)).normalize().clone(), r() * 6.28); for (let k = was; k < all.at.length / 3; k++) for (let c = 0; c < 4; c++) { bones.push(on.getComponent(s.i, c)); pull.push(by.getComponent(s.i, c)) } })
  }
  const shape = new BufferGeometry(); for (const [name, data] of [['position', all.at], ['normal', all.n], ['color', all.c]] as const) shape.setAttribute(name, new BufferAttribute(Float32Array.from(data), 3))
  shape.setAttribute('skinIndex', new BufferAttribute(Uint16Array.from(bones), 4)); shape.setAttribute('skinWeight', new BufferAttribute(Float32Array.from(pull), 4)); shape.setIndex(new BufferAttribute(all.at.length / 3 > 65535 ? Uint32Array.from(all.i) : Uint16Array.from(all.i), 1))
  const stuck = new SkinnedMesh(shape, finish(new MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: kind === 'robot' ? 0.45 : 0.12, side: DoubleSide }), { wet: 0.5, rim: 0.7 })); stuck.name = `${kind}Burden`; stuck.frustumCulled = false; stuck.raycast = () => {}
  stuck.position.copy(skin.position); stuck.quaternion.copy(skin.quaternion); stuck.scale.copy(skin.scale); stuck.bind(skin.skeleton, skin.bindMatrix); skin.parent.add(stuck); return stuck
}
