import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, type BufferGeometry, Color, DataTexture, DoubleSide, Euler, Group, InstancedMesh, LinearFilter, LOD, type Material, Mesh, MathUtils, Matrix4, CatmullRomCurve3, CurvePath, LineCurve3, MeshBasicMaterial, MeshStandardMaterial, PerspectiveCamera, PointLight, Quaternion, RepeatWrapping, SRGBColorSpace, Texture, TextureLoader, TubeGeometry, Vector3 } from 'three'
import meatImage from '@/assets/synthetic-interior-original.png'
import { living, wetMeat } from '@/lib/fleshShader'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { BEASTS, hooks, latches, slings, wired as hasWires, type Beast } from '@/lib/beasts'
import { beastHere, beastPart, fetchBeast, PLANS, sculpted, type BeastPart } from '@/lib/beastShapes'
import { curlOf, type Curl } from '@/lib/btm'
import { firstPersonOnly } from '@/lib/filming'
import { OpenWound } from './OpenWound'
import { from, playAnchorSound, playBuzzSound, playChargeSound, playClampSound, playCockSound, playDrumHomeSound, playDrumOutSound, playEmptiesSound, playHeatSound, playSpringCreakSound, playSpringLaunchSound, playBurnerSound, playStompSound, playWireSound, playZapSound } from '@/lib/gameSounds'
import { mallFloor } from '@/lib/mall'
import { NameTag } from './NameTag'
import { mallRun } from '@/lib/mallRun'
import { EYE_HEIGHT } from '@/lib/startHeight'
import { breath, surface, type Surface } from '@/lib/mallLook'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { bulbAt, LEDS, lit, placard, PLACARD, scrapSheet } from '@/lib/jackpot'
import { EYES as SOCKETS } from '@/lib/bear'
import { bloodied, dries, finish } from '@/lib/beastFinish'
import { sparks } from '@/lib/burstsOf'
import { CLAMPS, WALK_CRACKS, WALK_SIGN, walkTubes } from '@/lib/enforcer'
import { NEON, neonTubes } from '@/lib/gantry'
import { PUMP } from '@/lib/gunner'
import { drawnGuns, gunOf, SixGun } from '@/lib/sixgun'
import { HangingJaw, TENDONS } from '@/lib/jaw'
import { noticeSheet } from '@/lib/arcadeSheets'
import { DRAWN, springAt, Springs, type SpringAt } from './SpringLimb'
import { SawArm, StandingLegs, SubjectBody } from './Subject'
import { EyeSlit } from './EyeSlit'
import { KnightWings } from './KnightWings'
import { SLIT } from '@/lib/guard'
import { Below, Ember, HatAndVisor, SixGunModel } from './Outlaw'
import { TowChains } from './TowChains'
import { splitOf, wireAt, Wires, type WireAt } from './Wires'

const nothing = () => {}
const UP = new Vector3(0, 1, 0), AHEAD = new Vector3(0, 0, -1)
const SIDES = [-1, 1] as const
const REST = { at: new Vector3(), aim: AHEAD }

/** What every monster there ever is wears. Kept, since the next match is never far off. */
const worn = new Map<string, MeshStandardMaterial>()
/** Portraits are taken indoors: no fog in them, and nothing shared with the game's own screen */
export const Indoors = createContext(false)
/** Things that were black before they were in the dark */
const DARK: Partial<Record<Surface, number>> = { slag: 1.9, canvas: 1.6, brass: 1.4, weed: 1.4, iron: 4.2, braid: 1.5, rust2: 1.15 }
/** What each of them is running with. Plush soaks it up, and paint and glass do not hold on to it. */
const COAT: Partial<Record<Surface, number>> = { fur: 0.15, canvas: 0.3, flesh: 0.8, pallor: 0.35, weed: 0.9, slag: 0.25, scrap: 0.4, glass: 0 }
export const wear = (skin: Surface, indoors = false, hands = false) => {
  const key = `${skin}${indoors}${hands}`
  let m = worn.get(key)
  if (!m && skin === 'scrap') { m = surface('plain', 'free', indoors ? 'beach' : 'mall', { vertexColors: true, flatShading: true, roughness: 1, map: scrapSheet().texture(true) }); worn.set(key, m) }
  if (!m && (skin === 'flesh' || skin === 'pallor' || skin === 'fur')) {
    // Meat, dead skin and plush: nothing on any of them is flat, and nothing on any of them is a picture except the meat
    m = surface('plain', 'free', indoors ? 'beach' : 'mall', skin === 'flesh' ? { vertexColors: true, roughness: 0.42 } : { vertexColors: true, roughness: skin === 'pallor' ? 0.56 : 0.96 })
    alive(m, skin); worn.set(key, m)
  }
  if (!m) {
    m = surface(skin, 'free', indoors ? 'beach' : 'mall', { vertexColors: true, gore: skin === 'rust' || skin === 'rust2' || skin === 'shell', hot: skin === 'slag', color: new Color().setScalar(DARK[skin] ?? 1), ...(skin === 'weed' ? { side: DoubleSide } : {}), ...(skin === 'slag' ? { metalness: 0.42 } : skin === 'iron' ? { metalness: 0.46 } : {}) })
    if (skin === 'braid') glowing(m, 'beating', BEATING, {}); worn.set(key, m)
  }
  return skin === 'glass' ? m : finish(m, { wet: COAT[skin] ?? 0.6, rim: skin === 'fur' ? 0.6 : 1, hands: hands && !indoors })
}
let meatSheet: Texture | null = null
const meatPicture = () => { if (!meatSheet) { meatSheet = new TextureLoader().load(meatImage); meatSheet.wrapS = meatSheet.wrapT = RepeatWrapping; meatSheet.colorSpace = SRGBColorSpace; meatSheet.anisotropy = 4 } return meatSheet }
/** Grain, pores, veins and matted fur, worked out where they are drawn */
function alive(material: MeshStandardMaterial, skin: 'flesh' | 'pallor' | 'fur') {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl); if (skin === 'flesh') { shader.uniforms.meatPicture = { value: meatPicture() }; wetMeat(shader, { grain: 0.45, fat: 0.4, veins: 0.8, bump: 0.8, picture: true }) } else living(shader, skin)
  }
  material.customProgramCacheKey = () => key.call(material) + skin
}
/** Adds a glow of its own to something that is already a surface */
function glowing(material: MeshStandardMaterial, name: string, glow: string, uniforms: Record<string, { value: number }>) {
  const before = material.onBeforeCompile, key = material.customProgramCacheKey
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl); Object.assign(shader.uniforms, uniforms, { uTime: breath.time, uCloud: breath.cloud })
    const f = shader.fragmentShader, has = (line: string) => f.includes(line)
    shader.fragmentShader = f.replace('#include <common>', `#include <common>\n${has('uniform float uTime') ? '' : 'uniform float uTime;'}${has('uniform sampler2D uCloud') ? '' : 'uniform sampler2D uCloud;'}${Object.keys(uniforms).map(u => `uniform float ${u};`).join('')}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glow}`)
  }
  material.customProgramCacheKey = () => key.call(material) + name
}
/** Twice, and then a rest, going outwards from the middle of him. Only down in the plait, and never very much. */
const BEATING = /* glsl */`
  { float when = fract( uTime * 0.86 - vWhere.y * 0.3 - ( vWhere.x + vWhere.z ) * 0.09 ), one = ( when - 0.12 ) / 0.055, two = ( when - 0.33 ) / 0.075, beat = exp( - one * one ) + 0.62 * exp( - two * two );
  totalEmissiveRadiance += vec3( 0.62, 0.018, 0.012 ) * ( 0.05 + beat * 0.62 ) * smoothstep( 0.0, 0.2, diffuseColor.r ) * ( 0.5 + 0.8 * texture2D( uCloud, vMapUv * 0.4 ).r ); }`
/** How hot Molten's iron hand is: whoever's he is out there, and the one having its picture taken */
const heat = { out: { value: 0 }, sat: { value: 0.86 } }
/** Iron on its way up: a red nobody would notice, then a red they would, then orange. The scale on it stays darker than what is under it. */
const HEATED = /* glsl */`
  { float scale = texture2D( uCloud, vMapUv * 0.9 ).r * 0.6 + texture2D( uCloud, vMapUv * 3.7 + 0.3 ).r * 0.4, stir = 0.94 + 0.06 * sin( uTime * 5.0 + scale * 14.0 ), hot = uHot * stir * ( 0.72 + 0.5 * scale );
  float flake = smoothstep( 0.42, 0.66, texture2D( uCloud, vMapUv * 2.1 + 0.7 ).r ) * 0.72;
  totalEmissiveRadiance += ( vec3( 0.95, 0.085, 0.008 ) * pow( smoothstep( 0.12, 0.8, hot ), 1.7 ) * 0.95 + vec3( 1.0, 0.36, 0.04 ) * pow( smoothstep( 0.55, 1.2, hot ), 1.5 ) * 1.15 ) * ( 1.0 - flake ) * ( 0.62 + 0.38 * abs( normalize( vViewPosition ).z * normal.z ) ); diffuseColor.rgb *= 1.0 - 0.5 * smoothstep( 0.3, 0.9, hot ); }`
/** Somebody's glove has a heat of its own */
const GloveHeat = createContext<{ value: number } | null>(null), gloved = new WeakMap<object, MeshStandardMaterial>()
const ironWith = (indoors: boolean, glove?: { value: number } | null) => { const key = `hot-iron${indoors}`; let m = glove ? gloved.get(glove) : worn.get(key); if (!m) { m = surface('iron', 'free', indoors ? 'beach' : 'mall', { vertexColors: true, color: new Color().setScalar(DARK.iron!), metalness: 0.5 }); if (glove) gloved.set(glove, m); else worn.set(key, m); glowing(m, 'heated', HEATED, { uHot: glove ?? (indoors ? heat.sat : heat.out) } as Record<string, { value: number }>); finish(m, { wet: 0.2, hands: !indoors && !glove }) } return m }
/** Whatever does the holding */
const HANDY: readonly BeastPart[] = ['palm', 'finger', 'claw', 'half', 'wrist', 'anchor', 'fore', 'ironPalm', 'ironFinger', 'ironClaw']
/** Says when one of them is here to be drawn. Sends for it if it is not. */
export function useBeast(beast: Beast) {
  // Twice, for one that has something to be going on with: once as it is, and again when the real thing turns up
  const [here, setHere] = useState(() => beastHere(beast)), [, turnedUp] = useState(() => sculpted(beast))
  useEffect(() => { let on = true; setHere(beastHere(beast)); fetchBeast(beast).then(() => { if (on) { setHere(true); turnedUp(true) } }, nothing); return () => { on = false } }, [beast])
  return here
}
/** One piece of it, however many things that is made of */
/** Metres: past the first it is drawn with a quarter of the triangles, and past the second with next to none */
const FAR_OFF = [8, 22] as const
/** One bit of it, whole from close to and less so from further away. three.js looks how far that is every time it draws. */
function Bit({ shape, far, material }: { shape: BufferGeometry; far?: BufferGeometry[]; material: Material }) {
  const lod = useMemo(() => { if (!far) return null; const all = new LOD(); [shape, ...far].forEach((g, i) => { const m = new Mesh(g, material); m.castShadow = i < 2; m.raycast = nothing; all.addLevel(m, i ? FAR_OFF[i - 1] : 0, 0.08) }); return all }, [shape, far, material])
  return lod ? <primitive object={lod} dispose={null} /> : <mesh geometry={shape} material={material} castShadow raycast={nothing} dispose={null} />
}
export const Piece = ({ beast, of }: { beast: Beast; of: BeastPart }) => { const indoors = useContext(Indoors), glove = useContext(GloveHeat), hot = of === 'ironPalm' || of === 'ironFinger' || of === 'ironClaw'; return <>{beastPart(beast, of).map(({ skin, shape, far }, i) => <Bit key={i} shape={shape} far={far} material={hot && skin === 'iron' ? ironWith(indoors, glove) : wear(skin, indoors, HANDY.includes(of))} />)}</> }

const ownSaw = () => mallRun.saw, ownSix = () => mallRun.six
/** The Royal Knight carries his hands the way anybody does with their arms by their sides: palms facing one another, thumbs uppermost. How far that is round from flat. */
export const palmIn = (beast: Beast, side: -1 | 1) => beast === 'guard' ? -side * 1.2 : 0
/** What is on the end of an arm. Points down -Z with its back up, like a controller. `curl` says how far down its thumb, its front two fingers and its back two are, 0 to 1. `gone` is whether what was on the end of it is on its way to somebody. */
export function ClawHand({ beast, side, curl, gone, split, pump, saw = ownSaw, six = ownSix }: { beast: Beast; side: -1 | 1; curl: () => Curl; gone?: () => boolean; /** The Gantry: how far open it is, 0 to 1 */ split?: () => number; /** Gunner: how far back the pump is */ pump?: () => number; /** Subject-09: how far out the saw is. Its own player's, unless anybody says otherwise. */ saw?: () => number; /** The Outlaw: what his revolver is up to. The same goes for that. */ six?: () => SixGun }) {
  if (beast === 'gunner' && side > 0) return <TrenchGunModel pump={pump} />
  if (beast === 'subject09' && side > 0) return <SawArm out={saw} />
  if (beast === 'outlaw' && side > 0) return <SixGunModel gun={six} />
  return <group scale={PLANS[beast].scale} rotation={[0, 0, palmIn(beast, side)]}>{JOINT[beast] > 0 && <group position={[0, 0, PLANS[beast].cuff[side > 0 ? 1 : 0]]} scale={JOINT[beast]}><Piece beast={beast} of="elbow" /></group>}{beast === 'dredge' && side > 0 ? <AnchorHand gone={gone} /> : (beast === 'coil' || beast === 'enforcer') && gone ? <Sprung gone={gone}><Fingers beast={beast} side={side} curl={curl} /></Sprung> : <Fingers beast={beast} side={side} curl={curl} iron={beast === 'molten' && side > 0} split={split} />}</group>
}
/** How big his gun is, next to the rest of him */
export const GUN_SIZE = 1.5 * PLANS.gunner.scale
/** Gunner's right arm, from the wrist on. The pump goes wherever his other hand has put it. */
export function TrenchGunModel({ pump }: { pump?: () => number }) {
  const node = useRef<Group>(null)
  useFrame(() => { if (node.current) node.current.position.z = PUMP.at.z + (pump?.() ?? 0) * PUMP.travel })
  return <group scale={GUN_SIZE}><Piece beast="gunner" of="gun" /><group ref={node} position={[...PUMP.at.toArray()]}><Piece beast="gunner" of="pump" /></group></group>
}
function AnchorHand({ gone }: { gone?: () => boolean }) {
  const anchor = useRef<Group>(null)
  useFrame(() => { if (anchor.current) anchor.current.visible = !gone?.() })
  return <><Piece beast="dredge" of="wrist" /><group ref={anchor}><Piece beast="dredge" of="anchor" /></group></>
}
/** Coil's claws go too, and the whole of them */
function Sprung({ gone, children }: { gone: () => boolean; children: ReactNode }) {
  const claw = useRef<Group>(null)
  useFrame(() => { if (claw.current) claw.current.visible = !gone() })
  return <group ref={claw}>{children}</group>
}
/** What comes off a hand that hot: enough to see somebody's face by, just before */
function Glow() {
  const light = useRef<PointLight>(null), indoors = useContext(Indoors), glove = useContext(GloveHeat)
  useFrame(({ clock }) => { const t = clock.elapsedTime, hot = glove ? glove.value : indoors ? heat.sat.value : heat.out.value = mallRun.hot; if (light.current) light.current.intensity = hot ** 2.2 * (glove ? 0.5 : 2.6) * (0.93 + Math.sin(t * 11) * 0.04 + Math.sin(t * 27) * 0.03) })
  return <pointLight ref={light} position={[0, 0.02, -0.12]} color="#ff6a1e" intensity={0} distance={4.5} decay={1.9} />
}
function Fingers({ beast, side, curl, iron = false, split }: { split?: () => number; beast: Beast; side: -1 | 1; curl: () => Curl; /** Molten's right one, that he was given afterwards */ iron?: boolean }) {
  const roots = useRef<Array<Group | null>>([]), tips = useRef<Array<Group | null>>([]), plan = PLANS[beast]
  const now = useRef([0, 0, 0, 0, 0]), halves = useRef<Array<Group | null>>([]), open = useRef(0)
  useFrame(({ clock }, delta) => {
    const want = curl()
    for (let i = 0; i < 5; i++) {
      const closed = now.current[i] = MathUtils.damp(now.current[i], curlOf(want, i), beast === 'peanut' ? 26 : 19, delta)
      // Motors that are never quite still, and slip a tooth now and then
      const t = clock.elapsedTime, twitch = Math.sin(t * 2.1 + i * 1.7) * 0.04 + (Math.sin(t * 1.3 + i * 2.9) > 0.96 ? Math.sin(t * 60) * 0.05 : 0), a = roots.current[i], b = tips.current[i]
      // The thumb has further to go, across the palm
      if (a) a.rotation.set(-0.12 - closed * 0.95 + twitch, i === 4 ? closed * 0.7 : 0, 0)
      if (b) b.rotation.x = -0.35 - closed * 0.9 + twitch * 1.4
    }
    // Two halves on one pin, like a clam
    if (beast === 'gantry') { open.current = MathUtils.damp(open.current, split?.() ?? 0, 13, delta); halves.current.forEach((h, i) => { if (h) h.rotation.y = (i ? 1 : -1) * -open.current * 0.62 }) }
  })
  const digit = (i: number) => <group ref={node => { roots.current[i] = node }}><Piece beast={beast} of={iron ? 'ironFinger' : 'finger'} /><group ref={node => { tips.current[i] = node }} position={[0, 0, -plan.joint]}><Piece beast={beast} of={iron ? 'ironClaw' : 'claw'} /></group></group>
  if (beast === 'gantry') return <group scale={[side < 0 ? plan.hand : -plan.hand, plan.hand, plan.hand]}>
    <Piece beast={beast} of="palm" />
    {SIDES.map((s, h) => <group key={s} ref={node => { halves.current[h] = node }} position={[0, 0, 0.05]}><group position={[0, 0, -0.05]}><group scale={[s, 1, 1]}><Piece beast={beast} of="half" /></group>
      {plan.fingers.map(({ x, z, turn, size }, i) => i >> 1 === h && <group key={i} position={[x, 0.005, z]} rotation={[0, turn, 0]} scale={size}>{digit(i)}</group>)}
      {!!h && <group position={[...plan.thumb.at]} rotation={[0, plan.thumb.turn, 0]} scale={plan.thumb.size}>{digit(4)}</group>}
    </group></group>)}
  </group>
  return <group scale={[side < 0 ? plan.hand : -plan.hand, plan.hand, plan.hand]}>
    <Piece beast={beast} of={iron ? 'ironPalm' : 'palm'} />{iron && <Glow />}
    {plan.fingers.map(({ x, z, turn, size }, i) => <group key={i} position={[x, 0.005, z]} rotation={[0, turn, 0]} scale={size}>{digit(i)}</group>)}
    <group position={[...plan.thumb.at]} rotation={[0, plan.thumb.turn, 0]} scale={plan.thumb.size}>{digit(4)}</group>
  </group>
}

/** Molten's good hand, in a size for people. It gets hot. That is all it does. `on` is whether a trigger is down. */
export function IronGlove({ side = 1, on, curl, indoors }: { side?: -1 | 1; on: () => boolean; curl?: () => Curl; indoors: boolean }) {
  const [hot] = useState(() => ({ value: 0 })), rest = useRef<Curl>([0.2, 0.2, 0.25])
  useBeast('molten')
  useFrame((_, delta) => { const lit = on(); hot.value = MathUtils.damp(hot.value, lit ? 1 : 0, lit ? 5 : 2.2, delta); rest.current = lit ? [0.5, 0.55, 0.6] : [0.2, 0.2, 0.25] })
  return <Indoors.Provider value={indoors}><GloveHeat.Provider value={hot}><group scale={PLANS.molten.scale * 0.6} position={[0, 0, 0.045]}><Fingers beast="molten" side={side} curl={curl ?? (() => rest.current)} iron /></group></GloveHeat.Provider></Indoors.Provider>
}

/** How live he is, whoever he is, for his eyes and his sign: the most either hand has in it */
const charged = { value: 0 }
let paper: ReturnType<ReturnType<typeof noticeSheet>['texture']> | null = null
const notices = () => paper ??= noticeSheet().texture()
/** Fourteen little red bulbs, not all of which work, and none of which are any brighter than they have to be */
function RedEyes({ at: LEDS_AT = LEDS, big = 1 }: { at?: typeof LEDS; big?: number }) {
  const bulbs = useRef<InstancedMesh>(null), indoors = useContext(Indoors), [c] = useState(() => new Color())
  useLayoutEffect(() => { const m = new Matrix4(); LEDS_AT.forEach(({ at }, i) => bulbs.current?.setMatrixAt(i, m.makeScale(big, big, big).setPosition(...at))); if (bulbs.current) bulbs.current.instanceMatrix.needsUpdate = true }, [])
  useFrame(({ clock }) => { const node = bulbs.current; if (!node) return; LEDS_AT.forEach(({ late, dead }, i) => { const on = dead ? 0.05 : bulbAt(clock.elapsedTime, late, indoors ? 0.2 : charged.value); node.setColorAt(i, c.setRGB(1.5 * on, 0.075 * on, 0.04 * on)) }); if (node.instanceColor) node.instanceColor.needsUpdate = true })
  return <instancedMesh ref={bulbs} args={[undefined, undefined, LEDS_AT.length]} raycast={nothing} frustumCulled={false}><octahedronGeometry args={[0.0086]} /><meshBasicMaterial toneMapped={false} fog={false} /></instancedMesh>
}
/** OUT OF ORDER, on a loose connection */
export function Sign({ at, wide, tall, roll = 0, lean = 0 }: { at: readonly [number, number, number]; wide: number; tall: number; roll?: number; lean?: number }) {
  const on = useRef<Group>(null), off = useRef<Group>(null), indoors = useContext(Indoors), shapes = useMemo(() => [placard('broken', wide, tall), placard('brokenOff', wide, tall)], [wide, tall])
  useEffect(() => () => shapes.forEach(s => s.dispose()), [shapes])
  useFrame(({ clock }) => { const now = lit(clock.elapsedTime, indoors ? 0 : charged.value * 1.4); if (on.current) on.current.visible = now; if (off.current) off.current.visible = !now })
  return <group position={[...at]} rotation={[lean, 0, roll]}>
    <group ref={on}><mesh geometry={shapes[0]} raycast={nothing}><meshBasicMaterial map={notices()} color="#e8b0a4" toneMapped={false} /></mesh></group><group ref={off} visible={false}><mesh geometry={shapes[1]} raycast={nothing}><meshBasicMaterial map={notices()} color={[2.2, 1.9, 1.8]} /></mesh></group>
  </group>
}

/** The Gantry's own sign, in real neon, or what is left of it. Half of it is on a circuit that keeps dropping out. */
export function NeonSign() {
  const steady = useRef<MeshBasicMaterial>(null), bad = useRef<MeshBasicMaterial>(null), wash = useRef<MeshBasicMaterial>(null), indoors = useContext(Indoors)
  const shapes = useMemo(() => {
    const tubes = neonTubes(), bend = (at: readonly (readonly [number, number, number])[]) => { const path = new CurvePath<Vector3>(); for (let i = 1; i < at.length; i++) path.add(new LineCurve3(new Vector3(...at[i - 1]), new Vector3(...at[i]))); return new TubeGeometry(path as unknown as CatmullRomCurve3, (at.length - 1) * 2, 0.0062, 5) }
    return [false, true].map(cracked => { const all = tubes.filter(t => t.cracked === cracked).map(t => bend(t.at)), one = mergeGeometries(all); all.forEach(g => g.dispose()); return one })
  }, [])
  useEffect(() => () => shapes.forEach(g => g.dispose()), [shapes])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, charge = indoors ? 0 : charged.value, on = 0.86 + Math.sin(t * 63) * 0.06 + charge * 0.4, off = lit(t * 1.3, charge * 1.4) ? on : 0.07
    steady.current?.color.setRGB(2.3 * on, 0.16 * on, 0.1 * on); bad.current?.color.setRGB(2.3 * off, 0.16 * off, 0.1 * off); wash.current?.color.setRGB(0.5 * (on + off) * 0.5, 0.03, 0.02)
  })
  return <group position={[...NEON.at]} rotation={[NEON.lean, 0, NEON.roll]}>
    <mesh position={[0, 0, -0.016]} raycast={nothing}><boxGeometry args={[NEON.wide, NEON.tall, 0.016]} /><meshStandardMaterial color="#15100f" roughness={0.9} /></mesh>
    <mesh position={[0, 0, -0.0065]} raycast={nothing}><planeGeometry args={[NEON.wide * 1.0, NEON.tall]} /><meshBasicMaterial ref={wash} map={halo()} transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></mesh>
    <mesh geometry={shapes[0]} raycast={nothing}><meshBasicMaterial ref={steady} toneMapped={false} fog={false} /></mesh><mesh geometry={shapes[1]} raycast={nothing}><meshBasicMaterial ref={bad} toneMapped={false} fog={false} /></mesh>
    {/* Something hit it, down in the corner */}
    {CRACKS.map(([x, y, long, turn], i) => <mesh key={i} position={[x, y, 0.0085]} rotation={[0, 0, turn]} raycast={nothing}><planeGeometry args={[long, 0.0035]} /><meshBasicMaterial color="#c9b6ae" /></mesh>)}
  </group>
}
/** What The Enforcer has for a face: a hand, held up, in red neon. The glass over it is cracked, and so is some of the tube. */
function WalkSign() {
  const steady = useRef<MeshBasicMaterial>(null), bad = useRef<MeshBasicMaterial>(null), wash = useRef<MeshBasicMaterial>(null)
  const shapes = useMemo(() => { const tubes = walkTubes(); return [false, true].map(cracked => { const all = tubes.filter(t => t.cracked === cracked).map(({ at }) => { const path = new CurvePath<Vector3>(); for (let i = 1; i < at.length; i++) path.add(new LineCurve3(new Vector3(...at[i - 1]), new Vector3(...at[i]))); return new TubeGeometry(path as unknown as CatmullRomCurve3, (at.length - 1) * 2, at.length > 4 && at[0][1] > -0.04 ? 0.0026 : 0.0017, 5) }), one = mergeGeometries(all); all.forEach(g => g.dispose()); return one }) }, [])
  useEffect(() => () => shapes.forEach(g => g.dispose()), [shapes])
  useFrame(({ clock }) => { const t = clock.elapsedTime, on = 0.8 + Math.sin(t * 59) * 0.05 + Math.sin(t * 1.9) * 0.08, off = lit(t * 1.1, 0.2) ? on : 0.09; steady.current?.color.setRGB(2.2 * on, 0.13 * on, 0.07 * on); bad.current?.color.setRGB(2.2 * off, 0.13 * off, 0.07 * off); wash.current?.color.setRGB(0.24 * (on + off), 0.014, 0.008) })
  return <group position={[...WALK_SIGN.at]}>
    <mesh position={[0, 0, -0.016]} raycast={nothing}><planeGeometry args={[WALK_SIGN.wide * 1.15, WALK_SIGN.tall * 1.15]} /><meshBasicMaterial ref={wash} map={halo()} transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} fog={false} /></mesh>
    <mesh geometry={shapes[0]} raycast={nothing}><meshBasicMaterial ref={steady} toneMapped={false} fog={false} /></mesh><mesh geometry={shapes[1]} raycast={nothing}><meshBasicMaterial ref={bad} toneMapped={false} fog={false} /></mesh>
    {WALK_CRACKS.map(([x, y, long, turn], i) => <mesh key={i} position={[x, y, 0.012]} rotation={[0, 0, turn]} raycast={nothing}><planeGeometry args={[long, 0.0016]} /><meshBasicMaterial color="#b9aaa2" /></mesh>)}
  </group>
}
const CRACKS = [[0.19, -0.05, 0.13, 0.5], [0.16, -0.09, 0.09, -0.4], [0.23, -0.02, 0.08, 1.5], [0.12, -0.03, 0.09, 2.6], [0.25, -0.09, 0.05, 0.1]] as const
/** Gunner's, on the end of what is left of it. Swings from his skull and never agrees with it. */
function LooseJaw({ loud }: { loud: () => number }) {
  const root = useRef<Group>(null), node = useRef<Group>(null), strings = useRef<Array<Group | null>>([])
  const [v] = useState(() => ({ jaw: new HangingJaw(), at: new Vector3(), turn: new Quaternion(), size: new Vector3(), back: new Matrix4(), a: new Vector3(), b: new Vector3(), along: new Vector3(), undo: new Quaternion() }))
  useFrame((_, delta) => {
    const skull = root.current, bone = node.current; if (!skull || !bone) return
    skull.updateWorldMatrix(true, false); skull.matrixWorld.decompose(v.at, v.turn, v.size)
    v.jaw.update(delta, v.at, v.turn, v.size.x, Math.min(1, loud())); v.back.copy(skull.matrixWorld).invert()
    bone.position.copy(v.jaw.at).applyMatrix4(v.back); bone.quaternion.copy(v.undo.copy(v.turn).invert()).multiply(v.jaw.turn)
    TENDONS.forEach((t, i) => stretch(strings.current[i], v.a.set(...t.from), v.b.copy(v.jaw.points[t.to].at).applyMatrix4(v.back), v.along))
  })
  return <group ref={root}><group ref={node}><Piece beast="gunner" of="jaw" /></group>
    {TENDONS.map((_, i) => <group key={i} ref={n => { strings.current[i] = n }}><mesh raycast={nothing}><cylinderGeometry args={[0.008, 0.0045, 1, 5]} /><meshStandardMaterial color={i ? '#7a2420' : '#b98a78'} roughness={0.5} /></mesh></group>)}
  </group>
}

export const PINHOLE = new Color(2.4, 2.5, 2.7)
let soft: DataTexture | null = null
/** What a very small light does to an eye that is used to the dark */
export const halo = () => { if (soft) return soft; const s = 32, data = new Uint8Array(s * s * 4); for (let i = 0; i < s * s; i++) { const d = Math.hypot(i % s - 15.5, Math.floor(i / s) - 15.5) / 15.5; data.fill(Math.max(0, 1 - d) ** 2.6 * 255, i * 4, i * 4 + 3); data[i * 4 + 3] = 255 } soft = new DataTexture(data, s, s); soft.magFilter = LinearFilter; soft.needsUpdate = true; return soft }
/** The two with nothing at all in their sockets have something in their sockets after all, if you wait. They go out now and then, and are never looking quite the same way when they come back. */
const WITHIN: Partial<Record<Beast, { x: number; y: number; z: number; colour: string }>> = { gunner: { x: 0.056, y: 0.016, z: 0.138, colour: '#ff5a1a' }, subject09: { x: 0.049, y: 0.018, z: 0.137, colour: '#bfe6ff' } }
function Within({ beast, loud }: { beast: Beast; loud: () => number }) {
  const eyes = useRef<Array<Group | null>>([]), what = WITHIN[beast]!, [skins] = useState(() => ({ dot: new MeshBasicMaterial({ toneMapped: false, fog: false }), glow: new MeshBasicMaterial({ map: halo(), transparent: true, blending: AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }), ink: new Color(what.colour) }))
  useEffect(() => () => { skins.dot.dispose(); skins.glow.dispose() }, [skins])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, blink = Math.sin(t * 0.71 + 1) + Math.sin(t * 1.93) > 1.86, on = blink ? 0 : 0.8 + Math.sin(t * 5.3) * 0.08 + Math.min(1, loud()) * 0.9, look = Math.sin(Math.floor(t * 0.6) * 12.9) * 0.008
    skins.dot.color.copy(skins.ink).multiplyScalar(2.8 * on); skins.glow.color.copy(skins.ink).multiplyScalar(0.75 * on); eyes.current.forEach((eye, i) => { if (eye) eye.position.x = (i ? 1 : -1) * what.x + look })
  })
  return <>{SIDES.map((side, i) => <group key={side} ref={node => { eyes.current[i] = node }} position={[side * what.x, what.y, what.z]}><mesh material={skins.dot} raycast={nothing}><sphereGeometry args={[0.0052, 10, 8]} /></mesh><mesh material={skins.glow} position={[0, 0, 0.004]} raycast={nothing}><circleGeometry args={[0.03, 20]} /></mesh></group>)}</>
}
/** Its head. Faces +Z. `loud` opens its jaw. */
export function MonsterHead({ beast, loud }: { beast: Beast; loud: () => number }) {
  const indoors = useContext(Indoors), hinge = useRef<Group>(null), head = useRef<Group>(null), bulb = useRef<MeshBasicMaterial>(null), glow = useRef<PointLight>(null), { lamp, gape, scale } = PLANS[beast]
  const [sway] = useState(() => ({ was: new Vector3(), at: new Vector3(), speed: new Vector3(), turn: new Quaternion(), over: -0.5, fore: 0.16, dOver: 0, dFore: 0, set: false }))
  /** Coil's jaw is on one bit of wire. It hangs, and it carries on after the rest of him has stopped. */
  const dangle = (jaw: Group, delta: number, t: number) => {
    const dt = Math.min(delta, 0.033); jaw.getWorldPosition(sway.at)
    sway.speed.copy(sway.at).sub(sway.was).divideScalar(Math.max(delta, 0.001)).clampLength(0, 9); sway.was.copy(sway.at)
    if (!sway.set) { sway.set = true; sway.speed.set(0, 0, 0) }
    sway.speed.applyQuaternion(jaw.parent!.getWorldQuaternion(sway.turn).invert())
    const side = -0.5 + Math.sin(t * 1.7) * 0.05 + Math.sin(t * 0.61) * 0.05 + sway.speed.x * 0.09, front = 0.16 + Math.sin(t * 1.27 + 1) * 0.05 + sway.speed.z * 0.07 + Math.min(1, loud()) * (0.22 + 0.16 * Math.sin(t * 23))
    sway.dOver += ((side - sway.over) * 58 - sway.dOver * 2.6) * dt; sway.over += sway.dOver * dt; sway.dFore += ((front - sway.fore) * 64 - sway.dFore * 2.9) * dt; sway.fore += sway.dFore * dt
    jaw.rotation.set(MathUtils.clamp(sway.fore, -0.25, 0.9), Math.sin(t * 0.9) * 0.08, MathUtils.clamp(sway.over, -0.75, 0.35))
  }
  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime, shut = beast === 'dredge' ? 0.05 : 0.1, open = shut + Math.sin(t * 1.3) * 0.03 + (Math.sin(t * 0.7) > 0.93 ? Math.abs(Math.sin(t * (beast === 'peanut' || hasWires(beast) ? 26 : 9))) * 0.12 : 0) + Math.min(1, loud()) * gape
    // Only ever hung from one side properly, so it opens crooked
    if (hinge.current) { hinge.current.rotation.x = MathUtils.damp(hinge.current.rotation.x, open, beast === 'molten' ? 9 : 22, delta); hinge.current.rotation.z = beast === 'dredge' ? hinge.current.rotation.x * 0.08 : -0.1 - hinge.current.rotation.x * 0.16; if (beast === 'coil') dangle(hinge.current, delta, t) }
    // Every so often a servo in its neck sticks, and lets go. The other two are only heavy.
    if (head.current) head.current.rotation.z = beast !== 'peanut' && !hasWires(beast) ? Math.sin(t * 0.43) * 0.05 + Math.sin(t * 0.97) * 0.02 : Math.sin(t * 0.9) > 0.985 ? Math.sin(t * 47) * 0.05 : MathUtils.damp(head.current.rotation.z, 0.05, 6, delta)
    if (!lamp || beast === 'coil') return
    const on = hasWires(beast) ? bulbAt(t, 0, charged.value) * 1.4 : beast === 'molten' ? 0.8 + Math.sin(t * 1.3) * 0.12 + Math.sin(t * 7.1) * 0.05 + Math.min(1, loud()) * 0.6 : beast === 'guard' ? 0.85 + Math.sin(t * 2.1) * 0.1 : Math.sin(t * 1.9) + Math.sin(t * 3.7 + 1) > 1.25 ? (Math.sin(t * 71) > 0.2 ? 0.7 : 0.04) : 0.55 + Math.sin(t * 90) * 0.05
    bulb.current?.color.setRGB(2.6 * on, 1.15 * on, 0.34 * on); if (glow.current) glow.current.intensity = lamp.bright * on
  })
  return <group ref={head} scale={scale}>
    <Piece beast={beast} of="shell" /><Piece beast={beast} of="works" />
    {beast === 'gantry' && <RedEyes at={SOCKETS} big={0.82} />}{beast === 'enforcer' && <WalkSign />}{beast === 'outlaw' && <HatAndVisor />}{beast === 'guard' && <EyeSlit line={SLIT} tall={0.013} colour="#2f86ff" />}
    {WITHIN[beast] && <Within beast={beast} loud={loud} />}
    {/* The one that still has a filament in it */}
    {lamp?.bulb && <mesh position={[...lamp.at]} raycast={nothing}><sphereGeometry args={[0.012, 10, 8]} /><meshBasicMaterial ref={bulb} color="#f0a040" /></mesh>}
    {/* A long way back, and very small, and looking at you */}
    {beast === 'coil' && SIDES.map(x => <group key={x} position={[x * 0.057, 0.036, 0.047]}><mesh raycast={nothing}><sphereGeometry args={[0.0042, 10, 8]} /><meshBasicMaterial color={PINHOLE} toneMapped={false} /></mesh><mesh position={[0, 0, 0.002]} raycast={nothing}><circleGeometry args={[0.02, 16]} /><meshBasicMaterial map={halo()} color="#aebcd0" transparent opacity={0.55} blending={AdditiveBlending} depthWrite={false} fog={false} toneMapped={false} /></mesh></group>)}
    {lamp && <pointLight ref={glow} position={[lamp.at[0], lamp.at[1], lamp.at[2] + 0.036]} color={lamp.colour} intensity={lamp.bright} distance={0.9} decay={2} />}
    {beast === 'gunner' ? <LooseJaw loud={loud} /> : <group ref={hinge} position={[...PLANS[beast].hinge]}><Piece beast={beast} of="jaw" />{beast === 'outlaw' && <Ember loud={loud} indoors={indoors} />}</group>}
  </group>
}

/** Breaths a second. The big ones take their time over it. */
const BREATH: Record<Beast, number> = { peanut: 0.42, molten: 0.27, dredge: 0.21, coil: 0.5, gantry: 0.3, gunner: 0.38, subject09: 0.62, enforcer: 0.25, outlaw: 0.31, guard: 0.23 }
/** Where the winch is, on whoever has one, in front of the middle of him */
const WINCH = new Vector3(0, -0.035, 0.175), DRUM = 0.075
/** Everything between its neck and where its legs would be, if there were any. Faces +Z. `wound` is how many metres of chain are out. */
export function MonsterTrunk({ beast, wound, over }: { beast: Beast; wound?: () => number; /** The Royal Knight: how high his eyes are, and how high they are when he is only standing there. Metres. */ over?: () => { stands: number; over: number } }) {
  const trail = useRef<Group>(null), winch = useRef<Group>(null), chest = useRef<Group>(null), indoors = useContext(Indoors)
  useFrame(({ clock }) => { const t = clock.elapsedTime; if (!indoors) dries(performance.now())
    // In, held, and out again quicker than it went in. None of them have anything to put it in.
    if (chest.current) { const go = t * BREATH[beast] % 1, full = go < 0.55 ? MathUtils.smoothstep(go, 0, 0.42) : 1 - MathUtils.smoothstep(go, 0.55, 0.86); chest.current.scale.set(1 + full * 0.018, 1 + full * 0.012, 1 + full * 0.04); chest.current.position.y = full * 0.006 }
    if (trail.current) { trail.current.rotation.x = 0.25 + Math.sin(t * 1.7) * 0.09; trail.current.rotation.z = Math.sin(t * 1.1) * 0.1 } if (winch.current) winch.current.rotation.x = t * 0.55 + Math.sin(t * 2.3) * 0.12 + (wound?.() ?? 0) / DRUM })
  return <group scale={PLANS[beast].scale}><group ref={chest}><Piece beast={beast} of="trunk" /></group>{beast === 'gantry' && <NeonSign />}{beast === 'dredge' && <group ref={winch} position={WINCH}><Piece beast={beast} of="winch" /></group>}{beast === 'outlaw' ? <Below indoors={indoors} /> : <group ref={trail} position={[0, -0.6, -0.12]}><Piece beast={beast} of="tail" /></group>}{beast === 'guard' && <KnightWings over={over} />}</group>
}

/** Chain from his chest, along his arm, and out to wherever the anchor has got to. All of it is in the world's own metres. */
const LINKS = 320, LINK = 0.082
interface Slung { chest: Vector3; wrist: Vector3; /** None while it is on his arm */ loose: { at: Vector3; aim: Vector3 } | null }
export function AnchorChain({ slung }: { slung: () => Slung | null }) {
  const anchor = useRef<Group>(null), links = useRef<Array<InstancedMesh | null>>([]), pieces = beastPart('dredge', 'link'), indoors = useContext(Indoors), k = PLANS.dredge.scale
  const [m] = useState(() => ({ matrix: new Matrix4(), turn: new Quaternion(), roll: new Quaternion(), at: new Vector3(), way: new Vector3(), end: new Vector3(), ring: new Vector3(), size: new Vector3(k, k, k) }))
  useFrame(({ clock }) => {
    const now = slung(), body = anchor.current
    if (body) body.visible = !!now?.loose
    let n = 0
    // Laid from the far end back, so the chain goes out with the anchor instead of growing
    const lay = (a: Vector3, b: Vector3, sag: number, sway: number) => {
      const far = a.distanceTo(b), many = Math.min(LINKS - n, Math.floor(far / LINK)); m.way.copy(b).sub(a).normalize()
      for (let i = 0; i < many; i++, n++) { const t = i * LINK / far, c = 4 * t * (1 - t), slope = 4 * (1 - 2 * t) / far; m.at.copy(a).addScaledVector(m.way, i * LINK); m.at.y -= sag * c; m.at.x += sway * c * Math.sin(t * 17 + clock.elapsedTime * 21); m.end.copy(m.way); m.end.y -= sag * slope; m.turn.setFromUnitVectors(UP, m.end.normalize()).multiply(m.roll.setFromAxisAngle(UP, n % 2 ? Math.PI / 2 : 0)); m.matrix.compose(m.at, m.turn, m.size); for (const l of links.current) l?.setMatrixAt(n, m.matrix) }
    }
    if (now) {
      if (now.loose && body) { body.position.copy(now.loose.at); body.quaternion.setFromUnitVectors(AHEAD, now.loose.aim); m.ring.copy(now.loose.aim).multiplyScalar(-0.24 * k).add(now.loose.at); lay(m.ring, now.wrist, Math.min(0.5, m.ring.distanceTo(now.wrist) * 0.045), 0.03) }
      lay(now.wrist, now.chest, now.loose ? 0.05 : 0.2, now.loose ? 0.012 : 0)
    }
    for (const l of links.current) if (l) { l.count = n; l.visible = n > 0; l.instanceMatrix.needsUpdate = true }
  })
  return <group name="anchor-chain"><group ref={anchor} visible={false}><group scale={k}><Piece beast="dredge" of="anchor" /></group></group>
    {pieces.map(({ skin, shape }, i) => <instancedMesh key={i} ref={node => { links.current[i] = node }} args={[shape, wear(skin, indoors), LINKS]} frustumCulled={false} raycast={nothing} />)}
  </group>
}

/** Stretches a limb from one joint to the next */
export function stretch(node: Group | null, a: Vector3, b: Vector3, along: Vector3, thick = 1) {
  if (!node) return
  along.copy(b).sub(a)
  const long = Math.max(along.length(), 0.001)
  node.position.copy(a).add(b).multiplyScalar(0.5); node.quaternion.setFromUnitVectors(UP, along.divideScalar(long)); node.scale.set(thick, long, thick)
}
/** Where an arm meets a hand: behind it, whichever way the hand is turned */
export const wristOf = (beast: Beast, index: number, hand: Vector3, turn: Quaternion, out: Vector3, shrunk = 1) => out.set(0, 0, PLANS[beast].cuff[index] * PLANS[beast].scale * shrunk).applyQuaternion(turn).add(hand)
/** How thick what turns in the end of an arm is, next to an elbow */
const JOINT = { peanut: 0.72, molten: 0.86, dredge: 0.82, coil: 0, gantry: 0.58, gunner: 0.8, subject09: 0.62, enforcer: 0.7, outlaw: 0, guard: 0.72 } as const
/** Gunner has one arm of his own, and so does Subject-09. The other is what the gun, or the saw, is on. */
export const armOf = (beast: Beast, right: boolean, part: 'upper' | 'fore' | 'elbow'): BeastPart => (beast === 'gunner' || beast === 'subject09') && right ? ({ upper: 'stub', fore: 'brace', elbow: 'knuckle' } as const)[part] : /** The Outlaw's is his own arm, as far as the elbow */ beast === 'outlaw' && right && part === 'fore' ? 'brace' : part
export const Limb = ({ beast, of, place }: { beast: Beast; of: BeastPart; place: (node: Group | null) => void }) => <group ref={place}><Piece beast={beast} of={of} /></group>

export const HALF_TURN = new Quaternion().setFromAxisAngle(UP, Math.PI)

/** Whoever is the Monster, as everybody else sees them. Stands wherever they really are, in the world's own metres. */
export function MonsterBody({ player, players, own = false, as, tag, shrunk = 1, floor = mallFloor, indoors = false }: { player: NetworkPlayer; players: ReadonlyMap<string, NetworkPlayer>; own?: boolean; /** Only dressed as it */ as?: Beast; /** Written over it, when it is only somebody dressed up */ tag?: string; /** Next to how big it really is */ shrunk?: number; floor?: (at: Vector3) => number; indoors?: boolean }) {
  // Dressed as one, everything is worked out as big as it really is and then made smaller, all at once
  const beast = as ?? (mallRun.match.monster === player.id ? mallRun.match.beast : player.beast ?? 'peanut')
  if (beast === 'subject09') return <Indoors.Provider value={indoors}><group scale={shrunk}><SubjectBody player={player} players={players} own={own} as={as && 'subject09'} tag={tag} shrunk={shrunk} floor={floor} /></group></Indoors.Provider>
  return <Indoors.Provider value={indoors}><group scale={shrunk}><BodyOf player={player} players={players} own={own} as={as} tag={tag} shrunk={shrunk} floor={floor} /></group></Indoors.Provider>
}
const smaller = ({ position, ...rest }: NetworkPlayer['head'], k: number) => ({ ...rest, position: position.map(n => n / k) as [number, number, number] })
/** Everything about somebody that is a place, in the bigger world their costume is worked out in */
export const grown = (p: NetworkPlayer, k: number): NetworkPlayer => k === 1 ? p : { ...p, head: smaller(p.head, k), leftHand: smaller(p.leftHand, k), rightHand: smaller(p.rightHand, k), hunt: p.hunt && { ...p.hunt, claws: p.hunt.claws?.map(c => c && { ...c, at: c.at.map(n => n / k) as [number, number, number] }) as NonNullable<typeof p.hunt.claws> } }
function BodyOf({ player, players, own, as, tag, shrunk, floor }: { player: NetworkPlayer; players: ReadonlyMap<string, NetworkPlayer>; own: boolean; as?: Beast; tag?: string; shrunk: number; floor: (at: Vector3) => number }) {
  const beast = as ?? (mallRun.match.monster === player.id ? mallRun.match.beast : player.beast ?? 'peanut'), plan = PLANS[beast], k = plan.scale
  useBeast(beast)
  const root = useRef<Group>(null), head = useRef<Group>(null), trunk = useRef<Group>(null)
  const uppers = useRef<Array<Group | null>>([]), fores = useRef<Array<Group | null>>([]), elbows = useRef<Array<Group | null>>([]), hands = useRef<Array<Group | null>>([])
  const state = useRef({ placed: false, stride: 0, speed: 0, foot: 0, loud: 0, curl: [[0, 0, 0], [0, 0, 0]] as [Curl, Curl], tight: [0, 0], roared: 0, pump: 0, buzzed: 0, high: { stands: 0, over: 0 } })
  const v = useMemo(() => ({ at: new Vector3(), last: new Vector3(), shoulder: new Vector3(), elbow: new Vector3(), wrist: new Vector3(), along: new Vector3(), turn: new Quaternion(), body: new Quaternion(), look: new Euler(), feet: new Vector3(), slung: { chest: new Vector3(), wrist: new Vector3(), loose: null } as Slung, loose: { at: new Vector3(), aim: new Vector3(0, 0, -1) }, fresh: false, arms: [springAt(), springAt()] as [SpringAt, SpringAt], wires: [wireAt(), wireAt()] as [WireAt, WireAt], flung: [0, 1].map(() => ({ at: new Vector3(), aim: new Vector3(0, 0, -1) })), grip: [new Vector3(), new Vector3()] as [Vector3, Vector3], wrists: [new Vector3(), new Vector3()], short: [false, false], shoulders: [new Vector3(), new Vector3()] }), [])
  useEffect(() => { if (own) return; mallRun.grips.set(player.id, v.grip); return () => { if (mallRun.grips.get(player.id) === v.grip) mallRun.grips.delete(player.id); drawnGuns.delete(player.id) } }, [own, player.id, v])
  useFrame(({ camera }, delta) => {
    const h = head.current, b = trunk.current, s = state.current, live = grown(players.get(player.id) ?? player, shrunk)
    if (!h || !b) return
    const follow = s.placed ? Math.min(1, delta * 24) : 1
    // It was somewhere else entirely a moment ago
    if (s.placed && v.at.set(...live.head.position).distanceTo(h.position) > 6) s.placed = false
    v.last.copy(h.position)
    h.position.lerp(v.at.set(...live.head.position), follow); h.quaternion.slerp(v.turn.set(...live.head.rotation), follow)
    s.loud = live.speaking
    const away = camera.getWorldPosition(v.at).divideScalar(shrunk).distanceTo(h.position) * shrunk
    if (root.current) root.current.visible = (own || away > 0.6) && !(live.hunt?.burst || live.hunt?.dead || live.limbs?.out)
    if (!own) vrMultiplayer.setVoiceDistance(player.id, away)
    v.look.setFromQuaternion(h.quaternion, 'YXZ')
    const moved = s.placed ? Math.hypot(h.position.x - v.last.x, h.position.z - v.last.z) : 0
    s.speed = MathUtils.damp(s.speed, moved / Math.max(delta, 0.001), 6, delta); s.stride += moved * 1.7
    v.body.setFromAxisAngle(UP, v.look.y)
    const ground = floor(v.feet.set(h.position.x, h.position.y - 1, h.position.z).multiplyScalar(shrunk)) / shrunk, lean = Math.min(0.5, s.speed * 0.07); s.high.stands = EYE_HEIGHT * (as ? 1 : BEASTS[beast].size); s.high.over = (h.position.y - ground) * shrunk
    if (own ? mallRun.aloft : live.hunt?.aloft) s.high.over = Math.max(s.high.over, s.high.stands + 2) // Skimming the floor is still flying
    // Low down, the rest of it trails out behind
    const low = MathUtils.clamp(1 - (h.position.y - ground) / 1.65, 0, 1)
    b.position.set(0, -plan.hang.down * k * (1 - low * 0.55), plan.hang.back * k + low * 0.5).applyQuaternion(v.body).add(h.position)
    b.quaternion.slerp(v.turn.setFromEuler(v.look.set(-lean - low * 0.8, v.look.y, Math.sin(s.stride) * 0.05, 'YXZ')), s.placed ? follow * 0.6 : 1)
    SIDES.forEach((side, i) => {
      const hand = hands.current[i], net = side < 0 ? live.leftHand : live.rightHand, reach = live.hunt?.reach[i] ?? 0
      if (!hand) return
      if (net.visible) { v.at.set(...net.position); v.turn.set(...net.rotation) } else {
        // On a keyboard it walks on its knuckles, and throws an arm out when it goes for somebody
        // While it is falling there is no floor in reach, and its arms only hang
        const swing = Math.sin(s.stride + (i ? Math.PI : 0)), lift = Math.max(0, Math.cos(s.stride + (i ? Math.PI : 0))) * Math.min(1, s.speed * 0.4)
        v.at.set(side * 0.62 * k, 0, -0.5 * k - swing * Math.min(0.55, s.speed * 0.14)).applyQuaternion(v.body).add(h.position); v.at.y = Math.max(ground, h.position.y - 2.4 * k) + (beast === 'peanut' ? 0.1 : 0.16) + lift * 0.32
        // He is not standing on anything, so he does not need them for that
        if (hasWires(beast)) v.at.set(side * (0.72 + Math.sin(s.stride * 0.5 + i) * 0.04) * k, (-0.62 + Math.sin(performance.now() / 900 + i * 2) * 0.05) * k, (-0.62 - swing * Math.min(0.2, s.speed * 0.05)) * k).applyQuaternion(v.body).add(h.position)
        // He is off the floor as well, and holds them out in front of him, a bit apart
        if (beast === 'guard') v.at.set(side * (0.56 + Math.sin(s.stride * 0.5 + i) * 0.02) * k, (-0.66 + Math.sin(performance.now() / 1100 + i * 2) * 0.03) * k, (-0.56 - swing * Math.min(0.12, s.speed * 0.03)) * k).applyQuaternion(v.body).add(h.position)
        if ((beast === 'gunner' || beast === 'outlaw') && i) v.at.set(0.44 * k, -0.42 * k, -0.42 * k).applyQuaternion(h.quaternion).add(h.position)
        v.elbow.set(side * 0.16, -0.22, -1.25 * k).applyQuaternion(h.quaternion).add(h.position); if (beast !== 'gunner' && beast !== 'outlaw' || !i) v.at.lerp(v.elbow, reach)
        if ((beast === 'gunner' || beast === 'outlaw') && i) v.turn.copy(h.quaternion); else v.turn.setFromEuler(v.look.set(MathUtils.lerp(-0.5, v.look.setFromQuaternion(h.quaternion, 'YXZ').x + 0.2, reach), v.look.y, 0, 'YXZ'))
      }
      hand.position.lerp(v.at, follow); hand.quaternion.slerp(v.turn, follow)
      const short = !!((own ? mallRun.lacked : live.hunt?.lacks ?? 0) & 1 << i); for (const n of [hand, uppers.current[i], fores.current[i], elbows.current[i]]) if (n) n.visible = !short; v.short[i] = short
      // Open on the way out, shut on whatever it finds
      s.curl[i] = live.hunt?.curl[i] ?? s.curl[i]
      v.shoulder.set(-side * plan.shoulder.x, plan.shoulder.y, plan.shoulder.z).multiplyScalar(k).applyQuaternion(HALF_TURN).applyQuaternion(b.quaternion).add(b.position)
      v.elbow.set(side * 0.34, -0.16, 0.3).multiplyScalar(k).applyQuaternion(b.quaternion).addScaledVector(v.shoulder, 0.5).addScaledVector(hand.position, 0.5)
      v.shoulders[i].copy(v.shoulder)
      stretch(uppers.current[i], v.shoulder, v.elbow, v.along, k); stretch(fores.current[i], v.elbow, wristOf(beast, i, hand.position, hand.quaternion, v.wrist), v.along, k); elbows.current[i]?.position.copy(v.elbow)
      if (slings(beast) || latches(beast)) {
        const arm = v.arms[i], wired = hasWires(beast), out = live.hunt?.claws?.[i], fly = v.flung[i]
        arm.wound = own ? mallRun.coil[i].wound : live.hunt?.wound?.[i] ?? 0
        arm.shoulder.copy(v.shoulder); arm.elbow.copy(v.elbow); arm.wrist.copy(v.along.set(0, 0, 0.1 * k + DRAWN * k * arm.wound).applyQuaternion(hand.quaternion)).add(hand.position)
        if (!wired) hand.position.addScaledVector(v.along.set(0, 0, 1).applyQuaternion(hand.quaternion), DRAWN * k * arm.wound * Math.min(1, delta * 24))
        if (out) { v.at.set(...out.at); v.along.set(...out.aim); if (arm.loose) { fly.at.lerp(v.at, Math.min(1, delta * 20)); fly.aim.lerp(v.along, Math.min(1, delta * 14)).normalize() } else { fly.at.copy(hand.position).lerp(v.at, 0.4); fly.aim.copy(v.along) } if (!arm.loose && !own) from({ x: hand.position.x, y: hand.position.y, z: hand.position.z }, () => (wired ? playWireSound : playSpringLaunchSound)(Math.max(0, 1 - away / 48))); arm.loose = fly } else { if (arm.loose && !own) from({ x: hand.position.x, y: hand.position.y, z: hand.position.z }, () => (wired ? playZapSound : playClampSound)(Math.max(0, (wired ? 0.3 : 0.6) - away / 40))); arm.loose = null }
        // Everybody ought to get to hear one being wound, and have a moment to do something about it
        if (latches(beast)) { const now = performance.now(); if (!own && arm.loose && now - s.buzzed > 240) { s.buzzed = now; from({ x: hand.position.x * shrunk, y: hand.position.y * shrunk, z: hand.position.z * shrunk }, () => playBuzzSound(Math.max(0, 1 - away / 26))) } } else if (!own && arm.wound > s.tight[i] + 0.09) { s.tight[i] = arm.wound; from({ x: hand.position.x, y: hand.position.y, z: hand.position.z }, () => (wired ? playChargeSound : playSpringCreakSound)(Math.max(0, 1 - away / 30) * (0.35 + 0.65 * arm.wound))) } else if (arm.wound < s.tight[i]) s.tight[i] = arm.wound
        if (wired) { const w = v.wires[i]; splitOf(hand.position, hand.quaternion, k * plan.hand, w); w.wound = arm.wound; w.loose = arm.loose; if (i) charged.value = Math.max(v.arms[0].loose || v.arms[1].loose ? 1 : 0, v.arms[0].wound, v.arms[1].wound) }
      }
      if (hooks(beast)) {
        // Wherever each hook has got to. It goes faster than anybody is told about, so it catches up with itself in between.
        const arm = v.arms[i], out = live.hunt?.claws?.[i], fly = v.flung[i]
        v.wrists[i].copy(hand.position)
        if (out) { v.at.set(...out.at); v.along.set(...out.aim); if (arm.loose) { fly.at.lerp(v.at, Math.min(1, delta * 20)); fly.aim.lerp(v.along, Math.min(1, delta * 14)).normalize() } else { fly.at.copy(hand.position).lerp(v.at, 0.4); fly.aim.copy(v.along); if (!own) from({ x: hand.position.x * shrunk, y: hand.position.y * shrunk, z: hand.position.z * shrunk }, () => playAnchorSound(Math.max(0, 0.9 - away / 60))) } arm.loose = fly } else { if (arm.loose && !own) from({ x: hand.position.x * shrunk, y: hand.position.y * shrunk, z: hand.position.z * shrunk }, () => playClampSound(Math.max(0, 0.5 - away / 40))); arm.loose = null }
      }
      if (!own) { v.grip[i].copy(v.arms[i].loose?.at ?? hand.position).multiplyScalar(shrunk); if (!as) mallRun.hands[i].copy(v.grip[i]) }
    })
    s.pump = own ? mallRun.gun.slide : live.hunt?.pump ?? 0
    if (beast === 'outlaw') { const hand = hands.current[1]; if (!own && hand) { const news = gunOf(player.id).step(performance.now(), delta); if (news && news !== 'bang') from({ x: hand.position.x * shrunk, y: hand.position.y * shrunk, z: hand.position.z * shrunk }, () => (news === 'cock' ? playCockSound : news === 'out' ? playDrumOutSound : news === 'spill' ? playEmptiesSound : playDrumHomeSound)(Math.max(0, 1 - away / 34) ** 1.3)) } }
    if (!own && beast === 'molten' && mallRun.shape !== 'molten') { const hot = live.hunt?.hot ?? 0, now = performance.now(), hand = hands.current[1]; if (hot > mallRun.hot + 0.002 && now - s.roared > 700 && hand) { s.roared = now; from({ x: hand.position.x, y: hand.position.y, z: hand.position.z }, () => playHeatSound(Math.max(0, 1 - away / 22) * (0.35 + hot * 0.5))) } mallRun.hot = MathUtils.damp(mallRun.hot, hot, 12, delta) }
    if (beast === 'dredge') {
      const loose = live.hunt?.anchor, { slung } = v
      slung.chest.set(0, WINCH.y, -WINCH.z).multiplyScalar(k).applyQuaternion(b.quaternion).add(b.position); if (hands.current[1]) slung.wrist.copy(hands.current[1].position)
      // It is thrown faster than anybody is told about, so it catches up with itself in between
      if (loose) { v.at.set(...loose.at); v.elbow.set(...loose.aim); if (slung.loose) { v.loose.at.lerp(v.at, Math.min(1, delta * 20)); v.loose.aim.lerp(v.elbow, Math.min(1, delta * 14)).normalize() } else { v.loose.at.copy(slung.wrist).lerp(v.at, 0.4); v.loose.aim.copy(v.elbow) } slung.loose = v.loose } else slung.loose = null
    }
    // You hear it coming
    const foot = Math.floor(s.stride / Math.PI)
    if (foot !== s.foot) { s.foot = foot; if (!own && s.placed && s.speed > 0.6 && s.speed < 20) from({ x: h.position.x * shrunk, y: (ground + 0.1) * shrunk, z: h.position.z * shrunk }, () => (hasWires(beast) ? playChargeSound : beast === 'outlaw' ? playBurnerSound : playStompSound)(Math.max(0, 1 - away / 26) ** 1.5 * (hasWires(beast) ? 0.4 : 0.7) * (as ? 0.45 : 1))) }
    // The jumper cables are still live, whatever it is they were jumping
    if (beast === 'enforcer' && away < 26 && Math.random() < delta * 1.6) { const [x, y, z] = CLAMPS[Math.random() < 0.5 ? 0 : 1]; v.at.set(-x, y, -z).multiplyScalar(k).applyQuaternion(b.quaternion).add(b.position).multiplyScalar(shrunk); sparks(v.at, v.along.set(0, -0.4, 0), 5, 1.8) }
    s.placed = true
  })
  /** The shoulder one of its arms was on, in the world, for as long as it has not got one */
  const stub = (i: number) => (seat: Vector3, way: Vector3) => { const b = trunk.current; if (!v.short[i] || !b || !root.current?.visible) return false; seat.copy(v.shoulders[i]); way.set(SIDES[i], -0.1, 0).applyQuaternion(b.quaternion); return true }
  const wound = () => v.slung.loose ? v.slung.loose.at.distanceTo(v.slung.wrist) : 0
  return <group ref={root} name="the-monster">
    <group ref={head}><group rotation={[0, Math.PI, 0]} position={[0, 0, 0.12]}><MonsterHead beast={beast} loud={() => state.current.loud} /></group>{tag && !own && <group position={[0, 0.62 * k, 0]} scale={1 / shrunk}><NameTag name={tag} /></group>}</group>
    <group ref={trunk}><group rotation={[0, Math.PI, 0]}><MonsterTrunk beast={beast} wound={wound} over={() => state.current.high} /></group></group>
    {beast === 'dredge' && <AnchorChain slung={() => v.slung} />}
    {beast === 'enforcer' && <TowChains hooks={i => { const loose = v.arms[i].loose; return loose && { from: v.wrists[i], at: loose.at, aim: loose.aim } }} />}
    {beast === 'coil' && <Springs arms={i => v.arms[i]} curl={i => state.current.curl[i]} />}{hasWires(beast) && !own && <Wires arms={i => v.wires[i]} />}
    {([0, 1] as const).map(i => <OpenWound key={i} at={stub(i)} ground={{ contact: () => null, floor: at => floor(at) / shrunk }} radius={0.1 * k} size={k} shrunk={shrunk} />)}
    {SIDES.map((side, i) => <group key={side}>
      <Limb beast={beast} of={armOf(beast, side > 0, 'upper')} place={node => { uppers.current[i] = node }} /><Limb beast={beast} of={armOf(beast, side > 0, 'fore')} place={node => { fores.current[i] = node }} /><Limb beast={beast} of={armOf(beast, side > 0, 'elbow')} place={node => { elbows.current[i] = node }} />
      <group ref={node => { hands.current[i] = node }}><ClawHand beast={beast} side={side} curl={() => state.current.curl[i]} gone={() => beast === 'coil' || beast === 'enforcer' ? !!v.arms[i].loose : !!v.slung.loose} split={() => v.arms[i].loose ? 1 : v.arms[i].wound} pump={() => state.current.pump} six={own ? ownSix : () => gunOf(player.id)} /></group>
    </group>)}
  </group>
}

/** Its own arms on a flat screen, hung from the view. */
export function MonsterViewArms({ beast, camera: lens }: { beast: Beast; camera: RefObject<PerspectiveCamera | null> }) {
  const k = PLANS[beast].scale
  useBeast(beast)
  const root = useRef<Group>(null), uppers = useRef<Array<Group | null>>([]), fores = useRef<Array<Group | null>>([]), elbows = useRef<Array<Group | null>>([]), hands = useRef<Array<Group | null>>([])
  const [s] = useState(() => ({ stride: 0, last: new Vector3(), speed: 0, a: new Vector3(), b: new Vector3(), c: new Vector3(), wrist: new Vector3(), along: new Vector3(), at: new Vector3(), turn: new Euler(), arms: [springAt(), springAt()] as [SpringAt, SpringAt], flung: [0, 1].map(() => ({ at: new Vector3(), aim: new Vector3() })), back: new Quaternion() }))
  useFrame(({ camera, gl, clock }, delta) => {
    const node = root.current
    if (!node) return
    node.visible = !gl.xr.isPresenting && !!lens.current && !mallRun.burstUntil
    if (!node.visible) return
    camera.getWorldPosition(s.at); camera.getWorldQuaternion(node.quaternion); node.position.copy(s.at)
    const moved = Math.min(0.5, Math.hypot(s.at.x - s.last.x, s.at.z - s.last.z)); s.last.copy(s.at); s.stride += moved * 1.7; s.speed = MathUtils.damp(s.speed, moved / Math.max(delta, 0.001), 6, delta)
    SIDES.forEach((side, i) => {
      const hand = hands.current[i], reach = mallRun.reach[i], swing = Math.sin(s.stride + (i ? Math.PI : 0)) * Math.min(1, s.speed * 0.25)
      if (!hand) return
      const short = mallRun.lacks(i as 0 | 1); for (const n of [hand, uppers.current[i], fores.current[i], elbows.current[i]]) if (n) n.visible = !short
      s.a.set(side * 0.52, -0.5, 0.18)
      s.c.set(side * MathUtils.lerp(0.5, 0.1, reach), MathUtils.lerp(-0.44 + Math.sin(clock.elapsedTime * 1.3 + i) * 0.014 - Math.max(0, swing) * 0.1, -0.12, reach), MathUtils.lerp(-0.78 - swing * 0.22, -1.32, reach))
      s.b.copy(s.a).lerp(s.c, 0.5); s.b.x += side * 0.24; s.b.y -= 0.12
      // Leans back on whatever it is pulling, and shakes with it
      const strain = mallRun.strain[i]
      s.c.z += strain * 0.3; s.c.y += strain * 0.08; s.c.x += side * strain * 0.1 + Math.sin(clock.elapsedTime * 47) * 0.008 * strain
      const gunner = beast === 'gunner', six = beast === 'outlaw' && !!i, racking = gunner && mallRun.gun.gripped
      // The gun is held out in front, and the other hand goes to it when it is wanted
      if (gunner && i) s.c.set(0.36 + Math.sin(clock.elapsedTime * 1.1) * 0.006, -0.36 + Math.sin(clock.elapsedTime * 1.4) * 0.007 + mallRun.kick * 0.1 - Math.max(0, swing) * 0.03, -0.5 + mallRun.kick * 0.3)
      // So is the other one, and it jumps a good deal more
      if (six) s.c.set(0.4 + Math.sin(clock.elapsedTime * 1.1) * 0.006, -0.4 + Math.sin(clock.elapsedTime * 1.4) * 0.008 + mallRun.six.kick * 0.13 - Math.max(0, swing) * 0.03 - mallRun.six.out * 0.05, -0.66 + mallRun.six.kick * 0.34 - Math.sin(Math.min(1, mallRun.six.twirl / 12) * Math.PI) * 0.12)
      if (racking && !i) s.c.set(0.36 - 0.05, -0.44, -0.5 + (PUMP.at.z + mallRun.gun.slide * PUMP.travel) * GUN_SIZE + 0.05)
      // The saw goes where it is looking, and shakes the whole arm
      const saw = beast === 'subject09' && i ? mallRun.saw : 0; if (saw) { s.along.set(0.3 + (Math.random() - 0.5) * 0.007 * saw, -0.34 + (Math.random() - 0.5) * 0.007 * saw, -0.62); s.c.lerp(s.along, saw) }
      hand.position.copy(s.c); if (saw > 0.3) hand.rotation.set(0.05, 0.1, 0.1); else if (gunner && i) hand.rotation.set(mallRun.kick * 0.5, 0.045, 0); else if (six) hand.rotation.set(mallRun.six.kick * 0.42 + mallRun.six.out * 0.3, 0.05 + mallRun.six.out * 0.34, 0); else if (racking) hand.rotation.set(0.3, -0.9, 1.2); else hand.rotation.set(MathUtils.lerp(0.12, 0.35, reach), side * MathUtils.lerp(0.2, 0.32, reach), side * MathUtils.lerp(0.3, 0.7, reach))
      stretch(uppers.current[i], s.a, s.b, s.along, k); stretch(fores.current[i], s.b, wristOf(beast, i, hand.position, hand.quaternion, s.wrist), s.along, k); elbows.current[i]?.position.copy(s.b)
      node.updateWorldMatrix(true, true)
      hand.getWorldPosition(mallRun.fists[i]); mallRun.hands[i].copy(mallRun.fists[i])
      if (hooks(beast) && mallRun.tow[i].out) mallRun.hands[i].copy(mallRun.tow[i].at)
      if (!slings(beast) && !latches(beast)) return
      const own = mallRun.coil[i], arm = s.arms[i], fly = s.flung[i], shake = own.wound > 0.05 ? own.wound * 0.012 : 0
      // Pointed where he is looking, and drawn back as far as it will go
      hand.rotation.set(MathUtils.lerp(0.12, 0.02, reach), side * MathUtils.lerp(0.2, 0.06, reach), side * MathUtils.lerp(0.3, 0.12, reach))
      if (own.wound) { hand.position.z += own.wound * 0.42; hand.position.x += side * (own.wound * 0.16 + Math.sin(clock.elapsedTime * 71) * shake); hand.position.y += Math.sin(clock.elapsedTime * 57) * shake - own.wound * 0.05 }
      arm.wound = own.wound; arm.shoulder.copy(s.a); arm.elbow.copy(s.b); arm.wrist.copy(s.along.set(0, 0, 0.12 * k).applyEuler(hand.rotation)).add(hand.position)
      if (own.out) { fly.at.copy(own.at); node.worldToLocal(fly.at); fly.aim.copy(own.aim).applyQuaternion(s.back.copy(node.quaternion).invert()); arm.loose = fly; mallRun.hands[i].copy(own.at) } else arm.loose = null
    })
  })
  return <group ref={firstPersonOnly.ref} name="own-arms"><group ref={root}>{SIDES.map((side, i) => <group key={side}>
    <Limb beast={beast} of={armOf(beast, side > 0, 'upper')} place={node => { uppers.current[i] = node }} /><Limb beast={beast} of={armOf(beast, side > 0, 'fore')} place={node => { fores.current[i] = node }} /><Limb beast={beast} of={armOf(beast, side > 0, 'elbow')} place={node => { elbows.current[i] = node }} />
    <group ref={node => { hands.current[i] = node }}><ClawHand beast={beast} side={side} curl={() => mallRun.curl[i]} gone={() => beast === 'enforcer' ? mallRun.tow[i].out : beast === 'coil' ? mallRun.coil[i].out : mallRun.thrown.out} split={() => mallRun.coil[i].out ? 1 : mallRun.coil[i].wound} pump={() => mallRun.gun.slide} /></group>
  </group>)}{beast === 'coil' && <Springs arms={i => s.arms[i]} curl={i => mallRun.curl[i]} />}<pointLight position={[0, 0.1, -0.4]} color={beast === 'peanut' ? '#ffb48a' : beast === 'molten' ? '#d8d2cc' : '#b9c4bd'} intensity={beast === 'peanut' ? 1.1 : 0.6} distance={4} decay={1.8} /></group></group>
}

/** His own chain, however he is being played: from under his chin to the end of his arm, and out to whatever he threw it at */
export function OwnChain() {
  const [v] = useState(() => ({ slung: { chest: new Vector3(), wrist: new Vector3(), loose: null } as Slung, turn: new Quaternion(), look: new Euler() }))
  useBeast('dredge')
  useFrame(({ camera }) => { v.look.setFromQuaternion(camera.getWorldQuaternion(v.turn), 'YXZ'); camera.getWorldPosition(v.slung.chest); v.slung.chest.x -= Math.sin(v.look.y) * 0.1; v.slung.chest.z -= Math.cos(v.look.y) * 0.1; v.slung.chest.y -= 0.9; v.slung.wrist.copy(mallRun.hands[1]); v.slung.loose = mallRun.thrown.out ? mallRun.thrown : null }, 0)
  return <group ref={firstPersonOnly.ref}><AnchorChain slung={() => v.slung} /></group>
}
/** Both of The Enforcer's, for whoever he is, out of wherever his arms stop */
export const OwnHooks = () => <group ref={firstPersonOnly.ref}><TowChains hooks={i => { const hook = mallRun.tow[i]; return hook.out ? { from: mallRun.fists[i], at: hook.at, aim: hook.aim } : null }} /></group>
/** Coil's arms in a headset: from where his shoulders ought to be to wherever his hands really are. A flat screen has its own. */
export function OwnSprings() {
  const [v] = useState(() => ({ arms: [springAt(), springAt()] as [SpringAt, SpringAt], turn: new Quaternion(), look: new Euler(), at: new Vector3(), on: false })), k = PLANS.coil.scale
  useBeast('coil')
  useFrame(({ camera, gl }) => {
    v.on = gl.xr.isPresenting
    if (!v.on) return
    v.look.setFromQuaternion(camera.getWorldQuaternion(v.turn), 'YXZ'); v.turn.setFromAxisAngle(UP, v.look.y); camera.getWorldPosition(v.at)
    SIDES.forEach((side, i) => {
      const own = mallRun.coil[i], arm = v.arms[i]
      arm.shoulder.set(side * 0.46 * k, -0.5 * k, 0.2 * k).applyQuaternion(v.turn).add(v.at); arm.wrist.set(0, 0, 0.12 * k + own.wound * DRAWN * k).applyQuaternion(mallRun.aims[i]).add(mallRun.fists[i])
      arm.elbow.set(side * 0.34, -0.16, 0.3).multiplyScalar(k).applyQuaternion(v.turn).addScaledVector(arm.shoulder, 0.5).addScaledVector(arm.wrist, 0.5)
      arm.wound = own.wound; arm.loose = own.out ? own : null
    })
  }, 0)
  return <group ref={firstPersonOnly.ref}><Springs arms={i => v.on ? v.arms[i] : null} curl={i => mallRun.curl[i]} /></group>
}
/** The Gantry's, on its own screen, out of wherever its hands are. In its mirror there is only the one lot. */
export function OwnWires({ beast = 'gantry' }: { beast?: 'gantry' }) {
  const [arms] = useState(() => [wireAt(), wireAt()] as const), [v] = useState(() => ({ turn: new Quaternion(), look: new Vector3() })), k = PLANS[beast].scale * PLANS[beast].hand
  useFrame(({ camera, gl }) => {
    camera.getWorldQuaternion(v.turn); charged.value = Math.max(...mallRun.coil.map(arm => arm.out ? 1 : arm.wound))
    arms.forEach((arm, i) => { const own = mallRun.coil[i]; splitOf(mallRun.fists[i], gl.xr.isPresenting ? mallRun.aims[i] : v.turn, k, arm); arm.wound = own.wound; arm.loose = own.out ? own : null })
  }, 0)
  return <group ref={firstPersonOnly.ref}><Wires arms={i => arms[i]} /></group>
}
/** For a headset: the player's own space is made bigger along with them, so these are cut down by as much. Go where their hands and arms would. */
export function MonsterPalm({ beast, controller, index }: { beast: Beast; controller: Group; index: number }) {
  // Controllers do not say which hand they are until they are picked up
  const [hand, setHand] = useState<0 | 1>(index ? 1 : 0)
  useBeast(beast)
  useFrame(() => { const held = (controller.userData.inputSource as XRInputSource | undefined)?.handedness; if (held === 'left' || held === 'right') { const now = held === 'left' ? 0 : 1; if (now !== hand) setHand(now) } })
  const drawn = useRef<Group>(null)
  // Pulled back towards him as it is wound, whatever his real hand is doing
  useFrame(() => { if (drawn.current) drawn.current.position.z = beast === 'coil' ? mallRun.coil[hand].wound * DRAWN * PLANS.coil.scale : 0 })
  return <group scale={1 / BEASTS[beast].size}><group ref={drawn}><ClawHand beast={beast} side={hand ? 1 : -1} curl={() => mallRun.curl[hand]} gone={() => beast === 'enforcer' ? mallRun.tow[hand].out : beast === 'coil' ? mallRun.coil[hand].out : mallRun.thrown.out} split={() => mallRun.coil[hand].out ? 1 : mallRun.coil[hand].wound} pump={() => mallRun.gun.slide} /></group></group>
}
export function MonsterSleeve({ beast, part, controller, index }: { beast: Beast; part: 'upper' | 'fore' | 'elbow'; controller: Group; index: number }) {
  const k = PLANS[beast].scale / BEASTS[beast].size, [right, setRight] = useState(!!index)
  useBeast(beast)
  useFrame(() => { const held = (controller.userData.inputSource as XRInputSource | undefined)?.handedness; if (held && held !== 'none' && right !== (held === 'right')) setRight(held === 'right') })
  return <group scale={part === 'elbow' ? k : [k, 1, k]}><Piece beast={beast} of={armOf(beast, right, part)} /></group>
}

/** How it holds each hand while it is being looked at */
const held = (beast: Beast, i: number): [number, number, number, 'YXZ'] => beast === 'gunner' && !i ? [0.5, Math.PI + 0.35, 0.05, 'YXZ'] : beast === 'outlaw' ? i ? [0.12, Math.PI - 0.5, 0.1, 'YXZ'] : [0.62, Math.PI + 0.42, 0.06, 'YXZ'] : beast === 'subject09' ? i ? [-1.1, Math.PI, 0.1, 'YXZ'] : [0.86, Math.PI - 0.42, -0.3, 'YXZ'] : beast === 'guard' ? i ? [0.9, Math.PI, -0.9, 'YXZ'] : [-0.6, Math.PI, 0.1, 'YXZ'] : [beast === 'dredge' ? (i ? 0.7 : -0.75) : i ? 0.9 : -0.6, Math.PI, SIDES[i] * 0.2, 'YXZ']
const sawOut = () => 0.9
const RELAXED: Curl = [0.25, 0.25, 0.25], CALM: Curl = [0.12, 0.12, 0.12]
/** Standing about being looked at: for its portrait, under Wear. */
export function MonsterFigure({ beast }: { beast: Beast }) {
  const limbs = useRef<{ u: Array<Group | null>; f: Array<Group | null>; e: Array<Group | null> }>({ u: [], f: [], e: [] }), here = useBeast(beast), plan = PLANS[beast], k = plan.scale
  const pose = useMemo(() => SIDES.map((side, i) => {
    const a = new Vector3(side * plan.shoulder.x, plan.shoulder.y, plan.shoulder.z).multiplyScalar(k), c = beast === 'coil' ? new Vector3(side * (i ? 0.92 : 0.6), i ? -0.08 : -0.5, 0.42).multiplyScalar(k) : hasWires(beast) ? new Vector3(side * (i ? 0.74 : 0.7), i ? 0.3 : -0.34, i ? 0.5 : 0.46).multiplyScalar(k) : beast === 'subject09' ? new Vector3(side * (i ? 0.4 : 0.5), i ? -0.46 : -0.12, i ? 0.22 : 0.3).multiplyScalar(k) : beast === 'outlaw' ? new Vector3(side * (i ? 0.56 : 0.44), i ? -0.4 : -0.02, i ? 0.24 : 0.36).multiplyScalar(k) : beast === 'gunner' ? new Vector3(side * (i ? 0.6 : 0.42), i ? -0.52 : -0.3, i ? 0.4 : 0.36).multiplyScalar(k) : new Vector3(side * (beast === 'peanut' ? 0.5 : 0.56), i ? (beast === 'dredge' ? -0.5 : 0.12) : beast === 'dredge' ? 0.06 : -0.5, i ? (beast === 'dredge' ? 0.4 : 0.72) : beast === 'dredge' ? 0.66 : 0.42).multiplyScalar(k)
    return { a, b: a.clone().lerp(c, 0.5).add(beast === 'subject09' ? new Vector3(side * 0.16, -0.06, -0.12) : new Vector3(side * 0.36, -0.2, -0.12)), c }
  }), [beast, k, plan])
  const springs = useMemo(() => pose.map(({ a, b, c }) => { const s = springAt(); s.shoulder.copy(a); s.elbow.copy(b); s.wrist.copy(c).addScaledVector(b.clone().sub(c).normalize(), 0.1 * k); return s }), [pose, k])
  const slung = useMemo<Slung>(() => ({ chest: WINCH.clone().multiplyScalar(k), wrist: pose[0].c, loose: null }), [k, pose])
  useLayoutEffect(() => { const along = new Vector3(); pose.forEach(({ a, b, c }, i) => { stretch(limbs.current.u[i], a, b, along, k); stretch(limbs.current.f[i], b, wristOf(beast, 1 - i, c, new Quaternion().setFromEuler(new Euler(...held(beast, i))), new Vector3()), along, k); limbs.current.e[i]?.position.copy(b) }) }, [pose, k, here])
  // Facing us, so its right hand is on our left
  const [show] = useState(() => new SixGun()); useFrame((_, delta) => { if (beast === 'outlaw') show.step(performance.now(), delta) })
  return <Indoors.Provider value><group>
    <group position={[0, plan.hang.down * k, beast === 'dredge' ? 0.05 : 0.14]} rotation={[0.12, 0, beast === 'peanut' ? 0.09 : 0.03]}><MonsterHead beast={beast} loud={() => beast === 'peanut' ? 0.75 : 0.35} /></group><MonsterTrunk beast={beast} />
    {SIDES.map((side, i) => <group key={side}>
      <Limb beast={beast} of={armOf(beast, side < 0, 'upper')} place={node => { limbs.current.u[i] = node }} /><Limb beast={beast} of={armOf(beast, side < 0, 'fore')} place={node => { limbs.current.f[i] = node }} /><Limb beast={beast} of={armOf(beast, side < 0, 'elbow')} place={node => { limbs.current.e[i] = node }} />
      <group position={pose[i].c} rotation={held(beast, i)}><ClawHand beast={beast} side={side < 0 ? 1 : -1} curl={() => beast === 'peanut' ? RELAXED : CALM} split={() => beast === 'gantry' && i ? 0.9 : 0} saw={sawOut} six={() => show} /></group>
    </group>)}
    {beast === 'dredge' && <AnchorChain slung={() => slung} />}{beast === 'coil' && <Springs arms={i => springs[i]} />}{beast === 'subject09' && <StandingLegs />}
  </group></Indoors.Provider>
}
