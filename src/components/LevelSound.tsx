import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { Vector3 } from 'three'
import { cargoRun } from '@/lib/cargoRun'
import { isWaiting } from '@/lib/mall'
import { mallRun } from '@/lib/mallRun'
import { inLiner } from '@/lib/liner'
import { inArcade } from '@/lib/arcade'
import { inPark } from '@/lib/park'
import { inSilo } from '@/lib/silo'
import { inWarzone } from '@/lib/warzone'
import { inLaboratory } from '@/lib/laboratory'
import { inStreet } from '@/lib/stripmall'
import { inWest } from '@/lib/wildwest'
import { inManor } from '@/lib/manor'
import { setOutdoors } from '@/lib/gameMusic'
import { placeEars, setEcho } from '@/lib/gameSounds'
import { FEEL } from '@/lib/tuning'
import { Soundscape, type Level } from '@/lib/soundscape'

/** What the level sounds like, heard from wherever the player's head really is. */
export function LevelSound({ level: map, active, muted }: { level: Level; active: boolean; muted: boolean }) {
  // BTM is seven places on one map, and they sound nothing like each other
  const [part, setPart] = useState<Level>('shop'), level = map === 'mall' ? part : map
  const scape = useRef<Soundscape | null>(null)
  const s = useMemo(() => ({ head: new Vector3(), ahead: new Vector3(), up: new Vector3() }), [])
  // The groaning belongs to the mall and the silo. None of it carries as far as the beach.
  useEffect(() => { setOutdoors(level === 'shop'); return () => setOutdoors(false) }, [level])
  useEffect(() => {
    if (!active) return
    // Dinner has a recording, and a room for people to be sick in. That is all it has.
    if (level === 'lastcall') { setEcho(0.6 * FEEL.sound.echo); return }
    const mine = scape.current = new Soundscape(level)
    return () => { mine.stop(); scape.current = null }
  }, [level, active])
  useFrame(({ camera, clock }, delta) => {
    if (!active) return
    camera.getWorldPosition(s.head); camera.getWorldDirection(s.ahead)
    if (map === 'mall') { const here = isWaiting(s.head.z) ? 'shop' : inSilo(s.head.z) ? 'silo' : inLiner(s.head.z) ? 'liner' : inPark(s.head.z) ? 'park' : inArcade(s.head.z) ? 'arcade' : inWarzone(s.head.z) ? 'warzone' : inLaboratory(s.head.z) ? 'laboratory' : inStreet(s.head.z) ? 'stripmall' : inWest(s.head.z) ? 'wildwest' : inManor(s.head.z) ? 'manor' : 'mall'; if (here !== part) setPart(here) }
    s.up.setFromMatrixColumn(camera.matrixWorld, 1).normalize()
    placeEars(s.head.x, s.head.y, s.head.z, s.ahead, s.up)
    scape.current?.update(Math.min(delta, 0.1), s.head, clock.elapsedTime, { muted, quiet: level === 'cargo' && (!!cargoRun.hold || cargoRun.dying) || (map === 'mall' || map === 'sandbox') && mallRun.burstUntil > performance.now() })
  })
  return null
}
