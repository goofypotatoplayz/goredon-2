import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Eraser, PaintBucket, Paintbrush, Undo2 } from 'lucide-react'
import { easel } from '@/lib/easel'
import { FACE_IDS, FACES, gaze, inkEyes, inkLines, inkMouth, Jaw, type PresetId } from '@/lib/faces'
import { FACE_SIZE, FACE_UNIT, FRAMES, faceStudio, isBlinking, PALETTE, type Tool } from '@/lib/facePaint'
import { wearPaintedFace } from '@/lib/wearFace'

const TOOLS: { id: Tool; name: string; Icon: typeof Eraser }[] = [{ id: 'brush', name: 'Draw', Icon: Paintbrush }, { id: 'eraser', name: 'Rub out', Icon: Eraser }, { id: 'fill', name: 'Fill', Icon: PaintBucket }]
const FRAME_NAMES = ['Shut', 'Talking', 'Screaming'] as const
/** Dots to a dot of paint, for what is drawn over it */
const FINE = 3, BIG = FACE_SIZE * FINE

/** Shows one of the pictures on the table, and keeps up with it */
function Picture({ frame, version, className }: { frame: number; version: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const pen = canvas.current?.getContext('2d'); if (!pen) return; pen.clearRect(0, 0, FACE_SIZE, FACE_SIZE); pen.drawImage(faceStudio().canvases[frame], 0, 0) }, [frame, version])
  return <canvas ref={canvas} width={FACE_SIZE} height={FACE_SIZE} className={className} />
}
/** The eyes, and a mouth if it is one that moves, over the top of the paint. Not part of it: no pencil reaches them. They watch the pencil. */
function Living({ speaking, pencil }: { speaking: number; pencil: React.RefObject<{ x: number; y: number }> }) {
  const canvas = useRef<HTMLCanvasElement>(null), says = useRef(speaking)
  useEffect(() => { says.current = speaking }, [speaking])
  useEffect(() => {
    const pen = canvas.current?.getContext('2d'); if (!pen) return
    const jaw = new Jaw(), seen = [{ x: 0, y: 0 }, { x: 0, y: 0 }], to = { x: 0, y: 0 }; let frame = 0, last = performance.now()
    const draw = (now: number) => {
      const studio = faceStudio(), face = FACES[studio.eyes], dt = Math.min(0.05, (now - last) / 1000), open = jaw.step(says.current, dt), box = canvas.current!.getBoundingClientRect(), unit = box.width / 2 / (FACE_SIZE / 2 / FACE_UNIT); last = now
      const px = (pencil.current.x - box.left - box.width / 2) / unit, py = (box.top + box.height / 2 - pencil.current.y) / unit
      face.eyes.forEach((eye, i) => { gaze(eye, px - eye.x, py - eye.y, 0.7, to); seen[i].x += (to.x - seen[i].x) * (1 - Math.exp(-14 * dt)); seen[i].y += (to.y - seen[i].y) * (1 - Math.exp(-14 * dt)) })
      pen.clearRect(0, 0, BIG, BIG)
      if (studio.mouth !== 'drawn') inkMouth(pen, FACES[studio.mouth], open, BIG / 2, FACE_UNIT * FINE)
      if (isBlinking(now / 1000)) inkLines(pen, face.eyes.map(e => [[e.x - e.rx, e.y], [e.x, e.y - e.ry * 0.12], [e.x + e.rx, e.y]] as const), face.thick, BIG / 2, FACE_UNIT * FINE); else inkEyes(pen, face, BIG / 2, FACE_UNIT * FINE, seen)
      frame = requestAnimationFrame(draw)
    }
    frame = requestAnimationFrame(draw); return () => cancelAnimationFrame(frame)
  }, [pencil])
  return <canvas ref={canvas} width={BIG} height={BIG} aria-hidden className="pointer-events-none absolute inset-0 size-full" />
}
/** One of the faces everybody starts with, small */
function Thumb({ id }: { id: PresetId }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const pen = canvas.current?.getContext('2d'), face = FACES[id]; if (!pen) return; pen.clearRect(0, 0, FACE_SIZE, FACE_SIZE); const thick = face.thick * 1.5; inkLines(pen, face.marks, thick, 128, 130); inkMouth(pen, face, 0, 128, 130); inkEyes(pen, face, 128, 130) }, [id])
  return <canvas ref={canvas} width={FACE_SIZE} height={FACE_SIZE} className="aspect-square w-full rounded-full bg-white" />
}
/** A head seen from the front, with the paint wrapped onto it */
const skin = (color: string) => ({ background: `radial-gradient(circle at 40% 32%, color-mix(in srgb, ${color} 82%, white), ${color} 52%, color-mix(in srgb, ${color} 80%, black))`, boxShadow: '0 2.4rem 4rem -2rem rgb(20 22 30 / .28), inset 0 0 0 1px rgb(0 0 0 / .08)' })

/** What one of their hands is now. The point of it is at 0, 0. */
const Pencil = ({ left }: { left: boolean }) => <svg width="230" height="330" viewBox="0 0 230 330" aria-hidden style={{ transform: left ? 'scaleX(-1)' : undefined, transformOrigin: '0 0', display: 'block', overflow: 'visible' }}>
  <g transform="rotate(-34)">
    <path d="M0 0 9 30h-18z" fill="#1b1b1d" /><path d="M-9 30h18l7 24h-32z" fill="#e8c79a" />
    <path d="M-16 54h32v158h-32z" fill="#f2b51d" /><path d="M-16 54h9v158h-9z" fill="#ffd055" /><path d="M7 54h9v158H7z" fill="#c98d0c" />
    <path d="M-17 212h34v22h-34z" fill="#9aa4ab" /><path d="M-17 218h34M-17 226h34" stroke="#69747b" strokeWidth="2" />
    {/* Straight into the wrist, where a hand used to be */}
    <path d="M-24 234h48l6 26h-60z" fill="#53605e" /><path d="M-31 260h62l8 96h-78z" fill="#dfe3e4" /><path d="M-31 260h17l2 96h-27z" fill="#fff" /><path d="M-33 272h66" stroke="#8f9a9c" strokeWidth="3" />
  </g>
</svg>

/**
 * Where players paint their own faces on a page: nowhere, which is white. They are not in the room while they are at it. All they have with them is a
 * pencil, where one hand was, and on the other wrist a watch with everything else on it. A headset has its own (FaceEasel).
 */
export function FacePaint({ color, speaking }: { color: string; speaking: number }) {
  const room = useSyncExternalStore(easel.subscribe, easel.get, easel.get)
  return <Dialog.Root open={room.open && !room.headset} onOpenChange={open => { if (!open) easel.leave() }}><Dialog.Portal>
    <Dialog.Content onKeyDown={event => event.stopPropagation()} aria-describedby={undefined} data-testid="face-void" className="fixed inset-0 z-[60] overflow-y-auto overflow-x-hidden bg-white text-[#1d1e22] outline-none" style={{ background: 'radial-gradient(ellipse 90% 60% at 50% 42%, #fff 40%, #eff0f2 100%)' }}>
      <Dialog.Title className="sr-only">Face paint</Dialog.Title>
      <Table color={color} speaking={speaking} left={room.hand === 'left'} />
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>
}

const KEY = 'rounded-[3px] bg-[#0f4451] px-2 py-2 text-center text-sm text-[#f1ead8] transition hover:bg-[#17606f] active:translate-y-px disabled:opacity-40 aria-pressed:bg-[#86e7f1] aria-pressed:text-[#0c2f37] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f1ead8]'
function Table({ color, speaking, left }: { color: string; speaking: number; left: boolean }) {
  const studio = faceStudio(), version = useSyncExternalStore(studio.subscribe, studio.getVersion, studio.getVersion), { frame, tool } = studio
  const pencil = useRef({ x: window.innerWidth / 2, y: window.innerHeight * 0.66 }), held = useRef<HTMLDivElement>(null), [saved, setSaved] = useState(-1)
  useEffect(() => {
    const undo = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); studio.undo() } }
    const follow = (event: PointerEvent) => { pencil.current = { x: event.clientX, y: event.clientY }; if (held.current) held.current.style.transform = `translate(${event.clientX}px, ${event.clientY}px)` }
    window.addEventListener('keydown', undo, true); window.addEventListener('pointermove', follow); window.addEventListener('pointerdown', follow)
    if (held.current) held.current.style.transform = `translate(${pencil.current.x}px, ${pencil.current.y}px)`
    return () => { window.removeEventListener('keydown', undo, true); window.removeEventListener('pointermove', follow); window.removeEventListener('pointerdown', follow); studio.lift() }
  }, [studio])
  const paint = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect(), at = (e: { clientX: number; clientY: number }) => studio.touch((e.clientX - box.left) / box.width * FACE_SIZE, (e.clientY - box.top) / box.height * FACE_SIZE)
    if (event.type === 'pointerdown') { if (event.button) return; event.currentTarget.setPointerCapture(event.pointerId); studio.lift(); at(event) }
    else if (event.currentTarget.hasPointerCapture(event.pointerId)) for (const e of event.nativeEvent.getCoalescedEvents?.() ?? [event]) at(e)
  }
  const save = () => { const kept = wearPaintedFace(); if (kept) setSaved(studio.version); return kept }, drawn = studio.mouth === 'drawn'
  return <div className={`mx-auto flex min-h-dvh max-w-[76rem] cursor-none flex-col [&_*]:cursor-none items-center justify-center gap-6 p-4 lg:gap-14 ${left ? 'lg:flex-row-reverse' : 'lg:flex-row'} lg:p-8`}>
    {/* On whichever wrist has not got a pencil on the end of it */}
    <section aria-label="Watch" className="relative w-full max-w-[24rem] shrink-0 lg:self-stretch lg:py-10">
      <div aria-hidden className="absolute inset-y-0 left-1/2 hidden w-[62%] -translate-x-1/2 bg-[linear-gradient(90deg,#1b1d20,#3a3e43_18%,#2b2e32_50%,#3a3e43_82%,#1b1d20)] lg:block" />
      <div className="relative rounded-[1.6rem] bg-[#26292d] p-3 shadow-[0_1.6rem_3rem_-1.4rem_rgb(20_22_30/.6),inset_0_1px_0_#565c63]">
        <div className="space-y-3 rounded-[1rem] bg-[#0a2a33] p-3.5 text-[#f1ead8]">
          <div className="flex items-baseline justify-between"><span className="font-stencil text-2xl leading-none text-[#86e7f1]">Face paint</span><span className="text-xs text-[#f1ead8]/80">Nobody can hear you in here</span></div>
          <div className="grid grid-cols-4 gap-2">{FACE_IDS.map(id => <button key={id} type="button" aria-pressed={studio.eyes === id} onClick={() => studio.pick(id)} className={`${KEY} !p-1.5 !text-xs`}><Thumb id={id} /><span className="mt-1 block">{FACES[id].name}</span></button>)}</div>
          <div className="grid grid-cols-2 gap-1.5">
            <button type="button" aria-pressed={!drawn} onClick={() => studio.setMouth(studio.eyes)} className={KEY}>Mouth moves itself</button>
            <button type="button" aria-pressed={drawn} onClick={() => studio.setMouth('drawn')} className={KEY}>Draw the mouths</button>
          </div>
          {drawn && <div className="grid grid-cols-3 gap-1.5">{FRAMES.map((id, i) => <button key={id} type="button" aria-pressed={frame === i} onClick={() => studio.set({ frame: i })} className={KEY}>{FRAME_NAMES[i]}</button>)}</div>}
          <div className="grid grid-cols-3 gap-1.5">{TOOLS.map(({ id, name, Icon }) => <button key={id} type="button" aria-pressed={tool === id} onClick={() => studio.set({ tool: id })} className={`${KEY} flex items-center justify-center gap-1.5`}><Icon aria-hidden className="size-3.5" />{name}</button>)}</div>
          <div className="grid grid-cols-7 gap-1.5">
            {PALETTE.map(shade => <button key={shade} type="button" aria-label={`Colour ${shade}`} aria-pressed={studio.color === shade} onClick={() => studio.set({ color: shade, ...(tool === 'eraser' ? { tool: 'brush' as const } : {}) })} className="aspect-square rounded-[3px] border border-white/25 aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-[#86e7f1]" style={{ background: shade }} />)}
            <label className="relative grid aspect-square place-items-center overflow-hidden rounded-[3px] border border-white/25 text-lg leading-none text-white" style={{ background: 'conic-gradient(#ff2233,#ffd700,#39c614,#05cdff,#9b3cf0,#ff2233)' }} title="Mix your own">+<input type="color" aria-label="Mix your own colour" value={studio.color} onChange={event => studio.set({ color: event.target.value })} className="absolute inset-0 opacity-0" /></label>
          </div>
          <label className="flex items-center gap-3 text-sm"><span className="shrink-0">Size</span><input type="range" min={3} max={60} value={studio.size} onChange={event => studio.set({ size: Number(event.target.value) })} className="min-w-0 flex-1 accent-[#86e7f1]" /></label>
          <div className="grid grid-cols-3 gap-1.5">
            <button type="button" disabled={!studio.canUndo} onClick={() => studio.undo()} className={KEY}><Undo2 aria-hidden className="mr-1 inline size-3.5" />Undo</button>
            <button type="button" onClick={() => studio.wipe()} className={KEY}>Clear</button>
            <button type="button" onClick={() => studio.restore()} className={KEY}>Start over</button>
          </div>
          <button type="button" onClick={() => easel.swap()} className={`${KEY} w-full`}>{left ? 'Draw with my right hand' : 'Draw with my left hand'}</button>
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button type="button" onClick={save} className={`${KEY} !bg-[#f1ead8] !py-3 font-stencil !text-lg !text-[#14333b]`}>{saved === version ? 'Saved' : 'Save'}</button>
            <button type="button" onClick={() => { if (save()) easel.leave() }} className={`${KEY} !bg-[#86e7f1] !py-3 font-stencil !text-lg !text-[#0c2f37]`}>Confirm</button>
          </div>
        </div>
      </div>
    </section>
    <div role="img" aria-label={drawn ? `Your ${FRAME_NAMES[frame].toLowerCase()} face, being drawn` : 'Your face, being drawn'} onPointerDown={paint} onPointerMove={paint} onPointerUp={() => studio.lift()} onPointerCancel={() => studio.lift()}
      className="relative order-first aspect-square w-full max-w-[min(36rem,80dvh)] touch-none select-none overflow-hidden rounded-full lg:order-none" style={skin(color)}>
      <Picture frame={frame} version={version} className="pointer-events-none size-full" />
      <Living speaking={speaking} pencil={pencil} />
    </div>
    <div ref={held} aria-hidden className="pointer-events-none fixed left-0 top-0 z-10"><Pencil left={left} /></div>
  </div>
}
