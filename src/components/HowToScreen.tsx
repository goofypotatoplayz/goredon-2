import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import type { MeshBasicMaterial } from 'three'
import { FONTS, Text } from './GameText'
import { Kit } from '@/lib/cargoKit'
import { THEME } from '@/lib/theme'

const WIDE = 5.4, TALL = 1.04
/** Only what really works, in the order somebody new needs it */
const COLUMNS: { title: string; lines: string[] }[] = [
  { title: 'ARM MOVEMENT', lines: ['You have no legs. HR is aware.', 'Push off floors and walls. Do not skip arm day.', 'Grip a wall, or the holds on it, and pull. Right A slides.'] },
  { title: 'VR HEADSET MODE', lines: ['Hold your watch for 2 seconds for settings.', 'Grip the plushie, or Baby Apex, to hold it.', 'Y brings the camera. Grip it, trigger shoots.', 'Grip a locker to hide. Grabbed? Mash A. Scream.'] },
  { title: 'KEYBOARD AND MOUSE', lines: ['WASD walk. Q then E swing your arms.', 'Space jump. C slide. Y torch.', 'V camera, then B to film.', 'F lockers. Grabbed? Mash A like rent is due.'] },
]
const nothing = () => {}

/** The instructions, on a monitor bolted across two ribs of the port wall. Somebody screwed it up there for the new hands. */
export function HowToScreen({ position }: { position: [number, number, number] }) {
  const glass = useRef<MeshBasicMaterial>(null)
  const frame = useMemo(() => {
    const kit = new Kit()
    kit.stand(0, 0)
    const edge = '#4a4d47', dark = '#1a1e1d'
    kit.box([WIDE + 0.2, TALL + 0.2, 0.1], dark, [0, 0, -0.06])
    for (const y of [-1, 1]) kit.box([WIDE + 0.28, 0.1, 0.16], edge, [0, y * (TALL / 2 + 0.07), -0.02])
    for (const x of [-1, 1]) {
      kit.box([0.1, TALL + 0.24, 0.16], edge, [x * (WIDE / 2 + 0.07), 0, -0.02])
      // Arms back to the wall
      for (const y of [-0.4, 0.4]) kit.box([0.12, 0.09, 0.3], edge, [x * 2, y, -0.2])
      for (const y of [-1, 1]) kit.ball(0.024, '#8a8470', [x * (WIDE / 2 + 0.07), y * (TALL / 2 + 0.07), 0.062])
    }
    // Its cable runs up the wall to the lamps
    kit.tube([0.03, 0.03, 4.9], dark, [1.5, TALL / 2 + 2.5, -0.17], undefined, 8)
    return kit.build()
  }, [])
  useFrame(({ clock }) => {
    // An old tube: mostly steady, with a dip now and then
    const t = clock.elapsedTime, dip = Math.sin(t * 0.37) + Math.sin(t * 1.13) > 1.75 ? 0.7 : 1
    glass.current?.color.set('#123840').multiplyScalar(dip * (0.97 + Math.sin(t * 9) * 0.03))
  })
  return <group name="how-to-screen" position={position} rotation={[0, Math.PI / 2, 0]}>
    <mesh geometry={frame} castShadow><meshStandardMaterial vertexColors metalness={0.5} roughness={0.55} /></mesh>
    <mesh position={[0, 0, 0.002]} raycast={nothing}><planeGeometry args={[WIDE, TALL]} /><meshBasicMaterial ref={glass} color="#0e2a30" toneMapped={false} /></mesh>
    <Text raycast={nothing} font={FONTS.stencil} position={[-WIDE / 2 + 0.12, TALL / 2 - 0.12, 0.012]} fontSize={0.17} color={THEME.screen} anchorX="left" anchorY="middle">NEW HANDS, READ THIS. OLD HANDS ARE DEAD</Text>
    <Text raycast={nothing} position={[WIDE / 2 - 0.12, TALL / 2 - 0.12, 0.012]} fontSize={0.09} color={THEME.quiet} anchorX="right" anchorY="middle">GORE-DON, CREW DECK</Text>
    <mesh position={[0, TALL / 2 - 0.225, 0.008]} raycast={nothing}><planeGeometry args={[WIDE - 0.24, 0.012]} /><meshBasicMaterial color={THEME.screen} toneMapped={false} /></mesh>
    {COLUMNS.map(({ title, lines }, i) => <group key={title} position={[-WIDE / 2 + 0.12 + i * 1.76, TALL / 2 - 0.28, 0.012]}>
      <Text raycast={nothing} fontSize={0.135} color={THEME.screen} anchorX="left" anchorY="top">{title}</Text>
      <Text raycast={nothing} position={[0, -0.185, 0]} fontSize={0.1} lineHeight={1.12} maxWidth={1.68} color={THEME.text} anchorX="left" anchorY="top">{lines.join('\n')}</Text>
    </group>)}
    <mesh position={[WIDE / 2 + 0.07, -TALL / 2 + 0.05, 0.064]} raycast={nothing}><circleGeometry args={[0.018, 12]} /><meshBasicMaterial color={THEME.warn} toneMapped={false} /></mesh>
  </group>
}
