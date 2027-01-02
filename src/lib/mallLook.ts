import { BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color, CylinderGeometry, DataTexture, DoubleSide, Euler, FrontSide, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, MeshStandardMaterial, NoColorSpace, Object3D, Quaternion, RepeatWrapping, ShaderChunk, SphereGeometry, SRGBColorSpace, Texture, TextureLoader, TorusGeometry, TubeGeometry, Vector3, type IUniform, type MeshStandardMaterialParameters, type WebGLRenderer } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import BAKED from './bakedLight.json'
import { dice } from './cargoTextures'
import { isWaiting, MALL, mallProps, MOONBEAM, SUNBEAM, waitingProps } from './mall'
import type { Prop, Skin } from './blocks'
import { ruin, RUINS } from './ruin'
import { inSilo, PROBES, SILO, SILO_BEAM, siloProps } from './silo'
import { FLASH_BEAM, inLiner, LINER, LINER_BEAM, LINER_PROBES, linerProps, HOUSE, DECK } from './liner'
import { inSandbox, NOON, sandboxLight } from './sandbox'
import { DUSK, inWarzone, warzoneLight } from './warzone'
import { inLaboratory, laboratoryLight } from './laboratory'
import { inManor, manorLight } from './manor'
import { inStreet, stripmallLight } from './stripmall'
import { inWest, SUNDOWN, wildwestLight } from './wildwest'
import { ARCADE_BEAM, ARCADE_PROBES, inArcade } from './arcade'
import { inPark, PARK, PARK_BEAM, PARK_PROBES, parkProps } from './park'
import { SPAN } from './mallFaces'

/**
 * How everything in BTM looks: photographs of real surfaces, lit by light that was worked out beforehand
 * (scripts/bake-mall.ts), with fog lying on the floor. Nothing in here is painted by hand.
 */
export type Place = 'mall' | 'beach' | 'silo' | 'liner' | 'park' | 'arcade' | 'warzone' | 'laboratory' | 'sandbox' | 'stripmall' | 'wildwest' | 'manor'
/** The three that have no picture of their light to read, because theirs is worked out as they are put up (./yard) */
type Baked = Exclude<Place, 'warzone' | 'laboratory' | 'sandbox' | 'stripmall' | 'wildwest' | 'manor'>
/** Brighter than it was worked out to be, the way an eye gets used to the dark, and to the sun */
export const EXPOSURE: Record<Place, number> = { mall: 7, beach: 2.2, silo: 7, liner: 7, park: 7, arcade: 7, warzone: 1, laboratory: 1, sandbox: 1, stripmall: 1, wildwest: 1, manor: 1 }
/** How much brighter lightning is than what the ship is lit by the rest of the time, where the sky can see it */
export const FLASH = 0.85
export type Surface = Skin | /** Painted a dot at a time, for whatever came out of the arcade */ 'scrap' | /** Painted the same way, and wet once: Gunner, mostly */ 'flesh' | /** And dry, and cold: Subject-09 */ 'pallor' | /** Plush: a bear, once */ 'fur' | 'rust' | 'rust2' | /** Moulded and painted, and coming apart */ 'shell' | /** Gloss paint, chipped. Takes any colour. */ 'enamel' | /** What sets on top of a ladle. Still hot where it has split. */ 'slag' | 'bone' | /** Glazed, a long time ago */ 'porcelain' | /** Flex with a woven jacket on it */ 'braid' | /** Forged, and filed, and dropped */ 'iron' | 'canvas' | 'weed' | /** No picture at all: wire, rubber, thread */ 'plain'
const DIR = '/textures/btm/'
const kept = new Map<string, Texture>()
/** Pictures are fetched once and kept: going back to the waiting room should not mean downloading a mall again */
export function picture(name: string, colour = true, repeat = true): Texture {
  const known = kept.get(name)
  if (known) return known
  const texture = new TextureLoader().load(`${DIR}${name}.webp`)
  texture.colorSpace = colour ? SRGBColorSpace : NoColorSpace; texture.anisotropy = colour ? 6 : 2
  if (repeat) texture.wrapS = texture.wrapT = RepeatWrapping
  kept.set(name, texture)
  return texture
}
/** Hands a picture to the graphics card ahead of being needed, so walking in somewhere does not stop the world */
export function* warm(gl: WebGLRenderer, names: readonly string[]) { for (const name of names) { const texture = kept.get(name); while (texture && !texture.image) yield; if (texture) gl.initTexture(texture); yield } }

/** Everything here breathes at the same time */
export const breath: Record<'time' | 'cloud' | 'flash' | 'wet' | 'murk', IUniform> = { /** 1 while whoever is looking has their head under water, and what colour that water is */ wet: { value: 0 }, murk: { value: new Color(0.01, 0.03, 0.028) }, time: { value: 0 }, cloud: { value: null }, /** 0 to 1: how much of the sky is lit up by lightning right now. Only ever anything on the liner. */ flash: { value: 0 } }
/** Soft blotches that join up at the edges: what the fog is made of */
function cloudPicture() {
  const s = 128, r = dice(9), data = new Uint8Array(s * s * 4), out = new Float32Array(s * s)
  for (let o = 0; o < 4; o++) { const n = 4 << o, grid = Float32Array.from({ length: n * n }, r); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const u = x / s * n, v = y / s * n, i = Math.floor(u), j = Math.floor(v), p = (u - i) ** 2 * (3 - 2 * (u - i)), q = (v - j) ** 2 * (3 - 2 * (v - j)), g = (a: number, b: number) => grid[(j + b) % n * n + (i + a) % n]; out[y * s + x] += 0.5 ** o * ((g(0, 0) * (1 - p) + g(1, 0) * p) * (1 - q) + (g(0, 1) * (1 - p) + g(1, 1) * p) * q) } }
  out.forEach((v, i) => data.fill(Math.min(255, Math.max(0, (v / 1.875 - 0.2) / 0.6 * 255)), i * 4, i * 4 + 4))
  const texture = new DataTexture(data, s, s)
  texture.wrapS = texture.wrapT = RepeatWrapping; texture.magFilter = LinearFilter; texture.minFilter = LinearMipmapLinearFilter; texture.generateMipmaps = true; texture.needsUpdate = true
  return texture
}

export const readyClouds = () => { breath.cloud.value ??= cloudPicture() }

/** Fog that lies on both floors of the mall, or at the bottom of the silo, and drifts. Worked out along the way to whatever is being looked at, so it never has an edge. */
export const groundFog = (place: Place) => `${(place === 'liner' ? stormFog : place === 'park' ? parkFog : place === 'arcade' ? stale : houseFog(place)).replace('vec3 groundFog(', 'vec3 airFog(')}
uniform float uWet; uniform vec3 uMurk;
/** The same from under water, where there is no fog and nobody can see six metres. Light comes down through it from above. */
vec3 groundFog( vec3 colour, vec3 at, vec3 lit ) {
  if ( uWet < 0.5 ) return airFog( colour, at, lit );
  vec3 way = at - cameraPosition; float far = length( way ), up = 0.5 + 0.5 * way.y / max( far, 0.01 ), silt = 0.75 + 0.5 * texture2D( uCloud, at.xz * 0.16 + vec2( uTime * 0.013, at.y * 0.2 ) ).r;
  return mix( colour * mix( vec3( 1.0 ), uMurk / max( uMurk.b, 0.001 ), 0.55 ), uMurk * ( 0.62 + 1.4 * up * up ) * silt, 1.0 - exp( - 0.34 * far * silt ) );
}`
/** What a surface needs to be told for `groundFog` to work */
export const airWith = () => ({ uTime: breath.time, uCloud: breath.cloud, uFlash: breath.flash, uWet: breath.wet, uMurk: breath.murk })
/** Thirty years of cigarettes, still up under the ceiling of the arcade: a purple haze the length of a room, a little thicker the higher anybody looks */
const stale = /* glsl */`
uniform float uTime; uniform sampler2D uCloud;
vec3 groundFog( vec3 colour, vec3 at, vec3 lit ) {
  vec3 way = at - cameraPosition; float far = length( way ), puff = texture2D( uCloud, at.xz * 0.06 + vec2( uTime * 0.004, at.y * 0.12 - uTime * 0.003 ) ).r;
  float thick = far * ( 0.012 + 0.016 * puff * smoothstep( 0.8, 3.2, 0.5 * ( at.y + cameraPosition.y ) ) );
  return mix( colour, vec3( 0.046, 0.026, 0.066 ) + min( sqrt( max( lit, 0.0 ) ) * 0.2, vec3( 0.14 ) ), 1.0 - exp( - thick ) );
}`
/** Damp lying all over the waterpark, knee deep and thickest on the water, with a moon on it. In the wave hall and the changing rooms there is less, and it is greener. */
const parkFog = /* glsl */`
uniform float uTime; uniform sampler2D uCloud;
float roofed( vec3 p ) { p.z -= ${PARK.z.toFixed(1)}; vec2 wing = abs( p.xz - vec2( 11.0, 15.0 ) ); if ( wing.x > 51.3 || wing.y > 45.3 ) return 1.0; return max( step( abs( p.x ), 21.2 ) * step( p.z, -25.8 ), step( abs( p.x ), 17.1 ) * step( 26.9, p.z ) * step( p.y, 3.3 ) ); }
float lying( float from, float to, float far ) { const float H = 0.78; float d = to - from; from += 0.35; to += 0.35; return abs( d ) < 0.02 ? far * exp( - max( from, 0.0 ) / H ) : far * H * ( exp( - max( from, 0.0 ) / H ) - exp( - max( to, 0.0 ) / H ) ) / d; }
vec3 groundFog( vec3 colour, vec3 at, vec3 lit ) {
  vec3 way = at - cameraPosition; float far = length( way ), under = 0.5 * ( roofed( cameraPosition ) + roofed( at ) );
  vec3 mid = cameraPosition + way * min( 1.0, 5.0 / max( far, 0.01 ) );
  float puff = texture2D( uCloud, at.xz * 0.037 + vec2( uTime * 0.0052, - uTime * 0.0031 ) ).r * 0.65 + texture2D( uCloud, mid.xz * 0.088 - vec2( uTime * 0.0071, uTime * 0.0042 ) ).r * 0.65;
  float thick = lying( cameraPosition.y, at.y, far ) * mix( 0.03 + 0.55 * puff * puff, 0.02 + 0.3 * puff * puff, under ) + far * mix( 0.0055 + 0.004 * puff, 0.006, under );
  vec3 glow = mix( vec3( 0.055, 0.07, 0.082 ), vec3( 0.042, 0.053, 0.051 ), under ) * ( 0.75 + 0.5 * puff ) + min( sqrt( max( lit, 0.0 ) ) * 0.3, vec3( 0.26 ) );
  return mix( colour, glow, 1.0 - exp( - thick ) );
}`
/** Two sorts of air on the liner: what is shut in with the damp, and what is outside, going past sideways */
const stormFog = /* glsl */`
uniform float uTime; uniform sampler2D uCloud; uniform float uFlash;
float outside( vec3 p ) { p.z -= ${LINER.z.toFixed(1)}; float ends = max( step( p.z, ${(HOUSE.fore - 0.2).toFixed(1)} ), step( ${(HOUSE.aft + 0.2).toFixed(1)}, p.z ) ); return max( max( smoothstep( ${(DECK.boat - 0.4).toFixed(1)}, ${(DECK.boat + 0.2).toFixed(1)}, p.y ), smoothstep( 7.9, 8.6, abs( p.x ) ) * step( ${(DECK.a - 0.2).toFixed(1)}, p.y ) ), max( step( 9.98, abs( p.x ) ), ends * step( ${(DECK.a - 0.4).toFixed(1)}, p.y ) ) ); }
float lying( float from, float to, float far ) { const float H = 0.9; float d = to - from; return abs( d ) < 0.02 ? far * exp( - max( from, 0.0 ) / H ) * step( 0.0, from ) : far * H * ( exp( - max( from, 0.0 ) / H ) - exp( - max( to, 0.0 ) / H ) ) / d; }
vec3 groundFog( vec3 colour, vec3 at, vec3 lit ) {
  vec3 way = at - cameraPosition; float far = length( way ), here = outside( cameraPosition ), there = outside( at );
  vec3 mid = cameraPosition + way * min( 1.0, 5.0 / max( far, 0.01 ) );
  float puff = texture2D( uCloud, at.xz * 0.043 + vec2( uTime * 0.0042, - uTime * 0.0026 ) ).r * 0.65 + texture2D( uCloud, mid.xz * 0.095 - vec2( uTime * 0.0061, uTime * 0.0035 ) ).r * 0.65;
  // Steam off the water, in the boiler room and at the foot of the stairs
  float low = cameraPosition.y < 11.7 && at.z > ${(LINER.z + 13.7).toFixed(1)} ? lying( cameraPosition.y - 0.4, at.y - 0.4, far ) : at.y < 12.6 && at.z < ${(LINER.z + 11.2).toFixed(1)} ? lying( cameraPosition.y - 8.3, at.y - 8.3, far ) : 0.0;
  float damp = low * ( 0.05 + 0.62 * puff * puff ) + far * ( 0.005 + 0.007 * puff ), gale = far * ( 0.0065 + 0.006 * texture2D( uCloud, vec2( at.x * 0.02 + at.y * 0.05 - uTime * 0.05, at.z * 0.02 - uTime * 0.16 ) ).r );
  vec3 glow = vec3( 0.05, 0.053, 0.05 ) + min( sqrt( max( lit, 0.0 ) ) * 0.3, vec3( 0.26 ) ), night = vec3( 0.036, 0.046, 0.056 ) + vec3( 0.3, 0.35, 0.42 ) * uFlash;
  float o = 0.5 * ( here + there ); return mix( colour, mix( glow, night, o ), 1.0 - exp( - mix( damp, gale, o ) ) );
}`
const houseFog = (place: Place) => { const silo = place === 'silo'; return /* glsl */`
uniform float uTime; uniform sampler2D uCloud;
float lying( float from, float to, float far ) { const float H = ${silo ? '0.85' : '0.55'}; float d = to - from; return abs( d ) < 0.02 ? far * exp( - max( from, 0.0 ) / H ) * step( 0.0, from ) : far * H * ( exp( - max( from, 0.0 ) / H ) - exp( - max( to, 0.0 ) / H ) ) / d; }
vec3 groundFog( vec3 colour, vec3 at, vec3 lit ) {
  vec3 way = at - cameraPosition; float far = length( way );
  vec3 mid = cameraPosition + way * min( 1.0, 5.0 / max( far, 0.01 ) );
  float puff = texture2D( uCloud, at.xz * 0.043 + vec2( uTime * 0.0042, - uTime * 0.0026 ) ).r * 0.65 + texture2D( uCloud, mid.xz * 0.095 - vec2( uTime * 0.0061, uTime * 0.0035 ) ).r * 0.65;
  float thick = ( lying( cameraPosition.y${silo ? ` - ${SILO.water}` : ''}, at.y${silo ? ` - ${SILO.water}` : ''}, far )${silo ? '' : ` + 0.8 * lying( cameraPosition.y - ${MALL.upper.toFixed(1)}, at.y - ${MALL.upper.toFixed(1)}, far )`} ) * ( ${silo ? '0.07 + 0.72' : '0.12 + 1.0'} * puff * puff ) + far * ${silo ? '( 0.0045 + 0.006 * puff )' : '0.006'};
  float moon = smoothstep( 15.0, 3.0, length( mix( mid.xz, at.xz, 0.5 ) - vec2( ${silo ? `${(SILO.x + 3.4).toFixed(1)}, ${(SILO.z + 3).toFixed(1)}` : '1.5, 1.0'} ) ) );
  vec3 glow = ${silo ? 'vec3( 0.058, 0.066, 0.066 ) + vec3( 0.07, 0.085, 0.11 )' : 'vec3( 0.115, 0.13, 0.14 ) + vec3( 0.17, 0.2, 0.26 )'} * moon + min( sqrt( max( lit, 0.0 ) ) * 0.34, vec3( 0.3 ) );
  return mix( colour, glow, 1.0 - exp( - thick ) );
}` }
/** Which way the light from outside is going, wherever it is */
const DUSK_BEAM = new Vector3(...DUSK.sun).negate().normalize(), STRIP_BEAM = new Vector3(0, -1, 0), NOON_BEAM = new Vector3(...NOON.sun).negate().normalize(), WEST_BEAM = new Vector3(...SUNDOWN.sun).negate().normalize()
export const beamOf = (place: Place) => ({ mall: MOONBEAM, silo: SILO_BEAM, beach: SUNBEAM, liner: LINER_BEAM, park: PARK_BEAM, arcade: ARCADE_BEAM, warzone: DUSK_BEAM, laboratory: STRIP_BEAM, stripmall: STRIP_BEAM, sandbox: NOON_BEAM, wildwest: WEST_BEAM, manor: STRIP_BEAM })[place]
/** Never quite pitch dark */
const FLOOR = { mall: ' + vec3( 0.085, 0.092, 0.108 )', silo: ' + vec3( 0.082, 0.088, 0.098 )', beach: '', liner: ' + vec3( 0.118, 0.12, 0.122 )', park: ' + vec3( 0.1, 0.112, 0.122 )', arcade: ' + vec3( 0.1, 0.085, 0.12 )', warzone: '', laboratory: '', sandbox: '', stripmall: '', wildwest: '', manor: '' }
const FLASHED = (FLASH * EXPOSURE.liner * Math.PI).toFixed(3), F = FLASH_BEAM
type Kind = /** Light from the sheet */ 'wall' | /** Light worked out for every corner of it, in `aLight` */ 'traced' | /** Light kept in its colour */ 'kept' | /** Lit by whatever is about, like a person */ 'free'
interface Look extends MeshStandardMaterialParameters { place?: Place; kind: Kind; /** One picture holds how it leans and how rough it is */ packed?: boolean; dusty?: boolean; /** Red in its colour is not paint. It is wet. */ gore?: boolean; /** Slag: red is how light it is, green is how light it is where something has splashed it, and blue is how hot it is */ hot?: boolean; /** The sheet that knows how much of the lightning gets to each wall */ flash?: Texture; /** How much of it gets here is kept in the fourth part of its colour */ sky?: boolean; /** Wire: a long way off it is drawn as thick as a screen can draw, or it comes and goes as you move */ fine?: boolean; /** It is part of the building, and has been here as long as the rest of it */ old?: boolean }
export function lookLike({ old = false, place = 'mall', kind, packed = false, dusty = false, gore = false, hot = false, flash, sky = false, fine = false, ...rest }: Look): MeshStandardMaterial {
  const material = new MeshStandardMaterial(rest), foggy = place !== 'beach', scale = (BAKED[place as Baked].top * EXPOSURE[place] * Math.PI).toFixed(4), beam = beamOf(place)
  material.onBeforeCompile = shader => {
    readyClouds()
    shader.uniforms.uTime = breath.time; shader.uniforms.uCloud = breath.cloud; shader.uniforms.uFlash = breath.flash; shader.uniforms.uWet = breath.wet; shader.uniforms.uMurk = breath.murk; if (flash) shader.uniforms.uFlashMap = { value: flash }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWhere; varying vec3 vUpward;${kind === 'traced' ? place === 'liner' ? 'attribute vec4 aLight; varying vec4 vLit;' : 'attribute vec3 aLight; varying vec3 vLit;' : ''}`).replace('#include <project_vertex>', /* glsl */`#include <project_vertex>
      { vec4 w = vec4( transformed, 1.0 ); vec3 up = objectNormal;
      #ifdef USE_BATCHING
        w = batchingMatrix * w; up = mat3( batchingMatrix ) * up;
      #endif
      #ifdef USE_INSTANCING
        w = instanceMatrix * w; up = mat3( instanceMatrix ) * up;
      #endif
      ${fine ? '{ vec3 at = ( modelMatrix * w ).xyz; float far = distance( at, cameraPosition ), more = max( 0.0, far * 0.00115 - 0.022 ); transformed += objectNormal * more; gl_Position = projectionMatrix * viewMatrix * vec4( at + mat3( modelMatrix ) * up * more, 1.0 ); }' : ''}
      ${kind === 'traced' ? 'vLit = aLight * aLight;' : ''} vWhere = ( modelMatrix * w ).xyz; vUpward = mat3( modelMatrix ) * up; }`)
    let f = shader.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWhere; varying vec3 vUpward;\n${foggy ? groundFog(place) : gore || hot ? 'uniform sampler2D uCloud;' : ''}${!foggy && hot ? ' uniform float uTime;' : ''}\n${kind === 'traced' ? place === 'liner' ? 'varying vec4 vLit;' : 'varying vec3 vLit;' : ''}${flash ? ' uniform sampler2D uFlashMap;' : ''}\n${kind === 'kept' ? '#if ! defined( USE_COLOR ) && ! defined( USE_COLOR_ALPHA )\nvarying vec4 vColor;\n#endif' : ''}`)
    if (packed) f = f.replace('#include <normal_fragment_maps>', ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.z = sqrt( max( 0.05, 1.0 - dot( mapN.xy, mapN.xy ) ) ); mapN.xy *= normalScale;')).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * texture2D( normalMap, vNormalMapUv ).b;')
    f = f.replace('#include <color_fragment>', `${kind === 'kept' ? '' : hot ? 'float split = diffuseColor.a, warmth = vColor.b; diffuseColor.a = 1.0; diffuseColor.rgb *= vColor.r;' : gore ? /* glsl */`float wet = clamp( 1.0 - vColor.g / max( vColor.r, 0.001 ), 0.0, 1.0 ); wet = smoothstep( 0.42, 0.56, wet * 0.75 + texture2D( uCloud, vMapUv * 0.9 ).r * 0.3 + texture2D( uCloud, vMapUv * 3.1 ).r * 0.16 - 0.12 ); diffuseColor.rgb = mix( diffuseColor.rgb * vColor.r, vec3( 0.05, 0.0024, 0.002 ) * ( 0.55 + 0.9 * texture2D( uCloud, vMapUv * 1.7 ).r ), wet );` : '#include <color_fragment>'}\n${dusty ? /* glsl */`
      { float lies = smoothstep( 0.45, 0.95, normalize( vUpward ).y ) * ( 0.25 + 0.6 * texture2D( uCloud, vWhere.xz * 0.9 ).r ); diffuseColor.rgb = mix( diffuseColor.rgb * 0.82, vec3( 0.2, 0.18, 0.145 ), lies * 0.7 ); }` : ''}`)
    if (gore) f = f.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n roughnessFactor = mix( roughnessFactor, 0.14 + 0.3 * texture2D( uCloud, vMapUv * 2.3 ).r, wet ); metalnessFactor *= 1.0 - wet;').replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale * ( 1.0 - 0.6 * wet );')
    // The colour iron really is: brown first, then a red you could miss in daylight, and orange only at the very bottom of a crack
    if (hot) f = f.replace('#include <emissivemap_fragment>', /* glsl */`
      { float stir = texture2D( uCloud, vMapUv * 0.6 + vec2( uTime * 0.006, - uTime * 0.011 ) ).r, deep = warmth * ( 0.34 + 0.95 * split ) * ( 0.62 + 0.62 * stir ) * ( 0.93 + 0.07 * sin( uTime * 1.3 + stir * 9.0 ) );
      totalEmissiveRadiance += vec3( 1.0, 0.115, 0.012 ) * pow( smoothstep( 0.2, 1.05, deep ), 1.6 ) * 1.5 + vec3( 1.1, 0.5, 0.09 ) * pow( smoothstep( 0.66, 1.2, deep ), 2.0 ); }`)
    if (kind !== 'free') f = f.replace('#include <lights_fragment_maps>', /* glsl */`
      { vec3 worldNormal = normalize( ( vec4( normal, 0.0 ) * viewMatrix ).xyz );
      ${kind === 'wall' ? `vec3 kept = texture2D( lightMap, vLightMapUv ).rgb; irradiance = kept * kept * ${scale}${FLOOR[place]};
      // What the light does over the bumps the sheet is too coarse to know about
      irradiance *= clamp( 1.0 + 0.8 * ( dot( worldNormal, vec3( ${(-beam.x).toFixed(3)}, ${(-beam.y).toFixed(3)}, ${(-beam.z).toFixed(3)} ) ) - dot( normalize( vUpward ), vec3( ${(-beam.x).toFixed(3)}, ${(-beam.y).toFixed(3)}, ${(-beam.z).toFixed(3)} ) ) ), 0.35, 1.7 );`
        : kind === 'traced' ? `irradiance = vLit.rgb * ${scale} * clamp( 1.0 + 0.9 * ( dot( worldNormal, vec3( 0.36, 0.45, 0.82 ) ) - dot( normalize( vUpward ), vec3( 0.36, 0.45, 0.82 ) ) ), 0.3, 1.8 ) + ${place === 'liner' ? 'vec3( 0.066, 0.068, 0.07 )' : 'vec3( 0.02, 0.022, 0.028 )'};`
        : `irradiance = vColor.rgb * ( 0.92 + 0.62 * dot( worldNormal, vec3( ${(-beam.x).toFixed(3)}, ${(-beam.y).toFixed(3)}, ${(-beam.z).toFixed(3)} ) ) ) * ${(EXPOSURE[place] * Math.PI).toFixed(4)}${FLOOR[place]};`}
${place === 'liner' && (flash || kind === 'traced' || sky) ? /* glsl */`
      { float seen = ${flash ? 'texture2D( uFlashMap, vLightMapUv ).r' : kind === 'traced' ? 'vLit.a' : 'vColor.a'}; ${flash ? 'seen *= seen;' : ''} seen /= 1.0 + 1.9 * seen; irradiance += vec3( 0.8, 0.92, 1.12 ) * seen * uFlash * ${FLASHED} * clamp( 1.0 + 0.6 * dot( worldNormal, vec3( ${(-F.x).toFixed(3)}, ${(-F.y).toFixed(3)}, ${(-F.z).toFixed(3)} ) ), 0.3, 1.6 ); }` : ''}
      radiance += irradiance * ${place === 'liner' ? '0.09' : '0.26'}; }`)
    if (foggy) f = f.replace('#include <fog_fragment>', `gl_FragColor.rgb = groundFog( gl_FragColor.rgb, vWhere, ${kind === 'free' ? 'vec3( 0.0 )' : 'irradiance * 0.1'} );\n#include <fog_fragment>`)
    shader.fragmentShader = f
  }
  material.customProgramCacheKey = () => [place, kind, packed, dusty, gore, hot, !!flash, sky, fine].join()
  return old && place !== 'beach' ? ruin(material, RUINS[place]) : material
}
const METAL: Partial<Record<Surface, number>> = { metal: 0.35, step: 0.45, rust: 0.4, rust2: 0.35, tread: 0.4, grate: 0.4, hull: 0.25, army: 0.12, hazard: 0.15, slag: 0.12, brass: 0.62, plating: 0.2, boiler: 0.3, iron: 0.62, braid: 0.05 }
/** One of the photographed surfaces */
export function surface(skin: Surface, kind: Kind, place: Place = 'mall', more: MeshStandardMaterialParameters & { gore?: boolean; hot?: boolean; flash?: Texture; fine?: boolean; old?: boolean } = {}) {
  if (skin === 'plain') return lookLike({ kind, place, roughness: 0.85, ...more, gore: false })
  if (skin === 'glass') return lookLike({ kind, place, map: picture('glass'), transparent: true, depthWrite: false, side: DoubleSide, roughness: 0.12, metalness: 0.1, ...more })
  // Bars with nothing between them, seen from either side
  if (skin === 'grate') more = { alphaTest: 0.35, side: DoubleSide, ...more }
  return lookLike({ kind, place, packed: true, map: picture(skin), normalMap: picture(`${skin}-d`, false), roughness: 1, metalness: METAL[skin] ?? 0, side: FrontSide, ...more })
}

// ---- What the light is like somewhere ----------------------------------------------------------
const decode = (place: Baked) => { const { props, top } = BAKED[place]; return Float32Array.from({ length: props.length / 2 }, (_, i) => (parseInt(props.slice(i * 2, i * 2 + 2), 16) / 255) ** 2 * top) }
let light: Record<Baked, Float32Array> | null = null
/** The light on every prop, red green blue, in the order they are listed, and then at every one of the silo's PROBES, or the liner's */
export const propLight = (place: Baked) => (light ??= { mall: decode('mall'), beach: decode('beach'), silo: decode('silo'), liner: decode('liner'), park: decode('park'), arcade: decode('arcade') })[place]
/** How much of the lightning each of the same things sees, 0 to 1 */
let struck: Float32Array | null = null
export const flashOn = () => struck ??= Float32Array.from({ length: BAKED.liner.flash.length / 2 }, (_, i) => (parseInt(BAKED.liner.flash.slice(i * 2, i * 2 + 2), 16) / 255) ** 2)
export const propsOf = (place: Place): readonly Prop[] => place === 'silo' ? siloProps : place === 'liner' ? linerProps : place === 'park' ? parkProps : place === 'arcade' || place === 'warzone' || place === 'laboratory' || place === 'sandbox' || place === 'stripmall' || place === 'wildwest' || place === 'manor' ? [] : place === 'mall' ? mallProps : waitingProps
export const placeAt = (z: number): Place => isWaiting(z) ? 'beach' : inSilo(z) ? 'silo' : inLiner(z) ? 'liner' : inPark(z) ? 'park' : inArcade(z) ? 'arcade' : inWarzone(z) ? 'warzone' : inLaboratory(z) ? 'laboratory' : inStreet(z) ? 'stripmall' : inWest(z) ? 'wildwest' : inManor(z) ? 'manor' : inSandbox(z) ? 'sandbox' : 'mall'
type Where = readonly { x: number; y: number; z: number }[]
const measured: Where = [...siloProps, ...PROBES], aboard: Where = [...linerProps, ...LINER_PROBES], outside: Where = [...parkProps, ...PARK_PROBES]
/** Roughly what the light is like at a place, going by the things round it */
export function lightAt(x: number, y: number, z: number, out: Color, reach = 4.5): Color {
  const place = placeAt(z); if (place === 'warzone' || place === 'laboratory' || place === 'sandbox' || place === 'stripmall' || place === 'wildwest' || place === 'manor') return (place === 'manor' ? manorLight : place === 'stripmall' ? stripmallLight : place === 'wildwest' ? wildwestLight : place === 'warzone' ? warzoneLight : place === 'laboratory' ? laboratoryLight : sandboxLight)(x, y, z, out).multiplyScalar(1 / Math.PI)
  const props = place === 'silo' ? measured : place === 'liner' ? aboard : place === 'park' ? outside : place === 'arcade' ? ARCADE_PROBES : propsOf(place), lit = propLight(place)
  let r = 0, g = 0, b = 0, weight = 1e-4
  for (let i = 0; i < props.length; i++) { const p = props[i], dx = p.x - x, dz = p.z - z, dy = (p.y - y) * 0.7, d = dx * dx + dz * dz + dy * dy; if (d > reach * reach) continue; const k = 1 / (0.4 + d); r += lit[i * 3] * k; g += lit[i * 3 + 1] * k; b += lit[i * 3 + 2] * k; weight += k }
  return out.setRGB(r / weight, g / weight, b / weight)
}
/** How much of the lightning gets to somewhere on the liner */
export function flashAt(x: number, y: number, z: number, reach = 4.5) {
  const seen = flashOn(); let sum = 0, weight = 1e-4
  for (let i = 0; i < aboard.length; i++) { const p = aboard[i], dx = p.x - x, dz = p.z - z, dy = (p.y - y) * 0.7, d = dx * dx + dz * dz + dy * dy; if (d > reach * reach) continue; const k = 1 / (0.4 + d); sum += seen[i] * k; weight += k }
  return sum / weight
}

// ---- Making things out of it -------------------------------------------------------------------
type V = readonly [number, number, number]
/** Saws up real materials and puts them together. The grain stays the size it really is, however big the piece. */
export class Joiner {
  private parts = new Map<Surface, BufferGeometry[]>()
  private base = new Matrix4()
  private random: () => number
  private lit = new Color(1, 1, 1)
  private wide(skin: Surface) { return skin in SPAN ? SPAN[skin as Skin] : 0.8 }
  /** `frugal` leaves the ends off thin rods and bends long cords no more than they need: for when there are thousands */
  constructor(seed = 7, private frugal = false) { this.random = dice(seed) }
  /** `tip` is how far over it is: about its own x, then its own z */
  stand(x: number, y: number, z: number, yaw = 0, tip: readonly [number, number] = [0, 0]) { this.base.compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(tip[0], yaw, tip[1], 'YXZ')), new Vector3(1, 1, 1)); return this }
  /** What the light is where it is being built. Leave it alone for things that are lit as they move about. */
  light(colour: Color) { this.lit.copy(colour); return this }
  shape(skin: Surface, shape: BufferGeometry, at: V, turn: V = [0, 0, 0], tint: number | V = 1) {
    const place = new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(1, 1, 1)).premultiply(this.base), colours = new Float32Array(shape.getAttribute('position').count * 3), [r, g, b] = typeof tint === 'number' ? [tint, tint, tint] : tint
    for (let i = 0; i < colours.length; i += 3) { colours[i] = this.lit.r * r; colours[i + 1] = this.lit.g * g; colours[i + 2] = this.lit.b * b }
    shape.setAttribute('color', new BufferAttribute(colours, 3)); shape.applyMatrix4(place)
    this.parts.set(skin, [...(this.parts.get(skin) ?? []), shape])
    return this
  }
  /** Every face takes its piece of the picture from somewhere different */
  private cut(shape: BufferGeometry, skin: Surface, size: (nx: number, ny: number) => [number, number]) {
    const span = this.wide(skin), uv = shape.getAttribute('uv'), n = shape.getAttribute('normal')
    let u0 = 0, v0 = 0, was = ''
    for (let i = 0; i < uv.count; i++) { const [w, h] = size(n.getX(i), n.getY(i)), key = `${Math.round(n.getX(i))}${Math.round(n.getY(i))}${Math.round(n.getZ(i))}`; if (key !== was) { was = key; u0 = this.random(); v0 = this.random() } uv.setXY(i, uv.getX(i) * w / span + u0, uv.getY(i) * h / span + v0) }
    return shape
  }
  box(skin: Surface, [w, h, d]: V, at: V, turn?: V, tint?: number | V) { return this.shape(skin, this.cut(new BoxGeometry(w, h, d), skin, (nx, ny) => Math.abs(nx) > 0.5 ? [d, h] : Math.abs(ny) > 0.5 ? [w, d] : [w, h]), at, turn, tint) }
  rod(skin: Surface, [top, bottom, tall]: V, at: V, turn?: V, sides = 10, tint?: number | V) { const shape = new CylinderGeometry(top, bottom, tall, sides, 1, this.frugal && bottom < 0.09), uv = shape.getAttribute('uv'), span = this.wide(skin), u0 = this.random(), v0 = this.random(); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(0.12, bottom * 6.28 / span) + u0, uv.getY(i) * tall / span + v0); return this.shape(skin, shape, at, turn, tint) }
  /** A length of something between two places */
  between(skin: Surface, a: V, b: V, r: number, sides = 8, r2 = r, tint?: number | V) { const from = new Vector3(...a), to = new Vector3(...b), way = to.clone().sub(from), e = new Euler().setFromQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize())); return this.rod(skin, [r2, r, way.length()], from.add(to).multiplyScalar(0.5).toArray() as unknown as V, [e.x, e.y, e.z], sides, tint) }
  ball(skin: Surface, r: number, at: V, detail = 12, tint?: number | V) { return this.shape(skin, new SphereGeometry(r, detail, Math.round(detail * 0.7)), at, undefined, tint) }
  ring(skin: Surface, r: number, thick: number, at: V, turn?: V, round = 40, tint?: number | V) { const shape = new TorusGeometry(r, thick, 6, round), uv = shape.getAttribute('uv'), span = this.wide(skin); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * r * 6.28 / span, uv.getY(i) * 0.15); return this.shape(skin, shape, at, turn, tint) }
  /** A length of cable, hose or thread */
  cord(skin: Surface, points: readonly V[], r: number, tint?: number | V, sides = 6) { return this.shape(skin, new TubeGeometry(new CatmullRomCurve3(points.map(p => new Vector3(...p))), this.frugal ? Math.max(3, Math.round(points.length * 1.7)) : points.length * 4, r, sides), [0, 0, 0], undefined, tint) }
  /** Flat bar, bent to follow a line. `up` is which way its width goes. */
  strap(skin: Surface, points: readonly V[], wide: number, thick: number, up: V = [0, 1, 0], tint?: number | V, steps = 16) {
    const curve = new CatmullRomCurve3(points.map(p => new Vector3(...p))), pos: number[] = [], uv: number[] = [], index: number[] = [], span = this.wide(skin), long = curve.getLength(), u0 = this.random(), v0 = this.random(), across = new Vector3(...up), way = new Vector3(), out = new Vector3(), w = new Vector3(), p = new Vector3()
    // Four sides, each with corners of its own so its edges stay sharp
    for (let side = 0; side < 4; side++) for (let i = 0; i <= steps; i++) {
      curve.getPointAt(i / steps, p); curve.getTangentAt(i / steps, way); out.crossVectors(way, across).normalize(); w.crossVectors(out, way).normalize()
      const [a, b] = [[1, 1], [-1, 1], [-1, -1], [1, -1]][side], [c, d] = [[-1, 1], [-1, -1], [1, -1], [1, 1]][side], n = pos.length / 3
      for (const [e, f, k] of [[a, b, 0], [c, d, 1]]) { const q = p.clone().addScaledVector(w, e * wide / 2).addScaledVector(out, f * thick / 2); pos.push(q.x, q.y, q.z); uv.push(i / steps * long / span + u0, k * (side % 2 ? thick : wide) / span + v0 + side * 0.17) }
      if (i < steps) index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3)
    }
    const shape = new BufferGeometry(); shape.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); shape.setAttribute('uv', new BufferAttribute(Float32Array.from(uv), 2)); shape.setIndex(index); shape.computeVertexNormals()
    return this.shape(skin, shape, [0, 0, 0], undefined, tint)
  }
  build(): { skin: Surface; shape: BufferGeometry }[] { return [...this.parts].map(([skin, all]) => { const loose = all.some(p => !p.index), shape = mergeGeometries(loose ? all.map(p => p.index ? p.toNonIndexed() : p) : all); all.forEach(p => p.dispose()); return { skin, shape } }) }
}
/** Lets go of everything under here that was made for it. Pictures stay. */
export const scrap = (root: Object3D) => root.traverse(o => { if (o instanceof Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) m.dispose() } })
