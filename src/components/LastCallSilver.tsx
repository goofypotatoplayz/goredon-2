import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { toast } from 'sonner'
import { CanvasTexture, CylinderGeometry, MathUtils, Matrix4, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3 } from 'three'
import type { Group, InstancedMesh } from 'three'
import { from } from '@/lib/gameSounds'
import { buzz, handOf } from '@/lib/haptics'
import { cupSpot, CUPS, guestOf, isGhost, lastTwo, mayDrink, mayRing, maySwap, MOST_GUESTS, PACE, seatAngle, TABLE, tableRadius, type CupNews } from '@/lib/lastCall'
import { Bass, playBellSound, playTokenSound } from '@/lib/lastCallSounds'
import { table } from '@/lib/lastCallTable'
import { vrMultiplayer } from '@/lib/multiplayer'

/**
 * The silver. A bell in the middle of the table, which costs whoever is still thinking about it all but three seconds, and a brass token
 * at every place, good for one favour from him.
 *
 * A headset: hit the bell, with your actual hand, or point at it and grip if the table is too big for your arms. The token is the same,
 * without the violence. A keyboard: B, and T.
 */
const nothing = () => {}, UP = new Vector3(0, 1, 0)
/** Metres across and how high it stands, how near a hand has to be to have hit it, and how fast it had to be coming down */
const BELL = { wide: 0.056, tall: 0.074, near: 0.12, hard: 0.55 }, POINTS = 0.965, NEAR = 0.1
/** Seconds a token spends in the air on its way to him */
const FLIES = 0.55
const top = new Vector3(0, TABLE.top + BELL.tall * 0.6, 0), gap = new Vector3()
/** How squarely somebody is pointing at the bell: 1 is dead on. The cups ask as well, because they are stood all round it. */
export const aimAtBell = (at: Vector3, look: Vector3) => gap.copy(top).sub(at).normalize().dot(look)
/** To the right of each place, where a small plate would go if there were any food */
const tokenSpot = (out: Vector3, seat: number, chairs: number) => { const yaw = seatAngle(seat, chairs), r = tableRadius(chairs) - 0.24; return out.set(Math.sin(yaw) * r + Math.cos(yaw) * 0.15, TABLE.top + 0.004, Math.cos(yaw) * r - Math.sin(yaw) * 0.15) }

let stamped: { shape: CylinderGeometry; skins: MeshStandardMaterial[] } | null = null
/** Brass, with two arrows on it, so nobody has to ask what it is for */
const token = () => stamped ??= (() => {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128
  const pen = canvas.getContext('2d')!; pen.fillStyle = '#d9a441'; pen.fillRect(0, 0, 128, 128); pen.strokeStyle = pen.fillStyle = '#5a3a0c'; pen.lineWidth = 5
  pen.beginPath(); pen.arc(64, 64, 54, 0, Math.PI * 2); pen.stroke(); pen.lineWidth = 9
  for (const side of [1, -1]) { pen.save(); pen.translate(64, 64); pen.scale(side, side); pen.beginPath(); pen.moveTo(-30, -14); pen.lineTo(16, -14); pen.stroke(); pen.beginPath(); pen.moveTo(12, -30); pen.lineTo(36, -14); pen.lineTo(12, 2); pen.fill(); pen.restore() }
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace
  const edge = new MeshStandardMaterial({ color: '#b98a34', roughness: 0.32, metalness: 0.5 })
  return { shape: new CylinderGeometry(0.03, 0.03, 0.006, 28), skins: [edge, new MeshStandardMaterial({ map, roughness: 0.36, metalness: 0.4 }), edge] }
})()

export function LastCallSilver({ active, controllers }: { active: boolean; controllers: Group[] }) {
  const { gl } = useThree(), dome = useRef<Group>(null), knob = useRef<Group>(null), coins = useRef<InstancedMesh>(null)
  const v = useMemo(() => ({ at: new Vector3(), look: new Vector3(), a: new Vector3(), b: new Vector3(), spot: new Vector3(), one: new Vector3(1, 1, 1), size: new Vector3(), turn: new Quaternion(), q: new Quaternion(), m: new Matrix4(), had: [new Vector3(), new Vector3()] }), [])
  const s = useRef({ asked: [false, false], grips: [false, false], ready: [false, false], hit: 9, mine: 0, theirs: new Map<string, number>(), spent: new Map<string, number>(), match: -1, near: false })
  const bass = useMemo(() => new Bass(), [])
  useEffect(() => () => bass.stop(), [bass])

  /** It rings whenever it is hit. Whether that does anything is between it and the clock. */
  const rings = () => { s.current.hit = 0; from(top, () => playBellSound(1)) }
  useEffect(() => {
    const hear = (who: string, news: { kind: string }) => {
      if (news.kind !== 'cup' || (news as CupNews).what !== 'bell' || isGhost(table.supper, who) || vrMultiplayer.blocked.has(who)) return
      const now = performance.now(), { theirs } = s.current; if (now - (theirs.get(who) ?? 0) < 250) return
      theirs.set(who, now); rings()
    }
    vrMultiplayer.onPlay.add(hear); return () => { vrMultiplayer.onPlay.delete(hear) }
  }, [])
  // Kept until the next frame, however quick the press was
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName))) return
      const which = ['b', 't'].indexOf(event.key.toLowerCase()); if (which >= 0) s.current.asked[which] = true
    }
    window.addEventListener('keydown', down); return () => window.removeEventListener('keydown', down)
  }, [])
  const tell = (what: 'bell' | 'swap') => { const news: CupNews = { kind: 'cup', what, cup: 0, hand: 0 }; table.news(table.me, news, performance.now()); vrMultiplayer.play(news) }
  const hit = (hand?: Group) => {
    const now = performance.now(); if (now - s.current.mine < 300 || table.haunting) return
    s.current.mine = now; rings(); buzz(hand ? handOf(hand) : 'both', mayRing(table.supper, table.me) ? 1 : 0.5, 110); tell('bell')
  }
  const spend = (hand?: Group) => {
    const now = table.supper; if (table.haunting) return
    if (maySwap(now, table.me)) { tell('swap'); buzz(hand ? handOf(hand) : 'both', 0.8, 160); return }
    if (hand || !guestOf(now, table.me)) return
    toast(now.spent?.includes(table.me) ? 'You have had your one swap.' : 'He is not taking requests just now.', { description: now.spent?.includes(table.me) ? 'There is another token when there is another dinner.' : 'Try while he is pointing, or while they are drinking.', duration: 2200, id: 'token' })
  }

  useFrame(({ clock }, delta) => {
    const now = table.supper, x = s.current, dt = Math.min(delta, 0.05), me = guestOf(now, table.me), seat = me && !me.fate ? me.seat : -1
    if (active) {
      const vr = gl.xr.isPresenting; x.near = false
      const [bell, coin] = x.asked; x.asked = [false, false]; if (!vr) { if (bell) hit(); if (coin) spend() }
      if (vr) controllers.forEach((c, i) => {
        const pad = (c.userData.inputSource as XRInputSource | undefined)?.gamepad, grip = c.visible && Math.max(pad?.buttons[1]?.value ?? 0, pad?.buttons[0]?.value ?? 0) > 0.6, fresh = grip && !x.grips[i]; x.grips[i] = grip
        if (!c.visible || table.mine?.hand === i) { x.ready[i] = false; return }
        c.getWorldPosition(v.at); v.look.set(0, 0, -1).applyQuaternion(c.getWorldQuaternion(v.turn))
        const falling = x.ready[i] ? (v.had[i].y - v.at.y) / Math.max(delta, 0.004) : 0; v.had[i].copy(v.at); x.ready[i] = true
        if (falling > BELL.hard && v.at.distanceTo(top) < BELL.near) { hit(c); return }
        let cups = POINTS; if (mayDrink(now, table.me)) for (let k = 0; k < CUPS; k++) { const cup = cupSpot(k); cups = Math.max(cups, v.a.set(cup.x, cup.y + 0.07, cup.z).sub(v.at).normalize().dot(v.look)) }
        if (seat >= 0 && !now.spent?.includes(table.me)) { tokenSpot(v.spot, seat, now.chairs); const far = v.a.copy(v.spot).sub(v.at).length(), aim = v.a.divideScalar(far || 1).dot(v.look); if (far < NEAR || aim > Math.max(cups, aimAtBell(v.at, v.look))) { x.near = true; if (fresh) spend(c); return } }
        if (fresh && !table.mine && aimAtBell(v.at, v.look) > cups) hit(c)
      })
    }

    // ---- The bell
    x.hit += dt; const ring = Math.exp(-x.hit * 7)
    if (knob.current) knob.current.position.y = BELL.tall - ring * 0.011
    if (dome.current) { dome.current.rotation.x = Math.sin(x.hit * 74) * ring * 0.05; dome.current.rotation.z = Math.cos(x.hit * 61) * ring * 0.05 }

    // ---- The tokens, at every place where there is still one
    if (now.n !== x.match) { x.match = now.n; x.spent.clear(); now.spent?.forEach(id => x.spent.set(id, -9)) }
    const node = coins.current, home = tableRadius(now.chairs) + 0.1; let n = 0
    if (node) {
      for (const g of now.guests) {
        if (g.fate === 'left' || n >= MOST_GUESTS) continue
        const spent = !!now.spent?.includes(g.id); if (spent && !x.spent.has(g.id)) { x.spent.set(g.id, clock.elapsedTime); tokenSpot(v.spot, g.seat, now.chairs); from(v.spot, () => playTokenSound(1)) }
        const u = spent ? (clock.elapsedTime - x.spent.get(g.id)!) / FLIES : 0; if (u >= 1) continue
        tokenSpot(v.a, g.seat, now.chairs); v.turn.setFromAxisAngle(UP, seatAngle(g.seat, now.chairs)); v.size.copy(v.one)
        if (u > 0) { v.a.lerp(v.b.set(0, 1.5, home), u).y += Math.sin(u * Math.PI) * 0.18; v.turn.multiply(v.q.setFromAxisAngle(v.b.set(1, 0, 0), u * 19)); v.size.setScalar(1 - MathUtils.smoothstep(u, 0.8, 1)) }
        else if (g.id === table.me && x.near) { v.a.y += 0.012; v.size.setScalar(1.25) }
        node.setMatrixAt(n++, v.m.compose(v.a, v.turn, v.size))
      }
      node.count = n; node.visible = n > 0; node.instanceMatrix.needsUpdate = true
    }

    // ---- And the two of them who are left
    bass.step(dt, active && lastTwo(now), now.phase === 'drinking' ? 1 - Math.max(0, now.left - 1) / PACE.clock : now.phase === 'snapping' ? 1 : 0.2)
  }, -0.65)
  const { shape, skins } = token()
  return <>
    <group position={[0, TABLE.top, 0]} name="service-bell">
      <mesh position={[0, 0.006, 0]} receiveShadow castShadow raycast={nothing}><cylinderGeometry args={[BELL.wide * 1.06, BELL.wide * 1.14, 0.012, 32]} /><meshStandardMaterial color="#1a1512" roughness={0.5} /></mesh>
      <group ref={dome} position={[0, 0.013, 0]}>
        <mesh scale={[1, 0.82, 1]} castShadow raycast={nothing}><sphereGeometry args={[BELL.wide, 32, 14, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#d7dadd" roughness={0.2} metalness={0.45} side={2} /></mesh>
        <mesh rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><torusGeometry args={[BELL.wide, 0.0025, 8, 40]} /><meshStandardMaterial color="#eef0f1" roughness={0.18} metalness={0.45} /></mesh>
      </group>
      <group ref={knob} position={[0, BELL.tall, 0]}>
        <mesh position={[0, -0.007, 0]} raycast={nothing}><cylinderGeometry args={[0.005, 0.005, 0.022, 10]} /><meshStandardMaterial color="#b9bcbf" roughness={0.3} metalness={0.5} /></mesh>
        <mesh position={[0, 0.005, 0]} scale={[1, 0.6, 1]} castShadow raycast={nothing}><sphereGeometry args={[0.0125, 16, 12]} /><meshStandardMaterial color="#eef0f1" roughness={0.18} metalness={0.45} /></mesh>
      </group>
    </group>
    <instancedMesh ref={coins} args={[shape, skins, MOST_GUESTS]} frustumCulled={false} dispose={null} raycast={nothing} />
  </>
}
