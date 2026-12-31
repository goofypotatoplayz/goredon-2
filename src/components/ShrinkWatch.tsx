import { useEffect, useMemo, useRef, type RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Vector3, type Group } from 'three'
import { colossal } from '@/lib/colossal'
import { buzz } from '@/lib/haptics'
import { LittleEyes, shrink, SMALL, type Seeing } from '@/lib/shrinkWatch'
import { ShrinkWatchModel, type WatchState } from './ToyBoxWear'

const state = (): WatchState => shrink.locked ? 'locked' : shrink.small || colossal.tiny ? 'small' : 'ready', TYPING = ['INPUT', 'TEXTAREA', 'SELECT'], KEY = '0'
/** How anybody that small sees, for as long as they are. And the key for it on a keyboard: nought, which is about how big it makes them. */
export function ShrinkWatchWorks({ active }: { active: boolean }) {
  const { scene } = useThree(), was = useRef({ how: 0, near: 0, far: 0, cam: null as Seeing | null }), eyes = useMemo(() => new LittleEyes(), []), on = useRef(active); on.current = active
  useEffect(() => { shrink.worn = true; const press = (event: KeyboardEvent) => { if (event.repeat || !on.current || event.key !== KEY || event.target instanceof HTMLElement && (event.target.isContentEditable || TYPING.includes(event.target.tagName))) return; shrink.asked = true }; window.addEventListener('keydown', press); return () => { window.removeEventListener('keydown', press); shrink.worn = shrink.asked = false } }, [])
  useEffect(() => { const before = scene.onBeforeRender, after = scene.onAfterRender; scene.onBeforeRender = (_, __, eye) => { if (shrink.small) eyes.before(scene, performance.now(), eye) }; scene.onAfterRender = () => eyes.after(scene); return () => { eyes.after(scene); scene.onBeforeRender = before; scene.onAfterRender = after } }, [scene, eyes])
  useEffect(() => () => { const { how, near, far, cam } = was.current; if (how && cam) { cam.near = near; cam.far = far; cam.updateProjectionMatrix() } was.current.how = 0 }, [])
  // How near is too near to see, and how far is too far: the first is in the way on a screen, and the second in a headset
  useFrame(({ camera, gl }) => {
    const cam = camera as Seeing, vr = gl.xr.isPresenting, how = !shrink.small ? 0 : vr ? 2 : 1; if (how === was.current.how) return
    if (!was.current.how) was.current = { how, near: cam.near, far: cam.far, cam }; const { near, far } = was.current; was.current.how = how
    cam.near = how === 1 ? near * SMALL : near; cam.far = how === 2 ? far / SMALL : far; cam.updateProjectionMatrix()
  })
  return null
}
/**
 * The watch itself, on whichever hand the other watch is not on, and a finger of the other hand on the button. All it does is ask.
 * Whoever is in charge of how big this player is (routes/index.tsx) says yes or no.
 */
export function ShrinkWatch({ controller, controllers, fingerVisuals }: { controller: Group; controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>> }) {
  const root = useRef<Group>(null), cap = useRef<Group>(null), s = useRef({ in: true, down: 0 }), tip = useMemo(() => new Vector3(), [])
  useFrame((_, dt) => {
    const x = s.current, node = root.current, side = (c: Group) => c.visible ? (c.userData.inputSource as XRInputSource | undefined)?.handedness : undefined; if (!node) return; x.down = Math.max(0, x.down - dt * 5); if (cap.current) cap.current.position.z = -0.005 * x.down
    node.visible = side(controller) === 'right'; const other = controllers.findIndex(c => side(c) === 'left'), finger = node.visible && other >= 0 ? fingerVisuals.current[other]?.[1] : null; if (!finger) { x.in = true; return }
    finger.updateWorldMatrix(true, false); node.updateWorldMatrix(true, false); node.worldToLocal(finger.localToWorld(tip.set(0, 0, -0.11)))
    // Over the button, and as good as on it. Has to come away before it counts again.
    const off = Math.hypot(tip.x - 0.0215, tip.y), high = tip.z - 0.075; if (off < 0.042 && high < 0.035 && high > -0.05) { if (!x.in) { shrink.asked = true; x.down = 1; buzz('left', 0.7, 60) } x.in = true } else if (off > 0.065 || high > 0.055) x.in = false
  })
  // An arm goes back along +Z from a hand, and the back of the hand is up
  return <group ref={root} visible={false} position={[0, -0.012, 0.105]} rotation={[-Math.PI / 2, 0, 0]} name="shrink-watch"><ShrinkWatchModel state={state} r={0.062} cap={g => { cap.current = g }} /></group>
}
/** The same thing, for whoever is looking at an arm on a flat screen */
export const WornShrinkWatch = ({ r }: { r?: number }) => <ShrinkWatchModel state={state} r={r} />
/** On somebody else. What theirs says is up to how big they are. */
export const TheirShrinkWatch = ({ small, r }: { small: () => boolean; r?: number }) => <ShrinkWatchModel state={() => small() ? 'small' : 'ready'} r={r} />
