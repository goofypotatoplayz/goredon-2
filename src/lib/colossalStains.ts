import { CanvasTexture, SRGBColorSpace, type Material, type Vector3 } from 'three'
import { HALF } from './colossalBricks'
import { ROOM } from './colossalRoom'

/**
 * WHAT IS LEFT ON THE FLOOR. It is painted onto two sheets, one for the board and one for everything round it, and the studs, the board
 * and the floor all look themselves up on whichever they are on. So a splash goes over a stud and down between two of them, and costs the
 * same however many there are. Blue is people. Black is where something went off.
 */
const SIZE = 1024, FADES = 2.6, UPLOAD = 0.14, luck = (n: number) => (Math.random() - 0.5) * 2 * n
type Sheet = 'board' | 'floor'
export const HALVES: Record<Sheet, readonly [number, number]> = { board: [HALF, HALF], floor: [ROOM.x, ROOM.z] }
/** Whereabouts on the paper a place in the room is, from corner to corner */
export const onSheet = (sheet: Sheet, x: number, z: number): [number, number] => { const [hx, hz] = HALVES[sheet]; return [(x / hx + 1) / 2 * SIZE, (z / hz + 1) / 2 * SIZE] }
interface Page { pen: CanvasRenderingContext2D; map: CanvasTexture; dirty: boolean; wet: number }
const pages: Partial<Record<Sheet, Page | null>> = {}, scale = { value: 1 }
const page = (sheet: Sheet): Page | null => pages[sheet] ??= (() => { if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = c.height = SIZE; const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.flipY = false; map.anisotropy = 4; return { pen: c.getContext('2d')!, map, dirty: false, wet: 0 } })()
const BLUES = ['rgba(8,44,190,', 'rgba(14,82,235,', 'rgba(4,20,104,', 'rgba(46,130,255,'] as const
/** How many times its real size the room is being drawn at, for anything else that has to stick to its surfaces. */
export const roomScale = scale
export const stains = {
  since: 0, aged: 0,
  /** A splat with that much of it, there. Room metres. `aim` is which way it was going when it got there. */
  dab(at: Readonly<Vector3>, r: number, { aim, what = 'blue' as 'blue' | 'soot', arms = 9, strong = 0.85 }: { aim?: Readonly<Vector3>; what?: 'blue' | 'soot'; arms?: number; strong?: number } = {}) {
    for (const sheet of ['board', 'floor'] as const) {
      const [hx, hz] = HALVES[sheet]; if (Math.abs(at.x) > hx + r || Math.abs(at.z) > hz + r || sheet === 'floor' && Math.abs(at.x) < HALF - r && Math.abs(at.z) < HALF - r) continue; const one = page(sheet); if (!one) return; const { pen } = one, [x, y] = onSheet(sheet, at.x, at.z), kx = SIZE / hx / 2, ky = SIZE / hz / 2
      pen.save(); pen.translate(x, y); pen.scale(kx, ky)
      if (what === 'soot') { const g = pen.createRadialGradient(0, 0, 0, 0, 0, r); g.addColorStop(0, `rgba(10,8,7,${strong})`); g.addColorStop(0.45, `rgba(18,14,11,${strong * 0.8})`); g.addColorStop(1, 'rgba(24,18,14,0)'); pen.fillStyle = g; pen.beginPath(); pen.arc(0, 0, r, 0, 7); pen.fill(); for (let i = 0; i < 26; i++) { const a = Math.random() * 6.3, far = r * (0.5 + Math.random() * 0.6); pen.strokeStyle = `rgba(12,10,8,${strong * 0.4})`; pen.lineWidth = r * (0.02 + Math.random() * 0.05); pen.beginPath(); pen.moveTo(Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3); pen.lineTo(Math.cos(a) * far, Math.sin(a) * far); pen.stroke() } }
      else {
        const ink = BLUES[Math.floor(Math.random() * BLUES.length)], blob = (bx: number, by: number, br: number, c: string) => { pen.fillStyle = c; pen.beginPath(); pen.ellipse(bx, by, br, br * (0.7 + Math.random() * 0.5), Math.random() * 3, 0, 7); pen.fill() }; blob(0, 0, r * 0.55, `${ink}${strong})`); for (let i = 0; i < 4; i++) blob(luck(r * 0.4), luck(r * 0.4), r * (0.2 + Math.random() * 0.22), `${BLUES[i]}${strong * 0.8})`)
        for (let i = 0; i < arms; i++) { const a = aim ? Math.atan2(aim.z, aim.x) + luck(0.8) : Math.random() * 6.3, far = r * (0.7 + Math.random() * 1.3), w = r * (0.05 + Math.random() * 0.1); pen.strokeStyle = `${ink}${strong * 0.9})`; pen.lineCap = 'round'; pen.lineWidth = w; pen.beginPath(); pen.moveTo(0, 0); pen.lineTo(Math.cos(a) * far * 0.8, Math.sin(a) * far * 0.8); pen.stroke(); blob(Math.cos(a) * far, Math.sin(a) * far, w * (0.8 + Math.random()), `${ink}${strong})`) }
      }
      pen.restore(); one.dirty = true; one.wet = 60
    }
  },
  /** Every so often: it dries, and what is drying goes to the card */
  step(dt: number, K: number) {
    scale.value = K; stains.since += dt; stains.aged += dt; if (stains.aged > FADES) { stains.aged = 0; for (const one of Object.values(pages)) if (one && one.wet > 0) { one.wet -= FADES; one.pen.save(); one.pen.globalCompositeOperation = 'destination-out'; one.pen.fillStyle = one.wet > 0 ? 'rgba(0,0,0,0.055)' : 'rgba(0,0,0,1)'; one.pen.fillRect(0, 0, SIZE, SIZE); one.pen.restore(); one.dirty = true } }
    if (stains.since > UPLOAD) for (const one of Object.values(pages)) if (one?.dirty) { one.dirty = false; one.map.needsUpdate = true; stains.since = 0; break }
  },
  clear() { for (const one of Object.values(pages)) if (one) { one.pen.clearRect(0, 0, SIZE, SIZE); one.wet = 0; one.dirty = true } },
  /** Makes something take it up. The same material can be asked twice, and only does it once. */
  soak<T extends Material>(material: T, sheet: Sheet): T {
    if (material.userData.soaks) return material; const one = page(sheet); if (!one) return material; material.userData.soaks = sheet; const [hx, hz] = HALVES[sheet]
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { uStain: { value: one.map }, uStainScale: scale })
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vStain; uniform float uStainScale;').replace('#include <project_vertex>', `#include <project_vertex>\nvec4 stainAt = vec4(transformed, 1.0);\n#ifdef USE_INSTANCING\nstainAt = instanceMatrix * stainAt;\n#endif\nstainAt = modelMatrix * stainAt; vStain = stainAt.xz / uStainScale / vec2(${(hx * 2).toFixed(3)}, ${(hz * 2).toFixed(3)}) + 0.5;`)
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vStain; uniform sampler2D uStain;').replace('#include <color_fragment>', '#include <color_fragment>\nvec4 stain = texture2D(uStain, vStain); diffuseColor.rgb = mix(diffuseColor.rgb, stain.rgb, stain.a);').replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, stain.b > stain.r * 1.6 + 0.02 ? 0.08 : 0.95, stain.a);')
    }; material.customProgramCacheKey = () => `soak-${sheet}`; material.needsUpdate = true; return material
  },
}
