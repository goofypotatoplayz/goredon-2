import { useTexture } from '@react-three/drei'
import { RepeatWrapping, type Vector3 } from 'three'
import interiorImage from '@/assets/synthetic-interior-original.png'
import { fleshy } from '@/lib/fleshShader'
import { bloodColour } from '@/lib/fleshTone'
import { Rope } from './Rope'

/** No varnish over the top of it: that is every lamp in the room worked out twice, for a shine the meat has already. The supplied picture, as it was supplied, wet and with the light catching its folds. For anybody who would rather be blue, only its folds are kept. */
export function FleshMaterial({ attach, wet = false }: { attach?: string; wet?: boolean }) {
  const texture = useTexture(interiorImage, t => { t.wrapS = t.wrapT = RepeatWrapping; t.anisotropy = 4 })
  if (bloodColour === 'red') return <meshStandardMaterial attach={attach} map={texture} bumpMap={texture} bumpScale={wet ? 2.2 : 1.4} color={wet ? '#d9a59a' : '#e8bdb0'} roughness={wet ? 0.17 : 0.46} emissive="#2a0503" emissiveIntensity={0.35} onBeforeCompile={shader => fleshy(shader, { grain: 0.35, fat: 0.8, veins: 0.5, bump: 0.6 })} customProgramCacheKey={() => 'flesh'} />
  const [deep, pale] = wet ? ['0.012, 0.014, 0.1', '0.16, 0.34, 0.72'] : ['0.014, 0.03, 0.17', '0.2, 0.56, 0.92']
  return <meshStandardMaterial attach={attach} map={texture} bumpMap={texture} bumpScale={wet ? 2.6 : 1.7} roughness={wet ? 0.15 : 0.42} emissive="#050c3a" emissiveIntensity={0.4} onBeforeCompile={shader => {
    // What was dark in the picture is muscle, what was light is whatever was holding it on, and there is something purple in between
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `
      #include <map_fragment>
      float fold = clamp(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114)) * 2.4, 0.0, 1.0);
      diffuseColor.rgb = mix(mix(vec3(${deep}), vec3(0.075, 0.07, 0.36), smoothstep(0.08, 0.5, fold)), vec3(${pale}), smoothstep(0.42, 1.0, fold));
    `)
    fleshy(shader, { grain: 0.5, fat: 0.8, veins: 0.6, bump: 0.7 })
  }} customProgramCacheKey={() => `synthetic-blue-${wet}`} />
}

/** A long loop of gut, thrown out of whatever has just been opened. */
export function SyntheticGuts({ open, origin, side = 1 }: { open: boolean; origin: () => Vector3; side?: number }) {
  return <Rope tie={from => { if (!open) return 'gone'; from.copy(origin()); return 'start' }} fling={(out, i) => { out.set(side * (0.35 + Math.sin(i * 0.9) * 0.6), 0.5, 0.7 + Math.cos(i * 1.7) * 0.4) }} />
}
