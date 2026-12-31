import type { MeshStandardMaterial } from 'three'
import { FLESH_NOISE } from './fleshShader'
import { goreLight } from './fleshTone'

/**
 * THE LAST COAT, on everything that is a monster, whatever it is made of: a film of wet that runs down it and catches the light, dirt where
 * nothing would ever rub it off, an edge of cold light so there is a shape to be frightened of in the dark, and on its hands whatever they have been in lately.
 */
/** How much of somebody else is on their hands, 0 to 1. Goes up with every limb that comes off within earshot, and dries off by itself. */
export const bloodied = { value: 0 }
const DRIES = 75, EACH = 0.22
let last = 0
export function bloody(more = EACH) { bloodied.value = Math.min(1, bloodied.value + more) }
/** Asked by every monster there is, every frame. The first of them does it. */
export function dries(now: number) { const dt = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now; bloodied.value = Math.max(0, bloodied.value - dt / DRIES) }

const done = new WeakSet<MeshStandardMaterial>()
export interface Coat { /** Close up, how much of it is running with something. */ wet?: number; /** Of the edge of light */ rim?: number; /** A hand, or whatever it has instead: what the last few people left on it shows */ hands?: boolean; /** Times over, for a shape that was not made in metres */ size?: number }
export function finish<M extends MeshStandardMaterial>(material: M, { wet = 0.6, rim = 1, hands = false, size = 1 }: Coat = {}): M {
  if (done.has(material)) return material; done.add(material)
  const before = material.onBeforeCompile, key = material.customProgramCacheKey
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl); if (hands) shader.uniforms.uBloodied = bloodied
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCoat;').replace('#include <begin_vertex>', `#include <begin_vertex>\nvCoat = position * ${size.toFixed(4)};`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vCoat;${hands ? ' uniform float uBloodied;' : ''}${shader.fragmentShader.includes('float meatHash') ? '' : FLESH_NOISE}`).replace('#include <lights_physical_fragment>', /* glsl */`
      { vec3 coatUp = ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz; float coatFace = clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 ), coatNear = 1.0 - smoothstep( 0.003, 0.012, length( fwidth( vCoat ) ) );
      // Long and thin, because it has been running down it for years
      float runs = meatNoise( vec3( vCoat.x * 34.0, vCoat.y * 5.0 + meatNoise( vCoat * 11.0 ) * 1.6, vCoat.z * 34.0 ) ), film = smoothstep( 0.5, 0.74, runs * 0.72 + meatNoise( vCoat * 8.0 + 3.0 ) * 0.4 ) * ${wet.toFixed(2)};
      float dirt = smoothstep( 0.45, 0.8, meatNoise( vCoat * 17.0 + 9.0 ) * 0.6 + ( 0.5 - 0.5 * dot( normal, coatUp ) ) * 0.5 );
      diffuseColor.rgb *= ( 1.0 - 0.3 * film ) * ( 1.0 - 0.26 * dirt ); roughnessFactor = mix( roughnessFactor, 0.13, film * ( 0.35 + 0.65 * coatNear ) );
      ${hands ? /* glsl */`{ float need = mix( 1.08, 0.52, uBloodied ), lies = meatNoise( vCoat * 26.0 ) * 0.42 + meatNoise( vCoat * 83.0 + 2.0 ) * 0.26 + meatNoise( vec3( vCoat.x * 150.0, vCoat.y * 90.0, vCoat.z * 40.0 ) ) * 0.2 + runs * 0.26, thick = smoothstep( 0.0, 0.2, lies - need ), reach = smoothstep( 0.0, 0.035, lies - need );
      diffuseColor.rgb = mix( diffuseColor.rgb, ${goreLight('0.012, 0.055, 0.30')} * ( 0.35 + 0.9 * thick ), reach * 0.93 ); roughnessFactor = mix( roughnessFactor, 0.34 - 0.2 * thick, reach ); metalnessFactor *= 1.0 - reach; }` : ''}
      float coatEdge = pow( 1.0 - coatFace, 3.2 ) * ( 0.45 + 0.55 * smoothstep( -0.35, 0.8, dot( normal, coatUp ) ) );
      totalEmissiveRadiance += ( vec3( 0.05, 0.075, 0.1 ) + diffuseColor.rgb * 0.55 ) * coatEdge * ${rim.toFixed(2)}; }
      #include <lights_physical_fragment>`)
  }
  material.customProgramCacheKey = () => `${key.call(material)}|coat${wet},${rim},${hands},${size}`
  return material
}
