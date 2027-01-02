import type { WebGLProgramParametersWithUniforms } from 'three'
import { either } from './fleshTone'

/**
 * What makes a wet shape look like it came out of somebody: grain that runs one way, gristle and fat where there is less
 * muscle, a vein here and there, bumps that catch the light, and a little of that light getting through the thin edges. It is
 * all worked out where it is drawn, in real metres, so a finger and a whole chest have the same grain. No pictures.
 */
export const FLESH_NOISE = /* glsl */`
  float meatHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
  float meatNoise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(meatHash(i), meatHash(i + vec3(1, 0, 0)), f.x), mix(meatHash(i + vec3(0, 1, 0)), meatHash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(meatHash(i + vec3(0, 0, 1)), meatHash(i + vec3(1, 0, 1)), f.x), mix(meatHash(i + vec3(0, 1, 1)), meatHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
  // The same three times over for the price of one: which way each little bump leans
  vec3 leanHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx) - 0.5; }
  vec3 meatLean(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(leanHash(i), leanHash(i + vec3(1, 0, 0)), f.x), mix(leanHash(i + vec3(0, 1, 0)), leanHash(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(leanHash(i + vec3(0, 0, 1)), leanHash(i + vec3(1, 0, 1)), f.x), mix(leanHash(i + vec3(0, 1, 1)), leanHash(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`
/** Tilts the light over a height worked out where it is drawn. `rise` is how many metres a whole one of it is. */
export const BUMPED = (height: string, rise: string) => /* glsl */`{ vec3 pX = dFdx(-vViewPosition), pY = dFdy(-vViewPosition), rX = cross(pY, normal), rY = cross(normal, pX); float d = dot(pX, rX); vec3 g = sign(d) * (dFdx(${height}) * rX + dFdy(${height}) * rY) * ${rise}; normal = normalize(abs(d) * normal - g + normal * 1e-9); }`
export interface Meat { /** 0 is a membrane, 1 is a steak */ grain?: number; fat?: number; veins?: number; bump?: number; /** Has a `meatPicture` to go by, wrapped round it from three sides so there is never a seam */ picture?: boolean }
/** What the veins, the fat and the light through a thin edge are, in each */
const RED = { vein: '0.13, 0.006, 0.02', fat: '0.78, 0.47, 0.25', edge: '1.0, 0.3, 0.2' }, BLUE = { vein: '0.05, 0.004, 0.2', fat: '0.5, 0.72, 0.9', edge: '0.3, 0.55, 1.0' }
/** Goes on after whatever else has been done to it, in whatever colour everybody is */
export function fleshy(shader: WebGLProgramParametersWithUniforms, meat: Meat = {}) { wetMeat(shader, either(meat, { ...meat, grain: (meat.grain ?? 1) * 1.25, fat: (meat.fat ?? 1) * 1.3, veins: (meat.veins ?? 1) * 1.5, bump: (meat.bump ?? 1) * 1.3 }), either(RED, BLUE)); if (either(false, true)) bruised(shader) }
/** Blue meat that is only blue looks like jelly. This is muscle, in long bundles with a pale skin between them, darker where it has been bleeding into itself and pinker where it has not finished being alive. */
function bruised(shader: WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace('#include <roughnessmap_fragment>', /* glsl */`
      float meatStrand = meatNoise(vec3(vMeat.x * 150.0, vMeat.y * 21.0, vMeat.z * 150.0) + meatLump * 1.6), meatSeam = 1.0 - smoothstep(0.02, 0.11, abs(meatStrand - 0.5)), meatBruise = meatNoise(vMeat * 27.0 + 71.0);
      diffuseColor.rgb *= 0.66 + 0.7 * smoothstep(0.2, 0.8, meatStrand);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.9, 0.62, 1.1) + vec3(0.03, 0.0, 0.035), smoothstep(0.48, 0.78, meatBruise) * 0.62);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.5, 0.76), meatSeam * 0.34 * (0.4 + 0.6 * meatNear));
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.24, 0.26, 0.5), smoothstep(0.62, 0.3, meatLump) * 0.55);
      #include <roughnessmap_fragment>
      roughnessFactor = clamp(roughnessFactor * (0.55 + 0.7 * meatSeam), 0.035, 1.0);`)
}
/** The same for a monster, whose meat was always red */
export function wetMeat(shader: WebGLProgramParametersWithUniforms, { grain = 1, fat = 1, veins = 1, bump = 1, picture }: Meat = {}, tint = RED) {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMeat;\nvarying vec3 vMeatWay;').replace('#include <begin_vertex>', `#include <begin_vertex>
    vMeatWay = normal;
    vMeat = position * length(modelMatrix[0].xyz);
    #ifdef USE_INSTANCING
      vMeat = position * length(instanceMatrix[0].xyz) + instanceMatrix[3].xyz * 0.13;
    #endif`)
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\nvarying vec3 vMeat;\nvarying vec3 vMeatWay;${picture ? '\nuniform sampler2D meatPicture;' : ''}${FLESH_NOISE}`)
    .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>${picture ? `
      vec3 meatSide = pow(abs(normalize(vMeatWay)), vec3(5.0)); meatSide /= meatSide.x + meatSide.y + meatSide.z;
      vec3 meatShot = texture2D(meatPicture, vMeat.zy * vec2(5.4, 3.6)).rgb * meatSide.x + texture2D(meatPicture, vMeat.xz * vec2(5.4, 3.6)).rgb * meatSide.y + texture2D(meatPicture, vMeat.xy * vec2(5.4, 3.6)).rgb * meatSide.z;
      float meatRidge = dot(meatShot, vec3(0.5, 0.35, 0.15));
      diffuseColor.rgb *= meatShot * 1.2 + vec3(0.02, 0.0, 0.0);` : ''}
      // Nothing finer than what is one dot across: from over there it is just red, and there is no sense in working out the rest of it
      float meatNear = 1.0 - smoothstep(0.0012, 0.006, length(fwidth(vMeat))), meatFibre = 0.5, meatVein = 0.0, meatLump = meatNoise(vMeat * 95.0 + 3.0), meatFat = meatNoise(vMeat * 44.0 + 17.0);
      if (meatNear > 0.01) { meatFibre = meatNoise(vec3(vMeat.x * 520.0, vMeat.y * 70.0, vMeat.z * 520.0)); meatVein = (1.0 - smoothstep(0.015, 0.05, abs(meatNoise(vMeat * 62.0 + 41.0) - 0.5))) * min(1.0, meatNear * 3.0); }
      meatFibre = mix(0.5, meatFibre, meatNear); meatLump = mix(0.5, meatLump, 0.35 + 0.65 * meatNear);
      diffuseColor.rgb *= mix(1.0, 0.62 + 0.76 * meatFibre, ${(grain * 0.8).toFixed(2)}) * (0.7 + 0.55 * meatLump);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${tint.vein}), meatVein * ${(veins * 0.55).toFixed(2)});
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${tint.fat}), smoothstep(0.66, 0.9, meatFat) * (0.4 + 0.6 * meatFibre) * ${(fat * 0.6).toFixed(2)});`)
    .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * (0.6 + 0.9 * meatLump), 0.04, 1.0);')
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal = normalize(normal + ((meatNear > 0.01 ? meatLean(vMeat * vec3(230.0, 80.0, 230.0)) * meatNear : vec3(0.0)) * ${(0.3 + grain * 0.5).toFixed(2)} + meatLean(vMeat * 78.0 + 9.0) * 0.55) * ${bump.toFixed(2)});`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nfloat meatEdge = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.5);\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(${tint.edge}) * meatEdge * 0.22;`)
}

/** Skin that died some time ago, or plush that has been left out in the rain */
export function living(shader: WebGLProgramParametersWithUniforms, skin: 'pallor' | 'fur') {
  shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMeat;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvMeat = position;')
  const skinny = /* glsl */`
      float skinPore = meatNoise(vMeat * 420.0), skinPatch = meatNoise(vMeat * 13.0 + 5.0) * 0.6 + meatNoise(vMeat * 31.0) * 0.4, skinWarp = meatNoise(vMeat * 24.0 + 60.0);
      float skinVein = (1.0 - smoothstep(0.008, 0.05, abs(meatNoise(vMeat * vec3(20.0, 13.0, 20.0) + skinWarp * 2.6) - 0.5))) * smoothstep(0.55, 0.8, meatNoise(vMeat * 9.0 + 30.0));
      float skinNear = 1.0 - smoothstep(0.0012, 0.006, length(fwidth(vMeat)));
      diffuseColor.rgb *= vec3(0.62, 0.5, 0.42) * (0.82 + 0.36 * skinPatch);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.5, 0.52), smoothstep(0.5, 0.78, skinPatch) * 0.75);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.72, 0.82, 0.7), smoothstep(0.52, 0.3, skinPatch) * 0.5);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.42, 0.36, 0.6), skinVein * 0.7);
      diffuseColor.rgb *= 1.0 - smoothstep(0.7, 0.9, skinPore) * 0.2 * skinNear;`
  const furry = /* glsl */`
      float skinPore = meatNoise(vec3(vMeat.x * 330.0, vMeat.y * 60.0, vMeat.z * 330.0)), skinPatch = meatNoise(vMeat * 19.0), skinCurl = meatNoise(vMeat * 85.0 + skinPore * 1.4);
      diffuseColor.rgb *= vec3(0.62, 0.42, 0.24) * (0.45 + 0.75 * skinPore) * (0.7 + 0.5 * skinCurl);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.36, 0.3, 0.27), smoothstep(0.5, 0.78, skinPatch));
      float skinNear = 1.0 - smoothstep(0.0012, 0.006, length(fwidth(vMeat)));`
  shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vMeat;${FLESH_NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\n${skin === 'pallor' ? skinny : furry}`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor * ${skin === 'pallor' ? '(0.7 + 0.6 * skinPatch)' : '1.0'}, 0.1, 1.0);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\nnormal = normalize(normal + meatLean(vMeat * ${skin === 'pallor' ? '260.0' : 'vec3(330.0, 70.0, 330.0)'}) * ${skin === 'pallor' ? '0.22' : '0.9'} * skinNear + meatLean(vMeat * ${skin === 'pallor' ? 'vec3(40.0, 90.0, 40.0)' : '85.0'}) * ${skin === 'pallor' ? '0.3' : '0.7'});`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\nfloat meatEdge = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 2.5);\ntotalEmissiveRadiance += diffuseColor.rgb * ${skin === 'pallor' ? 'vec3(0.9, 0.34, 0.26) * meatEdge * 0.2' : 'vec3(0.8, 0.7, 0.55) * meatEdge * 0.3'};`)
}
