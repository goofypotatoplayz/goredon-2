import { Bone, BufferAttribute, BufferGeometry, MathUtils, Matrix4, Quaternion, Skeleton, SkinnedMesh, Vector3, type Material, type Object3D } from 'three'

/**
 * Taking an arm off a model, and only the arm: every triangle of it that moves with the shoulder, in the same skin, with the same
 * bones in it, so that what is in somebody's hand is not something like the arm that was on it. It is that one. The rest of this is
 * how any arm bends: how far it goes round at the elbow, and how far it stretches when there is no more elbow left.
 */
const SIDES = ['L', 'R'] as const
/** What the four of them are called in every model in the hold, from the top down */
export const BONES = [0, 1, 2, 3].map(limb => { const s = SIDES[limb % 2]; return limb > 1 ? [`thigh${s}`, `shin${s}`, `foot${s}`, null] as const : [`upperArm${s}`, `foreArm${s}`, `hand${s}`, `fingers${s}`] as const })
/** Everything about one that has nothing to do with where it is, in the metres of whatever it came off, before anybody moved it */
export interface Limb {
  shape: BufferGeometry; skin: Material | Material[]
  /** Which of the four each of the model's bones is, for this: anything that is not one of them goes wherever the shoulder does */
  part: number[]
  /** Shoulder, elbow, wrist and knuckles */
  joint: [Vector3, Vector3, Vector3, Vector3]
  upper: number; fore: number
  /** From the wrist to the middle of the palm, or to under the foot */
  palm: Vector3
  /** How far round from the way it was made a hand is that points down -z with the back of it up, like a controller */
  square: Quaternion
  /** What its fingers close round */
  curl: Vector3
  /** Which way the elbow of it points */
  out: Vector3
  /** Where it was joined on, next to the shoulder, and how thick it is there */
  root: { at: Vector3; r: number; /** How far down from the shoulder that is */ down: number; /** What there is to see of the inside of it, from the shoulder, and where the bone in the middle of that is */ wound: BufferGeometry; bone: Vector3 }
  leg: boolean
}
const v = new Vector3(), w = new Vector3(), m = new Matrix4()
/** Which way is thinnest, out of a lot of points: whichever way a hand is flat */
function thinnest(points: readonly Vector3[], middle: Vector3, across: Vector3) {
  // Only ever square to the way the fingers go, so it is one angle and not two
  const a = v.set(0, 1, 0).cross(across).lengthSq() > 0.05 ? v.clone().normalize() : new Vector3(1, 0, 0).cross(across).normalize(), b = across.clone().cross(a).normalize(), best = new Vector3(); let least = Infinity
  for (let i = 0; i < 90; i++) { const t = i / 90 * Math.PI, way = w.copy(a).multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)); let sum = 0; for (const p of points) sum += ((p.x - middle.x) * way.x + (p.y - middle.y) * way.y + (p.z - middle.z) * way.z) ** 2; if (sum < least) { least = sum; best.copy(way) } }
  return best
}
const known = new WeakMap<BufferGeometry, (Limb | null)[]>()
export function limbOf(model: Object3D, limb: number): Limb | null {
  let body: SkinnedMesh | null = null; model.traverse(node => { if (node instanceof SkinnedMesh) body ??= node }); const mesh = body as SkinnedMesh | null; if (!mesh) return null
  let all = known.get(mesh.geometry); if (!all) known.set(mesh.geometry, all = []); return all[limb] ??= cut(mesh, limb)
}
function cut(mesh: SkinnedMesh, limb: number): Limb | null {
  const { bones, boneInverses } = mesh.skeleton, names = BONES[limb], leg = limb > 1, side = limb % 2 ? -1 : 1, find = names.map(name => bones.findIndex(b => b.name === name)); if (find.slice(0, 3).some(i => i < 0)) return null
  const joint = find.map(i => i < 0 ? new Vector3() : new Vector3().setFromMatrixPosition(m.copy(boneInverses[i]).invert())) as Limb['joint'], part = bones.map((_, i) => Math.max(0, find.indexOf(i)))
  const from = mesh.geometry, at = from.getAttribute('position'), who = from.getAttribute('skinIndex'), much = from.getAttribute('skinWeight'), index = from.getIndex(), n = at.count, mine = new Float32Array(n), handy = new Float32Array(n)
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const p = find.indexOf(who.getComponent(i, k)), much1 = much.getComponent(i, k); if (p >= 0) mine[i] += much1; if (p > 1) handy[i] += much1 }
  const keep: number[] = [], kept = new Uint8Array(n), left = new Uint8Array(n), count = index ? index.count : n
  for (let i = 0; i < count; i += 3) { const [a, b, c] = [0, 1, 2].map(k => index ? index.getX(i + k) : i + k); if (mine[a] + mine[b] + mine[c] > 1.35) { keep.push(a, b, c); kept[a] = kept[b] = kept[c] = 1 } else left[a] = left[b] = left[c] = 1 }
  if (!keep.length) return null
  const shape = new BufferGeometry(); for (const name of Object.keys(from.attributes)) shape.setAttribute(name, from.getAttribute(name)); shape.setIndex(new BufferAttribute(n > 65535 ? new Uint32Array(keep) : new Uint16Array(keep), 1))
  const upper = joint[0].distanceTo(joint[1]), fore = joint[1].distanceTo(joint[2]), hand: Vector3[] = [], ring: Vector3[] = []
  for (let i = 0; i < n; i++) { if (handy[i] > 0.6) hand.push(new Vector3().fromBufferAttribute(at, i)); if (kept[i] && left[i]) ring.push(new Vector3().fromBufferAttribute(at, i)) }
  const mean = (all: readonly Vector3[], or: Vector3) => all.length ? all.reduce((sum, p) => sum.add(p), new Vector3()).divideScalar(all.length) : or.clone(), middle = mean(hand, joint[2]), down = joint[1].clone().sub(joint[0]).normalize()
  const ahead = leg ? new Vector3(0, 0, 1) : find[3] < 0 ? middle.clone().sub(joint[2]).normalize() : (() => { const far = hand.filter(p => p.distanceTo(joint[2]) > hand.reduce((s, q) => Math.max(s, q.distanceTo(joint[2])), 0) * 0.6); return mean(far, middle).sub(joint[2]).normalize() })()
  const back = leg ? new Vector3(0, 1, 0) : thinnest(hand, middle, ahead); if (!leg && back.x * side + back.y * 0.8 < 0) back.negate()
  // A palm is where the fingers start, and a foot is under the ankle
  const palm = leg ? new Vector3(0, hand.reduce((low, p) => Math.min(low, p.y), Infinity) - joint[2].y, ahead.z * 0.05) : ahead.clone().multiplyScalar(Math.max(0.05, (find[3] < 0 ? middle : joint[3]).clone().sub(joint[2]).dot(ahead)) + 0.015)
  const over = new Vector3().crossVectors(back, ahead).normalize(), square = new Quaternion().setFromRotationMatrix(m.makeBasis(new Vector3().crossVectors(ahead, back).normalize(), back.clone(), ahead.clone().negate())).invert(), middling = mean(ring, joint[0])
  const r = ring.length ? Math.sqrt(ring.reduce((s, p) => s + v.copy(p).sub(middling).addScaledVector(down, -w.copy(p).sub(middling).dot(down)).lengthSq(), 0) / ring.length) : 0.08
  return { shape, skin: mesh.material, part, joint, upper, fore, palm, square, curl: over, out: new Vector3(0, 0, leg ? 1 : -1), root: { at: middling.sub(joint[0]), r: MathUtils.clamp(r, 0.04, 0.16), down: Math.max(0, middling.dot(down)), ...torn(at, index, kept, count, mine, joint[0], down) }, leg }
}

/** The hole where it came off, filled in. It follows the edge it tore along, wherever that went, so there is no seeing down the inside of it. */
function torn(at: { getX(i: number): number; getY(i: number): number; getZ(i: number): number }, index: { getX(i: number): number } | null, kept: Uint8Array, count: number, mine: Float32Array, from: Vector3, down: Vector3) {
  // The skin has seams in it, with the same place in it twice, so it is where a corner is that counts and not which one it is
  const ids = new Map<string, number>(), spots: Vector3[] = [], spot = (i: number) => { const key = [at.getX(i), at.getY(i), at.getZ(i)].map(n => Math.round(n * 2e4)).join(); let id = ids.get(key); if (id === undefined) { id = spots.length; ids.set(key, id); spots.push(new Vector3(at.getX(i), at.getY(i), at.getZ(i)).sub(from)) } return id }
  const edges = new Map<string, { a: number; b: number; ours: number; theirs: number }>()
  for (let i = 0; i < count; i += 3) {
    const three = [0, 1, 2].map(k => index ? index.getX(i + k) : i + k); if (!three.some(k => kept[k])) continue
    const ours = three.reduce((sum, k) => sum + mine[k], 0) > 1.35, corners = three.map(spot)
    for (let k = 0; k < 3; k++) { const a = corners[k], b = corners[(k + 1) % 3], key = a < b ? `${a},${b}` : `${b},${a}`, e = edges.get(key) ?? { a, b, ours: 0, theirs: 0 }; edges.set(key, e); if (ours) { e.ours++; e.a = a; e.b = b } else e.theirs++ }
  }
  const rim = [...edges.values()].filter(e => e.ours && e.theirs), round = new Map<number, number>(), at3: number[] = [], faces: number[] = [], middle = new Vector3(); for (const e of rim) middle.addScaledVector(spots[e.a], 0.5 / rim.length).addScaledVector(spots[e.b], 0.5 / rim.length)
  const wide = rim.reduce((sum, e) => sum + spots[e.a].distanceTo(middle), 0) / (rim.length || 1), bone = middle.clone().addScaledVector(down, -wide * 0.12), put = (p: Vector3) => at3.push(p.x, p.y, p.z) / 3 - 1, centre = put(bone)
  // Three deep: the edge, a lumpy ring inside that, and the middle
  const corner = (id: number) => { let n = round.get(id); if (n === undefined) { const p = spots[id], lump = Math.sin(p.x * 210 + p.z * 170) * Math.sin(p.y * 190 + 1.3); n = put(p); put(p.clone().lerp(middle, 0.42).addScaledVector(down, wide * (0.1 * lump - 0.02))); put(p.clone().lerp(middle, 0.78).addScaledVector(down, -wide * (0.12 + 0.08 * lump))); round.set(id, n) } return n }
  for (const e of rim) { const a = corner(e.b), b = corner(e.a); for (const k of [0, 1]) faces.push(a + k, b + k, a + k + 1, b + k, b + k + 1, a + k + 1); faces.push(a + 2, b + 2, centre) }
  const wound = new BufferGeometry(); wound.setAttribute('position', new BufferAttribute(new Float32Array(at3), 3)); wound.setIndex(faces); wound.computeVertexNormals(); return { wound, bone }
}

/** Where the middle of one goes, between a shoulder and a wrist. Says how many times as long as it was made it has had to get. */
const along = new Vector3(), away = new Vector3()
export function bend(seat: Vector3, wrist: Vector3, upper: number, fore: number, out: Vector3, elbow: Vector3, /** Longer than it needs to be, for one that is coming off */ least = 1) {
  along.copy(wrist).sub(seat); const far = Math.max(along.length(), 1e-4); along.divideScalar(far)
  const long = Math.max(least, far / ((upper + fore) * 0.992)), a = upper * long, b = fore * long
  away.copy(out).addScaledVector(along, -out.dot(along)); if (away.lengthSq() < 1e-6) away.set(0, -1, 0).addScaledVector(along, along.y); if (away.lengthSq() < 1e-6) away.set(1, 0, 0).addScaledVector(along, -along.x); away.normalize()
  // Nearer than it can fold: it folds as far as it goes, and what is left over is squashed
  const cos = MathUtils.clamp((a * a + far * far - b * b) / (2 * a * far), -1, 1); elbow.copy(seat).addScaledVector(along, a * cos).addScaledVector(away, a * Math.sqrt(1 - cos * cos)); return long
}

/** One of them, posed: where everything is, and which way each piece of it is turned */
export class Pose {
  readonly at = [new Vector3(), new Vector3(), new Vector3()] as const
  readonly turn = [new Quaternion(), new Quaternion(), new Quaternion()] as const
  /** Next to how big it was */
  size = 1
  /** How far shut its hand is, 0 to 1 */
  grip = 0.15
}
const p0 = new Vector3(), p1 = new Vector3(), t0 = new Vector3(), n0 = new Vector3(), base = new Matrix4(), q = new Quaternion(), s = new Vector3(), elbow = new Vector3(), twist = new Quaternion()
/** Which way round something is that runs down `way` with its elbow out towards `out` */
function framed(way: Vector3, out: Vector3, to: Quaternion) { t0.copy(out).addScaledVector(way, -out.dot(way)); if (t0.lengthSq() < 1e-6) t0.set(way.y, -way.x, 0); if (t0.lengthSq() < 1e-6) t0.set(1, 0, 0); t0.normalize(); n0.crossVectors(way, t0); return to.setFromRotationMatrix(base.makeBasis(way, t0, n0)) }
/** How far round a line one turn is from another, and half of it is what a forearm does about a hand */
function rolled(from: Quaternion, to: Quaternion, about: Vector3, much: number) { q.copy(to).multiply(twist.copy(from).invert()); const along = q.x * about.x + q.y * about.y + q.z * about.z, a = 2 * Math.atan2(along, q.w), near = a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; return twist.setFromAxisAngle(about, near * much) }
/** Shoulder here, palm there, held like that, elbow out that way */
export function reach(limb: Limb, seat: Vector3, palm: Vector3, held: Quaternion, out: Vector3, pose: Pose, least = 1) {
  const k = pose.size, [a, e, h] = pose.at; a.copy(seat); pose.turn[2].copy(held).multiply(limb.square); h.copy(limb.palm).multiplyScalar(k).applyQuaternion(pose.turn[2]).negate().add(palm)
  bend(a, h, limb.upper * k, limb.fore * k, out, elbow, least); e.copy(elbow); p1.copy(h).sub(a).normalize(); s.copy(e).sub(a).addScaledVector(p1, -v.copy(e).sub(a).dot(p1)); if (s.lengthSq() < 1e-5) s.copy(out)
  const bow = away.copy(s)
  for (const i of [0, 1] as const) {
    // How it was made, taken off how it is going to be
    framed(p0.copy(limb.joint[i + 1]).sub(limb.joint[i]).normalize(), limb.out, q); const was = made[i].copy(q).invert(); framed(p0.copy(pose.at[i + 1]).sub(pose.at[i]).normalize(), bow, q); pose.turn[i].copy(q).multiply(was)
  }
  p0.copy(h).sub(e).normalize(); pose.turn[1].premultiply(rolled(pose.turn[1], pose.turn[2], p0, 0.5)); return pose
}
const made = [new Quaternion(), new Quaternion()]
/** And one that is still on something, being pulled about: it starts from how it was, and goes no further round than it has to */
export function haul(limb: Limb, was: Pose, seat: Vector3, wrist: Vector3, least: number, out: Pose) {
  const k = out.size = was.size, [a, e, h] = out.at; a.copy(seat); h.copy(wrist); s.copy(was.at[1]).sub(was.at[0]).addScaledVector(p1.copy(was.at[2]).sub(was.at[0]).normalize(), -v.copy(was.at[1]).sub(was.at[0]).dot(p1)); if (s.lengthSq() < 1e-5) s.set(0, -1, 0)
  bend(a, h, limb.upper * k, limb.fore * k, s.clone(), elbow, least); e.copy(elbow)
  for (const i of [0, 1] as const) out.turn[i].setFromUnitVectors(p0.copy(was.at[i + 1]).sub(was.at[i]).normalize(), p1.copy(out.at[i + 1]).sub(out.at[i]).normalize()).multiply(was.turn[i])
  out.turn[2].copy(was.turn[2]).premultiply(twist.setFromUnitVectors(p0.copy(was.at[2]).sub(was.at[1]).normalize(), p1.copy(h).sub(e).normalize())); return out
}

/** Its own bones, which belong to nobody else, and go wherever a pose says */
export function bonesFor(limb: Limb) {
  const bones = limb.part.map(() => { const b = new Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b })
  return new Skeleton(bones, limb.part.map(p => new Matrix4().makeTranslation(-limb.joint[p].x, -limb.joint[p].y, -limb.joint[p].z)))
}
const four = [new Matrix4(), new Matrix4(), new Matrix4(), new Matrix4()], grown = new Matrix4(), curl = new Quaternion()
export function setBones(limb: Limb, bones: readonly Bone[], pose: Pose) {
  for (const i of [0, 1] as const) {
    // Longer one way, and a bit thinner the other two for it
    const d = p0.copy(limb.joint[i + 1]).sub(limb.joint[i]), long = pose.at[i + 1].distanceTo(pose.at[i]) / (d.length() || 1), k = pose.size, thin = k * MathUtils.clamp(Math.pow(Math.max(long / k, 0.2), -0.32), 0.68, 1.12), x = long - thin; d.normalize()
    grown.set(thin + x * d.x * d.x, x * d.x * d.y, x * d.x * d.z, 0, x * d.y * d.x, thin + x * d.y * d.y, x * d.y * d.z, 0, x * d.z * d.x, x * d.z * d.y, thin + x * d.z * d.z, 0, 0, 0, 0, 1)
    four[i].makeRotationFromQuaternion(pose.turn[i]).multiply(grown).setPosition(pose.at[i])
  }
  s.setScalar(pose.size); four[2].compose(pose.at[2], pose.turn[2], s)
  curl.setFromAxisAngle(limb.curl, pose.grip * 1.1); four[3].copy(four[2]).multiply(m.makeRotationFromQuaternion(curl).setPosition(v.copy(limb.joint[3]).sub(limb.joint[2])))
  bones.forEach((b, i) => { b.matrixWorld.copy(four[limb.part[i]]) })
}
