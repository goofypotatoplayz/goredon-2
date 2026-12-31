import { useEffect, useMemo } from 'react'
import { CanvasTexture, SRGBColorSpace } from 'three'
import { Text } from './GameText'
import type { Prompt } from '@/lib/cargoRun'
import { THEME } from '@/lib/theme'
import { FEEL } from '@/lib/tuning'

/** What can be done right here, on the page: a dark plate with the key to press on it */
export function PromptBadge({ prompt }: { prompt: Prompt }) {
  return <p data-testid="use-prompt" className="prompt mx-auto flex w-fit items-center gap-2.5 text-xl font-semibold">
    {prompt.button === 'key' && <span>Press</span>}<kbd className="prompt-key">{prompt.key}</kbd><span>{prompt.text}</span>
  </p>
}

/** A controller seen from the side, with the button to press lit up */
function drawController(button: Prompt['button']) {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 128
  const pen = canvas.getContext('2d')!, lit = THEME.screen, body = '#c9cfc9'
  pen.translate(64, 60); pen.rotate(0.32); pen.lineCap = 'round'
  pen.strokeStyle = body; pen.lineWidth = 26; pen.beginPath(); pen.moveTo(0, -6); pen.lineTo(0, 44); pen.stroke()
  pen.lineWidth = 9; pen.beginPath(); pen.ellipse(4, -22, 36, 24, 0, 0, Math.PI * 2); pen.stroke()
  pen.fillStyle = body; pen.beginPath(); pen.ellipse(0, -16, 21, 16, 0, 0, Math.PI * 2); pen.fill()
  pen.fillStyle = pen.strokeStyle = lit
  if (button === 'grip') { pen.lineWidth = 13; pen.beginPath(); pen.moveTo(-14, 10); pen.lineTo(-14, 28); pen.stroke() }
  else { pen.beginPath(); pen.arc(-6, -18, 8, 0, Math.PI * 2); pen.fill() }
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace
  return texture
}

const over = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false } as const
/** The same plate inside a headset, where the page cannot be seen */
export function HeadsetBadge({ prompt }: { prompt: Prompt }) {
  const picture = useMemo(() => drawController(prompt.button), [prompt.button])
  useEffect(() => () => picture.dispose(), [picture])
  const size = 0.036, key = prompt.key.length * size * 0.5 + 0.03, wide = 0.07 + key + prompt.text.length * size * 0.44 + 0.05, left = -wide / 2
  return <group>
    <mesh renderOrder={9100} raycast={() => {}}><planeGeometry args={[wide, 0.078]} /><meshBasicMaterial color={THEME.glass} opacity={0.88} {...over} /></mesh>
    <mesh renderOrder={9101} raycast={() => {}} position={[left + 0.003, 0, 0.001]}><planeGeometry args={[0.006, 0.078]} /><meshBasicMaterial color={THEME.warn} {...over} /></mesh>
    <mesh renderOrder={9101} raycast={() => {}} position={[left + 0.042, 0, 0.001]}><planeGeometry args={[0.062, 0.062]} /><meshBasicMaterial map={picture} {...over} /></mesh>
    <mesh renderOrder={9101} raycast={() => {}} position={[left + 0.077 + key / 2, 0, 0.001]}><planeGeometry args={[key, 0.05]} /><meshBasicMaterial color={THEME.screen} {...over} /></mesh>
    <VisorText x={left + 0.077 + key / 2} size={size} color={THEME.ink} bare>{prompt.key}</VisorText>
    <VisorText x={left + 0.092 + key} size={size} color="#ffffff" align="left">{prompt.text}</VisorText>
  </group>
}

/** What has hold of you, inside a headset. One dark plate under all of it: the Mannequin is white, and fills the view. */
export function HeadsetGrip({ grip }: { grip: { name: string; effort: number } }) {
  const effort = Math.max(0.001, grip.effort)
  return <group>
    <mesh renderOrder={9100} raycast={() => {}} position={[0, 0.045, 0]}><planeGeometry args={[0.66, 0.24]} /><meshBasicMaterial color={THEME.glass} opacity={FEEL.grapple.plate} {...over} /></mesh>
    <mesh renderOrder={9101} raycast={() => {}} position={[-0.326, 0.045, 0.001]}><planeGeometry args={[0.008, 0.24]} /><meshBasicMaterial color={THEME.warn} {...over} /></mesh>
    <VisorText y={0.128} size={0.034} color="#e9e4d6">{`${grip.name} has you`}</VisorText>
    <VisorText y={0.066} size={0.055} color="#ffffff">Mash [A] to break free</VisorText>
    <mesh renderOrder={9101} raycast={() => {}} position={[0, -0.022, 0.0005]}><planeGeometry args={[0.58, 0.036]} /><meshBasicMaterial color={THEME.warnDim} {...over} /></mesh>
    <mesh renderOrder={9102} raycast={() => {}} position={[-0.285 * (1 - effort), -0.022, 0.001]} scale={[effort, 1, 1]}><planeGeometry args={[0.57, 0.026]} /><meshBasicMaterial color={THEME.screen} {...over} /></mesh>
  </group>
}

/** Lettering that floats in front of everything, with a dark edge so it reads over anything */
export function VisorText({ x = 0, y = 0, size, color, align = 'center', bare = false, children }: { x?: number; y?: number; size: number; color: string; align?: 'left' | 'center'; bare?: boolean; children: string }) {
  return <Text raycast={() => {}} position={[x, y, 0.002]} fontSize={size} color={color} anchorX={align} anchorY="middle" outlineWidth={bare ? 0 : '7%'} outlineColor="#030606" outlineOpacity={0.9} renderOrder={9102} material-depthTest={false} material-depthWrite={false} material-fog={false} material-toneMapped={false}>{children}</Text>
}
