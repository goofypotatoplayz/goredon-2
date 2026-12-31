import { useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { toast } from 'sonner'
import { InstancedMesh, Matrix4, MeshStandardMaterial, Quaternion, Vector3, type Group, type Mesh, type PerspectiveCamera } from 'three'
import { carts } from '@/lib/carts'
import { BOARD, drives, PITCH, PLANS, seatAt, seatTurn, STUDS, TINTS, type BrickKind, type Seat } from '@/lib/colossalBricks'
import { stud } from '@/lib/colossalModels'
import { strike, targets } from '@/lib/duel'
import { from, playBrickLandSound, playBrickOffSound, playBrickOnSound } from '@/lib/gameSounds'
import { buzz, handOf } from '@/lib/haptics'
import { loose } from '@/lib/loose'
import { knock, onBoom } from '@/lib/looseWork'
import { mallHud, mallRun } from '@/lib/mallRun'
import { pushed } from '@/lib/moved'
import { vrMultiplayer } from '@/lib/multiplayer'
import { pilot, pilotHud } from '@/lib/rigPilot'
import { BRICK_PANEL, BRICK_YARD, SANDBOX } from '@/lib/sandbox'
import { sand, sandRigs, SPOT, STOCK, TIDY, type Model } from '@/lib/sandBricks'
import { shrink } from '@/lib/shrinkWatch'
import { BrickVehicles, PilotKeys, RigPilot, type PilotProps } from './BrickVehicles'
import { FONTS, Text } from './GameText'
import { HeadsetBadge, PromptBadge } from './PromptBadge'
import { daylight, plastic, shapeOf } from './ColossalRoom'
import { BoardButton, TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'

/**
 * THE BRICKS IN THE SANDBOX: the machine, the board, and whatever anybody has built on it. What happens to them is in lib/sandBricks.ts.
 *
 * In a headset a grip picks one up, or pulls it off, and letting go near a stud puts it on. With a mouse it is F, and then a click, and R turns it.
 * A monster only has to hit something. Anybody else has to mean it: every trigger and both grips, or SHIFT and a click.
 */
const nothing = () => {}, UP = new Vector3(0, 1, 0), NAMES: Partial<Record<BrickKind, string>> = { driver: 'DRIVER SEAT', seat: 'BACK SEAT', jet: 'JET', tnt: 'TNT BUMPER', turret: 'DART GUN' }
const v = new Vector3(), w = new Vector3(), q = new Quaternion(), ghost = { now: null as { kind: BrickKind; seat: Seat } | null }
/** How big one looks once it is in a hand. All of it would be the only thing they could see. */
const CARRIED = 0.42, REACH = 0.13, ARM = 1.05

/** The buttons. With a mouse it goes straight into their hand, since that is where it was going. */
function Machine({ onMake, onModel }: { onMake: (kind: BrickKind) => void; onModel: (which: Model) => void }) {
  const [tint, setTint] = useState(sand.tint), { x, z, yaw, tall } = BRICK_PANEL
  return <group position={[x + Math.sin(yaw) * 0.125, tall / 2, z + Math.cos(yaw) * 0.125]} rotation={[0, yaw, 0]} name="sand-bricks">
    <Text font={FONTS.stencil} position={[0, tall / 2 - 0.2, 0.012]} fontSize={0.21} color="#d9d0b8" anchorX="center" anchorY="middle" raycast={nothing}>BUILD</Text>
    {STOCK.map((kind, i) => <BoardButton key={kind} x={(i % 5 - 2) * 0.94} y={0.555 - Math.floor(i / 5) * 0.24} width={0.88} height={0.2} fontSize={0.084} label={NAMES[kind] ?? PLANS[kind].name.toUpperCase()} color={!drives(kind) ? '#36504a' : '#7a3a1c'} onPress={() => onMake(kind)} />)}
    <BoardButton x={-1.88} y={-0.405} width={0.88} height={0.2} fontSize={0.088} label="COLOUR" color={TINTS[tint]} textColor={[2, 3, 5, 7].includes(tint) ? '#14120d' : '#f1ead8'} onPress={() => { sand.tint = (sand.tint + 1) % TINTS.length; setTint(sand.tint) }} />
    <BoardButton x={-0.47} y={-0.405} width={1.82} height={0.2} fontSize={0.088} label="ONE CAR, READY MADE" color="#8a6a1e" onPress={() => onModel('car')} />
    <BoardButton x={1.41} y={-0.405} width={1.82} height={0.2} fontSize={0.088} label="ONE HELICOPTER" color="#8a6a1e" onPress={() => onModel('copter')} />
    <Text position={[0, -0.68, 0.012]} fontSize={0.078} lineHeight={1.3} color="#d9d0b8" anchorX="center" anchorY="middle" textAlign="center" raycast={nothing}>{'JOIN ANYTHING TO A DRIVER SEAT AND PRESS THE RED BUTTON ON IT'}</Text>
    <Text position={[0, -0.84, 0.012]} fontSize={0.056} color="#d8a838" anchorX="center" anchorY="middle" raycast={nothing}>WHEELS GO UNDERNEATH, FACING THE WAY THE SEAT DOES. MONSTERS CAN KNOCK IT TO BITS</Text>
  </group>
}
/** Five hundred and seventy six of them. The board they are on was put up with the building. */
function Studs() {
  const mesh = useMemo(() => { const { studs, scale: S } = BRICK_YARD, made = new InstancedMesh(stud(9), new MeshStandardMaterial({ color: '#3f9b46', roughness: 0.4, envMap: daylight(), envMapIntensity: 0.4 }), studs * studs), at = new Matrix4(), edge = (STUDS - studs) / 2; for (let i = 0; i < studs * studs; i++) made.setMatrixAt(i, at.makeScale(S, S, S).setPosition(((i % studs) + edge + 0.5 - STUDS / 2) * PITCH * S, (BOARD - 0.0005) * S, (Math.floor(i / studs) + edge + 0.5 - STUDS / 2) * PITCH * S)); made.receiveShadow = true; made.raycast = nothing; made.computeBoundingSphere(); return made }, [])
  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as MeshStandardMaterial).dispose(); mesh.dispose() }, [mesh]); return <primitive object={mesh} />
}
/** Where it would go */
function Ghost() {
  const mesh = useRef<Mesh>(null), skin = useMemo(() => plastic({ transparent: true, depthWrite: false }), []); useEffect(() => () => skin.dispose(), [skin])
  useFrame(({ clock }) => { const m = mesh.current, g = ghost.now; if (!m) return; m.visible = !!g; if (!g) return; m.geometry = shapeOf(g.kind); seatAt(g.kind, g.seat, m.position); seatTurn(g.seat[3], m.quaternion); skin.color.set(TINTS[sand.held(1)?.tint ?? sand.held(0)?.tint ?? 0]); skin.opacity = 0.42 + Math.sin(clock.elapsedTime * 7) * 0.12 })
  return <mesh ref={mesh} visible={false} material={skin} raycast={nothing} />
}

type Props = Pick<PilotProps, 'active' | 'space' | 'player' | 'screen' | 'controllers' | 'keys' | 'pressing' | 'busyHand'> & { fingerVisuals: RefObject<Array<Array<Group | null>>> }
export function SandBricks({ active, space, player, screen, controllers, fingerVisuals, keys, pressing, busyHand }: Props) {
  const touchables = useMemo(() => new Set<Touchable>(), []), { gl, camera } = useThree(), badge = useRef<Group>(null), hud = useSyncExternalStore(pilotHud.subscribe, pilotHud.get, pilotHud.get), on = useRef(active)
  const s = useRef({ grips: [false, false], down: false, r: false, turn: 0, was: [new Vector3(), new Vector3()], hit: [0, 0], off: [new Quaternion(), new Quaternion()], seat: '' }); useFingertips(controllers, fingerVisuals, touchables); useEffect(() => { on.current = active })
  useEffect(() => {
    const quick = (at: Vector3, sound: (loud: number) => void, loud: number) => from(SPOT.out(v.copy(at)), near => sound(near * loud), 30)
    const stop = sand.start(vrMultiplayer.localId, vrMultiplayer.players, (play, to) => vrMultiplayer.play(play, to), {
      fits: () => on.current && !sand.hands[0] && !sand.hands[1] && !mallRun.form && !mallRun.burstUntil && !shrink.small && !carts.mine && !mallRun.victim.held(performance.now()),
      launch(at, going) { pushed.launch = { at, going: going.clone() } }, hurt: (hard, how, going) => mallRun.hurt(hard, how, going),
      dummy: (eye, way, far) => { const hit = strike(eye, way, far, [...targets].filter(([id]) => loose.things.has(id))); return hit && { id: hit.id, at: hit.at } },
    })
    sand.show = { click: at => quick(at, playBrickOnSound, 0.95), clack: (at, many) => { quick(at, playBrickOffSound, 0.75 + Math.min(0.35, many * 0.03)); if (many > 6) setTimeout(() => quick(at, playBrickOffSound, 0.6), 80) }, land: (at, hard) => quick(at, playBrickLandSound, Math.min(0.9, hard * 0.3)), dummy: (id, way) => { const t = loose.things.get(id); if (t && !t.held) knock(t, way.multiplyScalar(4).setY(2)) } }
    const hear = (who: string, play: { kind: string }) => sand.hear(who, play, performance.now())
    // A barrel is a barrel. One game says what it did to anything made of bricks, or it would all come apart twice.
    const boom = (where: Vector3) => { if (sand.eldest() !== sand.me) return; const at = SPOT.into(where.clone()), now = performance.now(), push = new Vector3(0, 2.4, 0); while (sand.slap(at, push, now, 0.5)); sand.smash(at, push, 0.4) }
    vrMultiplayer.onPlay.add(hear); onBoom.add(boom); if (import.meta.env.DEV) (window as unknown as { __sand?: unknown }).__sand = { sand, rigs: sandRigs, pilot, SPOT, mallRun }
    return () => { vrMultiplayer.onPlay.delete(hear); onBoom.delete(boom); ghost.now = null; stop() }
  }, [])
  const make = (kind: BrickKind) => {
    const now = performance.now(), had = sand.held(1); if (had && !gl.xr.isPresenting) sand.gone([had.id]); const b = sand.make(kind, now); if (!b) { toast('That is a lot of bricks.', { description: 'Knock something down first.', duration: 2600, id: 'sand' }); return }
    playBrickLandSound(0.7); if (!gl.xr.isPresenting && !sandRigs.mine) { sand.take(b, 1); s.current.down = true; s.current.turn = 0 }
  }
  const model = (which: Model) => { const now = performance.now(); if (!sand.model(which, now)) toast('No room for it.', { description: 'It needs a clear bit of board. Drive something off it, or knock something down.', duration: 3000, id: 'sand' }); else toast(which === 'car' ? 'There is a car on the board.' : 'There is a helicopter on the board.', { description: gl.xr.isPresenting ? 'Grip the seat to get in. The red button starts it.' : 'F by the seat gets in. E starts it.', duration: 3000, id: 'sand' }) }

  /** Everybody's hands, and then everything they have hold of. After the hands, and before anybody is moved. */
  const sums = (dt: number, now: number) => {
    const x = s.current, vr = gl.xr.isPresenting, size = mallRun.size, big = !!mallRun.form && size > 1.3, eye = camera.getWorldPosition(new Vector3()), way = camera.getWorldDirection(new Vector3()), able = active && !sandRigs.mine && !mallRun.burstUntil && !shrink.small; sand.head.copy(eye); ghost.now = null; sand.wants = false; const asked = sand.pressed; sand.pressed = false
    const say = (key: string, text: string, at: Vector3 | null, button: 'key' | 'grip' = 'key') => { if (pilot.prompt) return; pilot.prompt = { button, key, text }; pilot.at = at && SPOT.out(at.clone()).setY(SPOT.out(at.clone()).y + 0.5) }
    if (!able) for (const h of [0, 1] as const) { const b = sand.held(h); if (b) sand.put(b, null) }
    const me = vrMultiplayer.players.get(vrMultiplayer.localId), pads = controllers.map(c => c.visible ? c.userData.inputSource as XRInputSource | undefined : undefined), all = pads.filter(Boolean).length > 1 && pads.every(p => (p?.gamepad?.buttons[0]?.value ?? 0) > 0.65 && (p?.gamepad?.buttons[1]?.value ?? 0) > 0.65)
    if (vr) controllers.forEach((c, n) => {
      const i = n as 0 | 1, pad = pads[i], h = pad?.handedness === 'right' ? 1 : 0, seen = me && (h ? me.rightHand : me.leftHand), shut = (pad?.gamepad?.buttons[1]?.value ?? 0) > 0.65, was = x.was[i]; if (i > 1 || !pad) return
      const at = seen?.visible ? v.set(seen.position[0], seen.position[1], seen.position[2]).clone() : c.getWorldPosition(new Vector3()), going = at.clone().sub(was).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 14), fast = going.length(); was.copy(at); const spot = SPOT.into(at.clone()), buzzed = handOf(c)
      if (able && (big || all) && fast > 2.6 && now - x.hit[i] > 90) { const push = going.clone().multiplyScalar(0.35), off = sand.slap(spot, push, now, (big ? 0.07 : 0.03) * size) ? 20 : sand.smash(spot, push, (big ? 0.06 : 0.035) * size); if (off) { x.hit[i] = now; buzz(buzzed, Math.min(1, 0.45 + off * 0.05), 90 + Math.min(200, off * 9)) } }
      const b = sand.held(i); if (b) {
        c.getWorldQuaternion(q); b.turn.copy(q).multiply(x.off[i]); b.at.copy(SPOT.into(at.clone().add(w.set(0, 0, -0.3).applyQuaternion(q)))); b.going.copy(going).multiplyScalar(1 / BRICK_YARD.scale); const seat = sand.bricks.snap(b.kind, b.at, b.turn), name = seat?.join() ?? ''; if (seat) ghost.now = { kind: b.kind, seat }; if (name !== x.seat) { x.seat = name; if (seat) buzz(buzzed, 0.3, 20) }
        if (!shut && sand.put(b, seat, b.going.clone())) buzz(buzzed, 0.95, 55)
      } else if (able && !mallRun.form && !all && !busyHand(i)) {
        const free = sand.near(spot, REACH, false), one = free ?? sand.near(spot, 0.03, true); if (free) say('GRIP', 'to pick it up', free.at, 'grip')
        // Nobody wants a wall to come off in their hand because they were climbing it. Pulling one off takes the trigger as well.
        if (one && shut && !x.grips[i] && (free || (pad.gamepad?.buttons[0]?.value ?? 0) > 0.5)) { if (one.set) sand.pluck(one, i); else sand.take(one, i); x.off[i].copy(c.getWorldQuaternion(q).invert()).multiply(one.turn); buzz(buzzed, 0.7, 70) }
      }
      x.grips[i] = shut
    }); else {
      const down = active && pressing(), fresh = down && !x.down, r = active && keys.current.has('r'), eyes = SPOT.into(eye.clone()), b = sand.held(1); x.down = down; if (r && !x.r) x.turn = (x.turn + 1) % 4; x.r = r
      if (b) {
        sand.wants = true; const look = sand.looks(eyes, way, 2.2), seat = look ? sand.bricks.top(b.kind, look.at.x, look.at.z, x.turn) : null; if (seat) ghost.now = { kind: b.kind, seat }
        b.at.copy(eyes).addScaledVector(way, 0.24).addScaledVector(w.crossVectors(way, UP).normalize(), 0.09); b.at.y -= 0.07; seatTurn(x.turn, b.turn); say('CLICK', seat ? 'to put it there. R turns it, F lets go' : 'on the board to build. R turns it, F lets go', null)
        if (asked) sand.put(b, null, way.clone().multiplyScalar(1).setY(way.y + 0.5)); else if (fresh && seat) sand.put(b, seat)
      } else if (able) {
        if (big || keys.current.has('shift')) { if (fresh && now - x.hit[1] > 300) for (let t = 0; t < ARM * size * (big ? 0.55 : 0.5); t += 0.03) { const at = eyes.clone().addScaledVector(way, t), push = way.clone().multiplyScalar(2.4).setY(0.9); if (sand.slap(at, push, now, big ? 0.09 : 0.05) || sand.smash(at, push, big ? 0.09 : 0.05)) { x.hit[1] = now; buzz('both', 1, 200); break } } }
        else if (!mallRun.form && !pilot.wants) { const look = sand.looks(eyes, way, 0.75); if (look?.brick) { sand.wants = true; say('F', look.brick.set ? 'to pull it off' : 'to pick it up', look.brick.at); if (asked) { x.turn = look.brick.set?.[3] ?? 0; if (look.brick.set) sand.pluck(look.brick, 1); else sand.take(look.brick, 1) } } }
      }
    }
    sand.step(dt, now, pilot.stick, pilot.aim)
  }
  useFrame(({ camera }) => { const b = badge.current; if (!b) return; b.visible = gl.xr.isPresenting && !!pilot.prompt && !!pilot.at; if (pilot.at) { b.position.copy(pilot.at); b.lookAt(camera.getWorldPosition(v)) } }, -2)
  return <TouchContext.Provider value={touchables}>
    <RigPilot rigs={sandRigs} world={SPOT} active={active} space={space} player={player} screen={screen} controllers={controllers} keys={keys} pressing={pressing} busyHand={busyHand} sums={sums} />
    <group position={[SANDBOX.x, 0, SANDBOX.z]}><Machine onMake={make} onModel={model} /></group>
    <group position={[SANDBOX.x + BRICK_YARD.x, 0, SANDBOX.z + BRICK_YARD.z]} name="brick-yard"><Studs /><group scale={BRICK_YARD.scale}><Ghost /><BrickVehicles rigs={sandRigs} world={SPOT} loose litter={TIDY} inHand={CARRIED} /></group></group>
    <group ref={badge} visible={false} scale={1.5}>{hud.prompt && <HeadsetBadge prompt={hud.prompt} />}</group>
  </TouchContext.Provider>
}
/** The same on the page: what there is to press, and what everything does once it is going */
export function SandPrompt() {
  const { prompt } = useSyncExternalStore(pilotHud.subscribe, pilotHud.get, pilotHud.get), { form } = useSyncExternalStore(mallHud.subscribe, mallHud.get, mallHud.get)
  return <>{prompt && !form && <div className="pointer-events-none absolute inset-x-0 top-[62%] z-20 px-4"><PromptBadge prompt={prompt} /></div>}<div className="pointer-events-none absolute bottom-6 left-1/2 z-20 grid -translate-x-1/2 justify-items-center"><PilotKeys /></div></>
}
