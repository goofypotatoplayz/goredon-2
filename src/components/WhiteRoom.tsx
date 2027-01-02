import { useEffect, useMemo, useRef, useState } from 'react'
import { Color, MeshBasicMaterial, Vector3, type BufferAttribute, type BufferGeometry, type Group } from 'three'
import { Cutter } from '@/lib/arcadeKit'
import { smoke } from '@/lib/burstsOf'
import { playClampSound, playSplashSound, playSquashSound } from '@/lib/gameSounds'
import { OUTFITS } from '@/lib/cosmetics'
import { newId } from '@/lib/loose'
import { put } from '@/lib/looseWork'
import { vrMultiplayer } from '@/lib/multiplayer'
import { SANDBOX } from '@/lib/sandbox'
import { DROP, WHITE, type WhiteLever } from '@/lib/whiteRoom'
import { FONTS, Text } from './GameText'
import { Lever } from './Lever'
import { nothing } from './MallParts'

type V = readonly [number, number, number]
const { x: X, z: Z, hx, hz, tall, thick: T, door: [D0, D1], head } = WHITE, SKINS = ['#c98a6a', '#8fa7c4', '#b9c27a', '#c46f6a', '#7fb3a2', '#a98fc0', '#d2b06a'], up = new Vector3(0, 1, 0), v = new Vector3()
/** Nothing at all, six ways. The corners are a very little darker, or nobody would be able to tell that they were in a room. */
function blank(): BufferGeometry {
  const p = new Cutter<'flat'>(), every = 0.42, sheet = (a: V, u: V, w: V) => p.sheet('flat', a, u, w, '#ffffff', undefined, every)
  p.stand(X, 0, Z); sheet([-hx, 0.007, hz], [hx * 2, 0, 0], [0, 0, -hz * 2]); sheet([-hx, tall, -hz], [hx * 2, 0, 0], [0, 0, hz * 2]); sheet([-hx, 0, -hz], [hx * 2, 0, 0], [0, tall, 0]); sheet([-hx, 0, hz], [0, 0, -hz * 2], [0, tall, 0]); sheet([hx, 0, -hz], [0, 0, hz * 2], [0, tall, 0])
  sheet([D0, 0, hz], [-hx - D0, 0, 0], [0, tall, 0]); sheet([hx, 0, hz], [D1 - hx, 0, 0], [0, tall, 0]); sheet([D1, head, hz], [D0 - D1, 0, 0], [0, tall - head, 0])
  // As thick as it is, where somebody cut the way in
  sheet([D0, 0, hz], [0, 0, T], [0, head, 0]); sheet([D1, 0, hz + T], [0, 0, -T], [0, head, 0]); sheet([D0, head, hz], [D1 - D0, 0, 0], [0, 0, T]); sheet([D0, 0.007, hz + T], [D1 - D0, 0, 0], [0, 0, -T])
  const shape = p.build()[0].shape, at = shape.getAttribute('position'), n = shape.getAttribute('normal'), c = shape.getAttribute('color') as BufferAttribute, tint = new Color()
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i) - X, y = at.getY(i), z = at.getZ(i) - Z, near = (far: number, by = 0.5) => Math.exp(-Math.max(0, far) / by); let k = 0.94
    if (!Math.abs(n.getX(i))) k -= 0.1 * near(hx - Math.abs(x)); if (Math.abs(n.getY(i)) < 0.5) k -= 0.13 * near(y, 0.6) + 0.07 * near(tall - y, 0.4); if (Math.abs(n.getZ(i)) < 0.5) k -= 0.1 * near(hz - Math.abs(z))
    if (n.getY(i) < -0.5) k += 0.05 * Math.max(0, 1 - Math.hypot(x / 2.6, z / 1.9)); if (n.getY(i) > 0.5) k -= 0.03
    tint.setRGB(k, k * 1.002, k * 0.992); c.setXYZ(i, tint.r, tint.g, tint.b)
  }
  return shape
}

/** Somebody, whoever they were, out of the hatch in the ceiling. They are dressed, usually. */
function fetch(walks: boolean) {
  const me = vrMultiplayer.localId, a = Math.random() * 6.28, at: [number, number, number] = [SANDBOX.x + DROP[0] + (Math.random() - 0.5) * 1.6, walks ? 1.1 : DROP[1], SANDBOX.z + DROP[2] + (Math.random() - 0.5) * 1.4], colour = SKINS[Math.floor(Math.random() * SKINS.length)], outfit = OUTFITS[Math.floor(Math.random() * OUTFITS.length)]
  put({ id: newId(me), kind: walks ? 'gordon' : 'body', at, turn: [0, Math.sin(a / 2), 0, Math.cos(a / 2)], going: [0, 0, 0], spin: walks ? [0, 0, 0] : [Math.random() - 0.5, Math.random() * 2 - 1, Math.random() - 0.5], colour, ...(walks ? { walks: 'about' as const } : outfit !== 'none' && { outfit }) }); playClampSound(0.6); if (!walks) playSquashSound(0.3)
}
const NAMES: Record<WhiteLever, string> = { body: 'SOMEBODY', walker: 'ONE THAT WALKS', hose: 'HOSE IT DOWN' }
/** lib/whiteRoom.ts is where it is. There is nothing in it. That is what it is for. */
export function WhiteRoom({ controllers, onHose }: { controllers: Group[]; onHose: () => void }) {
  const made = useMemo(() => ({ shape: blank(), paint: new MeshBasicMaterial({ vertexColors: true, toneMapped: false, fog: false }) }), []), [down, setDown] = useState<WhiteLever | null>(null), last = useRef(0)
  useEffect(() => () => { made.shape.dispose(); made.paint.dispose() }, [made])
  const pulled = (which: WhiteLever) => () => { const now = performance.now(); if (now - last.current < 500) return; last.current = now; setDown(which); setTimeout(() => setDown(null), 450); if (which === 'hose') onHose(); else fetch(which === 'walker') }
  return <group name="white-room">
    <mesh name="white" geometry={made.shape} material={made.paint} raycast={nothing} />
    {(Object.keys(WHITE.levers) as WhiteLever[]).map(which => <group key={which} position={[X + hx - 0.38, 0.8, Z + WHITE.levers[which] - 0.4]} rotation={[0, -Math.PI / 2, 0]}>
      <mesh position={[0, -0.07, -0.12]} raycast={nothing}><boxGeometry args={[0.3, 0.06, 0.52]} /><meshBasicMaterial color="#c9cbc6" toneMapped={false} /></mesh><Lever springs on={down === which} controllers={controllers} colour={which === 'hose' ? '#5d8090' : '#9a4436'} onPull={pulled(which)} />
      <Text font={FONTS.stencil} position={[0, -0.071, 0.142]} fontSize={0.05} color="#6c6e69" anchorX="center" anchorY="middle" raycast={nothing}>{NAMES[which]}</Text>
    </group>)}
    <Text font={FONTS.stencil} position={[X + D0 - 1.45, 1.9, Z + hz + T + 0.075]} fontSize={0.3} color="#5b5d50" anchorX="center" anchorY="middle" raycast={nothing}>WHITE ROOM</Text>
    <Text font={FONTS.stencil} position={[X + D0 - 1.45, 1.62, Z + hz + T + 0.075]} fontSize={0.105} color="#7c4a38" anchorX="center" anchorY="middle" raycast={nothing}>PLEASE LEAVE IT HOW YOU FOUND IT</Text>
  </group>
}
/** All at once, from somewhere up in the ceiling, for about a second */
export function rinse() { playSplashSound(0.9); for (let i = 0; i < 46; i++) smoke(v.set(SANDBOX.x + X + (Math.random() - 0.5) * hx * 1.9, 0.3 + Math.random() * 2.6, SANDBOX.z + Z + (Math.random() - 0.5) * hz * 1.9).clone(), up.clone().multiplyScalar(-1.6), { size: 0.16, grows: 0.6, life: 1.1, colour: [0.8, 0.83, 0.85], alpha: 0.2, wide: 0.3 }) }
