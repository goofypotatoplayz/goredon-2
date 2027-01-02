import { Suspense, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { BackSide, CanvasTexture, Color, Group, Object3D, Quaternion, SRGBColorSpace, Vector3 } from 'three'
import { easel } from '@/lib/easel'
import { FACE_IDS, FACES, gaze, inkEyes, inkLines, inkMouth, Jaw } from '@/lib/faces'
import { FACE_SIZE, FACE_UNIT, faceStudio, isBlinking, PALETTE, type Tool } from '@/lib/facePaint'
import { buzz, handOf } from '@/lib/haptics'
import { THEME } from '@/lib/theme'
import { wearPaintedFace } from '@/lib/wearFace'
import { Text } from './GameText'
import { BoardButton, TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'

/** Metres across the face, and how near the point of the pencil has to be to leave a mark */
const FACE = 0.46, REACH = 0.024
/** How far in front of a fist the pencil stops */
const POINT = 0.2
const NAMES = ['SHUT', 'TALKING', 'SCREAMING'], SAYS: Record<Tool, string> = { brush: 'DRAW', eraser: 'RUB OUT', fill: 'FILL' }
const TOOLS: Tool[] = ['brush', 'eraser', 'fill']
const nothing = () => {}, WHITE = new Color('#f6f6f4'), BIG = 512
interface EaselProps { controllers: Group[]; color: string; speaking: number }

/** The white room, for headsets: nothing in it but a face to draw on, a pencil and a watch. */
export function FaceEasel(props: EaselProps) {
  const room = useSyncExternalStore(easel.subscribe, easel.get, easel.get), scene = useThree(state => state.scene)
  return room.open && room.headset ? <>{createPortal(<Suspense fallback={null}><Nowhere {...props} left={room.hand === 'left'} /></Suspense>, scene)}</> : null
}

const canvasOf = (size: number) => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = size; const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; return { pen: canvas.getContext('2d')!, map } }

function Nowhere({ controllers, color, speaking, left }: EaselProps & { left: boolean }) {
  const studio = faceStudio(), touchables = useMemo(() => new Set<Touchable>(), []), scene = useThree(state => state.scene)
  useSyncExternalStore(studio.subscribe, studio.getVersion, studio.getVersion); const drawn = studio.mouth === 'drawn'
  const all = useRef<Group>(null), root = useRef<Group>(null), placed = useRef(false), painting = useRef(false), shown = useRef(-1), says = useRef(speaking), pencil = useRef<Group>(null), watch = useRef<Group>(null)
  useEffect(() => { says.current = speaking }, [speaking])
  // Whatever is holding the pencil presses things with it, and so does nothing else
  const tips = useRef<Array<Array<Group | null>>>([[null, null], [null, null]]), points = useMemo(() => [new Group(), new Group()], [])
  useEffect(() => { tips.current = points.map(point => [null, point]) }, [points])
  useFingertips(controllers, tips, touchables, left ? 'left' : 'right')
  const pictures = useMemo(() => studio.canvases.map(canvas => { const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; return map }), [studio]), living = useMemo(() => canvasOf(BIG), [])
  const thumbs = useMemo(() => FACE_IDS.map(id => { const { pen, map } = canvasOf(128), face = FACES[id]; pen.fillStyle = '#ffffff'; pen.beginPath(); pen.arc(64, 64, 63, 0, 7); pen.fill(); inkLines(pen, face.marks, face.thick * 1.6, 64, 65); inkMouth(pen, face, 0, 64, 65); inkEyes(pen, face, 64, 65); return map }), [])
  useEffect(() => () => { [...pictures, ...thumbs, living.map].forEach(map => map.dispose()); studio.lift() }, [pictures, thumbs, living, studio])
  // Everything else there is gets put away just before each picture is taken, and put straight back after it, so nothing out there ever knows
  useEffect(() => {
    const { onBeforeRender, onAfterRender } = scene, hidden: Object3D[] = []; let sky: typeof scene.background = null, air: typeof scene.fog = null
    scene.onBeforeRender = (...given) => { onBeforeRender.apply(scene, given); hidden.length = 0; for (const child of scene.children) if (child !== all.current && child.visible) { child.visible = false; hidden.push(child) } sky = scene.background; air = scene.fog; scene.background = WHITE; scene.fog = null }
    scene.onAfterRender = (...given) => { for (const child of hidden) child.visible = true; hidden.length = 0; scene.background = sky; scene.fog = air; onAfterRender.apply(scene, given) }
    return () => { scene.onBeforeRender = onBeforeRender; scene.onAfterRender = onAfterRender }
  }, [scene])
  const v = useMemo(() => ({ tip: new Vector3(), at: new Vector3(), look: new Vector3(), turn: new Quaternion(), jaw: new Jaw(), seen: [{ x: 0, y: 0 }, { x: 0, y: 0 }], to: { x: 0, y: 0 }, due: 0 }), [])
  useFrame(({ camera, gl, clock }, delta) => {
    const node = root.current
    if (!node) return
    if (!gl.xr.isPresenting) { easel.leave(); return }
    camera.getWorldPosition(v.at)
    if (!placed.current) {
      placed.current = true
      camera.getWorldDirection(v.look).setY(0).normalize()
      node.position.copy(v.at).addScaledVector(v.look, 0.52); node.position.y -= 0.14; node.rotation.set(-0.16, Math.atan2(-v.look.x, -v.look.z), 0, 'YXZ')
    }
    if (shown.current !== studio.version) { shown.current = studio.version; pictures.forEach(map => { map.needsUpdate = true }) }
    node.updateWorldMatrix(true, false)
    let drawing = false
    controllers.forEach((controller, i) => {
      const side = (controller.userData.inputSource as XRInputSource | null)?.handedness, mine = side === (left ? 'left' : 'right'), worn = mine ? pencil.current : watch.current, seen = controller.visible && (side === 'left' || side === 'right')
      if (!seen) return
      controller.updateWorldMatrix(true, false); controller.matrixWorld.decompose(v.tip, v.turn, v.look)
      if (worn) { worn.visible = true; worn.position.copy(v.tip); worn.quaternion.copy(v.turn) }
      if (!mine) return
      // A fingertip is taken to be 11 cm out from the root of a finger, so the root goes that far back from the point
      points[i].position.copy(v.tip).add(v.look.set(0, 0, 0.11 - POINT).applyQuaternion(v.turn)); points[i].quaternion.copy(v.turn); points[i].updateMatrixWorld(true)
      node.worldToLocal(points[i].localToWorld(v.tip.set(0, 0, -0.11)))
      drawing = Math.hypot(v.tip.x, v.tip.y) < FACE / 2 && Math.abs(v.tip.z - 0.006) < REACH
      if (drawing) { if (!painting.current) buzz(handOf(controller), 0.3, 30); studio.touch((v.tip.x / FACE + 0.5) * FACE_SIZE, (0.5 - v.tip.y / FACE) * FACE_SIZE) }
      const unit = FACE / 2 / (FACE_SIZE / 2 / FACE_UNIT); FACES[studio.eyes].eyes.forEach((eye, n) => { gaze(eye, v.tip.x / unit - eye.x, v.tip.y / unit - eye.y, 0.7, v.to); v.seen[n].x += (v.to.x - v.seen[n].x) * (1 - Math.exp(-14 * delta)); v.seen[n].y += (v.to.y - v.seen[n].y) * (1 - Math.exp(-14 * delta)) })
    })
    if (painting.current && !drawing) studio.lift()
    painting.current = drawing
    const open = v.jaw.step(says.current, delta)
    // Often enough to look alive, and no oftener
    if ((v.due -= delta) > 0) return
    v.due = 0.04; const { pen } = living, face = FACES[studio.eyes], fine = BIG / FACE_SIZE; pen.clearRect(0, 0, BIG, BIG)
    if (studio.mouth !== 'drawn') inkMouth(pen, FACES[studio.mouth], open, BIG / 2, FACE_UNIT * fine)
    if (isBlinking(clock.elapsedTime)) inkLines(pen, face.eyes.map(e => [[e.x - e.rx, e.y], [e.x, e.y - e.ry * 0.12], [e.x + e.rx, e.y]] as const), face.thick, BIG / 2, FACE_UNIT * fine); else inkEyes(pen, face, BIG / 2, FACE_UNIT * fine, v.seen)
    living.map.needsUpdate = true
  })
  const lit = (on: boolean) => ({ color: on ? THEME.screen : THEME.screenDim, textColor: on ? THEME.ink : THEME.text })
  return <TouchContext.Provider value={touchables}><group ref={all} name="face-void">
    <ambientLight intensity={3} /><directionalLight position={[1, 3, 2]} intensity={1.4} />
    <group ref={root}>
      <mesh raycast={nothing}><sphereGeometry args={[9, 24, 16]} /><meshBasicMaterial color={WHITE} side={BackSide} toneMapped={false} fog={false} /></mesh>
      <mesh position={[0, 0, 0.002]} raycast={nothing}><circleGeometry args={[FACE / 2, 64]} /><meshStandardMaterial color={color} roughness={0.8} /></mesh>
      <mesh position={[0, 0, 0.001]} raycast={nothing}><ringGeometry args={[FACE / 2, FACE / 2 + 0.004, 64]} /><meshBasicMaterial color="#1d1e22" toneMapped={false} /></mesh>
      <mesh position={[0, 0, 0.004]} raycast={nothing}><circleGeometry args={[FACE / 2, 64]} /><meshBasicMaterial map={pictures[studio.frame]} transparent toneMapped={false} /></mesh>
      {/* Over the paint, and out of reach of it */}
      <mesh position={[0, 0, 0.006]} raycast={nothing}><circleGeometry args={[FACE / 2, 64]} /><meshBasicMaterial map={living.map} transparent toneMapped={false} /></mesh>
      {FACE_IDS.map((id, i) => <group key={id}><BoardButton x={(i - 1.5) * 0.132} y={0.325} width={0.122} height={0.13} {...lit(studio.eyes === id)} onPress={() => studio.pick(id)}>
        <mesh position={[0, 0.014, 0.013]} raycast={nothing}><circleGeometry args={[0.045, 28]} /><meshBasicMaterial map={thumbs[i]} toneMapped={false} /></mesh>
        <Text raycast={nothing} position={[0, -0.047, 0.015]} fontSize={0.017} color={studio.eyes === id ? THEME.ink : THEME.text} anchorX="center" anchorY="middle">{FACES[id].name.toUpperCase()}</Text>
      </BoardButton></group>)}
      {TOOLS.map((tool, i) => <BoardButton key={tool} x={0.37} y={0.17 - i * 0.075} width={0.17} height={0.062} label={SAYS[tool]} fontSize={0.02} {...lit(studio.tool === tool)} onPress={() => studio.set({ tool })} />)}
      <BoardButton x={0.327} y={-0.06} width={0.082} height={0.062} label="THIN" fontSize={0.018} onPress={() => studio.set({ size: Math.max(3, Math.round(studio.size * 0.7)) })} />
      <BoardButton x={0.413} y={-0.06} width={0.082} height={0.062} label="THICK" fontSize={0.018} onPress={() => studio.set({ size: Math.min(60, Math.round(studio.size * 1.4)) })} />
      <BoardButton x={0.327} y={-0.135} width={0.082} height={0.062} label="UNDO" fontSize={0.018} onPress={() => studio.undo()} />
      <BoardButton x={0.413} y={-0.135} width={0.082} height={0.062} label="CLEAR" fontSize={0.018} onPress={() => studio.wipe()} />
      <BoardButton x={0.37} y={-0.21} width={0.17} height={0.062} label="START OVER" fontSize={0.018} onPress={() => studio.restore()} />
      {PALETTE.map((shade, i) => <BoardButton key={shade} x={-0.39 + (i % 2) * 0.075} y={0.17 - Math.floor(i / 2) * 0.075} width={0.066} height={0.062} color={shade} onPress={() => studio.set({ color: shade, ...(studio.tool === 'eraser' ? { tool: 'brush' as const } : {}) })}>
        {studio.color === shade && <mesh position={[0, 0, 0.012]} raycast={nothing}><ringGeometry args={[0.016, 0.022, 20]} /><meshBasicMaterial color={shade === '#ffffff' ? '#090909' : '#ffffff'} toneMapped={false} /></mesh>}
      </BoardButton>)}
      <BoardButton x={-0.12} y={-0.305} width={0.23} height={0.062} label="MOUTH MOVES ITSELF" fontSize={0.0175} {...lit(!drawn)} onPress={() => studio.setMouth(studio.eyes)} />
      <BoardButton x={0.12} y={-0.305} width={0.23} height={0.062} label="DRAW THE MOUTHS" fontSize={0.0175} {...lit(drawn)} onPress={() => studio.setMouth('drawn')} />
      {drawn && NAMES.map((name, i) => <BoardButton key={name} x={(i - 1) * 0.157} y={-0.378} width={0.148} height={0.058} label={name} fontSize={0.019} {...lit(studio.frame === i)} onPress={() => studio.set({ frame: i })} />)}
    </group>
    {/* Where a hand used to be */}
    <group ref={pencil} visible={false} name="pencil-hand">
      <mesh position={[0, 0, -POINT + 0.009]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><coneGeometry args={[0.004, 0.018, 8]} /><meshStandardMaterial color={studio.tool === 'eraser' ? '#e58a8f' : studio.color} roughness={0.6} /></mesh>
      <mesh position={[0, 0, -POINT + 0.034]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.004, 0.0125, 0.034, 8]} /><meshStandardMaterial color="#e8c79a" roughness={0.8} /></mesh>
      <mesh position={[0, 0, -0.07]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.0125, 0.0125, 0.158, 6]} /><meshStandardMaterial color="#f2b51d" roughness={0.45} flatShading /></mesh>
      <mesh position={[0, 0, 0.022]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.014, 0.014, 0.028, 16]} /><meshStandardMaterial color="#aab3b9" metalness={0.5} roughness={0.35} /></mesh>
      <mesh position={[0, 0, 0.052]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.022, 0.03, 0.034, 20]} /><meshStandardMaterial color="#53605e" roughness={0.5} /></mesh>
      <mesh position={[0, 0, 0.11]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.034, 0.04, 0.085, 20]} /><meshStandardMaterial color={color} roughness={0.55} /></mesh>
    </group>
    {/* And the other one, which has only got a watch on it */}
    <group ref={watch} visible={false} name="watch-hand">
      <mesh position={[0, 0, 0.09]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.033, 0.039, 0.15, 20]} /><meshStandardMaterial color={color} roughness={0.55} /></mesh>
      <mesh position={[0, 0, 0.0]} scale={[0.9, 0.5, 1]} raycast={nothing}><sphereGeometry args={[0.042, 18, 14]} /><meshStandardMaterial color={color} roughness={0.55} /></mesh>
      <mesh position={[0, 0, 0.085]} rotation={[-Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.0405, 0.0405, 0.036, 24]} /><meshStandardMaterial color="#26292d" roughness={0.8} /></mesh>
      <group position={[0, 0.052, 0.085]} rotation={[-Math.PI / 2 + 0.35, 0, 0]}>
        <mesh raycast={nothing}><boxGeometry args={[0.13, 0.125, 0.012]} /><meshStandardMaterial color="#26292d" roughness={0.6} /></mesh>
        <group position={[0, 0, -0.018]} scale={[1, 1, 0.9]}>
          <BoardButton x={0} y={0.038} width={0.116} height={0.034} label="CONFIRM" fontSize={0.016} color={THEME.screen} textColor={THEME.ink} onPress={() => { if (wearPaintedFace()) easel.leave() }} />
          <BoardButton x={0} y={0} width={0.116} height={0.034} label="SAVE" fontSize={0.016} color="#f1ead8" textColor="#14333b" onPress={() => void wearPaintedFace()} />
          <BoardButton x={0} y={-0.038} width={0.116} height={0.034} label="OTHER HAND" fontSize={0.0135} onPress={() => easel.swap()} />
        </group>
      </group>
    </group>
  </group></TouchContext.Provider>
}
