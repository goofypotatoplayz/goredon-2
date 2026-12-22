import { useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { Group, Vector3 } from 'three'
import type { PracticeRobotHandle } from './PracticeRobot'
import { toast } from 'sonner'

import { KNIVES, KNIFE_DESK, knifeSize, type BeltItem, type KnifeItem, type InventoryItem } from '@/lib/knives'
import { useMapTravel } from './MapTravel'
import { parkHeight } from '@/lib/parkWorld'
import { BeltContext, useBelt, type WorldKnife } from '@/hooks/useBeltItems'
import { uiClick } from '@/lib/uiAudio'
export function BeltProvider({ items, save, purchase, busy, owner, children }: { items: BeltItem[]; save: (items: BeltItem[]) => Promise<unknown>; purchase: (item: KnifeItem) => Promise<unknown>; busy: boolean; owner: string; children: ReactNode }) {
  const [held, setHeld] = useState<number | null>(null)
  const [heldItem, setHeldItem] = useState<InventoryItem | null>(null)
  const heldSlot = useRef(-1)
  const heldHand = useRef<number | null>(null)
  const heldOwner = useRef(owner)
  const saving = useRef(false)
  const [working, setWorking] = useState(false)
  const [drops, setDrops] = useState<WorldKnife[]>([])
  const dropOrigin = useRef(new Vector3(0, 1, 4))
  const [stateOwner, setStateOwner] = useState(owner)
  const dropPositions = useRef(new Map<string, Vector3>())
  const currentHeld = stateOwner === owner ? held : null
  useEffect(() => { heldOwner.current = owner; heldSlot.current = -1; heldHand.current = null; dropPositions.current.clear(); queueMicrotask(() => { setHeld(null); setHeldItem(null); setDrops([]); setStateOwner(owner) }) }, [owner])
  const setDropOrigin = (position: Vector3) => { dropOrigin.current.copy(position) }
  const updateDropPosition = (id: string, position: Vector3) => { dropPositions.current.set(id, position.clone()) }
  const findNearbyDrop = (position: Vector3, radius: number) => drops.find(record => position.distanceTo(dropPositions.current.get(record.id) ?? record.position) < radius)?.id
  const drop = (slot: number) => {
    const item = items[slot]
    if (!item || busy || saving.current) return
    const next = [...items]; next[slot] = null
    const record: WorldKnife = { id: crypto.randomUUID(), item, position: dropOrigin.current.clone(), velocity: new Vector3() }
    saving.current = true; setWorking(true)
    void save(next).then(() => {
      if (heldOwner.current !== owner) return
      // Publish a single world instance only after the belt write commits.
      if (heldSlot.current === slot) { heldSlot.current = -1; heldHand.current = null; setHeld(null); setHeldItem(null) }
      setDrops(current => [...current, record]); uiClick(); toast.success('Knife dropped nearby')
    }).catch(() => {}).finally(() => { saving.current = false; setWorking(false) })
  }
  const pickup = (id: string, hand = 2) => {
    const record = drops.find(value => value.id === id)
    const slot = items.indexOf(null)
    if (!record || busy || saving.current || heldHand.current !== null) return
    if (slot < 0) { toast.info('Your belt is full'); return }
    const next = [...items]; next[slot] = record.item
    saving.current = true; setWorking(true)
    void save(next).then(() => {
      if (heldOwner.current !== owner) return
      setDrops(current => current.filter(value => value.id !== id))
      dropPositions.current.delete(id)
      heldSlot.current = slot; heldHand.current = hand; setHeldItem(record.item); setHeld(hand); uiClick()
    }).catch(() => {}).finally(() => { saving.current = false; setWorking(false) })
  }
  const retrieve = (slot: number, hand = 2) => {
    if (busy || saving.current || heldHand.current !== null || !items[slot]) return
    heldSlot.current = slot; heldHand.current = hand; setHeldItem(items[slot]); setHeld(hand); uiClick()
  }
  const take = (hand = 2) => {
    if (busy || saving.current) return
    if (heldHand.current !== null) { toast.info('Store your held knife first · no DNA deducted'); return }
    const slot = items.indexOf(null)
    if (slot < 0) { toast.info('Your belt is full · no DNA deducted'); return }
    saving.current = true; setWorking(true)
    const item = KNIVES[Math.floor(Math.random() * KNIVES.length)]
    void purchase(item).then(() => {
      if (heldOwner.current !== owner) return
      heldSlot.current = slot; heldHand.current = hand; setHeldItem(item); setHeld(hand); uiClick(); toast.success(`${item.replace('knife-', '')} knife dispensed · −10 DNA`)
    }).catch(error => toast.error(error instanceof Error ? error.message : 'Dispense failed · try again')).finally(() => { saving.current = false; setWorking(false) })
  }
  const store = (slot?: number) => {
    const from = heldSlot.current
    if (from < 0 || currentHeld === null || busy || saving.current) return
    const target = slot ?? from
    if (target < 0 || target > 5 || (items[target] && target !== from)) return
    uiClick()
    if (target === from) { heldHand.current = null; setHeld(null); return }
    const next = [...items]; next[from] = null; next[target] = heldItem
    saving.current = true; setWorking(true)
    void save(next).then(() => { heldSlot.current = target; heldHand.current = null; setHeld(null) }).catch(() => {}).finally(() => { saving.current = false; setWorking(false) })
  }
  const addItem = (item: InventoryItem) => {
    const slot = items.indexOf(null)
    if (slot < 0 || busy || saving.current) {
      toast.info('Your belt is full')
      return false
    }
    const next = [...items]
    next[slot] = item
    saving.current = true
    setWorking(true)
    void save(next)
      .then(() => {
        uiClick()
        toast.success(`Collected ${item.toUpperCase()} · added to belt`)
      })
      .catch(() => {})
      .finally(() => {
        saving.current = false
        setWorking(false)
      })
    return true
  }
  return <BeltContext.Provider value={{ items, held: currentHeld, heldItem: currentHeld !== null ? heldItem : null, take, store, retrieve, drop, pickup, drops: stateOwner === owner ? drops : [], setDropOrigin, updateDropPosition, findNearbyDrop, busy: busy || working, addItem }}>{children}</BeltContext.Provider>
}

export function BeltPanel() {
  const belt = useBelt()
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null)
  const suppressClick = useRef(false)
  const cancel = () => { if (hold.current) clearTimeout(hold.current); hold.current = null }
  useEffect(() => () => { if (hold.current) clearTimeout(hold.current) }, [])
  return <div className="mt-4 space-y-3 text-xs text-primary"><p>Six personal belt slots · hover over an item to drop it nearby, or click to retrieve / store.</p><div className="grid grid-cols-3 gap-2">{belt.items.map((item, i) => <button key={i} disabled={belt.busy || (!item && belt.held === null)} onPointerEnter={() => { if (item && !belt.busy) belt.drop(i) }} className="touch-none rounded border border-primary/40 p-3 hover:bg-primary/15 disabled:opacity-50" onPointerDown={event => { if (event.button !== 0) return; cancel(); suppressClick.current = false; if (item) hold.current = setTimeout(() => { suppressClick.current = true; hold.current = null; belt.drop(i) }, 1500) }} onPointerUp={cancel} onPointerLeave={() => { cancel(); suppressClick.current = true }} onPointerCancel={() => { cancel(); suppressClick.current = true }} onClick={() => { cancel(); if (suppressClick.current) { suppressClick.current = false; return }; item ? belt.held === null ? belt.retrieve(i) : belt.store(i) : belt.store(i) }}>{i + 1} · {item ? `${item === 'knife' ? 'Standard' : item.startsWith('knife-') ? item.slice(6) : item.toUpperCase()} / ${belt.held === null ? 'retrieve' : 'store'}` : 'Empty / store'}</button>)}</div><p>Corner dispenser: press the blue button for a random knife · 10 DNA. Store your held knife before buying another. Click the dummy to slash; drag for a directional cut. Store here or release at your hip in VR.</p><p className="opacity-70">Defeat a dummy for +3 DNA once per life. Single-player; world drops last for this play session.</p></div>
}
export function KnifeModel({ item = 'knife' }: { item?: InventoryItem }) {
  if (item === 'rock') {
    return (
      <mesh castShadow receiveShadow>
        <dodecahedronGeometry args={[0.08, 1]} />
        <meshStandardMaterial color="#6a6862" roughness={0.9} />
      </mesh>
    )
  }
  if (item === 'twig') {
    return (
      <group>
        <mesh rotation={[0.2, 0.4, 0]} castShadow>
          <cylinderGeometry args={[0.012, 0.016, 0.32, 5]} />
          <meshStandardMaterial color="#553820" roughness={0.9} />
        </mesh>
        <mesh position={[0.03, 0.08, 0]} rotation={[0, 0, 0.5]}>
          <coneGeometry args={[0.025, 0.05, 4]} />
          <meshStandardMaterial color="#4a7c2f" />
        </mesh>
      </group>
    )
  }
  if (item === 'apple') {
    return (
      <group>
        <mesh castShadow>
          <sphereGeometry args={[0.075, 12, 10]} />
          <meshStandardMaterial color="#d4261d" roughness={0.3} metalness={0.1} />
        </mesh>
        <mesh position={[0, 0.08, 0]} rotation={[0.1, 0, 0.1]}>
          <cylinderGeometry args={[0.006, 0.008, 0.035, 4]} />
          <meshStandardMaterial color="#422a15" />
        </mesh>
        <mesh position={[0.02, 0.085, 0]} rotation={[0, 0, -0.6]}>
          <coneGeometry args={[0.018, 0.04, 3]} />
          <meshStandardMaterial color="#3a8c2f" />
        </mesh>
      </group>
    )
  }
  const size = knifeSize(item)
  const blade = <mesh position={[0, 0, -0.14 - 0.115 * size.length]} rotation={[-Math.PI / 2, 0, 0]} scale={[size.width, 0.23 * size.length, 0.22]}><coneGeometry args={[0.045, 1, 3]} /><meshStandardMaterial color="#bacbd1" metalness={0.85} roughness={0.26} /></mesh>
  return <group><mesh position={[0, 0, -0.065]}><boxGeometry args={[0.035, 0.032, 0.14]} /><meshStandardMaterial color="#26363b" roughness={0.6} /></mesh><mesh position={[0, 0, -0.14]}><boxGeometry args={[0.095 * size.width, 0.025, 0.018]} /><meshStandardMaterial color="#667b83" metalness={0.8} /></mesh>{blade}{size.double && <group position={[0, 0, -0.13]} rotation={[0, Math.PI, 0]}>{blade}</group>}</group>
}

export function PersonalKnife({ controllers, fingers, player, robot, active }: { controllers: Group[]; fingers: RefObject<Array<Array<Group | null>>>; player: RefObject<Vector3>; robot: RefObject<PracticeRobotHandle | null>; active: boolean }) {
  const { map } = useMapTravel()
  const belt = useBelt()
  const knife = useRef<Group>(null)
  const prior = useRef(new Vector3())
  const ready = useRef(false)
  const gripLast = useRef([false, false])
  const pickedAt = useRef(0)
  const lastSlash = useRef(0)
  const deskPosition = new Vector3(KNIFE_DESK.x, 0.92, KNIFE_DESK.z)
  const buttonPosition = new Vector3(KNIFE_DESK.x, 0.9, KNIFE_DESK.z + 0.24)
  const touchingButton = useRef([false, false])
  useEffect(() => { ready.current = false; pickedAt.current = performance.now() }, [belt.held])
  useFrame(({ gl, camera, clock }, delta) => {
    if (!knife.current) return
    knife.current.visible = active && belt.held !== null
    if (!active) return
    const viewer = gl.xr.isPresenting ? gl.xr.getCamera() : camera
    const head = viewer.getWorldPosition(new Vector3())
    const origin = head.clone().add(viewer.getWorldDirection(new Vector3()).setY(0).normalize().multiplyScalar(0.7))
    origin.y = Math.max(0.4, head.y - 0.5)
    belt.setDropOrigin(origin)
    if (gl.xr.isPresenting) controllers.forEach((controller, i) => {
      const source = controller.userData.inputSource as XRInputSource | undefined
      const gripping = controller.visible && (source?.gamepad?.buttons[1]?.value ?? 0) > 0.65
      if (gripping && !gripLast.current[i] && belt.held === null) {
        const hand = controller.getWorldPosition(new Vector3())
        const nearby = belt.findNearbyDrop(hand, 0.3)
        if (nearby) belt.pickup(nearby, i)
      }
      const finger = fingers.current[i]?.[1]
      const pointer = finger?.localToWorld(new Vector3(0, 0, -0.11))
      const contact = map === 'ship' && controller.visible && !!source && !!pointer && pointer.distanceTo(buttonPosition) < 0.1
      if (contact && !touchingButton.current[i]) belt.take(i)
      touchingButton.current[i] = contact
      if (belt.held === i && !gripping && gripLast.current[i] && performance.now() - pickedAt.current > 300) {
        const hand = controller.getWorldPosition(new Vector3())
        const hip = new Vector3(head.x, head.y - 0.65, head.z)
        if (hand.distanceTo(hip) < 0.65) belt.store()
        else { belt.store(); toast.info('Knife returned to its reserved belt slot') }
      }
      gripLast.current[i] = gripping
    })
    if (belt.held === null) { ready.current = false; return }
    if (gl.xr.isPresenting && belt.held < 2) {
      const controller = controllers[belt.held]
      controller.getWorldPosition(knife.current.position); controller.getWorldQuaternion(knife.current.quaternion)
    } else {
      viewer.getWorldQuaternion(knife.current.quaternion)
      knife.current.position.copy(head).add(new Vector3(0.28, -0.22, -0.4).applyQuaternion(knife.current.quaternion))
      knife.current.rotation.z += Math.sin(clock.elapsedTime * 2) * 0.025
    }
    const size = knifeSize(belt.heldItem ?? 'knife')
    const reach = 0.14 + 0.23 * size.length
    const tip = new Vector3(0, 0, -reach).applyQuaternion(knife.current.quaternion).add(knife.current.position)
    if (map === 'ship' && ready.current && gl.xr.isPresenting && performance.now() - lastSlash.current > 450) {
      const travel = tip.clone().sub(prior.current)
      const blade = new Vector3(0, 0, -1).applyQuaternion(knife.current.quaternion)
      const normal = new Vector3().crossVectors(travel, blade)
      if (travel.length() / Math.max(delta, 0.005) > 0.65 && normal.lengthSq() > 0.00001) {
        // Sweep the blade tip and heel rather than requiring one frame to land inside the shell.
        let contacted = false
        for (let step = 0; step <= 6 && !contacted; step++) {
          for (let edge = 0; edge <= 8; edge++) {
            const span = size.double ? reach * 2 - 0.13 : 0.23 * size.length
            const point = prior.current.clone().lerp(tip, step / 6).addScaledVector(blade, -span * edge / 8)
            if (robot.current?.touching(point)) { robot.current.slash(point, normal.normalize()); lastSlash.current = performance.now(); contacted = true; break }
          }
        }
      }
    }
    prior.current.copy(tip); ready.current = true
  })
  return <>
    {belt.drops.map(record => <DroppedKnife key={record.id} record={record} active={active} player={player} pickup={() => belt.pickup(record.id)} onPosition={belt.updateDropPosition} />)}
    {map === 'ship' && <group position={[KNIFE_DESK.x, 0, KNIFE_DESK.z]}><mesh position={[0, 0.42, 0]}><boxGeometry args={[0.9, 0.84, 0.6]} /><meshStandardMaterial color="#35444b" metalness={0.55} /></mesh><group position={[0, 0.92, 0]} rotation={[0, 0, -Math.PI / 2]}><KnifeModel /></group><mesh position={[0, 0.9, 0.24]} onClick={event => { event.stopPropagation(); if (active && player.current.distanceTo(deskPosition) < 2.8) belt.take(); else if (active) toast.info('Walk closer to the knife dispenser') }}><boxGeometry args={[0.22, 0.09, 0.12]} /><meshStandardMaterial color={belt.busy ? '#67777c' : '#21b9ff'} emissive="#0877ad" emissiveIntensity={0.4} /></mesh><Text raycast={() => {}} position={[0, 1.3, 0]} fontSize={0.075} color="#c5ffd3">RANDOM KNIFE / 10 DNA</Text></group>}
    <group ref={knife} visible={false}><KnifeModel item={belt.heldItem ?? 'knife'} /></group>
  </>
}

function DroppedKnife({ record, active, player, pickup, onPosition }: { record: WorldKnife; active: boolean; player: RefObject<Vector3>; pickup: () => void; onPosition: (id: string, position: Vector3) => void }) {
  const { map } = useMapTravel()
  const node = useRef<Group>(null)
  const physics = useRef<{ position: Vector3; velocity: Vector3 } | null>(null)
  useFrame((_, delta) => {
    if (!active || !node.current) return
    const body = physics.current ??= { position: record.position.clone(), velocity: record.velocity.clone() }
    const dt = Math.min(delta, 0.033)
    body.velocity.y -= 9.81 * dt
    body.position.addScaledVector(body.velocity, dt)
    const floor = (map === 'park' ? parkHeight(body.position.x, body.position.z) : 0) + 0.045
    if (body.position.y < floor) { body.position.y = floor; body.velocity.set(0, 0, 0) }
    body.position.x = Math.max(map === 'park' ? -102 : -8.5, Math.min(map === 'park' ? 102 : 8.5, body.position.x))
    body.position.z = Math.max(map === 'park' ? -102 : -17.5, Math.min(map === 'park' ? 102 : 15.5, body.position.z))
    node.current.position.copy(body.position)
    onPosition(record.id, body.position)
  })
  return <group ref={node} position={record.position} onClick={event => { event.stopPropagation(); if (active && player.current.distanceTo(physics.current?.position ?? record.position) < 2.5) pickup() }}><KnifeModel item={record.item} /><mesh><sphereGeometry args={[0.16, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh></group>
}
