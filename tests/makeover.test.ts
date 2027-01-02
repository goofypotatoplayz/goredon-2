import { describe, expect, test } from 'bun:test'
import { Bone, BoxGeometry, BufferAttribute, type BufferGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Skeleton, SkinnedMesh, Uint16BufferAttribute, Vector3 } from 'three'
import { bake, loose as movable } from '../src/lib/bake'
import { blood } from '../src/lib/blood'
import { ceilingAt } from '../src/lib/cargoLayout'
import { deckLoft, hangings, holdLoft } from '../src/lib/hangings'
import { burden } from '../src/lib/holdGrowths'
import type { MonsterKind } from '../src/lib/monster'
import { readPlay } from '../src/lib/playNews'
import { ruin, RUINS } from '../src/lib/ruin'
import { hallLoft, roofAt } from '../src/lib/sandHall'
import { sandboxLight, SANDBOX, SANDBOX_SPAWNS, sandboxSolids } from '../src/lib/sandbox'
import { DROP, inWhite, WHITE } from '../src/lib/whiteRoom'
import { Color } from 'three'

const sound = (g: BufferGeometry) => { const at = g.getAttribute('position'), n = at.count; for (const a of Object.values(g.attributes) as BufferAttribute[]) { expect(a.count).toBe(n); for (let i = 0; i < a.array.length; i++) if (!Number.isFinite(a.array[i])) throw new Error('not a number') } const ix = g.index!; for (let i = 0; i < ix.count; i++) if (ix.getX(i) >= n) throw new Error('past the end'); return ix.count / 3 }

describe('what has come down', () => {
  const places = { cargo: [holdLoft(), 90_000], ship: [deckLoft(), 30_000], sandbox: [hallLoft(), 30_000] } as const
  for (const [name, [loft, most]] of Object.entries(places)) test(`${name}: all there, and not too much of it`, () => { const all = hangings(loft); expect(all.length).toBeGreaterThan(1); expect(all.reduce((n, g) => n + sound(g), 0)).toBeLessThan(most) })
  test('none of it hangs in anybody\'s face', () => {
    for (const loft of [holdLoft(), deckLoft(), hallLoft()]) { const all = hangings({ ...loft, walls: [] }), v = new Vector3(); for (const g of all) { const at = g.getAttribute('position'); for (let i = 0; i < at.count; i++) expect(v.fromBufferAttribute(at as BufferAttribute, i).y > loft.clear - 0.3).toBe(true) } }
  })
  test('it hangs off something', () => { for (const p of holdLoft().over) expect(ceilingAt(p.x, p.z)).toBeCloseTo(p.y + 0.02, 3); for (const p of hallLoft().over) expect(p.y).toBeLessThan(roofAt(p.x)) })
  test('the same for everybody', () => { const a = hangings(holdLoft()), b = hangings(holdLoft()); expect(a.length).toBe(b.length); expect(a[0].getAttribute('position').array).toEqual(b[0].getAttribute('position').array) })
})

describe('age', () => {
  const made = (m: MeshBasicMaterial | MeshStandardMaterial, fragment: string) => { const shader = { uniforms: {} as Record<string, unknown>, vertexShader: '#include <common>\nvoid main() {\n#include <project_vertex>\n}', fragmentShader: fragment }; m.onBeforeCompile(shader as never, null as never); return shader }
  const WHOLE = '#include <common>\nvoid main() {\n#include <alphamap_fragment>\n#include <metalnessmap_fragment>\n}'
  test('goes on once, over what was there already', () => {
    for (const how of Object.values(RUINS)) { const m = new MeshStandardMaterial(); let before = 0; m.onBeforeCompile = () => { before++ }; ruin(ruin(m, how), how); const s = made(m, WHOLE); expect(before).toBe(1); expect(s.fragmentShader.split('vec3 ruinOf(').length).toBe(2); expect(s.fragmentShader).toContain('ruinWet * 0.8'); expect(s.uniforms.uCloud).toBeTruthy(); expect(s.fragmentShader).not.toMatch(/undefined|NaN/) }
  })
  test('two places never share one by mistake', () => { expect(new Set(Object.values(RUINS).map(how => ruin(new MeshBasicMaterial(), how).customProgramCacheKey())).size).toBe(Object.keys(RUINS).length) })
})

describe('what is stuck in the ones in the hold', () => {
  const dummy = () => { const g = new BoxGeometry(1.2, 2.3, 0.4, 12, 24, 4).translate(0, 1.15, 0), n = g.getAttribute('position').count, bone = new Bone(), arm = new Bone(); bone.add(arm); g.setAttribute('skinIndex', new Uint16BufferAttribute(Array.from({ length: n }, (_, i) => [g.getAttribute('position').getX(i) > 0.3 ? 1 : 0, 0, 0, 0]).flat(), 4)); g.setAttribute('skinWeight', new BufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : 1), 4)); const m = new SkinnedMesh(g, new MeshStandardMaterial()); m.add(bone); m.bind(new Skeleton([bone, arm])); const scene = new Group(); scene.add(m); return { scene, m } }
  for (const kind of ['robot', 'creature', 'mannequin', 'mimic'] as MonsterKind[]) test(`${kind}: hangs on by the same bones, and the body is still the first thing in there`, () => {
    const { scene, m } = dummy(), stuck = burden(kind, scene)!; expect(sound(stuck.geometry)).toBeLessThan(9000); expect(sound(stuck.geometry)).toBeGreaterThan(200); expect(stuck.skeleton).toBe(m.skeleton); const w = stuck.geometry.getAttribute('skinWeight'); for (let i = 0; i < w.count; i += 7) expect(w.getX(i) + w.getY(i) + w.getZ(i) + w.getW(i)).toBeCloseTo(1, 4)
    let first: SkinnedMesh | null = null; scene.traverse(n => { if (n instanceof SkinnedMesh) first ??= n }); expect(first as unknown).toBe(m)
  })
})

describe('the white room', () => {
  test('is in the sandbox, past the line, with four walls and a way in', () => {
    const X = SANDBOX.x + WHITE.x, Z = SANDBOX.z + WHITE.z, hit = (x: number, z: number) => sandboxSolids.some(s => !s.yaw && Math.abs(x - s.x) < s.hx && Math.abs(z - s.z) < s.hz && 1 > s.bottom && 1 < s.top)
    expect(hit(X, Z)).toBe(false); expect(hit(X + WHITE.hx + 0.09, Z)).toBe(true); expect(hit(X - WHITE.hx - 0.09, Z)).toBe(true); expect(hit(X, Z - WHITE.hz - 0.09)).toBe(true); expect(hit(X, Z + WHITE.hz + 0.09)).toBe(true); expect(hit(X + (WHITE.door[0] + WHITE.door[1]) / 2, Z + WHITE.hz + 0.09)).toBe(false)
    expect(inWhite(DROP[0], DROP[1], DROP[2])).toBe(true); for (const s of SANDBOX_SPAWNS) expect(inWhite(s.x - SANDBOX.x, 1, s.z - SANDBOX.z)).toBe(false)
  })
  test('is lit evenly all over, and white', () => { const at = (x: number, z: number) => sandboxLight(SANDBOX.x + WHITE.x + x, 1, SANDBOX.z + WHITE.z + z, new Color()), a = at(0, 0); expect(at(3, -2).equals(a)).toBe(true); expect(Math.abs(a.r - a.b)).toBeLessThan(0.1); expect(a.r).toBeGreaterThan(1) })
  test('the hose gets to everybody, and only gets what is in there', () => {
    expect(readPlay({ kind: 'switch', what: 'hose', on: true } as never) ?? readPlay({ kind: 'lever', which: 'hose', on: true } as never)).toBeDefined()
    blood.clear(); const splat = (x: number) => { const s = blood.splats[x]; s.alive = true; s.position.set(x ? SANDBOX.x + WHITE.x : 30, 0, x ? SANDBOX.z + WHITE.z : 0) }; splat(0); splat(1); blood.wash(at => inWhite(at.x - SANDBOX.x, at.y, at.z - SANDBOX.z)); expect([blood.splats[0].alive, blood.splats[1].alive]).toEqual([true, false]); blood.clear()
  })
})

describe('putting things together', () => {
  test('what never moves ends up as one thing, in the same place, and comes apart again', () => {
    const root = new Group(), paint = new MeshStandardMaterial({ color: '#884422' }); for (let i = 0; i < 6; i++) { const m = new Mesh(new BoxGeometry(1, 1, 1), paint); m.position.x = i * 2; root.add(m) } root.updateMatrixWorld(true)
    const { lumps, undo } = bake(root, movable(root)); expect(lumps.length).toBe(1); lumps[0].geometry.computeBoundingBox(); const b = lumps[0].geometry.boundingBox!; expect([b.min.x, b.max.x]).toEqual([-0.5, 10.5]); undo(); expect(root.children.filter(c => c.visible).length).toBe(6)
  })
})
