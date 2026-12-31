import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Group, Mesh, Quaternion, Vector3 } from 'three'
import { bobLook } from '@/lib/bob'
import { isTorn } from '@/lib/btm'
import { beating, ownerOf } from '@/lib/beating'
import { smoke } from '@/lib/burstsOf'
import { CrackedHalo, GuardHelm } from './BusWear'
import { beachShades, cracked, isBody, underGlass, visored } from '@/lib/cosmetics'
import { STANDS } from '@/lib/doll'
import { targets, type PartShape } from '@/lib/duel'
import { loose, seedOf, strolls } from '@/lib/loose'
import { wornBy } from '@/lib/grinding'
import { Bone, BoneHand, BoneTrunk, Skull, TornHead } from './Bones'
import { newSoaking, soak } from './Bleeding'
import { OnBack } from './Gear'
import { Stump, type Wounds } from './Gore'
import { LiveEnds } from './Wiring'
import { NameTag } from './NameTag'
import { Helmet, LimbWear, Skin, Sunglasses } from './Outfits'
import { FaceDrawing, HeadCosmetic } from './RobotAvatar'
import { BodyCosmetic } from './Wardrobe'
import { CardboardSign } from './StreetWear'

const nothing = () => {}, UP = new Vector3(0, 1, 0), ACROSS = new Vector3(1, 0, 0), SIDES = [0, 1] as const
const stretch = (node: Mesh | null, a: Vector3, b: Vector3, way: Vector3) => { if (!node) return; way.copy(b).sub(a); const long = Math.max(way.length(), 1e-3); node.position.copy(a).add(b).multiplyScalar(0.5); node.quaternion.setFromUnitVectors(UP, way.divideScalar(long)); node.scale.set(1, long, 1) }
const shapesOf = () => ([['head', 0.27], ['chest', 0.26], ['left-arm', 0.1], ['right-arm', 0.1]] as const).map(([part, r]): PartShape => ({ part, r, a: new Vector3(), b: new Vector3() }))
const HAT = 0.26 / 0.48, CLOTHES = [0.64, 0.46, 0.84] as const
/** Somebody who is not in there any more, or a Bob, who never was. Drawn wherever its joints have got to. */
export function DollFigure({ id, dummy }: { id: string; dummy: boolean }) {
  const skull = useRef<Mesh>(null), belly = useRef<Mesh>(null), root = useRef<Group>(null), tag = useRef<Group>(null), head = useRef<Group>(null), bob = useMemo(() => dummy ? bobLook(id) : null, [dummy, id]), trunk = useRef<Group>(null), limbs = useRef<(Mesh | null)[]>([]), hands = useRef<(Group | null)[]>([]), elbows = useRef<(Mesh | null)[]>([]), wait = useRef(0), shapes = useMemo(shapesOf, []), soaking = useMemo(newSoaking, [])
  const v = useMemo(() => ({ joints: STANDS.map(() => new Vector3()), way: new Vector3(), at: new Vector3(), turn: new Quaternion(), neck: new Quaternion(), lean: new Quaternion() }), []), thing = loose.things.get(id)
  useEffect(() => () => { if (targets.get(id) === shapes) targets.delete(id) }, [id, shapes])
  // Whatever they had on them when they died, they still have
  useEffect(() => { if (!dummy) beating.pass(ownerOf(id), id) }, [dummy, id])
  useEffect(() => { const [head, chest] = [skull.current, belly.current], [a, b, c, d] = limbs.current, frames = { head, chest, 'left-arm': a, 'left-forearm': b, 'right-arm': c, 'right-forearm': d }; beating.frames.set(id, frames); return () => { if (beating.frames.get(id) === frames) beating.frames.delete(id) } }, [id])
  useFrame(({ clock }, delta) => {
    const t = loose.things.get(id); if (!t || !root.current) { if (root.current) root.current.visible = false; targets.delete(id); return }
    const { joints, way, at, turn, neck } = v, step = clock.elapsedTime * 5 + seedOf(id) * 9
    root.current.visible = true
    // Nobody ends up on the floor like that without a mark on them
    soak(soaking, { marks: beating.of(id), torn: t.torn, battered: !dummy || t.raw > 0.1, health: Math.min(dummy && !t.up && t.downAt ? 35 : 100, 100 - t.raw * 100) }, Math.min(delta, 0.05))
    if (t.up && t.walker) {
      // Somebody with somewhere to be. What his arms do depends on what he thinks of whatever is behind him.
      const { stride, pace, mood, rising } = t.walker, going = Math.min(1, pace / 1.6), beat = stride * 5.2, time = clock.elapsedTime, flap = mood === 'flee' ? 1 : 0, lean = v.lean.setFromAxisAngle(ACROSS, -Math.min(0.42, pace * 0.085) + rising * 1.35)
      STANDS.forEach((s, i) => {
        const j = joints[i].set(...s), right = i > 5, hand = i % 2 === 1
        if (i > 3) {
          const swing = Math.sin(beat + (right ? Math.PI : 0)) * going; j.z += swing * (hand ? 0.22 : 0.1); j.y += Math.max(0, -swing) * (hand ? 0.1 : 0.03)
          if (flap) { j.y += (hand ? 0.92 : 0.36) + Math.sin(time * 17 + i) * (hand ? 0.1 : 0.03); j.x *= hand ? 0.9 + Math.sin(time * 13 + i) * 0.16 : 1.1 }
          else if (mood === 'wave' && right) { j.y += hand ? 0.96 : 0.34; j.x += hand ? Math.sin(time * 9) * 0.16 : 0.06 }
          else if (going < 0.1) { j.z += Math.sin(time * 1.3 + i) * 0.012 }
        }
        j.applyQuaternion(lean).applyQuaternion(t.turn).add(t.at); j.y += Math.abs(Math.sin(beat)) * 0.055 * going + Math.sin(time * 2.1) * 0.006
      })
    } else if (t.up) { const yaw = strolls(t.home, seedOf(id), Date.now(), t.at); t.turn.setFromAxisAngle(UP, yaw + Math.PI); STANDS.forEach((s, i) => { joints[i].set(...s); if (i > 3) joints[i].z += Math.sin(step + (i > 5 ? Math.PI : 0)) * (i % 2 ? 0.16 : 0.07); joints[i].applyQuaternion(t.turn).add(t.at); joints[i].y += Math.abs(Math.sin(step)) * 0.04 }) } else if (t.doll) t.doll.at.forEach((p, i) => joints[i].copy(p)); else STANDS.forEach((s, i) => joints[i].set(...s).applyQuaternion(t.turn).add(t.at))
    turn.copy(t.turn); if (t.up && t.walker) turn.multiply(v.lean); at.copy(joints[1]).add(joints[2]).multiplyScalar(0.5); const hip = joints[3]
    if (trunk.current) { trunk.current.position.copy(at).lerp(hip, 0.45); trunk.current.quaternion.copy(turn) }
    // Its head goes with its neck, not with its chest
    if (head.current) { head.current.position.copy(joints[0]); way.copy(joints[0]).sub(at).normalize(); at.set(0, 1, 0).applyQuaternion(turn); head.current.quaternion.copy(neck.setFromUnitVectors(at, way)).multiply(turn); head.current.visible = !isTorn(t.torn, 'head') }
    if (tag.current) { tag.current.position.copy(joints[0]); tag.current.position.y += 0.62; tag.current.visible = !isTorn(t.torn, 'head') }
    SIDES.forEach(i => { const [s, e, h] = i ? [joints[2], joints[6], joints[7]] : [joints[1], joints[4], joints[5]], on = !isTorn(t.torn, i ? 'right-arm' : 'left-arm'); stretch(limbs.current[i * 2], s, e, way); stretch(limbs.current[i * 2 + 1], e, h, way); const hand = hands.current[i]; if (hand) { hand.position.copy(h); hand.quaternion.setFromUnitVectors(UP, way.copy(e).sub(h).normalize()); hand.visible = on } const elbow = elbows.current[i]; if (elbow) { elbow.position.copy(e); elbow.visible = on } for (const n of [0, 1]) { const l = limbs.current[i * 2 + n]; if (l) l.visible = on } if (dummy) { shapes[2 + i].a.copy(on ? s : joints[3]); shapes[2 + i].b.copy(on ? h : joints[3]) } })
    if (t.burnt && (wait.current -= delta) < 0 && performance.now() - t.born < 40000) { wait.current = 0.35; smoke(joints[3], way.set(0, 0.7, 0), { size: 0.07, grows: 0.3, life: 1.8, colour: [0.12, 0.12, 0.12], alpha: 0.35, wide: 0.2 }) }
    if (dummy) { shapes[0].a.copy(isTorn(t.torn, 'head') ? joints[3] : joints[0]); shapes[0].b.copy(shapes[0].a); shapes[1].a.copy(joints[1]).add(joints[2]).multiplyScalar(0.5); shapes[1].b.copy(joints[3]); targets.set(id, shapes) }
  })
  if (!thing) return null
  const colour = thing.burnt ? '#15110e' : bob?.colour ?? thing.colour, outfit = thing.burnt ? 'none' : bob?.outfit ?? thing.outfit, hat = bob && !thing.burnt ? bob.hat : 'none', glove = bob && !thing.burnt && outfit !== 'astronaut' ? <meshStandardMaterial color="#d8d2c2" roughness={0.85} /> : null, paint = (wounds?: Wounds, trickles?: number, spread?: number) => <Skin outfit={outfit} color={colour} roughness={thing.burnt ? 1 : 0.55} metalness={0.15} wounds={wounds} trickles={trickles} spread={spread} />, skin = paint(), torn = (limb: 'head' | 'left-arm' | 'right-arm') => isTorn(thing.torn, limb)
  // What a wall has left of him: one arm to the bone, then the front of him, and then only what was holding him up
  const worn = wornBy(thing.raw), bony = (i: number) => worn > 1 || worn > 0 && i === 1
  return <group ref={root} name={dummy ? 'bob' : 'body'}>
    <group ref={head}>{worn > 1 && <group rotation={[0, Math.PI, 0]}>{worn > 2 ? <Skull fresh slack={0.22} /> : <TornHead color={colour} />}</group>}<mesh ref={skull} raycast={nothing} visible={worn < 2}><sphereGeometry args={[0.26, 30, 24]} />{paint(soaking.head)}</mesh>
      {worn > 1 ? null : bob ? <group rotation={[0, Math.PI, 0]}>{hat !== 'coilmask' && hat !== 'brickhead' && !visored(outfit, hat) && <FaceDrawing speaking={0} radius={0.264} followPlayer={!!thing.walks} surprised={!thing.walks || thing.burnt} />}<Suspense fallback={null}><group position={[0, 0.46 * HAT, 0]} scale={HAT}><HeadCosmetic item={hat} />{outfit === 'astronaut' && underGlass(hat) && <Helmet />}{visored(outfit, hat) && <GuardHelm />}{cracked(outfit, hat) && <CrackedHalo />}{beachShades(outfit, hat) && <Sunglasses />}</group></Suspense></group>
        // Crosses, which is how everybody knows
        : [-1, 1].flatMap(s => [-1, 1].map(t => <mesh key={`${s}${t}`} position={[s * 0.088, 0.045, -0.246]} rotation={[-0.16, s * -0.34, t * 0.78]} raycast={nothing}><boxGeometry args={[0.095, 0.02, 0.012]} /><meshBasicMaterial color={thing.burnt ? '#4a3a30' : '#141416'} /></mesh>))}
    </group>
    <group ref={trunk}>{worn > 1 && <group position={[0, -0.2, 0]} rotation={[0, Math.PI, 0]}><BoneTrunk fresh /></group>}<mesh ref={belly} raycast={nothing} visible={worn < 2}><capsuleGeometry args={[0.24, 0.12, 6, 16]} />{outfit === 'hawaiian' || outfit === 'astronaut' ? <Skin outfit={outfit} part="cloth" color={colour} /> : paint(soaking.torso, 9, 1.45)}</mesh>
      <mesh position={[0, 0.29, 0]} raycast={nothing} visible={worn < 2}><cylinderGeometry args={[0.1, 0.13, 0.12, 16]} /><meshStandardMaterial color="#485351" metalness={0.6} roughness={0.5} /></mesh>
      {bob && worn < 2 && <>{outfit && outfit !== 'none' && !isBody(outfit) && <group position={[0, -0.72 * CLOTHES[1], 0]} rotation={[0, Math.PI, 0]} scale={CLOTHES}><BodyCosmetic item={outfit} /></group>}{hat === 'beanie' && <group position={[0, -0.72 * CLOTHES[1], 0]} rotation={[0, Math.PI, 0]} scale={CLOTHES}><CardboardSign /></group>}{!thing.burnt && <group position={[0, -0.2, 0]}><Suspense fallback={null}><OnBack gear={bob.gear} /></Suspense></group>}</>}
      <mesh position={[0, 0.02, -0.18]} scale={[1, 1, 0.35]} raycast={nothing} visible={worn < 2}><sphereGeometry args={[0.19, 14, 10]} />{paint(soaking.bump, 9, 1.45)}</mesh>
      <Suspense fallback={null}>{torn('head') && <group position={[0, 0.27, 0]}><Stump radius={0.115} skinColor={colour} /></group>}{SIDES.map(i => torn(i ? 'right-arm' : 'left-arm') && <group key={i} position={[i ? 0.205 : -0.205, 0.16, 0]} rotation={[0, 0, i ? -1.15 : 1.15]}><Stump radius={0.092} skinColor={colour} /><LiveEnds radius={0.088} /></group>)}</Suspense></group>
    {bob && <group ref={tag} scale={0.5}><Suspense fallback={null}><NameTag name="BOB the dummy" /></Suspense></group>}
    {SIDES.map(i => <group key={i}>
      {<mesh ref={n => { elbows.current[i] = n }} raycast={nothing}><sphereGeometry args={[bony(i) ? 0.03 : 0.086, 12, 9]} /><meshStandardMaterial color="#53605e" metalness={0.6} roughness={0.5} /></mesh>}
      <mesh ref={n => { limbs.current[i * 2] = n }} raycast={nothing}>{bony(i) ? <Bone of="upper-metre" fresh /> : <><cylinderGeometry args={[0.085, 0.075, 1, 12]} />{paint(soaking.uppers[i], 3)}<LimbWear outfit={outfit} part="upper" top={0.085} bottom={0.075} /></>}</mesh>
      <mesh ref={n => { limbs.current[i * 2 + 1] = n }} raycast={nothing}>{bony(i) ? <Bone of="fore-metre" fresh /> : <><cylinderGeometry args={[0.075, 0.06, 1, 12]} />{paint(soaking.fores[i], 3)}<LimbWear outfit={outfit} part="fore" top={0.075} bottom={0.06} /></>}</mesh>
      <group ref={n => { hands.current[i] = n }}>{bony(i) ? <group rotation={[-Math.PI / 2, 0, 0]} scale={[i ? -1 : 1, 1, 1]}><BoneHand fresh /></group> : <><mesh scale={[1, 1, 0.6]} raycast={nothing}><sphereGeometry args={[0.085, 12, 10]} />{glove ?? skin}</mesh>{[-0.045, 0, 0.045].map(x => <mesh key={x} position={[x, -0.1, 0]} raycast={nothing}><capsuleGeometry args={[0.022, 0.06, 3, 7]} />{glove ?? skin}</mesh>)}</>}</group>
    </group>)}
  </group>
}
