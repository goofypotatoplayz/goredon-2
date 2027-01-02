import { useEffect, useMemo } from 'react'
import { BufferAttribute, type BufferGeometry, IcosahedronGeometry, MeshStandardMaterial } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { dice } from '@/lib/cargoTextures'
import { DUSTY } from '@/lib/cloudDust'

const stuff = new MeshStandardMaterial({ color: '#f6f2ea', roughness: 1, metalness: 0, transparent: true, opacity: 0.72, depthWrite: false, emissive: '#f6f2ea', emissiveIntensity: 0.12 }), nothing = () => {}
/** Bits of cloud, stuck to an arm: a cylinder that is `long` from end to end up its y, and so big round. More of them the more there is (lib/cloudDust.ts). */
export function CloudFluff({ step, top, bottom, long = 1, seed, stretch = 1 }: { step: number; top: number; bottom: number; long?: number; seed: number; /** How many metres one of its units along really is, so that none of them come out as sausages */ stretch?: number }) {
  const shape = useMemo(() => {
    const r = dice(seed * 17 + 5), many = Math.round(step / DUSTY * 34), all: BufferGeometry[] = []
    for (let i = 0; i < many; i++) { const k = r(), a = r() * 6.283, size = (0.011 + r() * 0.021) * (0.7 + step / DUSTY * 0.5), out = top + (bottom - top) * k + size * 0.15, g = new IcosahedronGeometry(size, 1); g.scale(1, 1 / stretch, 1); g.translate(Math.sin(a) * out, (0.5 - k) * long * 0.94, Math.cos(a) * out); g.deleteAttribute('uv'); all.push(g) }
    const one = all.length ? mergeGeometries(all) : null; all.forEach(g => g.dispose()); one?.setAttribute('color', new BufferAttribute(new Float32Array(one.getAttribute('position').count * 3).fill(1), 3)); return one
  }, [step, top, bottom, long, seed, stretch])
  useEffect(() => () => shape?.dispose(), [shape])
  return shape && <mesh geometry={shape} material={stuff} raycast={nothing} dispose={null} />
}
