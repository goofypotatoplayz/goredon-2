import { Suspense, useEffect, useMemo, useRef, useSyncExternalStore } from 'react'
import type { RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { CanvasTexture, Group, Mesh, SRGBColorSpace, Vector3 } from 'three'
import { easel } from '@/lib/easel'
import { drawEyes, FACE_SIZE, faceStudio, isBlinking, LIDS, myFace, PALETTE, type Tool } from '@/lib/facePaint'
import { buzz, handOf } from '@/lib/haptics'
import { THEME } from '@/lib/theme'
import { wearPaintedFace } from '@/lib/wearFace'
import { Text } from './GameText'
import { BoardButton, TouchContext, useFingertips, type Touchable } from './VRLobbyBoard'

/** Metres across the face, and how near a fingertip has to be to leave paint */
const FACE = 0.46, REACH = 0.028
const NAMES = ['NOT TALKING', 'TALKING', 'SCREAMING']
const TOOLS: Tool[] = ['brush', 'eraser', 'fill']
const nothing = () => {}
interface EaselProps { controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>>; color: string }

/** The painting board for headsets: hangs in the air where it was asked for, and is painted with a fingertip. */
export function FaceEasel(props: EaselProps) {
  return useSyncExternalStore(easel.subscribe, easel.get, () => false) ? <Suspense fallback={null}><Board {...props} /></Suspense> : null
}

function Board({ controllers, fingerVisuals, color }: EaselProps) {
  const studio = faceStudio(), touchables = useMemo(() => new Set<Touchable>(), []), worn = useSyncExternalStore(myFace.subscribe, myFace.get)
  useSyncExternalStore(studio.subscribe, studio.getVersion)
  useFingertips(controllers, fingerVisuals, touchables)
  const root = useRef<Group>(null), placed = useRef(false), painting = useRef(-1), shown = useRef(-1)
  const pictures = useMemo(() => studio.canvases.map(canvas => { const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; return map }), [studio])
  const eyes = useMemo(() => { const canvas = document.createElement('canvas'); canvas.width = canvas.height = FACE_SIZE; drawEyes(canvas.getContext('2d')!); const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; return map }, []), lids = useTexture(LIDS)
  const open = useRef<Mesh>(null), shut = useRef<Mesh>(null)
  useEffect(() => () => { pictures.forEach(map => map.dispose()); eyes.dispose(); studio.lift() }, [pictures, eyes, studio])
  const v = useMemo(() => ({ tip: new Vector3(), at: new Vector3(), look: new Vector3() }), [])
  useFrame(({ camera, gl, clock }) => {
    const node = root.current
    if (!node) return
    if (open.current && shut.current) open.current.visible = !(shut.current.visible = isBlinking(clock.elapsedTime))
    if (!gl.xr.isPresenting) { easel.set(false); return }
    camera.getWorldPosition(v.at)
    if (!placed.current) {
      placed.current = true
      camera.getWorldDirection(v.look).setY(0).normalize()
      node.position.copy(v.at).addScaledVector(v.look, 0.52); node.position.y -= 0.16; node.rotation.set(-0.18, Math.atan2(-v.look.x, -v.look.z), 0, 'YXZ')
    } else if (node.position.distanceTo(v.at) > 2.6) { easel.set(false); return } // Walked off and left it
    if (shown.current !== studio.version) { shown.current = studio.version; pictures.forEach(map => { map.needsUpdate = true }) }
    node.updateWorldMatrix(true, false)
    // One finger paints at a time, or two hands would draw one line between them
    controllers.forEach((controller, hand) => {
      if (painting.current >= 0 && painting.current !== hand) return
      const finger = controller.visible ? fingerVisuals.current[hand]?.[1] : null
      let touching = false
      if (finger) {
        finger.updateWorldMatrix(true, false)
        node.worldToLocal(finger.localToWorld(v.tip.set(0, 0, -0.11)))
        touching = Math.hypot(v.tip.x, v.tip.y) < FACE / 2 && Math.abs(v.tip.z - 0.012) < REACH
      }
      if (!touching) { if (painting.current === hand) { painting.current = -1; studio.lift() } return }
      if (painting.current < 0) buzz(handOf(controller), 0.3, 30)
      painting.current = hand
      studio.touch((v.tip.x / FACE + 0.5) * FACE_SIZE, (0.5 - v.tip.y / FACE) * FACE_SIZE)
    })
  })
  const lit = (on: boolean) => ({ color: on ? THEME.screen : THEME.screenDim, textColor: on ? THEME.ink : THEME.text })
  return <TouchContext.Provider value={touchables}><group ref={root} name="face-easel">
    <mesh position={[0.06, 0, -0.012]} raycast={nothing}><boxGeometry args={[0.92, 0.82, 0.02]} /><meshStandardMaterial color="#23241f" roughness={0.75} /></mesh>
    <group position={[0, 0, 0]}>
      <mesh position={[0, 0, 0.002]} raycast={nothing}><circleGeometry args={[FACE / 2, 48]} /><meshStandardMaterial color={color} roughness={0.7} /></mesh>
      <mesh position={[0, 0, 0.004]} raycast={nothing}><circleGeometry args={[FACE / 2, 48]} /><meshBasicMaterial map={pictures[studio.frame]} transparent toneMapped={false} /></mesh>
      {/* Over the paint, and out of reach of it */}
      <mesh ref={open} position={[0, 0, 0.006]} raycast={nothing}><circleGeometry args={[FACE / 2, 48]} /><meshBasicMaterial map={eyes} transparent toneMapped={false} /></mesh>
      <mesh ref={shut} position={[0, 0, 0.006]} raycast={nothing} visible={false}><circleGeometry args={[FACE / 2, 48]} /><meshBasicMaterial map={lids} transparent toneMapped={false} /></mesh>
    </group>
    {NAMES.map((name, i) => <BoardButton key={name} x={(i - 1) * 0.17} y={0.33} width={0.158} height={0.065} label={name} fontSize={0.02} {...lit(studio.frame === i)} onPress={() => studio.set({ frame: i })} />)}
    {TOOLS.map((tool, i) => <BoardButton key={tool} x={0.41} y={0.16 - i * 0.085} width={0.17} height={0.065} label={tool.toUpperCase()} fontSize={0.02} {...lit(studio.tool === tool)}
      onPress={() => studio.set({ tool })} />)}
    <BoardButton x={0.367} y={-0.112} width={0.08} height={0.065} label="SMALLER" fontSize={0.0145} onPress={() => studio.set({ size: Math.max(3, Math.round(studio.size * 0.7)) })} />
    <BoardButton x={0.457} y={-0.112} width={0.08} height={0.065} label="BIGGER" fontSize={0.0145} onPress={() => studio.set({ size: Math.min(60, Math.round(studio.size * 1.4)) })} />
    <BoardButton x={0.367} y={-0.19} width={0.08} height={0.065} label="UNDO" fontSize={0.018} onPress={() => studio.undo()} />
    <BoardButton x={0.457} y={-0.19} width={0.08} height={0.065} label="CLEAR" fontSize={0.018} onPress={() => studio.wipe()} />
    {PALETTE.map((shade, i) => <BoardButton key={shade} x={-0.33} y={0.265 - i * 0.048} width={0.07} height={0.042} color={shade} onPress={() => studio.set({ color: shade, ...(studio.tool === 'eraser' ? { tool: 'brush' as const } : {}) })}>
      {studio.color === shade && <mesh position={[0.045, 0, 0]} raycast={nothing}><boxGeometry args={[0.012, 0.042, 0.02]} /><meshBasicMaterial color={THEME.screen} /></mesh>}
    </BoardButton>)}
    <Text raycast={nothing} position={[0, 0.27, 0.01]} fontSize={0.018} color={THEME.text} anchorX="center" anchorY="middle">{`Paint with a fingertip. Brush: ${studio.size}`}</Text>
    <BoardButton x={-0.17} y={-0.33} width={0.158} height={0.075} label="WEAR IT" fontSize={0.028} color="#1f7a4a" textColor="#eafff2" onPress={() => { if (wearPaintedFace()) easel.set(false) }} />
    <BoardButton x={0} y={-0.33} width={0.158} height={0.075} label={worn.on ? 'WASH OFF' : 'START OVER'} fontSize={0.022} onPress={() => { if (worn.on) myFace.set({ on: false }); else studio.restore() }} />
    <BoardButton x={0.17} y={-0.33} width={0.158} height={0.075} label="CLOSE" fontSize={0.026} color={THEME.warn} textColor={THEME.ink} onPress={() => easel.set(false)} />
  </group></TouchContext.Provider>
}
