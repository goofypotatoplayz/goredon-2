import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Mesh, Quaternion, Vector3, type Group } from 'three'
import { useBelt } from '@/hooks/useBeltItems'
import { burst, sparks } from '@/lib/burstsOf'
import { jolt, kick } from '@/lib/cameraFeel'
import { cargoRun } from '@/lib/cargoRun'
import { carts } from '@/lib/carts'
import { castRay } from '@/lib/cargoLayout'
import { enters } from '@/lib/duel'
import { from, playBoomSound, playGunSound, playOverheatSound, playRicochetSound, playShellSound } from '@/lib/gameSounds'
import type { Ground } from '@/lib/ground'
import { ends, fly, legsOf, type Range } from '@/lib/gunWork'
import { GUN_STATS, GunHeat, isGun } from '@/lib/guns'
import { buzz, handOf } from '@/lib/haptics'
import { eyesOf, limbs } from '@/lib/limbs'
import { explodes, loose } from '@/lib/loose'
import { goOff, knock, shootDummy } from '@/lib/looseWork'
import { vrMultiplayer, type NetworkPlayer } from '@/lib/multiplayer'
import { sandboxSolids } from '@/lib/sandbox'
import { FEEL } from '@/lib/tuning'
import { GUN_COLOURS } from '@/lib/guns'
import { MUZZLE } from './GunModel'
import type { PracticeRobotHandle } from './PracticeRobot'
import { trail } from './Streaks'

const nothing = () => {}
/**
 * Letting off a gun anywhere there are no monsters to let it off at: the sandbox, where the Bobs come apart, and the crew deck,
 * where the practice robot does. Nobody else is hurt by any of it. The cargo hold has its own (CargoPlay.tsx).
 */
export function GunPlay({ map, active, ground, controllers, firing, robot, only = false }: { /** Nothing here but arms that are guns. Nobody brings one of their own to a hunt. */ only?: boolean; map: NetworkPlayer['map']; active: boolean; ground: Ground; controllers: Group[]; firing: RefObject<boolean>; robot: RefObject<PracticeRobotHandle | null> }) {
  const belt = useBelt(), heat = useMemo(() => new GunHeat(), []), flash = useRef<Mesh>(null), s = useRef({ flash: 0, locked: false })
  const v = useMemo(() => ({ head: new Vector3(), from: new Vector3(), muzzle: new Vector3(), aim: new Vector3(), at: new Vector3(), turn: new Quaternion() }), [])
  const range = useMemo<Range>(() => {
    const probe = new Vector3(), low = new Vector3(), high = new Vector3()
    /** Down the line in steps, and then back to where it went in */
    const march = (start: Vector3, aim: Vector3, most: number, hit: (at: Vector3) => boolean, step = 0.16) => {
      for (let far = step; far < most + step; far += step) { const on = Math.min(far, most); if (!hit(probe.copy(start).addScaledVector(aim, on))) continue; let a = on - step, b = on; for (let i = 0; i < 5; i++) { const mid = (a + b) / 2; if (hit(probe.copy(start).addScaledVector(aim, mid))) b = mid; else a = mid } return Math.max(0, a) }
      return most
    }
    return {
      wall: (start, aim, most) => map === 'sandbox' ? Math.min(castRay(start, aim, most, sandboxSolids), aim.y < -1e-6 ? Math.max(0, start.y / -aim.y) : most) : march(start, aim, Math.min(most, 34), at => at.y < 0 || !!ground.contact(at)),
      body: (start, aim, most) => {
        let at = most, id: string | null = null
        for (const t of loose.things.values()) {
          if (t.held) continue
          const stands = t.up, tall = t.kind === 'gordon' ? 0.42 : 0.02, r = t.kind === 'gordon' || t.kind === 'body' ? 0.24 : Math.max(0.1, t.sort.rest)
          if (stands) { low.copy(t.at).setY(t.at.y - 0.4); high.copy(t.at).setY(t.at.y + tall + 0.16) } else { low.copy(t.at); high.copy(t.at).setY(t.at.y + 0.02) }
          const far = enters(start, aim, { part: 'chest', a: low, b: high, r }); if (far < at) { at = far; id = t.id }
        }
        if (map === 'ship' && robot.current && !robot.current.defeated()) { const reach = Math.min(at, 16), far = march(start, aim, reach, p => robot.current!.touching(p), 0.1); if (far < reach) return { id: 'robot', at: far } }
        return id ? { id, at } : null
      },
      all: () => [...loose.things.values()].filter(t => !t.held).map(t => ({ id: t.id, at: t.at })),
    }
  }, [map, ground, robot])
  useEffect(() => {
    const start = new Vector3(), to = new Vector3()
    vrMultiplayer.onShot = (sender, shot) => {
      if (vrMultiplayer.players.get(sender)?.map !== map || vrMultiplayer.blocked.has(sender)) return
      start.set(...shot.from); for (const [a, b] of legsOf(shot)) trail(a, b, shot.gun)
      from({ x: start.x, y: start.y, z: start.z }, () => playGunSound(Math.max(0, 1 - v.head.distanceTo(start) / 45) ** 2 * 0.8, shot.gun))
      if (shot.gun === 'gun-thump') { burst(to.set(...shot.to), 0.5); from({ x: to.x, y: to.y, z: to.z }, () => playBoomSound(Math.max(0.05, 1 - v.head.distanceTo(to) / 40))) }
    }
    return () => { vrMultiplayer.onShot = null }
  }, [map, v])
  useFrame(({ gl, camera }, delta) => {
    const dt = Math.min(delta, 0.05), vr = gl.xr.isPresenting, gun = active && !only && isGun(belt.heldItem) ? belt.heldItem : null, hand = vr && belt.held !== null && belt.held < 2 ? controllers[belt.held] : null
    eyesOf(camera, v.head)
    const pad = (hand?.userData.inputSource as XRInputSource | undefined)?.gamepad, pulled = !!gun && (vr ? (pad?.buttons[0]?.value ?? 0) > 0.5 : firing.current)
    const bullets = heat.update(dt, pulled && !carts.driving ? gun : null)
    cargoRun.recoil *= Math.exp(-16 * dt)
    // An arm that is a shotgun does not need holding, and goes first
    const arm = limbs.blasts.shift(), fired = arm ? 'gun-scatter' : gun
    if (fired && (arm || bullets)) {
      if (arm) { v.from.copy(arm.from); v.turn.copy(arm.turn); v.muzzle.copy(arm.from).addScaledVector(v.aim.set(0, 0, -1).applyQuaternion(v.turn), 0.16) }
      else if (hand) { hand.getWorldPosition(v.from); hand.getWorldQuaternion(v.turn); v.muzzle.set(...MUZZLE[fired]).applyQuaternion(v.turn).add(v.from) }
      else { v.from.copy(v.head); camera.getWorldQuaternion(v.turn); v.muzzle.set(0.28, -0.17, -0.4 + MUZZLE[fired][2]).applyQuaternion(v.turn).add(v.from) }
      const stats = GUN_STATS[fired], done = new Map<string, number>()
      for (let i = 0; i < (arm ? 1 : bullets); i++) {
        const flight = fly(fired, v.from, v.aim.set(0, 0, -1).applyQuaternion(v.turn), range); flight.legs[0][0].copy(v.muzzle); if (stats.pellets) for (const leg of flight.legs) leg[0].copy(v.muzzle)
        for (const [a, b] of flight.legs) trail(a, b, fired)
        // One go each at anything, however many pellets went into it
        for (const hit of flight.hits) {
          const many = done.get(hit.id) ?? 0; done.set(hit.id, many + 1); if (many > (stats.pellets ? 2 : 0)) continue
          if (hit.id === 'robot') { robot.current?.hit(hit.at); sparks(hit.at, v.at.copy(hit.aim).negate(), 8, 3); continue }
          const thing = loose.things.get(hit.id); if (!thing) continue
          if (thing.kind === 'gordon') shootDummy(hit.id, hit.at, hit.aim, fired === 'gun-scatter' ? 2.4 : fired === 'gun-thump' ? 3.4 : 1)
          else if (explodes(thing.kind)) goOff(thing)
          else if (!many) knock(thing, hit.aim.clone().multiplyScalar(5 / thing.sort.heavy * stats.kick).setY(1.6))
        }
        if (flight.boom) { burst(flight.boom, 0.5); const away = flight.boom.distanceTo(v.head); from(flight.boom, () => playBoomSound(Math.max(0.2, 1 - away / 40))); jolt(Math.max(0, 0.8 - away / 12)) }
        else if (!flight.hits.length && flight.walls.length) { const w = flight.walls[0]; from({ x: w.x, y: w.y, z: w.z }, () => playRicochetSound(Math.max(0.1, 1 - w.distanceTo(v.from) / 26))) }
        vrMultiplayer.shareShot({ from: v.muzzle.toArray(), to: flight.legs[0][1].toArray(), gun: fired, ...(flight.legs.length > 1 && { also: ends(flight) }) })
      }
      playGunSound(0.7, fired); if (Math.random() < 0.7) playShellSound(0.8)
      cargoRun.recoil = stats.kick; kick(stats.kick); s.current.flash = 1
      if (hand) { const which = handOf(hand), strength = FEEL.haptics.recoil * Math.min(1.3, 0.4 + stats.kick * 0.45), ms = 24 + stats.kick * 22; buzz(which, strength, ms); if (which !== 'both') buzz(which === 'left' ? 'right' : 'left', strength * 0.3, ms) }
    }
    const locked = !!gun && heat.status(gun).locked; if (locked && !s.current.locked) { playOverheatSound(); buzz('both', FEEL.haptics.recoil * 0.7, 160) } s.current.locked = locked
    const f = flash.current; if (f) { s.current.flash = Math.max(0, s.current.flash - dt * 18); f.visible = s.current.flash > 0 && !!gun; if (gun && f.visible) { f.position.copy(v.muzzle); f.quaternion.copy(v.turn); f.scale.setScalar(0.5 + s.current.flash * 0.7); (f.material as { color?: { set: (c: string) => void } }).color?.set(GUN_COLOURS[gun]) } }
  })
  return <mesh ref={flash} visible={false} raycast={nothing}><octahedronGeometry args={[0.075, 0]} /><meshBasicMaterial color="#ffe3a0" transparent opacity={0.9} depthWrite={false} blending={AdditiveBlending} toneMapped={false} fog={false} /></mesh>
}
