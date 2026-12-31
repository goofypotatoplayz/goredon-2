import type { Material, Mesh, MeshStandardMaterial, Object3D } from 'three'

/** Turns things to glass and back. Works on copies, since plenty of what a hand is made of is on other people's hands as well. */
export class Faint {
  private readonly copies = new Map<Material, Material>()
  private readonly solid = new Map<Mesh, Material | Material[]>()

  /** Safe to call again: new parts are caught, and repainted ones follow their paint */
  fade(root: Object3D, opacity: number, skip: readonly string[] = []) {
    if (skip.includes(root.name)) return
    const mesh = root as Mesh
    if (mesh.isMesh && mesh.material) {
      const was = this.solid.get(mesh), now = mesh.material, ours = was && this.same(now, was)
      const real = ours ? was : now
      if (!ours) this.solid.set(mesh, now)
      mesh.material = Array.isArray(real) ? real.map(one => this.copy(one, opacity)) : this.copy(real, opacity)
    }
    for (const child of root.children) this.fade(child, opacity, skip)
  }
  clear() {
    this.solid.forEach((was, mesh) => { if (this.same(mesh.material, was)) mesh.material = was })
    this.copies.forEach(copy => copy.dispose())
    this.solid.clear(); this.copies.clear()
  }
  /** Whether what is on it now is still our copy, and not something it has been given since */
  private same(now: Material | Material[], was: Material | Material[]) {
    const first = Array.isArray(now) ? now[0] : now, real = Array.isArray(was) ? was[0] : was
    return this.copies.get(real) === first
  }
  private copy(real: Material, opacity: number) {
    let copy = this.copies.get(real)
    if (!copy) {
      copy = real.clone(); copy.onBeforeCompile = real.onBeforeCompile; copy.customProgramCacheKey = real.customProgramCacheKey
      copy.transparent = true; copy.depthWrite = false
      this.copies.set(real, copy)
    }
    copy.opacity = real.opacity * opacity
    const paint = (real as MeshStandardMaterial).color
    if (paint) (copy as MeshStandardMaterial).color.copy(paint)
    return copy
  }
}
