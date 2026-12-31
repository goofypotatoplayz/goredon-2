import type { Object3D } from 'three'

/** A ref for groups that belong to this set for as long as they are on screen. Works beside a component's own ref. */
type Members = Set<Object3D> & { ref: (node: Object3D | null) => (() => void) | undefined }
function members(): Members {
  const set = new Set<Object3D>() as Members
  set.ref = node => {
    if (!node) return
    set.add(node)
    return () => { set.delete(node) }
  }
  return set
}

/** Things only the player's own eyes should see, such as their floating first-person arms. The video camera shows their whole body instead. */
export const firstPersonOnly = members()
/** Name tags turn towards whoever looks at them, and the video camera looks from somewhere else. */
export const nameTags = members()
