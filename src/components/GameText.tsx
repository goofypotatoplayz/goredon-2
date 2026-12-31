import { Text as DreiText } from '@react-three/drei'
import type { ComponentProps } from 'react'
import { FrontSide } from 'three'

export const FONTS = { label: '/fonts/saira-condensed-semibold.ttf', stencil: '/fonts/saira-stencil.ttf', marker: '/fonts/marker.ttf' } as const

/**
 * All lettering inside the world. The fonts ship with the game: without one of its own, Text waits for a download from
 * somebody else's server before anything appears. Paint only shows on the side it was painted on.
 */
export function Text({ font = FONTS.label, ...props }: ComponentProps<typeof DreiText>) {
  return <DreiText font={font} material-side={FrontSide} {...props} />
}
