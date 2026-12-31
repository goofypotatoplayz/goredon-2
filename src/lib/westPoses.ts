import { DataTexture, FloatType, NearestFilter, Quaternion, RedFormat, RGBAFormat, type Material } from 'three'
import { MOVERS, town } from './westKit'
import { GONE, STUMP } from './westRuin'
import { ruin } from './wildwest'

/**
 * WHERE EVERYTHING IS, for the graphics card. All of Small Mercy is drawn in about thirty goes, and every corner of it knows
 * which part it belongs to. One little picture says how each part is (up, a stump, gone, or somewhere else), and a smaller
 * one says where the ones that are somewhere else have got to. Nothing is ever cut up or built again while anybody is playing.
 */
export const ACROSS = 64, DOWN = Math.ceil(town.parts.length / ACROSS), SLOTS = 160, FIRST = 8
const how = new Float32Array(ACROSS * DOWN), where = new Float32Array(SLOTS * 4 * 4)
const small = <T extends DataTexture>(t: T) => { t.minFilter = t.magFilter = NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t }
let made: { how: DataTexture; where: DataTexture } | null = null
export const pictures = () => made ??= { how: small(new DataTexture(how, ACROSS, DOWN, RedFormat, FloatType)), where: small(new DataTexture(where, 4, SLOTS, RGBAFormat, FloatType)) }
/** The first few places belong to whatever moves for a living */
const taken = new Uint8Array(SLOTS); MOVERS.forEach((_, i) => { taken[i] = 1 })
const own = new Map(MOVERS.map((m, i) => [m.part, i]))
/** Turned that far, about there, and then moved by that much. All measured from the middle of town. */
export function pose(slot: number, turn: Quaternion, x: number, y: number, z: number, dx = 0, dy = 0, dz = 0) { const i = slot * 16; where[i] = turn.x; where[i + 1] = turn.y; where[i + 2] = turn.z; where[i + 3] = turn.w; where[i + 4] = x; where[i + 5] = y; where[i + 6] = z; where[i + 8] = dx; where[i + 9] = dy; where[i + 10] = dz; if (made) made.where.needsUpdate = true }
/** Somewhere for a part to be while it is on its way down, or -1 if everything is on its way down already */
export function borrow(part: number): number { const mine = own.get(part); if (mine !== undefined) { how[part] = FIRST + mine; if (made) made.how.needsUpdate = true; return mine } const slot = taken.indexOf(0); if (slot < 0) return -1; taken[slot] = 1; how[part] = FIRST + slot; if (made) made.how.needsUpdate = true; return slot }
export function giveBack(part: number, slot: number) { if (!own.has(part)) taken[slot] = 0; show(part) }
/** Draws one the way the game has it now */
export function show(part: number) { const s = ruin.state[part]; how[part] = s === STUMP ? 1 : s === GONE ? 3 : own.has(part) ? FIRST + own.get(part)! : 0; if (made) made.how.needsUpdate = true }
export function showAll() { taken.fill(0); MOVERS.forEach((_, i) => { taken[i] = 1 }); for (let i = 0; i < town.parts.length; i++) show(i) }
const still = new Quaternion(); for (let i = 0; i < SLOTS; i++) pose(i, still, 0, 0, 0); showAll()

/** Teaches a material about all of that. Whatever it is drawing has to have an `aPart`: which part it is, or that, negative, for what is only there once the part is not. */
export function posed<M extends Material>(material: M, more?: M['onBeforeCompile']): M {
  material.onBeforeCompile = (shader, renderer) => {
    const { how, where } = pictures(); shader.uniforms.uHow = { value: how }; shader.uniforms.uWhere = { value: where }
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute float aPart; uniform highp sampler2D uHow, uWhere;').replace('#include <begin_vertex>', `#include <begin_vertex>
      { int part = int( abs( aPart ) + 0.5 ); if ( part > 0 ) { float is = texelFetch( uHow, ivec2( part % ${ACROSS}, part / ${ACROSS} ), 0 ).r; bool rest = aPart < 0.0;
        if ( rest ? is != 1.0 : ( is == 1.0 || is == 3.0 ) ) transformed = vec3( 0.0, -900.0, 0.0 );
        else if ( is >= ${FIRST}.0 && ! rest ) { int slot = int( is ) - ${FIRST}; vec4 q = texelFetch( uWhere, ivec2( 0, slot ), 0 ); vec3 about = texelFetch( uWhere, ivec2( 1, slot ), 0 ).xyz, by = texelFetch( uWhere, ivec2( 2, slot ), 0 ).xyz, p = transformed - about; transformed = p + 2.0 * cross( q.xyz, cross( q.xyz, p ) + q.w * p ) + about + by; } } }`)
    more?.call(material, shader, renderer)
  }
  return material
}
