import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { toast } from 'sonner'
import { MathUtils, Quaternion, Vector3 } from 'three'
import type { Group, PerspectiveCamera } from 'three'
import { blink, jolt } from '@/lib/cameraFeel'
import { from, playCupSound, playGrabSound, playGulpSound, playTickSound } from '@/lib/gameSounds'
import { buzz, handOf } from '@/lib/haptics'
import { limbs } from '@/lib/limbs'
import { cupSpot, CUPS, guestOf, into, isMoving, mayDrink, PACE, ROOM, seatAngle, seatRing, TABLE, tableRadius, type CupNews } from '@/lib/lastCall'
import { atSeat, newSeated, pose, SNAP } from '@/lib/lastCallPoses'
import { LIFT, table } from '@/lib/lastCallTable'
import { vrMultiplayer } from '@/lib/multiplayer'
import { DEADLY, goo } from '@/lib/poison'
import { EYE_HEIGHT } from '@/lib/startHeight'
import { Cups, cupHands, Diners } from './Diners'
import { Text } from './GameText'
import { LastCallRoom } from './LastCallRoom'
import { aimAtBell, LastCallSilver } from './LastCallSilver'
import { ail, faceOf, newFace } from './PoisonFx'
import { PromptBadge } from './PromptBadge'
import { TheWaiter } from './TheWaiter'

/**
 * Dinner, from the inside. A headset: grip, near a cup or pointing at one, and it is in your hand; bring it to your mouth and it is in
 * you. A keyboard: look at one and F, F again to drink it, R to put it back and think. Nobody gets up.
 * The bell and the tokens are in LastCallSilver.tsx.
 *
 * lib/lastCall.ts has the rules, and lib/lastCallTable.ts has whose game is running them.
 */
/** Metres a hand has to be from a cup, or how nearly it has to be pointing at one, and how near a mouth counts as in it */
const NEAR = 0.17, POINTS = 0.965, MOUTH = 0.17
/** Seconds after each kind of end that somebody is still in there for */
const STAYS = { poison: DEADLY.down! + 0.75, neck: SNAP.down - SNAP.crack + 1.1 }, STAYS_VR = { poison: DEADLY.down! - 0.1, neck: 0.3 }
export interface LastCallPlayProps { active: boolean; camera: RefObject<PerspectiveCamera | null>; controllers: Group[]; keys: RefObject<Set<string>>; /** F, R and the mouse, each once every time */ grabbing: () => boolean; racking: () => boolean; clicking: () => boolean; /** A hand that is not there, or has a piece of somebody in it */ busyHand: (index: number) => boolean }

export function LastCallPlay({ active, camera: screen, controllers, keys, grabbing, racking, clicking, busyHand }: LastCallPlayProps) {
  const { gl } = useThree(), aimed = useRef(-1), sign = useRef<Group>(null)
  const v = useMemo(() => ({ eye: new Vector3(), look: new Vector3(), at: new Vector3(), a: new Vector3(), turn: new Quaternion(), held: { at: new Vector3(), turn: new Quaternion() }, face: newFace(), sit: newSeated(), q: new Quaternion() }), [])
  const s = useRef({ grips: [false, false], thumbs: [false, false], drank: false, second: -1, was: -1, pitch: 0, yaw: 0, ghost: false, out: false, phase: '', match: -1, sent: 0 })

  useEffect(() => {
    vrMultiplayer.arriveAtSupper(); table.arrive(vrMultiplayer.localId)
    goo.lasts = undefined
    const hear = (who: string, play: { kind: string }) => { if (play.kind !== 'cup') return; const news = play as CupNews; heard(who, news); table.news(who, news, performance.now()) }
    vrMultiplayer.onPlay.add(hear)
    return () => { vrMultiplayer.onPlay.delete(hear); table.leave(); cupHands.clear(); goo.clear(); vrMultiplayer.retune() }
  }, [])
  useEffect(() => { const node = screen.current; return () => { if (node) { node.position.set(0, EYE_HEIGHT, 0); node.rotation.z = 0 } } }, [screen])
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __table?: typeof table }).__table = table }, [])

  /** Anybody else's cup going up, down, or down them */
  const heard = (who: string, news: CupNews) => {
    const g = guestOf(table.supper, who), at = cupHands.get(who)?.at ?? (g ? atSeat(v.a, g.seat, table.supper.chairs, 0.3, 0, 1) : null); if (!at) return
    from(at, () => news.what === 'drink' ? playGulpSound(0.9) : news.what === 'back' ? playCupSound(0.6) : news.what === 'take' ? playGrabSound(true) : undefined)
  }
  const tell = (what: CupNews['what'], cup: number, hand: 0 | 1) => { const news: CupNews = { kind: 'cup', what, cup, hand }; table.news(table.me, news, performance.now()); vrMultiplayer.play(news) }

  useFrame(({ camera }, delta) => {
    if (!active) return
    const dt = Math.min(delta, 0.05), vr = gl.xr.isPresenting, x = s.current
    const present = [...vrMultiplayer.players.values()].filter(p => p.map === 'lastcall' || p.id === vrMultiplayer.localId).map(p => p.id)
    table.step(Math.min(delta, 0.25), performance.now() / 1000, vrMultiplayer.supperKeeper() === vrMultiplayer.localId, present, supper => vrMultiplayer.shareSupper(supper))
    const now = table.supper, me = guestOf(now, table.me), t = into(now), r = tableRadius(now.chairs)
    goo.floor = at => at.y > TABLE.top - 0.12 && Math.hypot(at.x, at.z) < r ? TABLE.top : 0
    camera.getWorldPosition(v.eye); camera.getWorldDirection(v.look)
    // A fresh cloth, so to speak
    if (now.n !== x.match) { if (x.match >= 0) goo.clear(); x.match = now.n }
    if (now.phase !== x.phase) { x.phase = now.phase; x.second = -1; announce() }

    // ---- The clock, for everybody. Whoever it is for feels it as well.
    if (now.phase === 'drinking') { const second = Math.ceil(now.left); if (second !== x.second && second > 0 && second <= PACE.clock) { x.second = second; playTickSound(second <= 3 ? 1 : 0.6, second <= 3); if (mayDrink(now, table.me)) buzz('both', second <= 3 ? 0.7 : 0.25, second <= 3 ? 120 : 40) } }

    // ---- Hands
    const allowed = mayDrink(now, table.me); aimed.current = -1
    const free = (i: number) => { const c = now.cups[i]; return !!c && !c.empty && !isMoving(now, i) && (!c.by || c.by === table.me) }
    const take = (cup: number, hand: 0 | 1 | 2) => { table.mine = { cup, hand, lifted: 0 }; tell('take', cup, hand === 2 ? limbs.flat : hand); playGrabSound(true); if (hand < 2) buzz(handOf(controllers[hand]), 0.7, 70) }
    const putBack = () => { const m = table.mine; if (!m) return; table.mine = null; tell('back', m.cup, 1); playCupSound(0.7) }
    const swallow = () => { const m = table.mine; if (!m) return; table.mine = null; x.drank = true; playGulpSound(1); tell('drink', m.cup, 1); buzz('both', 0.5, 160) }
    if (vr) controllers.forEach((c, i) => {
      const source = c.userData.inputSource as XRInputSource | undefined, pad = source?.gamepad, grip = c.visible && Math.max(pad?.buttons[1]?.value ?? 0, pad?.buttons[0]?.value ?? 0) > 0.6, fresh = grip && !x.grips[i], thumb = !!pad?.buttons[4]?.pressed
      x.grips[i] = grip
      // Somebody who has turned their real chair round
      if (thumb && !x.thumbs[i]) table.recentre++
      x.thumbs[i] = thumb
      if (table.mine?.hand === i) {
        if (!grip || busyHand(i)) { putBack(); return }
        c.getWorldPosition(v.held.at); c.getWorldQuaternion(v.held.turn); v.held.at.add(v.a.set(0, -0.045, -0.075).applyQuaternion(v.held.turn)); cupHands.set(table.me, v.held)
        faceOf(v.face, v.eye, camera.getWorldQuaternion(v.turn), true)
        if (v.a.set(0, 0.115, 0).applyQuaternion(v.held.turn).add(v.held.at).distanceTo(v.face.mouth) < MOUTH) swallow()
        return
      }
      if (!allowed || table.mine || !c.visible || busyHand(i)) return
      c.getWorldPosition(v.at); v.look.set(0, 0, -1).applyQuaternion(c.getWorldQuaternion(v.turn)); let best = -1, score = 0
      for (let k = 0; k < CUPS; k++) { if (!free(k)) continue; const spot = cupSpot(k), far = v.a.set(spot.x, spot.y + 0.07, spot.z).sub(v.at).length(), aim = v.a.divideScalar(far || 1).dot(v.look), good = far < NEAR ? 3 - far : aim > POINTS && far < 3 ? aim : 0; if (good > score) { score = good; best = k } }
      // The bell is stood in the middle of them. Anybody pointing straight at it means the bell.
      if (score < 1 && aimAtBell(v.at, v.look) > score) best = -1
      if (best >= 0) { aimed.current = best; if (fresh) take(best, i as 0 | 1) }
    })
    else {
      const f = grabbing(), back = racking(), click = clicking(), m = table.mine
      if (m && m.lifted > 0) { m.lifted += dt; if (m.lifted >= LIFT) swallow() }
      else if (m) { if (f || click) { m.lifted = dt; tell('lift', m.cup, 1) } else if (back) putBack() }
      else if (allowed) {
        let best = -1, score = 0.86
        for (let k = 0; k < CUPS; k++) if (free(k)) { const spot = cupSpot(k), aim = v.a.set(spot.x, spot.y + 0.07, spot.z).sub(v.eye).normalize().dot(v.look); if (aim > score) { score = aim; best = k } }
        aimed.current = best; if (best >= 0 && (f || click)) take(best, 2)
      }
      if (table.mine) {
        const lift = MathUtils.smoothstep(table.mine.lifted / LIFT, 0, 0.7); camera.getWorldQuaternion(v.turn)
        v.held.at.set(MathUtils.lerp(limbs.flat ? 0.17 : -0.17, 0.0, lift), MathUtils.lerp(-0.23, -0.17, lift), MathUtils.lerp(-0.42, -0.19, lift)).applyQuaternion(v.turn).add(v.eye); v.held.turn.copy(v.turn).multiply(v.q.setFromAxisAngle(v.a.set(1, 0, 0), 0.25 + lift * 0.95)); cupHands.set(table.me, v.held)
      }
    }
    if (!table.mine) cupHands.delete(table.me)

    // ---- Dying of it, from in here
    const ago = me?.ago ?? 0, dead = me?.fate === 'poison' || me?.fate === 'neck', node = screen.current
    if (dead && !table.away()) {
      const was = x.was < 0 ? 0 : x.was
      if (me!.fate === 'poison' && ago > was) ail(DEADLY, was, ago, dt, faceOf(v.face, v.eye, camera.getWorldQuaternion(v.turn), true), true)
      if (me!.fate === 'neck' && was < 0.01) { jolt(1); buzz('both', 1, 420) }
      const lands = me!.fate === 'poison' ? DEADLY.down! : SNAP.down - SNAP.crack; if (was < lands && ago >= lands) { jolt(0.9); buzz('both', 1, 200) }
      x.was = Math.max(was, ago, 0.011)
    } else if (!dead) x.was = -1
    const doomed = now.phase === 'snapping' && now.doomed[now.at] === table.me
    if (doomed && t > SNAP.grip && !dead) { jolt(dt * 1.6); if (Math.random() < dt * 8) buzz('both', 0.4, 60) }
    if (node && !vr) {
      // On a flat screen all of it is done to the camera. In a headset the only thing that moves somebody's head is them.
      const yaw = me ? seatAngle(me.seat, now.chairs) : 0, moved = (dead || doomed) && me && !table.away()
      node.rotation.x -= x.pitch; node.rotation.y -= x.yaw; x.pitch = x.yaw = 0
      if (moved) {
        atSeat(v.sit.head, me.seat, now.chairs, 0, 0, TABLE.seat + EYE_HEIGHT); v.sit.turn.setFromAxisAngle(v.a.set(0, 1, 0), yaw)
        pose(v.sit, me.seat, now.chairs, dead ? { by: me.fate as 'poison' | 'neck', ago } : null, doomed ? t : -1)
        atSeat(v.at, me.seat, now.chairs, 0, 0, TABLE.seat); node.position.copy(v.sit.head).sub(v.at); if (v.sit.down > 0) node.position.y += v.sit.down * 0.1
        const { down } = v.sit; v.look.set(0, 0, -1).applyQuaternion(v.sit.turn); const to = Math.atan2(-v.look.x, -v.look.z) - yaw, side = me.seat % 2 ? 1 : -1
        x.yaw = me.fate === 'neck' ? Math.atan2(Math.sin(to), Math.cos(to)) * (1 - down * 0.45) : 0; x.pitch = me.fate === 'poison' ? Math.asin(MathUtils.clamp(v.look.y, -1, 1)) * (1 - down) * 0.7 : 0
        node.rotation.x += x.pitch; node.rotation.y += x.yaw; node.rotation.z = down * side * 1.25
      } else { node.position.set(0, EYE_HEIGHT, 0); node.rotation.z = 0 }
    }

    // ---- And afterwards
    if (table.leaveBody(vr ? STAYS_VR : STAYS)) { blink(); x.pitch = x.yaw = 0; if (node && !vr) { node.rotation.z = 0; node.position.set(0, EYE_HEIGHT, 0) } }
    if (table.haunting !== x.ghost) {
      x.ghost = table.haunting; vrMultiplayer.retune()
    }
    // Off the air from the first cough, and told so once they have finished coughing
    const out = x.ghost && table.away()
    if (out !== x.out) {
      x.out = out
      if (out) toast(me ? 'You are out of it.' : 'They started without you.', { description: 'Watch as much as you like. Nobody can hear you until it is over.', duration: 5200, id: 'supper' })
    }
    if (table.away()) {
      const held = keys.current, g = table.ghost; let round = Number(held.has('d')) - Number(held.has('a')), out = Number(held.has('s') || held.has('arrowdown')) - Number(held.has('w') || held.has('arrowup')), up = Number(held.has('e')) - Number(held.has('q'))
      if (vr) for (const c of controllers) { const source = c.userData.inputSource as XRInputSource | undefined, axes = source?.gamepad?.axes ?? [], [ax, ay] = [axes[2] ?? axes[0] ?? 0, axes[3] ?? axes[1] ?? 0], live = (n: number) => Math.abs(n) > 0.2 ? n : 0; if (source?.handedness === 'left') { round += live(ax); out += live(ay) } else up -= live(ay) }
      const turned = round * dt * (vr ? 0.35 : 0.8); g.round += turned; if (node && !vr) node.rotation.y += turned
      g.out = MathUtils.clamp(g.out + out * dt * 0.9, 0.55, ROOM.half - seatRing(now.chairs) - 0.4); g.up = MathUtils.clamp(g.up + up * dt * 0.8, 1, ROOM.tall - 0.6)
    }
    if (sign.current) { sign.current.position.set(0, 1.7 + Math.sin(performance.now() / 900) * 0.01, 0); sign.current.rotation.y = Math.atan2(v.eye.x, v.eye.z) }
  }, -0.7)

  /** The one line of it nobody can work out by looking */
  const announce = () => {
    const now = table.supper, drinker = now.drinkers.includes(table.me)
    if (now.phase === 'over') { const winner = now.winner && vrMultiplayer.players.get(now.winner)?.username; toast(now.winner === table.me ? 'Last one sat up.' : winner ? `${winner} is the last one sat up.` : now.alone ? `You lasted ${now.round} ${now.round === 1 ? 'round' : 'rounds'}.` : 'Nobody is left.', { description: now.winner === table.me ? 'You may go. Nobody else can.' : now.alone ? 'On your own, there is nobody to beat. Bring people.' : 'Everybody can talk again.', duration: 6000, id: 'supper' }); if (now.winner === table.me) buzz('both', 0.8, 500) }
    else if (now.phase === 'drinking' && drinker && mayDrink(now, table.me)) buzz('both', 1, 260)
    else if (now.phase === 'settling' && s.current.drank && !guestOf(now, table.me)?.fate) toast('It was only wine.', { description: 'Fairly old wine. You are all right for this round.', duration: 2600, id: 'supper' })
    if (now.phase === 'dealing') s.current.drank = false
  }
  return <>
    <LastCallRoom /><TheWaiter /><Diners /><Cups target={() => aimed.current} /><LastCallSilver active={active} controllers={controllers} />
    <group ref={sign}><Sign /></group>
  </>
}

const nameOf = (id: string | undefined) => id === vrMultiplayer.localId ? 'YOU' : (vrMultiplayer.players.get(id ?? '')?.username ?? 'SOMEBODY').toUpperCase()
/** Hung in the dark over the table, so that it says the same thing in a headset as it does on a screen */
function words(h: ReturnType<typeof table.get>): [big: string, small: string] {
  if (h.swapping) return [h.phase === 'drinking' ? String(h.seconds) : '', 'HE IS SWAPPING TWO OF THEM. WATCH']
  switch (h.phase) {
    case 'waiting': return [h.living ? String(h.seconds) : '', h.living > 1 ? `${h.living} FOR DINNER` : 'TABLE FOR ONE. HE WILL SERVE YOU ANYWAY']
    case 'dealing': return ['', `ROUND ${h.round}. ONE OF THESE IS POISONED`]
    case 'pointing': return ['', h.at === vrMultiplayer.localId ? 'HE MEANS YOU' : nameOf(h.at)]
    case 'drinking': return [String(h.seconds), h.me === 'drinker' ? h.holding ? 'DRINK IT' : 'TAKE A CUP' : h.rung ? `${nameOf(h.rung)} HIT THE BELL` : h.me === 'done' ? 'YOU HAVE HAD YOURS' : h.bell ? 'WAIT. OR HIT THE BELL' : 'WAIT']
    case 'snapping': return ['', h.at === vrMultiplayer.localId ? 'YOU DID NOT DRINK' : `${nameOf(h.at)} DID NOT DRINK`]
    case 'over': return ['', h.winner ? h.won ? 'YOU WIN. NOBODY IS CLAPPING' : `${nameOf(h.winner)} WINS` : 'NOBODY WINS']
    default: return ['', '']
  }
}
function Sign() {
  const [big, small] = words(useSyncExternalStore(table.subscribe, table.get, table.get)), hurry = table.get().phase === 'drinking' && table.get().seconds <= 3
  return <>
    {big && <Text raycast={() => {}} position={[0, 0.045, 0]} fontSize={0.19} color={hurry ? '#e0492e' : '#e9d9b4'} anchorX="center" anchorY="middle" material-toneMapped={false}>{big}</Text>}
    {small && <Text raycast={() => {}} position={[0, -0.1, 0]} fontSize={0.054} letterSpacing={0.05} color="#b9a884" anchorX="center" anchorY="middle" material-toneMapped={false}>{small}</Text>}
  </>
}
/** On the page: which key it is */
export function LastCallPrompt() {
  const h = useSyncExternalStore(table.subscribe, table.get, table.get), ghost = h.me === 'ghost', [told, setTold] = useState(false)
  useEffect(() => { setTold(false); if (!ghost) return; const timer = setTimeout(() => setTold(true), 7000); return () => clearTimeout(timer) }, [ghost])
  const prompt = h.me === 'drinker' && h.phase === 'drinking' ? h.holding ? { button: 'key' as const, key: 'F', text: 'to drink it. R puts it back' } : { button: 'key' as const, key: 'F', text: 'to take the cup you are looking at' } : ghost && !told ? { button: 'key' as const, key: 'WASD', text: 'to drift about. You are dead, and on mute' } : null
  const also = [h.bell && 'B hits the bell. They get three seconds', h.token && 'T spends your token. He swaps two cups'].filter(Boolean)
  return (prompt || also.length > 0) && <div className={`pointer-events-none absolute inset-x-0 z-20 grid justify-items-center gap-1.5 ${also.length ? 'bottom-12' : 'bottom-24'}`} role="status">{prompt && <PromptBadge prompt={prompt} />}{also.length > 0 && <p data-testid="silver-keys" className="prompt flex w-fit flex-wrap justify-center gap-x-5 text-base">{also.map(line => <span key={String(line)}>{line}</span>)}</p>}</div>
}
