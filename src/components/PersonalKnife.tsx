import { deckUnder, isWaiting, MALL } from '@/lib/mall'
import { inLiner, linerZone } from '@/lib/liner'
import { inSilo, siloZone } from '@/lib/silo'
import { inPark, PARK } from '@/lib/park'
import { RESORT } from '@/lib/parkPlan'
import { inArcade, roomAt } from '@/lib/arcade'
import { inBtm } from '@/lib/ground'
import { SANDBOX } from '@/lib/sandbox'
import { inWarzone, WARZONE } from '@/lib/warzone'
import { inLaboratory, LAB } from '@/lib/laboratory'
import { inStreet, STREET } from '@/lib/stripmall'
import { inWest, WEST } from '@/lib/wildwest'
import { inManor, MANOR } from '@/lib/manor'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from './GameText'
import { Group, Vector3 } from 'three'
import type { PracticeRobotHandle } from './PracticeRobot'
import { toast } from 'sonner'

import { DISPENSER_KNIVES, KNIFE_DESK, isKnife, itemLabel, knifeSize, type BeltItem, type InventoryItem, type Snack } from '@/lib/knives'
import { GUN_PRICE, GUN_STATS, GUNS, isGun, SHOP_GUN_PRICES, type ShopGun } from '@/lib/guns'
import { cargoRun } from '@/lib/cargoRun'
import { cargoFloor, ceilingAt } from '@/lib/cargoLayout'
import { GunModel } from './GunModel'
import { feedKittyCookie, getKittyMeals, MEALS_TO_FULL_SIZE, saveKittyMeals } from '@/lib/kitty'
import { RANDOM_KNIFE_PRICE } from '@/lib/shop'
import { playEatSound, playGrabSound } from '@/lib/gameSounds'
import { buzz } from '@/lib/haptics'
import { FEEL } from '@/lib/tuning'
import { useMapTravel } from './MapTravel'
import { BeltContext, useBelt, type WorldKnife } from '@/hooks/useBeltItems'
import { uiClick } from '@/lib/uiAudio'
/** Something came off the belt, or went back on it */
const feelGrab = (taken: boolean) => { playGrabSound(taken); buzz('both', FEEL.haptics.grab * (taken ? 1 : 0.7), taken ? 55 : 40) }

export function BeltProvider({ items, save, purchase, busy, owner, guns, children }: { guns: ReadonlySet<string>; items: BeltItem[]; save: (items: BeltItem[]) => Promise<unknown>; purchase: (item: InventoryItem, price: number) => Promise<unknown>; busy: boolean; owner: string; children: ReactNode }) {
  const { map } = useMapTravel()
  const [held, setHeld] = useState<number | null>(null)
  const [heldItem, setHeldItem] = useState<InventoryItem | null>(null)
  const heldSlot = useRef(-1)
  const heldHand = useRef<number | null>(null)
  const heldOwner = useRef(owner)
  const saving = useRef(false)
  const [working, setWorking] = useState(false)
  const [kittyMeals, setKittyMeals] = useState(getKittyMeals)
  const letGo = () => { heldSlot.current = -1; heldHand.current = null; setHeld(null); setHeldItem(null) }
  const [drops, setDrops] = useState<WorldKnife[]>([])
  const dropOrigin = useRef(new Vector3(0, 1, 4))
  const [stateOwner, setStateOwner] = useState(owner)
  const dropPositions = useRef(new Map<string, Vector3>())
  const currentHeld = stateOwner === owner ? held : null
  useEffect(() => { heldOwner.current = owner; heldSlot.current = -1; heldHand.current = null; dropPositions.current.clear(); queueMicrotask(() => { setHeld(null); setHeldItem(null); setDrops([]); setStateOwner(owner) }) }, [owner])
  // Dying empties the belt, so let go of whatever was in hand instead of holding an item that is gone
  const beltKey = items.join()
  useEffect(() => {
    if (saving.current || heldHand.current === null || heldSlot.current < 0 || beltKey.split(',')[heldSlot.current]) return
    heldSlot.current = -1; heldHand.current = null; setHeld(null); setHeldItem(null)
  }, [beltKey])
  const setDropOrigin = (position: Vector3) => { dropOrigin.current.copy(position) }
  const updateDropPosition = (id: string, position: Vector3) => { dropPositions.current.set(id, position.clone()) }
  const findNearbyDrop = (position: Vector3, radius: number) => drops.find(record => record.map === map && position.distanceTo(dropPositions.current.get(record.id) ?? record.position) < radius)?.id
  const drop = (slot: number) => {
    const item = items[slot]
    if (!item || busy || saving.current) return
    const next = [...items]; next[slot] = null
    const record: WorldKnife = { id: crypto.randomUUID(), item, position: dropOrigin.current.clone(), velocity: new Vector3(), map }
    saving.current = true; setWorking(true)
    void save(next).then(() => {
      if (heldOwner.current !== owner) return
      // Publish a single world instance only after the belt write commits.
      if (heldSlot.current === slot) { heldSlot.current = -1; heldHand.current = null; setHeld(null); setHeldItem(null) }
      setDrops(current => [...current, record]); feelGrab(false); toast.success(`${itemLabel(item)} on the floor`)
    }).catch(() => {}).finally(() => { saving.current = false; setWorking(false) })
  }
  const pickup = (id: string, hand = 2) => {
    const record = drops.find(value => value.id === id)
    const slot = items.indexOf(null)
    if (!record || busy || saving.current || heldHand.current !== null) return
    if (slot < 0) { toast.info('No loop free on your belt'); return }
    const next = [...items]; next[slot] = record.item
    saving.current = true; setWorking(true)
    void save(next).then(() => {
      if (heldOwner.current !== owner) return
      setDrops(current => current.filter(value => value.id !== id))
      dropPositions.current.delete(id)
      heldSlot.current = slot; heldHand.current = hand; setHeldItem(record.item); setHeld(hand); feelGrab(true)
    }).catch(() => {}).finally(() => { saving.current = false; setWorking(false) })
  }
  const retrieve = (slot: number, hand = 2) => {
    if (busy || saving.current || heldHand.current !== null || !items[slot]) return
    heldSlot.current = slot; heldHand.current = hand; setHeldItem(items[slot]); setHeld(hand); feelGrab(true)
  }
  const take = (hand = 2) => {
    if (busy || saving.current) return
    if (heldHand.current !== null) { toast.info('Hands full. Put that away first'); return }
    const slot = items.indexOf(null)
    if (slot < 0) { toast.info('No loop free on your belt. Kept your DNA'); return }
    saving.current = true; setWorking(true)
    const item = DISPENSER_KNIVES[Math.floor(Math.random() * DISPENSER_KNIVES.length)]
    void purchase(item, RANDOM_KNIFE_PRICE).then(() => {
      if (heldOwner.current !== owner) return
      heldSlot.current = slot; heldHand.current = hand; setHeldItem(item); setHeld(hand); feelGrab(true); toast.success(`${itemLabel(item)} for ${RANDOM_KNIFE_PRICE} DNA`)
    }).catch(error => toast.error(error instanceof Error ? error.message : 'It jammed. Try it again')).finally(() => { saving.current = false; setWorking(false) })
  }
  const store = (slot?: number) => {
    const from = heldSlot.current
    if (from < 0 || currentHeld === null || busy || saving.current) return
    const target = slot ?? from
    if (target < 0 || target > 5 || (items[target] && target !== from)) return
    feelGrab(false)
    if (target === from) { heldHand.current = null; setHeld(null); return }
    const next = [...items]; next[from] = null; next[target] = heldItem
    saving.current = true; setWorking(true)
    void save(next).then(() => { heldSlot.current = target; heldHand.current = null; setHeld(null) }).catch(() => {}).finally(() => { saving.current = false; setWorking(false) })
  }
  const buy = (item: InventoryItem, price: number) => {
    if (busy || saving.current) return
    if (!items.includes(null)) { toast.info('No loop free on your belt. Kept your DNA'); return }
    saving.current = true; setWorking(true)
    void purchase(item, price).then(() => { toast.success(`${itemLabel(item)} on your belt, ${price} DNA`) })
      .catch(error => toast.error(error instanceof Error ? error.message : 'That did not go through. Try again'))
      .finally(() => { saving.current = false; setWorking(false) })
  }
  const buyGun = (hand = 2) => {
    if (busy || saving.current) return
    const choice = GUNS.filter(gun => !items.includes(gun))
    if (!choice.length) { toast.info('You have all three already. Kept your DNA'); return }
    const slot = items.indexOf(null)
    if (slot < 0) { toast.info('No loop free on your belt. Kept your DNA', { description: 'Drop something from the Belt tab first.' }); return }
    const gun = choice[Math.floor(Math.random() * choice.length)]
    saving.current = true; setWorking(true)
    void purchase(gun, GUN_PRICE).then(() => {
      if (heldOwner.current !== owner) return
      if (heldHand.current === null) { heldSlot.current = slot; heldHand.current = hand; setHeldItem(gun); setHeld(hand); feelGrab(true) }
      toast.success(`${itemLabel(gun)}, ${GUN_PRICE} DNA`, { description: 'Yours for good, even if it kills you.' })
    }).catch(error => toast.error(error instanceof Error ? error.message : 'That did not go through. Try again')).finally(() => { saving.current = false; setWorking(false) })
  }
  const buyShopGun = (gun: ShopGun) => {
    if (busy || saving.current) return
    if (items.includes(gun)) { toast.info(`The ${itemLabel(gun)} is on your belt already`); return }
    if (!items.includes(null)) { toast.info('No loop free on your belt. Kept your DNA', { description: 'Drop something from the Belt tab first.' }); return }
    const price = guns.has(gun) ? 0 : SHOP_GUN_PRICES[gun]
    saving.current = true; setWorking(true)
    void purchase(gun, price).then(() => { toast.success(price ? `${itemLabel(gun)} on your belt, ${price} DNA` : `${itemLabel(gun)}, back on your belt`, { description: `${GUN_STATS[gun].trick}. Works in the cargo hold, the sandbox and on this deck.`, duration: 6000 }) })
      .catch(error => toast.error(error instanceof Error ? error.message : 'That did not go through. Try again')).finally(() => { saving.current = false; setWorking(false) })
  }
  const feedKitty = (hand = 2) => {
    if (busy || saving.current) return
    const holding = heldHand.current !== null
    const trade = feedKittyCookie(items, holding ? heldSlot.current : -1, drops.some(record => record.item === 'knife-kitty'), kittyMeals)
    if (trade.result === 'no-cookie') { toast.info('Kitty wants a cookie', { description: 'There are some in the shop, on your wrist.' }); return }
    if (trade.result === 'full') { toast.info('Kitty is full-grown and stuffed', { description: 'If you lose his slasher, bring him another cookie.' }); return }
    saving.current = true; setWorking(true)
    void save(trade.items).then(() => {
      if (heldOwner.current !== owner) return
      if (trade.gift && (!holding || heldSlot.current === trade.slot)) {
        heldSlot.current = trade.slot; heldHand.current = holding ? heldHand.current : hand
        setHeldItem('knife-kitty'); setHeld(heldHand.current)
      } else if (!trade.gift && heldSlot.current === trade.slot) letGo()
      const meals = Math.min(MEALS_TO_FULL_SIZE, kittyMeals + 1), grew = meals > kittyMeals
      saveKittyMeals(meals); setKittyMeals(meals)
      playEatSound()
      const size = meals === MEALS_TO_FULL_SIZE ? 'Kitty is now three of you tall' : `Kitty grew. ${meals} of ${MEALS_TO_FULL_SIZE} cookies`
      if (trade.gift) toast.success('Kitty gave you the Kitties Slasher', { description: `It leaves pink glitter on your kills.${grew ? ` ${size}` : ''}`, duration: 6000 })
      else toast.success(size)
    }).catch(() => {}).finally(() => { saving.current = false; setWorking(false) })
  }
  const spendSnack = async (snack: Snack) => {
    const slot = heldHand.current !== null && items[heldSlot.current] === snack ? heldSlot.current : items.indexOf(snack)
    if (slot < 0 || busy || saving.current) return false
    const next = [...items]; next[slot] = null
    saving.current = true; setWorking(true)
    try {
      await save(next)
      if (heldOwner.current === owner && heldSlot.current === slot) letGo()
      return true
    } catch { return false } finally { saving.current = false; setWorking(false) }
  }
  return <BeltContext.Provider value={{ items, held: currentHeld, heldItem: currentHeld !== null ? heldItem : null, take, store, retrieve, drop, pickup, drops: stateOwner === owner ? drops : [], setDropOrigin, updateDropPosition, findNearbyDrop, busy: busy || working, buy, buyGun, buyShopGun, guns, feedKitty, kittyMeals, spendSnack }}>{children}</BeltContext.Provider>
}

export function BeltPanel() {
  const belt = useBelt()
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null)
  const suppressClick = useRef(false)
  const cancel = () => { if (hold.current) clearTimeout(hold.current); hold.current = null }
  useEffect(() => () => { if (hold.current) clearTimeout(hold.current) }, [])
  return <div className="mt-4 space-y-3 text-sm text-[var(--text)]"><p>Six loops. Click to draw something or put it away. Rest on it and it drops at your feet.</p><div className="grid grid-cols-3 gap-2">{belt.items.map((item, i) => <button key={i} disabled={belt.busy || (!item && belt.held === null)} onPointerEnter={() => { if (item && !belt.busy) belt.drop(i) }} className="key touch-none !px-2 !py-3" onPointerDown={event => { if (event.button !== 0) return; cancel(); suppressClick.current = false; if (item) hold.current = setTimeout(() => { suppressClick.current = true; hold.current = null; belt.drop(i) }, 1500) }} onPointerUp={cancel} onPointerLeave={() => { cancel(); suppressClick.current = true }} onPointerCancel={() => { cancel(); suppressClick.current = true }} onClick={() => { cancel(); if (suppressClick.current) { suppressClick.current = false; return }; item ? belt.held === null ? belt.retrieve(i) : belt.store(i) : belt.store(i) }}>{i + 1}. {item ? itemLabel(item) : 'Empty'}</button>)}</div><p>The knife box is in the corner of the crew deck: 10 DNA, luck of the draw. Click the dummy to cut it, drag to choose the angle. In VR let go at your hip to put a thing away.</p><p className="opacity-70">Every dummy you finish is worth 3 DNA. Things you drop are gone when you leave the game.</p></div>
}
export function KnifeModel({ item = 'knife' }: { item?: InventoryItem }) {
  if (isGun(item)) return <GunModel gun={item} />
  if (item === 'cookie') {
    return (
      <group rotation={[0.5, 0, 0]}>
        <mesh castShadow>
          <cylinderGeometry args={[0.085, 0.09, 0.028, 20]} />
          <meshStandardMaterial color="#c98a4b" roughness={0.9} />
        </mesh>
        {[[0.02, 0.03], [-0.045, 0.02], [0.05, -0.02], [-0.015, -0.05], [0.015, -0.012], [-0.05, -0.028], [0.03, 0.062]].map(([x, z]) => (
          <mesh key={`${x}${z}`} position={[x, 0.014, z]} scale={[1, 0.6, 1]}>
            <sphereGeometry args={[0.013, 8, 6]} />
            <meshStandardMaterial color="#3b2011" roughness={0.6} />
          </mesh>
        ))}
      </group>
    )
  }
  if (item === 'treat') {
    return (
      <group rotation={[0.5, 0, 0]}>
        <mesh castShadow><boxGeometry args={[0.13, 0.026, 0.046]} /><meshStandardMaterial color="#d08c46" roughness={0.9} /></mesh>
        {[[-1, -1], [-1, 1], [1, -1], [1, 1]].map(([x, z]) => (
          <mesh key={`${x}${z}`} position={[x * 0.068, 0, z * 0.024]} castShadow><cylinderGeometry args={[0.031, 0.032, 0.027, 18]} /><meshStandardMaterial color="#d08c46" roughness={0.9} /></mesh>
        ))}
        {[-0.036, 0, 0.036].map(x => <mesh key={x} position={[x, 0.0125, 0]}><cylinderGeometry args={[0.0055, 0.0055, 0.004, 10]} /><meshStandardMaterial color="#7c4a1e" roughness={1} /></mesh>)}
      </group>
    )
  }
  const kitty = item === 'knife-kitty'
  const size = knifeSize(item)
  const blade = <mesh position={[0, 0, -0.14 - 0.115 * size.length]} rotation={[-Math.PI / 2, 0, 0]} scale={[size.width, 0.23 * size.length, 0.22]}><coneGeometry args={[0.045, 1, 3]} /><meshStandardMaterial color={kitty ? '#ff5fb8' : '#bacbd1'} emissive={kitty ? '#ff2f9e' : '#000000'} emissiveIntensity={kitty ? 0.35 : 0} metalness={kitty ? 0.4 : 0.85} roughness={0.26} /></mesh>
  return <group><mesh position={[0, 0, -0.065]}><boxGeometry args={[0.035, 0.032, 0.14]} /><meshStandardMaterial color={kitty ? '#ffc4e4' : '#26363b'} roughness={0.6} /></mesh><mesh position={[0, 0, -0.14]}><boxGeometry args={[0.095 * size.width, 0.025, 0.018]} /><meshStandardMaterial color={kitty ? '#ff2f9e' : '#667b83'} metalness={kitty ? 0.3 : 0.8} /></mesh>{kitty && [-1, 1].map(side => <mesh key={side} position={[side * 0.045, 0.024, -0.14]}><coneGeometry args={[0.018, 0.034, 4]} /><meshStandardMaterial color="#ff2f9e" /></mesh>)}{blade}{size.double && <group position={[0, 0, -0.13]} rotation={[0, Math.PI, 0]}>{blade}</group>}</group>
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
    const head = camera.getWorldPosition(new Vector3())
    const origin = head.clone().add(camera.getWorldDirection(new Vector3()).setY(0).normalize().multiplyScalar(0.7))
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
      if (contact && !touchingButton.current[i]) { uiClick(); belt.take(i) }
      touchingButton.current[i] = contact
      if (belt.held === i && !gripping && gripLast.current[i] && performance.now() - pickedAt.current > 300) {
        const hand = controller.getWorldPosition(new Vector3())
        const hip = new Vector3(head.x, head.y - 0.65, head.z)
        if (hand.distanceTo(hip) < 0.65) belt.store()
        else { belt.store(); toast.info(`${belt.heldItem ? itemLabel(belt.heldItem) : 'Item'} back on your belt`) }
      }
      gripLast.current[i] = gripping
    })
    if (belt.held === null) { ready.current = false; return }
    if (gl.xr.isPresenting && belt.held < 2) {
      const controller = controllers[belt.held]
      controller.getWorldPosition(knife.current.position); controller.getWorldQuaternion(knife.current.quaternion)
    } else {
      camera.getWorldQuaternion(knife.current.quaternion)
      knife.current.position.copy(head).add(new Vector3(0.28, -0.22, -0.4).applyQuaternion(knife.current.quaternion))
      knife.current.rotation.z += Math.sin(clock.elapsedTime * 2) * 0.025
    }
    if (isGun(belt.heldItem) && cargoRun.recoil) { knife.current.position.add(origin.set(0, 0, cargoRun.recoil * 0.05).applyQuaternion(knife.current.quaternion)); knife.current.rotateX(cargoRun.recoil * 0.07) }
    const size = knifeSize(belt.heldItem ?? 'knife')
    const reach = 0.14 + 0.23 * size.length
    const tip = new Vector3(0, 0, -reach).applyQuaternion(knife.current.quaternion).add(knife.current.position)
    if (map === 'ship' && isKnife(belt.heldItem) && ready.current && gl.xr.isPresenting && performance.now() - lastSlash.current > 450) {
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
    {belt.drops.filter(record => record.map === map).map(record => <DroppedKnife key={record.id} record={record} active={active} player={player} pickup={() => belt.pickup(record.id)} onPosition={belt.updateDropPosition} />)}
    {map === 'ship' && <group position={[KNIFE_DESK.x, 0, KNIFE_DESK.z]}><mesh position={[0, 0.42, 0]}><boxGeometry args={[0.9, 0.84, 0.6]} /><meshStandardMaterial color="#4a3a2a" metalness={0.4} roughness={0.85} /></mesh><group position={[0, 0.92, 0]} rotation={[0, 0, -Math.PI / 2]}><KnifeModel /></group><mesh position={[0, 0.9, 0.24]} onClick={event => { event.stopPropagation(); if (active && player.current.distanceTo(deskPosition) < 2.8) { uiClick(); belt.take() } else if (active) toast.info('Too far to reach the knife box') }}><boxGeometry args={[0.22, 0.09, 0.12]} /><meshStandardMaterial color={belt.busy ? '#6e6a5e' : '#c9a227'} emissive="#6b4c05" emissiveIntensity={0.4} /></mesh><Text raycast={() => {}} position={[0, 1.3, 0]} fontSize={0.075} color="#d9d0b8">KNIVES, 10 DNA. NO REFUNDS</Text></group>}
    <group ref={knife} visible={false}><KnifeModel item={belt.heldItem ?? 'knife'} /></group>
  </>
}

function DroppedKnife({ record, active, player, pickup, onPosition }: { record: WorldKnife; active: boolean; player: RefObject<Vector3>; pickup: () => void; onPosition: (id: string, position: Vector3) => void }) {
  const node = useRef<Group>(null)
  const physics = useRef<{ position: Vector3; velocity: Vector3 } | null>(null)
  useFrame((_, delta) => {
    if (!active || !node.current) return
    const body = physics.current ??= { position: record.position.clone(), velocity: record.velocity.clone() }
    const dt = Math.min(delta, 0.033)
    body.velocity.y -= 9.81 * dt
    body.position.addScaledVector(body.velocity, dt)
    const floor = 0.045 + (inBtm(record.map) ? deckUnder(body.position.x, body.position.y, body.position.z) : record.map === 'cargo' ? cargoFloor(body.position) : 0)
    if (body.position.y < floor) { body.position.y = floor; body.velocity.set(0, 0, 0) }
    if (record.map === 'cargo') {
      // Thrown through a wall: put it back at the player's feet
      if (!ceilingAt(body.position.x, body.position.z, body.position.y)) { body.position.x = player.current.x; body.position.z = player.current.z }
    } else if (record.map === 'mall' && inLiner(record.position.z)) {
      // Into the panelling, or over the side: the sea gives those back as well
      if (!linerZone(body.position.x, body.position.y, body.position.z, -0.05) || body.position.y < 13 && linerZone(body.position.x, body.position.y, body.position.z) === 'side') { body.position.set(player.current.x, player.current.y + 0.6, player.current.z); body.velocity.set(0, 0, 0) }
    } else if (record.map === 'mall' && inSilo(record.position.z)) {
      // Through the wall and into the rock: dropped at the player's feet instead
      if (!siloZone(body.position.x, body.position.y, body.position.z, -0.05)) { body.position.x = player.current.x; body.position.z = player.current.z; body.velocity.x = body.velocity.z = 0 }
    } else if (record.map === 'mall' && inPark(record.position.z)) {
      // Over the wall and into the trees
      if (body.position.x < PARK.x + RESORT.west || body.position.x > PARK.x + RESORT.east || body.position.z > PARK.z + RESORT.south || body.position.z < PARK.z + RESORT.north) { body.position.set(player.current.x, player.current.y + 0.6, player.current.z); body.velocity.set(0, 0, 0) }
    } else if (record.map === 'sandbox' || record.map === 'mall' && inWarzone(record.position.z)) {
      // Over the fence, or into a sandbag
      const middle = record.map === 'sandbox' ? SANDBOX : WARZONE
      if (Math.abs(body.position.x) > (record.map === 'sandbox' ? SANDBOX.half : WARZONE.east) || Math.abs(body.position.z - middle.z) > (record.map === 'sandbox' ? SANDBOX.half : WARZONE.south)) { body.position.set(player.current.x, player.current.y + 0.6, player.current.z); body.velocity.set(0, 0, 0) }
    } else if (record.map === 'mall' && inStreet(record.position.z)) {
      // Into the flats
      if (Math.abs(body.position.x - STREET.x) > STREET.east || Math.abs(body.position.z - STREET.z) > STREET.south) { body.position.set(player.current.x, player.current.y + 0.6, player.current.z); body.velocity.set(0, 0, 0) }
    } else if (record.map === 'mall' && inWest(record.position.z)) {
      // Into the canyon wall
      if (Math.abs(body.position.x - WEST.x) > WEST.east || Math.abs(body.position.z - WEST.z) > WEST.south) { body.position.set(player.current.x, player.current.y + 0.6, player.current.z); body.velocity.set(0, 0, 0) }
    } else if (record.map === 'mall' && inManor(record.position.z)) {
      // Into the stonework
      if (Math.abs(body.position.x - MANOR.x) > MANOR.east || Math.abs(body.position.z - MANOR.z) > MANOR.south) { body.position.set(player.current.x, player.current.y + 0.6, player.current.z); body.velocity.set(0, 0, 0) }
    } else if (record.map === 'mall' && inLaboratory(record.position.z)) {
      // Into the brickwork
      if (Math.abs(body.position.x - LAB.x) > LAB.east || Math.abs(body.position.z - LAB.z) > LAB.south) { body.position.set(player.current.x, player.current.y + 0.6, player.current.z); body.velocity.set(0, 0, 0) }
    } else if (record.map === 'mall' && inArcade(record.position.z)) {
      // Through the wallpaper
      if (!roomAt(body.position.x, body.position.z)) { body.position.set(player.current.x, player.current.y + 0.6, player.current.z); body.velocity.set(0, 0, 0) }
    } else if (record.map === 'mall') {
      body.position.x = Math.max(-MALL.x + 0.2, Math.min(MALL.x - 0.2, body.position.x))
      if (!isWaiting(body.position.z)) body.position.z = Math.max(-MALL.z + 0.2, Math.min(MALL.z - 0.2, body.position.z))
    } else {
      body.position.x = Math.max(-8.5, Math.min(8.5, body.position.x))
      body.position.z = Math.max(-17.5, Math.min(15.5, body.position.z))
    }
    node.current.position.copy(body.position)
    onPosition(record.id, body.position)
  })
  return <group ref={node} position={record.position} onClick={event => { event.stopPropagation(); if (active && player.current.distanceTo(physics.current?.position ?? record.position) < 2.5) pickup() }}><KnifeModel item={record.item} /><mesh><sphereGeometry args={[0.16, 8, 6]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh></group>
}
