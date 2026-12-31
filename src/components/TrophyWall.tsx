import { useEffect, useSyncExternalStore } from 'react'
import { Vector3 } from 'three'
import { SPOILS } from '@/lib/limbs'
import { gone, say } from '@/lib/limbWork'
import type { Thing } from '@/lib/loose'
import { vrMultiplayer } from '@/lib/multiplayer'
import type { Play, Trophy } from '@/lib/playNews'
import { BOARD, canHang, HOOKS, trophies } from '@/lib/trophies'
import { FONTS, Text } from './GameText'
import { LimbModel } from './LimbModels'

const nothing = () => {}, OUT = new Vector3(0, 0, -1)
/** Up it goes, with a name under it, and that is where it stays */
export function hangUp(t: Thing, hook: number) {
  if (!canHang(t.kind)) return; const by = (vrMultiplayer.players.get(vrMultiplayer.localId)?.username ?? '').slice(0, 40), trophy: Trophy = { hook, limb: t.kind, by }
  if (!trophies.hang(trophy)) return
  gone(t.id); vrMultiplayer.play({ kind: 'trophies', hung: [trophy] }); say('hung', HOOKS[hook], OUT)
}
/** Everything that is up there, for somebody who was not here when it went up */
export function sendTrophies(to: string) { const hung = trophies.hung.filter(t => !!t); if (hung.length) vrMultiplayer.play({ kind: 'trophies', hung }, to) }

const WOODS = ['#5a3b22', '#6a4629', '#533519', '#624024', '#5d3d20', '#6d4a2c'] as const
/** Six planks, six hooks, and whatever everybody has managed to bring back in one piece */
export function TrophyWall() {
  useSyncExternalStore(trophies.subscribe, () => trophies.revision, () => 0)
  useEffect(() => { const hear = (_: string, play: Play) => { if (play.kind === 'trophies') play.hung.forEach(t => trophies.hang(t)) }; vrMultiplayer.onPlay.add(hear); return () => { vrMultiplayer.onPlay.delete(hear) } }, [])
  const plank = BOARD.tall / WOODS.length
  return <group name="trophy-wall" position={[BOARD.x, BOARD.y, BOARD.z]} rotation={[0, Math.PI, 0]}>
    {WOODS.map((tint, i) => <mesh key={tint} position={[i % 2 ? 0.012 : -0.01, BOARD.tall / 2 - plank * (i + 0.5), 0.02 + i % 3 * 0.003]} receiveShadow raycast={nothing}><boxGeometry args={[BOARD.wide - i % 3 * 0.03, plank - 0.012, 0.035]} /><meshStandardMaterial color={tint} roughness={0.86} /></mesh>)}
    {[-1, 1].map(s => <mesh key={s} position={[s * (BOARD.wide / 2 - 0.12), 0, 0.045]} raycast={nothing}><boxGeometry args={[0.07, BOARD.tall + 0.06, 0.025]} /><meshStandardMaterial color="#3a2616" roughness={0.8} /></mesh>)}
    <Text raycast={nothing} font={FONTS.stencil} position={[0.1, BOARD.tall / 2 + 0.12, 0.03]} fontSize={0.14} color="#dcb84a" anchorX="center" anchorY="middle">THINGS WE KEPT</Text>
    {HOOKS.map((h, i) => {
      const t = trophies.hung[i], x = BOARD.x - h.x, y = h.y - BOARD.y
      return <group key={i} position={[x, y, 0.05]} name={`hook-${i}`}>
        {/* A shield of better wood, and an iron peg with a lip on it */}
        <mesh position={[0, 0.02, 0.005]} castShadow receiveShadow raycast={nothing}><boxGeometry args={[0.76, 0.42, 0.03]} /><meshStandardMaterial color="#7a5330" roughness={0.6} /></mesh>
        <mesh position={[0, 0.02, 0.012]} raycast={nothing}><boxGeometry args={[0.7, 0.36, 0.03]} /><meshStandardMaterial color="#8c6239" roughness={0.55} /></mesh>
        {[-0.17, 0.17].map(px => <group key={px} position={[px, -0.045, 0.03]}>
          <mesh position={[0, 0, 0.05]} rotation={[Math.PI / 2, 0, 0]} raycast={nothing}><cylinderGeometry args={[0.013, 0.016, 0.11, 8]} /><meshStandardMaterial color="#2c2d2f" roughness={0.5} metalness={0.7} /></mesh>
          <mesh position={[0, 0.03, 0.105]} raycast={nothing}><cylinderGeometry args={[0.011, 0.013, 0.07, 8]} /><meshStandardMaterial color="#2c2d2f" roughness={0.5} metalness={0.7} /></mesh>
        </group>)}
        {t && <group position={[-0.02, 0.035, 0.1]} rotation={[0, Math.PI / 2, 0]} scale={0.95}><LimbModel kind={t.limb} colour={SPOILS[t.limb].colour} /></group>}
        <group position={[0, -0.235, 0.022]}>
          <mesh raycast={nothing}><boxGeometry args={[0.52, 0.1, 0.012]} /><meshStandardMaterial color={t ? '#a8863e' : '#4b4536'} roughness={0.38} metalness={0.75} /></mesh>
          {[-0.24, 0.24].map(px => <mesh key={px} position={[px, 0, 0.008]} raycast={nothing}><sphereGeometry args={[0.007, 8, 6]} /><meshStandardMaterial color="#2c2618" metalness={0.6} roughness={0.5} /></mesh>)}
          {t && <><Text raycast={nothing} font={FONTS.stencil} position={[0, 0.018, 0.0075]} fontSize={0.042} maxWidth={0.46} color="#1c160a" anchorX="center" anchorY="middle">{SPOILS[t.limb].plaque}</Text>
            <Text raycast={nothing} position={[0, -0.024, 0.0075]} fontSize={0.026} color="#2c230f" anchorX="center" anchorY="middle">{t.by ? `brought back by ${t.by.length > 24 ? `${t.by.slice(0, 23)}…` : t.by}` : 'nobody has owned up to it'}</Text></>}
        </group>
      </group>
    })}
  </group>
}
