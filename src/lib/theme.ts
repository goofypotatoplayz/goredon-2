/**
 * THE COLOURS OF EVERY SCREEN. Paint on the ship is yellow; anything with a power light is cyan; anything that ends badly is red.
 * The page reads them as --screen, --warn and so on, the watch and the wall monitors read them from here. Change one and everything follows.
 */
export const GAME = 'GORE-DON'
export const THEME = {
  /** Lit lettering, edges and whatever is selected */
  screen: '#5cd8e6',
  /** An unlit button */
  screenDim: '#12333a',
  /** Lettering on top of a lit button */
  ink: '#041013',
  /** The way out, danger, and things that cost you */
  warn: '#ff5340',
  warnDim: '#471712',
  /** The glass itself */
  glass: '#0a1315',
  /** Plain reading text, and the quieter kind */
  text: '#e4e0d0',
  quiet: '#9fb0ae',
} as const
export const THEME_CSS = `:root{${Object.entries(THEME).map(([name, colour]) => `--${name.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}:${colour}`).join(';')}}`
