/** Something in the manor that moves: the books, the gates, the fires, the bell, and the picture. On its own, so that a packet can be read without building a castle. */
export const WORKS = ['case', 'gate', 'fire', 'bell'] as const
export type Work = typeof WORKS[number]
export interface ManorNews { kind: 'manor'; what: Work; which: number }
export const readManorNews = (v: Record<string, unknown>): ManorNews | null => WORKS.includes(v.what as Work) && Number.isInteger(v.which) && (v.which as number) >= 0 && (v.which as number) < 32 ? { kind: 'manor', what: v.what as Work, which: v.which as number } : null
