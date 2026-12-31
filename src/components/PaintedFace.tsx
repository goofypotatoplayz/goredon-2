import { Suspense, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { SRGBColorSpace, Texture } from 'three'
import { withoutPatch } from '@/lib/bones'
import { faceCap } from '@/lib/faceCap'
import { frameFor, myFace, type FaceFrames } from '@/lib/facePaint'
import { vrMultiplayer } from '@/lib/multiplayer'
import { ClosedLids, LiveEyes, type Bulge, type Missing } from './LiveEyes'

const nothing = () => {}

/** A face somebody drew, with their own eyes looking out of it. The mouth is whichever of the three pictures fits how loud they are. */
export function PaintedFace({ frames, speaking, radius, followPlayer, missing, bulge, half = false }: { bulge?: Bulge; half?: boolean; frames: FaceFrames; speaking: number; radius: number; followPlayer?: boolean; missing?: Missing }) {
  const shape = useMemo(() => half ? withoutPatch(faceCap().clone(), 1) : faceCap(), [half]), [ready, setReady] = useState<Texture[]>([])
  useEffect(() => {
    let gone = false
    const made: Texture[] = []
    void Promise.all(frames.map(address => new Promise<Texture>((done, failed) => {
      const image = new Image()
      image.onload = () => { const texture = new Texture(image); texture.colorSpace = SRGBColorSpace; texture.anisotropy = 4; texture.needsUpdate = true; made.push(texture); done(texture) }
      image.onerror = failed; image.src = address
    }))).then(textures => { if (gone) textures.forEach(t => t.dispose()); else setReady(textures) }).catch(() => { /* Bare skin, then */ })
    return () => { gone = true; made.forEach(texture => texture.dispose()) }
  }, [frames])
  const map = ready[frameFor(speaking)]
  return <group>
    {map && <mesh geometry={shape} scale={radius} raycast={nothing} renderOrder={1}><meshStandardMaterial map={map} transparent depthWrite={false} roughness={0.55} polygonOffset polygonOffsetFactor={-2} /></mesh>}
    <LiveEyes radius={radius} followPlayer={followPlayer} missing={missing} bulge={bulge} />
    {!missing?.includes(true) && <Suspense fallback={null}><ClosedLids radius={radius} /></Suspense>}
  </group>
}

/** The face this player is wearing, if they painted one */
export const useMyFace = () => useSyncExternalStore(myFace.subscribe, myFace.worn, () => null)
/** The face another player painted, once it has arrived */
export const useFaceOf = (id: string | null) => useSyncExternalStore(vrMultiplayer.faces.subscribe, () => vrMultiplayer.faces.of(id), () => null)
