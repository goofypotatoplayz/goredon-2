import { MathUtils, Matrix4, Quaternion, Vector3, type Object3D } from 'three'
import type { Ground } from './ground'

/**
 * One of the cargo hold's with nothing left running it. Fifteen joints, tied together at the lengths they were at when it went, and
 * every bone in the model hung off those. Whoever is looking works it out for themselves, so no two people see quite the same heap.
 */
const [HIPS, CHEST, HEAD, SL, EL, HL, SR, ER, HR, TL, KL, FL, TR, KR, FR] = Array.from({ length: 15 }, (_, i) => i)
const NAMES = ['hips', 'chest', 'head', 'upperArmL', 'foreArmL', 'handL', 'upperArmR', 'foreArmR', 'handR', 'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR'] as const
/** How far off the floor each is kept, and how hard it is to move */
const ROUND = [0.17, 0.2, 0.17, 0.13, 0.07, 0.06, 0.13, 0.07, 0.06, 0.14, 0.09, 0.07, 0.14, 0.09, 0.07], HEAVY = [3, 3, 1.4, 2, 0.9, 0.6, 2, 0.9, 0.6, 2, 1.2, 0.8, 2, 1.2, 0.8]
/** Which two hold which together: a box for the middle of it, and everything else by one end */
const TIED: readonly (readonly [number, number])[] = [[HIPS, CHEST], [CHEST, SL], [CHEST, SR], [SL, SR], [HIPS, TL], [HIPS, TR], [TL, TR], [HIPS, SL], [HIPS, SR], [CHEST, TL], [CHEST, TR], [SL, TR], [SR, TL], [SL, TL], [SR, TR], [CHEST, HEAD], [SL, EL], [EL, HL], [SR, ER], [ER, HR], [TL, KL], [KL, FL], [TR, KR], [KR, FR]]
/** And how near some of them can get, as a share of how far apart they are with it standing up straight */
const APART: readonly (readonly [number, number, number])[] = [[HEAD, SL, 0.72], [HEAD, SR, 0.72], [HEAD, HIPS, 0.72], [SL, HL, 0.34], [SR, HR, 0.34], [TL, FL, 0.42], [TR, FR, 0.42], [HL, HR, 0.12], [KL, KR, 0.14], [FL, FR, 0.14], [EL, HIPS, 0.4], [ER, HIPS, 0.4], [KL, CHEST, 0.5], [KR, CHEST, 0.5]]
/** Every bone that goes along a limb, the joint at the far end of it, and the bone it is hung off */
const LINKS: readonly (readonly [bone: string, from: number, to: number, parent: string])[] = [['upperArmL', SL, EL, 'chest'], ['foreArmL', EL, HL, 'upperArmL'], ['upperArmR', SR, ER, 'chest'], ['foreArmR', ER, HR, 'upperArmR'], ['thighL', TL, KL, 'hips'], ['shinL', KL, FL, 'thighL'], ['thighR', TR, KR, 'hips'], ['shinR', KR, FR, 'thighR']]
const v = new Vector3(), w = new Vector3(), x = new Vector3(), y = new Vector3(), z = new Vector3(), m = new Matrix4(), q = new Quaternion(), p = new Quaternion(), swing = new Quaternion()
/** Which way round something with two sides and an up is */
function frame(left: Vector3, right: Vector3, low: Vector3, high: Vector3, out: Quaternion) {
  x.copy(left).sub(right); y.copy(high).sub(low); if (x.lengthSq() < 1e-8 || y.lengthSq() < 1e-8) return out
  x.normalize(); z.crossVectors(x, y); if (z.lengthSq() < 1e-8) return out; z.normalize(); y.crossVectors(z, x); return out.setFromRotationMatrix(m.makeBasis(x, y, z))
}
export class BoneRagdoll {
  readonly at = NAMES.map(() => new Vector3()); private readonly was = NAMES.map(() => new Vector3())
  private readonly ties: { a: number; b: number; long: number; least: boolean }[] = []
  private readonly bone: Record<string, Object3D> = {}
  /** How each bone was turned when it went, in the world, and how it was before anybody touched it */
  private readonly first = new Map<string, Quaternion>(); private readonly rest = new Map<Object3D, { turn: Quaternion; at: Vector3 }>()
  private readonly now = new Map<string, Quaternion>(); private readonly waist0 = new Quaternion(); private readonly chest0 = new Quaternion(); private readonly dirs: Vector3[]
  /** How hard it last hit something, once, and whether it has finished */
  thud = 0; still = false; private quiet = 0; private owed = 0
  constructor(model: Object3D, /** Metres a second, all of it */ going: Vector3, /** Where it was hit, which goes hardest */ from: Vector3 | null = null, private readonly random: () => number = Math.random) {
    model.updateWorldMatrix(true, true); model.traverse(n => { this.bone[n.name] ??= n })
    NAMES.forEach((name, i) => this.bone[name].getWorldPosition(this.at[i]))
    // The top of its head, or it would have nothing to land on it with
    this.bone.head.getWorldQuaternion(q); this.at[HEAD].add(v.set(0, 0.2, 0).applyQuaternion(q))
    for (const name of ['hips', 'spine', 'chest', 'head', ...LINKS.map(l => l[0])]) { const b = this.bone[name]; if (!b) continue; this.first.set(name, b.getWorldQuaternion(new Quaternion())); this.rest.set(b, { turn: b.quaternion.clone(), at: b.position.clone() }) }
    for (const name of ['footL', 'footR', 'handL', 'handR']) { const b = this.bone[name]; if (b) this.rest.set(b, { turn: b.quaternion.clone(), at: b.position.clone() }) }
    frame(this.at[TL], this.at[TR], this.at[HIPS], this.at[CHEST], this.waist0); frame(this.at[SL], this.at[SR], this.at[HIPS], this.at[CHEST], this.chest0)
    this.dirs = [...LINKS.map(([, a, b]) => this.at[b].clone().sub(this.at[a]).normalize()), this.at[HEAD].clone().sub(this.at[CHEST]).normalize()]
    for (const [a, b] of TIED) this.ties.push({ a, b, long: Math.max(0.02, this.at[a].distanceTo(this.at[b])), least: false })
    // Standing up straight is longer than however it was standing, for anything with a joint in the middle of it
    const long = (a: number, b: number) => { const via = ({ [HL]: EL, [HR]: ER, [FL]: KL, [FR]: KR } as Record<number, number>)[b]; return via === undefined || a > b ? this.at[a].distanceTo(this.at[b]) : this.at[a].distanceTo(this.at[via]) + this.at[via].distanceTo(this.at[b]) }
    for (const [a, b, k] of APART) this.ties.push({ a, b, long: long(a, b) * k, least: true })
    this.at.forEach((p, i) => { const k = from ? MathUtils.clamp(1.5 - p.distanceTo(from) * 0.7, 0.25, 1.5) : 1; this.was[i].copy(p).addScaledVector(going, -k / 60).add(v.set(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(0.012)) })
  }
  /** Pushed about, by something going past, or through it */
  shove(going: Vector3) { for (const p of this.was) p.addScaledVector(going, -1 / 60); this.still = false; this.quiet = 0 }
  step(delta: number, ground: Ground) {
    if (this.still) return
    this.owed = Math.min(0.09, this.owed + delta); let moved = 0
    while (this.owed >= 1 / 60) {
      this.owed -= 1 / 60; moved = 0
      this.at.forEach((p, i) => { const was = this.was[i]; v.copy(p).sub(was).multiplyScalar(0.991); const fast = v.length(); if (fast > 0.5) v.multiplyScalar(0.5 / fast); was.copy(p); p.add(v); p.y -= 9.81 / 3600; moved = Math.max(moved, fast) })
      for (let pass = 0; pass < 9; pass++) for (const { a, b, long, least } of this.ties) {
        v.copy(this.at[b]).sub(this.at[a]); const far = v.length() || 1e-5; if (least && far > long) continue
        const share = HEAVY[b] / (HEAVY[a] + HEAVY[b]); v.multiplyScalar((far - long) / far); this.at[a].addScaledVector(v, share); this.at[b].addScaledVector(v, share - 1)
      }
      this.at.forEach((p, i) => {
        const was = this.was[i], low = ground.floor(w.copy(p).setY(Math.max(p.y, was.y) + 0.12)) + ROUND[i]
        if (p.y < low) { const fell = was.y - p.y; if (fell > 0.035) this.thud = Math.max(this.thud, fell * 60); p.y = low; was.y = low + Math.min(0, -fell) * 0.1; was.x += (p.x - was.x) * 0.3; was.z += (p.z - was.z) * 0.3 }
        else { const wall = ground.contact(p); if (wall && wall.y < 0.5) { const into = v.copy(p).sub(was).dot(wall); if (into < 0) p.addScaledVector(wall, -into * 1.15) } }
      })
    }
    this.quiet = moved < 0.006 ? this.quiet + delta : 0; if (this.quiet > 0.7) { this.still = true; this.at.forEach((p, i) => this.was[i].copy(p)) }
  }
  /** Turns a bone so that it is that way round in the world, whatever it is hung off */
  private set(name: string, world: Quaternion) { const b = this.bone[name]; if (!b) return; this.now.set(name, (this.now.get(name) ?? new Quaternion()).copy(world)); b.parent!.getWorldQuaternion(p).invert(); b.quaternion.copy(p.multiply(world)); b.updateWorldMatrix(false, false) }
  /** Puts the model wherever all that has got to, and however far into the floor it has gone since */
  pose(sunk = 0) {
    const { at, bone, first } = this, waist = frame(at[TL], at[TR], at[HIPS], at[CHEST], new Quaternion()).multiply(q.copy(this.waist0).invert()), chest = frame(at[SL], at[SR], at[HIPS], at[CHEST], new Quaternion()).multiply(q.copy(this.chest0).invert())
    bone.hips.parent!.updateWorldMatrix(true, false); bone.hips.position.copy(bone.hips.parent!.worldToLocal(v.copy(at[HIPS]).setY(at[HIPS].y - sunk)))
    this.set('hips', q.copy(waist).multiply(first.get('hips')!)); if (first.has('spine')) this.set('spine', q.copy(waist).slerp(chest, 0.5).multiply(first.get('spine')!)); this.set('chest', q.copy(chest).multiply(first.get('chest')!))
    const lie = (name: string, a: number, b: number, dir: Vector3, by: Quaternion) => { v.copy(dir).applyQuaternion(by); w.copy(at[b]).sub(at[a]).normalize(); swing.setFromUnitVectors(v, w); this.set(name, q.copy(swing).multiply(by).multiply(first.get(name)!)) }
    // Each goes round with whatever it is hung off, and then only as far again as it has to
    const turned = (name: string, out: Quaternion) => out.copy(this.now.get(name)!).multiply(p.copy(first.get(name)!).invert())
    lie('head', CHEST, HEAD, this.dirs[LINKS.length], chest); LINKS.forEach(([name, a, b, parent], i) => lie(name, a, b, this.dirs[i], turned(parent, new Quaternion())))
  }
  /** Back on its feet, with everything where it was before */
  restore() { for (const [b, { turn, at }] of this.rest) { b.quaternion.copy(turn); b.position.copy(at) } }
}
