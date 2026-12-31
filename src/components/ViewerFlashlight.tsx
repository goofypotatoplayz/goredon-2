import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { useFrame } from '@react-three/fiber'
import { Object3D, SpotLight, Vector3 } from 'three'

import { FlashlightContext, useFlashlight } from '@/hooks/useFlashlight'

export function FlashlightProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(false)
  const toggle = () => setEnabled(value => !value)

  // 'Y' key toggles the flashlight
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'y' || e.key === 'Y') {
        toggle()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  return (
    <FlashlightContext.Provider value={{ enabled, toggle }}>
      {children}
    </FlashlightContext.Provider>
  )
}

export function FlashlightButton() {
  const { enabled, toggle } = useFlashlight()
  return (
    <button
      type="button"
      aria-pressed={enabled}
      onClick={toggle}
      className="key mt-3 text-sm"
    >
      {enabled ? 'Torch on' : 'Torch off'} (Y)
    </button>
  )
}

/**
 * High-visibility Flashlight positioned directly in front of the camera
 * pointing forward along view direction.
 */
export function ViewerFlashlight() {
  const { enabled } = useFlashlight()
  const light = useRef<SpotLight>(null)
  const target = useMemo(() => new Object3D(), [])
  const direction = useMemo(() => new Vector3(), [])

  useFrame(({ camera }) => {
    if (!light.current || !enabled) return

    // Position light slightly in front of camera along view vector for maximum visibility
    camera.getWorldPosition(light.current.position)
    camera.getWorldDirection(direction)
    light.current.position.addScaledVector(direction, 0.45)

    target.position.copy(light.current.position).addScaledVector(direction, 14)
    target.updateMatrixWorld()
  })

  return (
    <>
      <primitive object={target} />
      <spotLight
        ref={light}
        target={target}
        visible={enabled}
        intensity={48}
        distance={28}
        angle={0.45}
        penumbra={0.65}
        decay={1.2}
        color="#fff1d2"
        castShadow={false}
      />
    </>
  )
}
