import { DataTexture, NearestFilter, NearestMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from 'three'
import { dice } from './cargoTextures'

/** Letters five dots wide and seven tall, a column at a time, from space to Z. The same ones every machine in the place used. */
const DOTS = '0000000000 00005F0000 0007000700 147F147F14 242A7F2A12 2313086462 3649562050 0008070300 001C224100 0041221C00 2A1C7F1C2A 08083E0808 0080703000 0808080808 0000606000 2010080402 3E5149453E 00427F4000 7249494946 2141494D33 1814127F10 2745454539 3C4A494931 4121110907 3649494936 464949291E 0000140000 0040340000 0008142241 1414141414 0041221408 0201590906 3E415D594E 7C1211127C 7F49494936 3E41414122 7F4141413E 7F49494941 7F09090901 3E41415173 7F0808087F 00417F4100 2040413F01 7F08142241 7F40404040 7F021C027F 7F0408107F 3E4141413E 7F09090906 3E4151215E 7F09192946 2649494932 03017F0103 3F4040403F 1F2040201F 3F4038403F 6314081463 0304780403 6159494D43'.split(' ').map(s => Array.from({ length: 5 }, (_, i) => parseInt(s.slice(i * 2, i * 2 + 2), 16)))
export type Ink = string | null
const inks = new Map<string, readonly [number, number, number]>()
const mix = (hex: string) => { let c = inks.get(hex); if (!c) inks.set(hex, c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)) as unknown as readonly [number, number, number]); return c }

/** A small picture, one dot at a time. Nothing in here needs a browser, so it can be looked at in a test. */
export class Pix {
  readonly data: Uint8Array
  private ox = 0
  private oy = 0
  private cw: number
  private ch: number
  constructor(readonly w: number, readonly h: number, fill?: string) { this.data = new Uint8Array(w * h * 4); this.cw = w; this.ch = h; if (fill) this.rect(0, 0, w, h, fill) }
  /** Everything after this is measured from here, and nothing spills out of it */
  cell(x: number, y: number, w: number, h: number) { this.ox = x; this.oy = y; this.cw = w; this.ch = h; return this }
  dot(x: number, y: number, ink: Ink, a = 1) {
    x = Math.floor(x); y = Math.floor(y); if (x < 0 || y < 0 || x >= this.cw || y >= this.ch) return this
    const i = ((y + this.oy) * this.w + x + this.ox) * 4, d = this.data
    if (ink === null) { d[i + 3] = 0; return this }
    const c = mix(ink); if (a >= 1) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255 } else for (let k = 0; k < 3; k++) d[i + k] += (c[k] - d[i + k]) * a
    return this
  }
  rect(x: number, y: number, w: number, h: number, ink: Ink, a = 1) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.dot(x + i, y + j, ink, a); return this }
  frame(x: number, y: number, w: number, h: number, ink: Ink, t = 1) { return this.rect(x, y, w, t, ink).rect(x, y + h - t, w, t, ink).rect(x, y, t, h, ink).rect(x + w - t, y, t, h, ink) }
  line(x0: number, y0: number, x1: number, y1: number, ink: Ink, t = 1) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) this.rect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), t, t, ink); return this }
  disc(x: number, y: number, r: number, ink: Ink) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.6) this.dot(x + i, y + j, ink); return this }
  ring(x: number, y: number, r: number, ink: Ink) { for (let k = 0; k < r * 8; k++) { const a = k / (r * 8) * Math.PI * 2; this.dot(Math.round(x + Math.cos(a) * r), Math.round(y + Math.sin(a) * r), ink) } return this }
  /** Drawn in letters: each one is a colour in `inks`, and anything else is left alone */
  sprite(x: number, y: number, rows: string, of: Record<string, string>, scale = 1, flip = false) { rows.trim().split(/\s+/).forEach((row, j) => [...row].forEach((c, i) => { if (of[c]) this.rect(x + (flip ? row.length - 1 - i : i) * scale, y + j * scale, scale, scale, of[c]) })); return this }
  /** From the left, or round the middle if it is told to */
  text(x: number, y: number, say: string, ink: Ink, scale = 1, middle = false) { if (middle) x = Math.round(x - (say.length * 6 - 1) * scale / 2); [...say.toUpperCase()].forEach((c, n) => (DOTS[c.charCodeAt(0) - 32] ?? DOTS[0]).forEach((col, i) => { for (let j = 0; j < 8; j++) if (col >> j & 1) this.rect(x + (n * 6 + i) * scale, y + j * scale, scale, scale, ink) })); return this }
  /** Every other dot, for a colour there was not room for */
  weave(x: number, y: number, w: number, h: number, ink: Ink, step = 2) { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j) % step === 0) this.dot(x + i, y + j, ink); return this }
  /** Years of it. Lighter and darker, in dots. */
  wear(seed: number, much: number, dark = '#0b0810', light = '#8c8198') { const r = dice(seed); for (let n = 0; n < this.cw * this.ch * much; n++) this.dot(r() * this.cw, r() * this.ch, r() < 0.72 ? dark : light, 0.12 + r() * 0.3); return this }
  texture(repeat = false) {
    // Pictures here are drawn from the top. The graphics card starts at the bottom.
    const up = new Uint8Array(this.data.length), row = this.w * 4; for (let j = 0; j < this.h; j++) up.set(this.data.subarray(j * row, (j + 1) * row), (this.h - 1 - j) * row)
    const t = new DataTexture(up, this.w, this.h); t.colorSpace = SRGBColorSpace; t.magFilter = NearestFilter; t.minFilter = NearestMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; if (repeat) t.wrapS = t.wrapT = RepeatWrapping; t.needsUpdate = true
    return t
  }
}
