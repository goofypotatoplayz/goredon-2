import { useMemo, useSyncExternalStore } from 'react'
import { CanvasTexture, CylinderGeometry, MeshStandardMaterial, RepeatWrapping, SphereGeometry, SRGBColorSpace } from 'three'
import type { BufferGeometry } from 'three'
import { cargoHud } from '@/lib/cargoRun'

/** Four claws, straight through the paint. What comes out of a player is blue. */
function drawClaws() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 512
  const pen = canvas.getContext('2d')!
  let seed = 41
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const gash = (x: number, top: number, low: number, wide: number, lean: number) => {
    const steps = 26, left: [number, number][] = [], right: [number, number][] = []
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, y = top + (low - top) * t, middle = x + lean * t + Math.sin(t * 5 + x) * 5, half = wide * Math.sin(Math.PI * Math.min(1, t * 1.25 + 0.04) ** 0.8 * 0.98) ** 0.7
      left.push([middle - half * (0.8 + random() * 0.4), y]); right.push([middle + half * (0.8 + random() * 0.4), y])
    }
    const shape = (grow: number) => { pen.beginPath(); left.forEach(([a, b]) => pen.lineTo(a - grow, b)); right.slice().reverse().forEach(([a, b]) => pen.lineTo(a + grow, b)); pen.closePath() }
    // Bruised round the edge, paint curling away, then the wet inside
    pen.save(); pen.filter = 'blur(9px)'; shape(9); pen.fillStyle = 'rgba(12,26,92,.6)'; pen.fill(); pen.restore()
    shape(4); pen.fillStyle = 'rgba(214,226,246,.9)'; pen.fill()
    shape(0); pen.fillStyle = '#0a2080'; pen.fill()
    pen.save(); shape(0); pen.clip(); pen.translate(wide * 0.35, 0); shape(-wide * 0.35); pen.fillStyle = '#02081f'; pen.fill(); pen.restore()
    // And it runs
    for (let i = 0; i < 3; i++) {
      const [px, py] = left[8 + Math.floor(random() * 15)], long = 40 + random() * 120, thick = 3 + random() * 4
      pen.fillStyle = 'rgba(12,38,150,.94)'; pen.beginPath(); pen.moveTo(px, py); pen.lineTo(px + thick * 0.4, py + long); pen.arc(px + thick, py + long, thick, Math.PI, 0, true); pen.lineTo(px + thick * 2, py); pen.fill()
    }
  }
  for (let i = 0; i < 4; i++) gash(78 + i * 98, 36 + [34, 0, 12, 48][i], 380 + [-24, 40, 24, -40][i], 13 - Math.abs(i - 1.4) * 2, 46)
  const map = new CanvasTexture(canvas); map.colorSpace = SRGBColorSpace; map.wrapS = RepeatWrapping; map.anisotropy = 4
  return map
}
let skin: MeshStandardMaterial | null = null
const clawed = () => skin ??= new MeshStandardMaterial({ map: drawClaws(), transparent: true, depthWrite: false, roughness: 0.14, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2 })
const nothing = () => {}

function Marks({ shape, turn, place }: { shape: BufferGeometry; turn?: [number, number, number]; place?: [number, number, number] }) {
  return <mesh geometry={shape} material={clawed()} position={place} rotation={turn} raycast={nothing} renderOrder={1} />
}
/** Raked round an arm or a leg. `turns` repeats them all the way round, for limbs that can be seen from any side. */
export function LimbScratches({ top, bottom, height, facing = 0, wrap = 2.4, turns = 1, place }: { top: number; bottom: number; height: number; /** Which way they face: 0 is +Z, turning towards +X */ facing?: number; wrap?: number; turns?: number; place?: [number, number, number] }) {
  const shape = useMemo(() => {
    const made = new CylinderGeometry(top + 0.0025, bottom + 0.0025, height, 28, 1, true, facing - wrap / 2, wrap), uv = made.getAttribute('uv')
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * turns)
    return made
  }, [top, bottom, height, facing, wrap, turns])
  return <Marks shape={shape} place={place} />
}
/** Across something round. Faces +Z before it is turned. */
export function BodyScratches({ radius, wide = 1.1, tall = 1.1, turn, place }: { radius: number; wide?: number; tall?: number; turn?: [number, number, number]; place?: [number, number, number] }) {
  const shape = useMemo(() => new SphereGeometry(radius + 0.003, 24, 20, Math.PI / 2 - wide / 2, wide, Math.PI / 2 - tall / 2, tall), [radius, wide, tall])
  return <Marks shape={shape} turn={turn} place={place} />
}
/** How badly clawed this player is, 0 to 3 */
export const useScratches = () => useSyncExternalStore(cargoHud.subscribe, () => cargoHud.get().scratches, () => 0)
