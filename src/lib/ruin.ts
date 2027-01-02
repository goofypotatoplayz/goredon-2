import type { Material, MeshBasicMaterial } from 'three'
import { breath, readyClouds } from './mallLook'

/**
 * TIME. Everything anybody walks about in was put up once and never looked at again, so it goes on here, over whatever a surface is already made of: damp
 * coming up out of the floor, rust and worse running down from every joint, mould where the air does not move, paint that has let go, and no two bits of any
 * of it the same. It is worked out from where a thing is in the world and not from how it was cut up, so none of it stops at a seam or comes round twice.
 *
 * Three looks at one small picture that is in the headset already, and nothing else: no new drawing, no new lights.
 */
export interface Ruin {
  /** Of all of it, 0 to 1 */
  much?: number
  /** What has run down it */ runs?: string
  /** What is growing on it, and in the corners */ mould?: string
  /** What was under the paint, or nothing for something that was never painted */ bare?: string | null
  /** The levels anybody stands on: damp comes up from each of them */ floors?: readonly number[]
  /** Of the floor that has water, or whatever it is, lying on it */ pools?: number
}
const done = new WeakSet<Material>()
const rgb = (hex: string) => { const v = parseInt(hex.slice(1), 16), f = (s: number) => (((v >> s & 255) / 255) ** 2.2).toFixed(4); return `vec3( ${f(16)}, ${f(8)}, ${f(0)} )` }
/** The sums, for anybody who writes their own: `c = ruinOf( c, where it is )`, and how wet that is comes out in `ruinWet`. Wants `uCloud`. */
export const ruinSums = ({ much = 1, runs = '#3b2113', mould = '#14170f', bare = '#4a3a2c', floors = [0], pools = 0.5 }: Ruin = {}, shine = false) => { const k = much.toFixed(3); return /* glsl */`
float ruinWet = 0.0;
vec3 ruinOf( vec3 c, vec3 here ) {
  vec3 facing = normalize( cross( dFdx( here ), dFdy( here ) ) ), side = abs( facing ); float upright = 1.0 - smoothstep( 0.45, 0.8, side.y ), lying = smoothstep( 0.6, 0.9, facing.y ), over = smoothstep( 0.6, 0.9, - facing.y );
  vec2 at = upright > 0.5 ? vec2( side.x > side.z ? here.z : here.x + 7.3, here.y ) : here.xz;
  float big = texture2D( uCloud, at * 0.071 + 0.37 ).r, mid = texture2D( uCloud, at * 0.39 + big * 0.06 ).r, run = texture2D( uCloud, upright > 0.5 ? vec2( at.x * 0.83 + mid * 0.02, at.y * 0.045 + 0.2 ) : at * 1.7 ).r;
  // How far it is off the floor it stands on
  float off = 99.0; ${floors.map(y => `{ float h = here.y - ${(y - 0.02).toFixed(3)}; if ( h >= 0.0 ) off = min( off, h ); }`).join(' ')}
  float light = dot( c, vec3( 0.3, 0.59, 0.11 ) );
  // Nothing is the same brightness all over
  c *= mix( 1.0, 0.86 + 0.66 * big, ${k} ); c = mix( c, vec3( light ) * vec3( 1.06, 1.0, 0.9 ), 0.3 * ${k} * ( 1.0 - mid ) );
  ${bare ? /* glsl */`{ float gone = big * 0.55 + mid * 0.55 + run * 0.16, left = smoothstep( 0.79, 0.805, gone ), lip = smoothstep( 0.755, 0.79, gone ) * ( 1.0 - left ); c = mix( c * ( 1.0 + 0.34 * lip ), ${rgb(bare)} * ( 0.35 + 2.2 * light ) * ( 0.7 + 0.6 * run ), left * ${(much * 0.82).toFixed(3)} ); }` : ''}
  // What has come down it from above, in strings
  float strings = smoothstep( 0.56, 0.8, run * 0.8 + mid * 0.3 ) * upright * ( 0.45 + 0.55 * big ); c = mix( c, ${rgb(runs)} * ( 0.25 + 1.5 * light ), strings * ${(0.78 * much).toFixed(3)} );
  // and what has come up it from below
  float damp = exp( - off * ( 1.15 + 1.6 * mid ) ) * upright * ( 0.55 + 0.75 * big ); c *= 1.0 - min( 0.84, damp * ${(0.95 * much).toFixed(3)} );
  float grows = smoothstep( 0.6, 0.86, ( 1.0 - big ) * 0.72 + mid * 0.24 + run * 0.16 + damp * 0.16 + over * 0.05 ); c = mix( c, ${rgb(mould)} * ( 0.35 + 0.8 * run + 1.6 * light ), grows * ${(0.7 * much).toFixed(3)} );
  // Trodden in, worn off where everybody goes, and lying about in puddles
  float pool = lying * smoothstep( ${(0.86 - pools * 0.4).toFixed(3)}, ${(0.9 - pools * 0.4).toFixed(3)}, big * 0.8 + mid * 0.24 ); c *= 1.0 - 0.3 * ${k} * lying * smoothstep( 0.35, 0.7, run ); c *= 1.0 - ${(0.6 * Math.min(1, pools * 2)).toFixed(3)} * ${k} * pool; ruinWet = max( pool, strings * 0.5 ) * ${k};
  ${shine ? /* glsl */`{ vec3 eye = normalize( cameraPosition - here ); c += ( vec3( 0.011, 0.0125, 0.0135 ) + c * 0.9 ) * pool * ${k} * pow( 1.0 - clamp( eye.y, 0.0, 1.0 ), 3.0 ) * ( 0.6 + 0.8 * run ); }` : ''}
  return c;
}` }
/** `size` is for a room that does not stay the same one: how many times bigger it is just now than it says it is. */
export function ruin<M extends Material>(material: M, how: Ruin = {}, size?: { value: number }): M {
  if (done.has(material)) return material; done.add(material)
  const before = material.onBeforeCompile, key = material.customProgramCacheKey, basic = !!(material as unknown as MeshBasicMaterial).isMeshBasicMaterial
  material.onBeforeCompile = (shader, gl) => {
    before.call(material, shader, gl); readyClouds(); if (size) shader.uniforms.uRuinSize = size; shader.uniforms.uCloud = breath.cloud
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vRuin;${size ? ' uniform float uRuinSize;' : ''}`).replace('#include <project_vertex>', /* glsl */`#include <project_vertex>
      { vec4 r = vec4( transformed, 1.0 );
      #ifdef USE_BATCHING
        r = batchingMatrix * r;
      #endif
      #ifdef USE_INSTANCING
        r = instanceMatrix * r;
      #endif
      vRuin = ( modelMatrix * r ).xyz${size ? ' / uRuinSize' : ''}; }`)
    let f = shader.fragmentShader; const has = f.includes('uniform sampler2D uCloud'), at = f.indexOf('void main()')
    f = `${f.slice(0, at)}varying vec3 vRuin;${has ? '' : ' uniform sampler2D uCloud;'}${ruinSums(how, basic)}\n${f.slice(at)}`
    // After everything that decides what colour it is, whichever sort of surface it is
    f = f.replace('#include <alphamap_fragment>', 'diffuseColor.rgb = ruinOf( diffuseColor.rgb, vRuin );\n#include <alphamap_fragment>')
    if (!basic) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 0.16, ruinWet * 0.8 ); metalnessFactor *= 1.0 - 0.6 * ruinWet;')
    shader.fragmentShader = f
  }
  const id = JSON.stringify(how); material.customProgramCacheKey = () => `${key.call(material)}|ruin${id}${size ? 'sized' : ''}`
  material.needsUpdate = true; return material
}
/** The same for something written out on the page: `ref={ruined({...})}` */
const kept = new Map<string, (m: Material | null) => void>()
export const ruined = (how: Ruin = {}) => { const id = JSON.stringify(how); let f = kept.get(id); if (!f) kept.set(id, f = m => { if (m) ruin(m, how) }); return f }
/** What has been getting at each place, and it is not the same thing anywhere */
export const RUINS = {
  mall: { much: 0.85, runs: '#33200f', mould: '#1a2012', bare: '#5b4e40', floors: [0, 5], pools: 0.45 },
  silo: { much: 0.8, runs: '#4a2310', mould: '#14181a', bare: '#3f3a36', floors: [0], pools: 0.4 },
  liner: { much: 0.55, runs: '#5a2810', mould: '#18221d', bare: null, floors: [0], pools: 0.3 },
  park: { much: 0.62, runs: '#2b2a14', mould: '#1f2a12', bare: '#57503f', floors: [0], pools: 0.55 },
  arcade: { much: 0.75, runs: '#2a1420', mould: '#151119', bare: '#4b3838', floors: [0], pools: 0.45 },
  warzone: { much: 0.95, runs: '#1d1511', mould: '#12100d', bare: '#4a3b2e', floors: [-2.4, 0], pools: 0.55 },
  laboratory: { much: 1, runs: '#3d1d0e', mould: '#15200f', bare: '#4d4c40', floors: [0, 3.6], pools: 0.55 },
  sandbox: { much: 0.68, runs: '#3a2010', mould: '#1a150e', bare: '#4b3a28', floors: [0], pools: 0.4 },
  stripmall: { much: 0.9, runs: '#241a14', mould: '#12140f', bare: '#4a4038', floors: [0, 0.15], pools: 0.6 },
  // It has not rained here since anybody can remember. It is wind that does it.
  wildwest: { much: 0.6, runs: '#4a2a16', mould: '#4d2c17', bare: '#a5805a', floors: [0], pools: 0 },
  manor: { much: 1, runs: '#1c1512', mould: '#121a10', bare: '#4b4038', floors: [0, 0.3, 4.4], pools: 0.4 },
  hold: { much: 0.95, runs: '#4a2410', mould: '#151711', bare: '#3c2a1c', floors: [0], pools: 0.55 },
  ship: { much: 0.7, runs: '#4a2410', mould: '#151711', bare: '#3c2a1c', floors: [0], pools: 0.3 },
  // Nobody has been in to clean since he moved in. It is dust, mostly, and hands.
  colossal: { much: 0.5, runs: '#4a3524', mould: '#57493a', bare: null, floors: [0], pools: 0 },
  // A hundred years of candles, and of what was for dinner
  lastcall: { much: 0.6, runs: '#1d100a', mould: '#120c09', bare: null, floors: [0], pools: 0.42 },
  lifts: { much: 1, runs: '#4f2811', mould: '#171811', bare: '#46311f', floors: [0], pools: 0.3 },
} as const satisfies Record<string, Ruin>
