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
      className="mt-3 rounded border border-primary/40 px-3 py-2 text-xs text-primary hover:bg-primary/15"
    >
      Flashlight: {enabled ? 'On' : 'Off'} (or press 'Y')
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

  useFrame(({ camera, gl }) => {
    if (!light.current || !enabled) return
    const viewer = gl.xr.isPresenting ? gl.xr.getCamera() : camera

    // Position light slightly in front of camera along view vector for maximum visibility
    viewer.getWorldPosition(light.current.position)
    viewer.getWorldDirection(direction)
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
        color="#eef6ff"
        castShadow={false}
      />
    </>
  )
}
