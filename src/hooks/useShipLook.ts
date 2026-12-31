import { useEffect, type RefObject } from 'react'
import { MathUtils, type Camera } from 'three'
import type { WebGLRenderer } from 'three'

/** Pixels: anything less was a click, by somebody with a cold hand */
const MEANT = 5
/** Radians a second, on the arrows */
const TURN = 2.2
/**
 * Looking round aboard the ship. There is too much to click on in there to take the pointer away, so it is dragged instead, with either
 * button, or turned with the left and right arrows. Whatever was under it when the button went down has already been pressed.
 */
export function useShipLook(aboard: boolean, on: boolean, camera: RefObject<Camera | null>, gl: WebGLRenderer) {
  // Everywhere else expects to find it facing front
  useEffect(() => {
    const view = camera.current; if (!aboard || !view) return
    view.rotation.set(0, 0, 0, 'YXZ'); return () => { view.rotation.set(0, 0, 0, 'XYZ') }
  }, [aboard, camera])
  useEffect(() => {
    const view = camera.current; if (!aboard || !on || !view) return
    const canvas = gl.domElement, held = new Set<string>(); let x = 0, y = 0, down = false, turning = false, frame = 0, last = 0
    const turn = (dx: number, dy: number) => { view.rotation.y -= dx; view.rotation.x = MathUtils.clamp(view.rotation.x - dy, -1.35, 1.35) }
    const press = (e: PointerEvent) => { if (gl.xr.isPresenting || e.button !== 0 && e.button !== 2) return; down = true; turning = false; x = e.clientX; y = e.clientY }
    const move = (e: PointerEvent) => {
      if (!down || gl.xr.isPresenting) return
      if (!turning && Math.hypot(e.clientX - x, e.clientY - y) < MEANT) return
      if (turning) turn((e.clientX - x) * 0.0042, (e.clientY - y) * 0.0042)
      turning = true; x = e.clientX; y = e.clientY
    }
    const lift = () => { down = turning = false }, menu = (e: Event) => e.preventDefault()
    const step = (now: number) => { const dt = Math.min(0.05, (now - last) / 1000); last = now; frame = held.size ? requestAnimationFrame(step) : 0; if (!gl.xr.isPresenting) turn(((held.has('ArrowRight') ? 1 : 0) - (held.has('ArrowLeft') ? 1 : 0)) * TURN * dt, 0) }
    const key = (e: KeyboardEvent) => {
      const k = e.key; if (k !== 'ArrowLeft' && k !== 'ArrowRight' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return
      held.add(k); if (!frame) { last = performance.now(); frame = requestAnimationFrame(step) }
    }
    const up = (e: KeyboardEvent) => { held.delete(e.key) }, blur = () => { held.clear(); lift() }
    canvas.addEventListener('pointerdown', press); canvas.addEventListener('contextmenu', menu); window.addEventListener('pointermove', move); window.addEventListener('pointerup', lift); window.addEventListener('keydown', key); window.addEventListener('keyup', up); window.addEventListener('blur', blur)
    return () => {
      canvas.removeEventListener('pointerdown', press); canvas.removeEventListener('contextmenu', menu); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', lift); window.removeEventListener('keydown', key); window.removeEventListener('keyup', up); window.removeEventListener('blur', blur)
      cancelAnimationFrame(frame)
    }
  }, [aboard, on, camera, gl])
}
