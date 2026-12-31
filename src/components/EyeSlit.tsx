import { useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, type Mesh, type MeshBasicMaterial } from 'three'
import { halo } from './TheMonster'

type V = readonly [number, number, number]
const nothing = () => {}
/** A strip of light from one end of a line to the other, brightest along the middle of it and gone at both ends */
function strip(line: readonly V[], tall: number): BufferGeometry {
  const pos: number[] = [], lit: number[] = [], index: number[] = [], last = line.length - 1
  line.forEach(([x, y, z], i) => { const end = Math.min(1, Math.min(i, last - i) / 1.5 + 0.12); for (const k of [1, 0, -1]) { const on = (k ? 0.16 : 1) * end; pos.push(x, y + k * tall / 2 * (0.35 + 0.65 * end), z); lit.push(on, on, on) } if (i < last) for (const k of [0, 1]) { const a = i * 3 + k; index.push(a, a + 1, a + 3, a + 1, a + 4, a + 3) } })
  const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('color', new BufferAttribute(Float32Array.from(lit), 3)); shape.setIndex(index); return shape
}
/** What The Outlaw and The Royal Knight have for eyes. `sweeps` is a brighter place in it that goes from side to side, looking. */
export function EyeSlit({ line, tall, colour, bright = 1, sweeps = false }: { line: readonly V[]; tall: number; colour: string; bright?: number; sweeps?: boolean }) {
  const shape = useMemo(() => strip(line, tall), [line, tall]), wide = useMemo(() => strip(line, tall * 4.5), [line, tall]), ink = useMemo(() => new Color(colour), [colour]), dot = useRef<Mesh>(null), lamp = useRef<MeshBasicMaterial>(null), glow = useRef<MeshBasicMaterial>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, on = bright * (0.92 + Math.sin(t * 2.1) * 0.08) * (sweeps && Math.sin(t * 0.83) > 0.988 ? 0.25 : 1)
    lamp.current?.color.copy(ink).multiplyScalar(3.4 * on); glow.current?.color.copy(ink).multiplyScalar(0.6 * on)
    if (dot.current) { const k = (Math.sin(t * 1.15) * 0.42 + 0.5) * (line.length - 1), i = Math.min(line.length - 2, Math.floor(k)), f = k - i, a = line[i], b = line[i + 1]; dot.current.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f + 0.004); dot.current.rotation.y = Math.atan2(dot.current.position.x, dot.current.position.z) }
  })
  return <>
    <mesh geometry={shape} raycast={nothing}><meshBasicMaterial ref={lamp} vertexColors toneMapped={false} side={DoubleSide} fog={false} /></mesh>
    <mesh geometry={wide} position={[0, 0, 0.004]} raycast={nothing}><meshBasicMaterial ref={glow} vertexColors transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} side={DoubleSide} fog={false} /></mesh>
    {sweeps && <mesh ref={dot} raycast={nothing}><planeGeometry args={[0.07, 0.05]} /><meshBasicMaterial map={halo()} color={colour} transparent blending={AdditiveBlending} depthWrite={false} toneMapped={false} side={DoubleSide} fog={false} /></mesh>}
  </>
}
