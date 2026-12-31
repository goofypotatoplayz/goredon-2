import { CanvasTexture, EquirectangularReflectionMapping, SRGBColorSpace } from 'three'
import type { MeshStandardMaterial, WebGLProgramParametersWithUniforms } from 'three'
import { floorSheet } from './cargoTextures'
import { FEEL } from './tuning'

let room: CanvasTexture | null = null, deck: CanvasTexture | null = null
/** What a puddle sees when it looks up: a dark ceiling, two rows of tired lamps, and something cold glowing at the far end */
export function overhead() {
  if (room) return room
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 128
  const pen = canvas.getContext('2d')!, dark = pen.createLinearGradient(0, 0, 0, 128)
  dark.addColorStop(0, '#2a2a26'); dark.addColorStop(0.3, '#33352f'); dark.addColorStop(0.47, '#3a4a4c'); dark.addColorStop(0.55, '#090a08'); dark.addColorStop(1, '#030303')
  pen.fillStyle = dark; pen.fillRect(0, 0, 256, 128)
  pen.filter = 'blur(1.5px)'
  for (const [x, y, w] of [[8, 38, 22], [44, 50, 12], [74, 34, 26], [118, 46, 14], [146, 36, 24], [186, 50, 12], [214, 40, 24]]) { pen.fillStyle = '#ffeccb'; pen.fillRect(x, y, w, 5) }
  pen.filter = 'blur(7px)'; pen.fillStyle = '#3aa6bb'; pen.fillRect(128, 48, 40, 12); pen.fillStyle = '#a3402a'; pen.fillRect(26, 52, 22, 9)
  room = new CanvasTexture(canvas)
  room.mapping = EquirectangularReflectionMapping; room.colorSpace = SRGBColorSpace
  return room
}
/** The deck's own tread plates, for the wet to lie over */
export const treads = () => deck ??= floorSheet()

const glare = { value: 0.45 }
/** Lines the bumps up with the plates under each splat, whichever way round it landed. Goes after the splat's own picture is picked. */
export function overDeck(shader: WebGLProgramParametersWithUniforms) {
  shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `#include <uv_vertex>
#ifdef USE_BUMPMAP
  { vec3 wetAt = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz, wetUp = normalize(mat3(modelMatrix) * mat3(instanceMatrix) * vec3(0.0, 0.0, 1.0));
    vBumpMapUv = abs(wetUp.y) > 0.5 ? wetAt.xz * 0.5 : vec2(wetAt.x + wetAt.z, wetAt.y) * 0.3125; }
#endif`)
  // Lamps glint off it instead of bleaching it, and the seams between plates stay dark
  shader.uniforms.wetGlare = glare
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float wetGlare;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
#ifdef USE_BUMPMAP
  float wetPlate = mix(0.4, 1.25, smoothstep(0.04, 0.4, texture2D(bumpMap, vBumpMapUv).g));
  reflectedLight.directSpecular *= wetGlare * wetPlate; reflectedLight.indirectSpecular *= wetPlate; reflectedLight.directDiffuse *= wetPlate;
#endif`)
}
/** Lets the shine be turned up and down while playing. Old blood has mostly dried, so it gets a share of it. */
export const shine = (material: MeshStandardMaterial | null | undefined, share = 1) => { if (material) { glare.value = FEEL.look.glare; material.envMapIntensity = FEEL.look.gloss * share; material.bumpScale = FEEL.look.treads } }
