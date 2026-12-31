import { Vector4 } from 'three'
import type { MeshStandardMaterial } from 'three'
import { goreLight } from './fleshTone'

/** Two hands and a face, for as many of them as there are likely to be in one place */
export const SPOTS = 6
/** Where each of them is and how far the mess goes, and how much of it there is and how dry that has got. Everybody's blood is the same few numbers. */
export const spots = { at: { value: Array.from({ length: SPOTS }, () => new Vector4(0, -1e4, 0, 1)) }, much: { value: Array.from({ length: SPOTS }, () => new Vector4()) } }
const done = new WeakSet<object>()
/**
 * Lets something that is already a surface get blood on it. Where it gets to is worked out from where the hand is, but the shape
 * of it is worked out on the thing itself, so that it stays put on the fingers while they go about their business.
 */
export function stainable(material: MeshStandardMaterial) {
  if (done.has(material)) return
  done.add(material)
  const before = material.onBeforeCompile, key = material.customProgramCacheKey
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl)
    if (!shader.fragmentShader.includes('varying vec3 vWhere')) return
    shader.uniforms.uGoreAt = spots.at; shader.uniforms.uGoreMuch = spots.much
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOnIt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvOnIt = position;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', /* glsl */`#include <common>
      varying vec3 vOnIt; uniform vec4 uGoreAt[${SPOTS}]; uniform vec4 uGoreMuch[${SPOTS}];
      float goreBlot(vec3 p) { return 0.5 + 0.28 * sin(p.x * 31.0 + sin(p.y * 23.0) * 1.7) * sin(p.z * 27.0 + sin(p.x * 19.0) * 1.9) + 0.22 * sin(p.y * 63.0 + p.x * 47.0) * sin(p.z * 71.0 - p.y * 29.0); }`)
      .replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
      float goreOn = 0.0, goreDry = 0.0;
      for (int i = 0; i < ${SPOTS}; i++) {
        if (uGoreMuch[i].x < 0.01) continue;
        // Thickest at the ends of the fingers, and runs back up the wrist
        float far = distance(vWhere, uGoreAt[i].xyz) / uGoreAt[i].w, on = smoothstep(0.0, 0.16, uGoreMuch[i].x * (1.35 - far) - goreBlot(vOnIt) * 0.62);
        if (on > goreOn) { goreOn = on; goreDry = uGoreMuch[i].y; }
      }
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(mix(${goreLight('0.004, 0.02, 0.2')}, ${goreLight('0.008, 0.05, 0.36')}, goreBlot(vOnIt * 2.3)), ${goreLight('0.007, 0.01, 0.03')}, goreDry), goreOn * 0.94);
      roughnessFactor = mix(roughnessFactor, mix(0.09, 0.9, goreDry), goreOn); metalnessFactor *= 1.0 - goreOn;
      totalEmissiveRadiance = mix(totalEmissiveRadiance, ${goreLight('0.0004, 0.002, 0.012')} * (1.0 - goreDry), goreOn);`)
  }
  material.customProgramCacheKey = () => `${key.call(material)}gore`
  material.needsUpdate = true
}
