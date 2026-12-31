import { useEffect, useMemo } from 'react'
import { BufferAttribute, FileLoader, Group, Mesh } from 'three'
import { cornerLight } from '@/lib/cornerLight'
import { scrap, surface } from '@/lib/mallLook'
import { statueParts } from '@/lib/peanut'

/**
 * MR. PEANUT, in fibreglass. He was the best thing about this mall. The two spotlights on him, the moon, his own shadow on
 * himself: all of it was worked out for every corner of him beforehand (scripts/bake-mall.ts). Stands on whatever he is given and faces +Z.
 */
export function Mascot() {
  const root = useMemo(() => {
    const group = new Group(), all = statueParts()
    for (const { skin, shape } of all) { const n = shape.getAttribute('position').count; shape.setAttribute('aLight', new BufferAttribute(new Uint8Array(n * 3).fill(60), 3, true)); const mesh = new Mesh(shape, surface(skin, 'traced', 'mall', { vertexColors: true })); mesh.raycast = () => {}; group.add(mesh) }
    group.name = 'mascot'
    return group
  }, [])
  useEffect(() => {
    let gone = false
    new FileLoader().setResponseType('arraybuffer').load('/textures/btm/statue-light.bin', data => {
      const shapes = root.children.map(m => (m as Mesh).geometry), light = cornerLight(new Uint8Array(data as ArrayBuffer), shapes.reduce((n, s) => n + s.getAttribute('position').count * 3, 0))
      if (gone || !light) return
      let from = 0
      for (const shape of shapes) { const lit = shape.getAttribute('aLight') as BufferAttribute; lit.array.set(light.subarray(from, from += lit.array.length)); lit.needsUpdate = true }
    }, undefined, () => {})
    return () => { gone = true }
  }, [root])
  useEffect(() => () => scrap(root), [root])
  return <primitive object={root} />
}
