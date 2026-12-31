import { from, playThunderSound } from './gameSounds'
import { DECK, LEAN, LINER, LINER_BEAM, outdoors, wide } from './liner'
import { breath } from './mallLook'

/** The weather. Each player has their own: nobody has ever compared notes about which cloud it was. */
export interface Strike { /** Which way it came down, in radians round from the bow */ way: number; /** Metres off */ far: number; /** Seconds since */ age: number; seed: number; /** When each flash of it comes, and how bright. Never closer together than a third of a second. */ beats: readonly (readonly [at: number, bright: number])[]; heard: boolean }
export const storm = { strike: null as Strike | null, wait: 5, count: 0, /** Somebody who has asked their machine for less movement gets a sky that glows instead of one that flashes */ gentle: false }
/** The side the light was worked out from. Most of them are over there. */
const WINDWARD = Math.atan2(-0.62, 0.28)
export function strikeNow(random: () => number = Math.random): Strike {
  const twice = random() < 0.4, near = random()
  return storm.strike = { way: WINDWARD + (random() - 0.5) * 1.9, far: 84 + near * 46, age: 0, seed: Math.floor(random() * 1e6), beats: twice ? [[0, 0.7 + random() * 0.3], [0.36 + random() * 0.22, 0.4 + random() * 0.3]] : [[0, 0.65 + random() * 0.35]], heard: false }
}
/** How bright the sky is, so long after it was hit */
export function brightness({ beats, age }: Pick<Strike, 'beats' | 'age'>, gentle = false): number {
  if (gentle) return age < 0 ? 0 : 0.35 * Math.sin(Math.min(1, age / 1.6) * Math.PI)
  let lit = 0
  for (const [at, bright] of beats) if (age >= at) { const t = age - at; lit = Math.max(lit, bright * (t < 0.05 ? t / 0.05 : Math.exp(-(t - 0.05) * 5.2))) }
  return lit < 0.004 ? 0 : lit
}
/** Sound takes its time. Not as long as it really would, or nobody would know the two had anything to do with each other. */
export const thunderAfter = (far: number) => 0.7 + (far - 84) * 0.045
export function weather(dt: number, ear: { x: number; y: number; z: number }, muted: boolean) {
  let s = storm.strike
  if (s) {
    s.age += dt
    if (!s.heard && s.age > thunderAfter(s.far)) { s.heard = true; if (!muted) { const inside = !outdoors(ear.x, ear.y - 0.4, ear.z); from({ x: ear.x + Math.sin(s.way) * 20, y: ear.y + 14, z: ear.z + Math.cos(s.way) * 20, muffled: inside }, () => playThunderSound((inside ? 0.75 : 1) * (1.1 - (s!.far - 84) * 0.009))) } }
    if (s.age > 4) s = storm.strike = null
  } else if ((storm.wait -= dt) <= 0) { storm.wait = 2.5 + Math.random() ** 1.6 * 11; storm.count++; strikeNow() }
  breath.flash.value = s ? brightness(s, storm.gentle) : 0
}
export function calm() { storm.strike = null; storm.wait = 4; breath.flash.value = 0 }

/** The way the bolt found down: main line first, then whatever came off it and gave up. x across, y up, both 0 to 1ish; width at each. */
export function boltPath(random: () => number): { a: [number, number]; b: [number, number]; wide: number; /** How far down the whole thing it is, for how bright */ dim: number }[] {
  const out: ReturnType<typeof boltPath> = []
  const run = (x: number, y: number, end: number, lean: number, wideness: number, dim: number, deep: number) => {
    while (y > end) {
      // Long lazy steps and short vicious ones, never the same twice
      const long = 0.012 + random() ** 2 * 0.06, bend = (random() - 0.5) * (random() < 0.25 ? 0.13 : 0.05) + lean * long, nx = x + bend, ny = Math.max(end, y - long)
      out.push({ a: [x, y], b: [nx, ny], wide: wideness, dim }); x = nx; y = ny
      if (deep < 2 && random() < (deep ? 0.08 : 0.17) && out.length < 210) run(x, y, Math.max(end, y - 0.08 - random() * (deep ? 0.12 : 0.34)), (random() - 0.5) * 2.6, wideness * 0.45, dim * (0.3 + random() * 0.3), deep + 1)
      if (deep) { wideness *= 0.95; dim *= 0.95 }
    }
  }
  run(0, 1, 0, (random() - 0.5) * 0.5, 1, 1, 0)
  return out.slice(0, 260)
}

// ---- What the sky and the sea are both drawn with ----------------------------------------------
const v3 = (x: number, y: number, z: number) => `vec3( ${x.toFixed(4)}, ${y.toFixed(4)}, ${z.toFixed(4)} )`
const up = Math.hypot(LEAN.x, 1, LEAN.z)
/** The sky leans. The ship does not know that it is her. */
export const UP = v3(-LEAN.x / up, 1 / up, -LEAN.z / up)
export const STORM_SKY = /* glsl */`
uniform vec2 uStrike;
vec3 stormSky( vec3 d, float detail ) {
  float h = dot( d, ${UP} ), a = max( h, 0.0 ); vec2 p = d.xz / ( a + 0.2 ), drift = vec2( uTime * 0.0021, uTime * 0.0062 );
  float big = texture2D( uCloud, p * 0.062 + drift ).r, mid = texture2D( uCloud, p * 0.17 + drift * 1.7 + big * 0.11 ).r, small = texture2D( uCloud, p * 0.46 + drift * 2.9 + mid * 0.07 ).r;
  float fine = detail > 0.5 ? texture2D( uCloud, p * 1.3 + drift * 4.0 + small * 0.05 ).r : 0.5;
  float belly = big * 0.5 + mid * 0.3 + small * 0.15 + fine * 0.05, edge = smoothstep( 0.02, 0.2, abs( mid - big ) ) * ( 0.5 + small * 0.7 );
  vec3 sky = mix( vec3( 0.0045, 0.0062, 0.0082 ), vec3( 0.034, 0.041, 0.049 ), smoothstep( 0.28, 0.86, belly ) ) + vec3( 0.013, 0.017, 0.019 ) * exp( - a * 7.0 );
  // Somewhere above all that there is a moon, and one tear in it
  float m = dot( d, ${v3(-LINER_BEAM.x, -LINER_BEAM.y, -LINER_BEAM.z)} ), torn = smoothstep( 0.66, 0.3, mid * 0.6 + small * 0.4 );
  sky += vec3( 0.36, 0.42, 0.5 ) * torn * ( 0.16 * smoothstep( 0.93, 1.0, m ) + 1.5 * smoothstep( 0.9988, 0.9993, m ) ) + vec3( 0.03, 0.036, 0.044 ) * smoothstep( 0.8, 1.0, m ) * belly;
  float round = dot( normalize( d.xz + 1e-4 ), uStrike ), here = exp( ( round - 1.0 ) * 3.6 ) * smoothstep( 1.0, 0.1, a );
  // Below the edge of the sea there is only spray
  float spray = smoothstep( 0.05, -0.015, h ); sky = mix( sky, vec3( 0.021, 0.027, 0.032 ), spray ); belly = mix( belly, 0.55, spray ); edge = mix( edge, 0.25, spray );
  return sky + vec3( 0.6, 0.69, 0.84 ) * uFlash * ( 0.09 * belly + here * ( 0.12 + 0.95 * edge * belly + 0.5 * pow( belly, 3.0 ) ) );
}`
/** The same arithmetic as wide() in liner.ts: how far out the side of her is */
export const HULL = /* glsl */`float hullAt( float z ) { float t = clamp( ( - z - 43.5 ) / 22.5, 0.0, 1.0 ), s = clamp( ( z - 44.0 ) / 15.0, 0.0, 1.0 ); return ${LINER.beam.toFixed(1)} * ( 1.0 - pow( t, 1.7 ) ) * sqrt( max( 0.0, 1.0 - pow( s, 2.4 ) ) ); }`
/** Longest first: which way, how long, how high, how fast */
export const SWELLS = [[0.31, 0.95, 46, 1.15, 5.2], [-0.28, 0.96, 27, 0.62, 4.1], [0.74, 0.67, 15.5, 0.32, 3.4], [-0.66, 0.75, 9.2, 0.17, 2.7]] as const
export const seaHeight = (x: number, z: number, t: number) => SWELLS.reduce((h, [dx, dz, long, high, fast]) => h + high * Math.sin((x * dx + z * dz) * Math.PI * 2 / long - t * Math.PI * 2 / long * fast * 1.6), 0)
export const onHull = (z: number) => wide(z)
/** Where the rain cannot get: under every roof there is. Ship's own x and z. */
export const COVER = /* glsl */`bool dry( vec3 p ) {
  p.z -= ${LINER.z.toFixed(1)}; bool amid = p.z > -43.2 && p.z < 43.2 && abs( p.x ) < 9.7, well = length( vec2( p.x, p.z - 1.5 ) ) < 4.9;
  if ( amid && p.y < ${DECK.boat.toFixed(1)} && ! ( well && p.y > 8.8 ) ) return true;
  if ( abs( p.x ) < 6.0 && p.z > -43.6 && p.z < -37.0 && p.y < 24.7 ) return true;
  return abs( p.x ) < 3.2 && p.z > -37.6 && p.z < -28.9 && p.y < 24.9;
}`
