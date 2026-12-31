import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { PointerEvent as ReactPointerEvent } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { Canvas } from '@react-three/fiber'
import { Eraser, PaintBucket, Paintbrush, Undo2, X } from 'lucide-react'
import type { Cosmetic } from '@/lib/cosmetics'
import { drawEyes, FACE_SIZE, FRAMES, faceStudio, LIDS, myFace, PALETTE, type FaceFrames, type Tool } from '@/lib/facePaint'
import { wearPaintedFace } from '@/lib/wearFace'
import { MiniAvatar } from './RobotAvatar'

const TOOLS: { id: Tool; name: string; Icon: typeof Eraser }[] = [{ id: 'brush', name: 'Brush', Icon: Paintbrush }, { id: 'eraser', name: 'Eraser', Icon: Eraser }, { id: 'fill', name: 'Fill', Icon: PaintBucket }]
const FRAME_NAMES = ['Not talking', 'Talking', 'Screaming'] as const
const WHEN = ['Mouth shut. Most of the time.', 'While your radio hears you.', 'When you are really loud.'] as const
/** How loud somebody has to be for each picture */
const LOUD = [0, 0.2, 0.9] as const

/** Shows one of the pictures on the table, and keeps up with it */
function Picture({ frame, version, className }: { frame: number; version: number; className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const pen = canvas.current?.getContext('2d'); if (!pen) return; pen.clearRect(0, 0, FACE_SIZE, FACE_SIZE); pen.drawImage(faceStudio().canvases[frame], 0, 0) }, [frame, version])
  return <canvas ref={canvas} width={FACE_SIZE} height={FACE_SIZE} className={className} />
}
/** The eyes, over the top of a picture. Not part of it: no brush reaches them. */
function Eyes() {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => { const pen = canvas.current?.getContext('2d'); if (pen) { pen.clearRect(0, 0, FACE_SIZE, FACE_SIZE); drawEyes(pen) } }, [])
  return <span aria-hidden className="pointer-events-none absolute inset-0">
    <canvas ref={canvas} width={FACE_SIZE} height={FACE_SIZE} className="eyes-open absolute inset-0 size-full" /><img src={LIDS} alt="" className="eyes-shut absolute inset-0 size-full" />
  </span>
}
/** A head seen from the front, with the paint wrapped onto it */
const skin = (color: string) => ({ background: `radial-gradient(circle at 38% 30%, color-mix(in srgb, ${color} 78%, white), ${color} 45%, color-mix(in srgb, ${color} 62%, black))` })

/** Where players paint their own three faces, on a page. A headset has its own board for it. */
export function FacePaint({ open, onOpenChange, color, equipped }: { open: boolean; onOpenChange: (open: boolean) => void; color: string; equipped: Cosmetic }) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}><Dialog.Portal>
    <Dialog.Overlay className="fixed inset-0 z-[60] bg-[#020407]/80 backdrop-blur-sm" />
    <Dialog.Content onKeyDown={event => event.stopPropagation()} className="unit watch-scrollbar fixed left-1/2 top-1/2 z-[60] max-h-[calc(100dvh-1.5rem)] w-[min(58rem,calc(100vw-1.5rem))] -translate-x-1/2 -translate-y-1/2 overflow-y-auto p-4 text-[var(--text)] outline-none sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <Dialog.Title className="font-stencil text-3xl leading-none text-[var(--screen)]">Face paint</Dialog.Title>
          <Dialog.Description className="mt-1 text-sm text-[var(--quiet)]">Three faces, one for each thing your mouth does. Paint all of it, edge to edge. The eyes are yours and they stay.</Dialog.Description>
        </div>
        <Dialog.Close aria-label="Close" className="-mr-1 -mt-1 grid size-10 shrink-0 place-items-center rounded-[2px] text-[var(--quiet)] transition hover:bg-[#f1ead8]/10 hover:text-[#f1ead8] focus-visible:outline-2 focus-visible:outline-[#f1ead8]"><X className="size-5" /></Dialog.Close>
      </div>
      <Table color={color} equipped={equipped} onWorn={() => onOpenChange(false)} />
    </Dialog.Content>
  </Dialog.Portal></Dialog.Root>
}

function Table({ color, equipped, onWorn }: { color: string; equipped: Cosmetic; onWorn: () => void }) {
  const studio = faceStudio(), version = useSyncExternalStore(studio.subscribe, studio.getVersion), mine = useSyncExternalStore(myFace.subscribe, myFace.get)
  const [tried, setTried] = useState<FaceFrames>(() => studio.frames()), { frame, tool } = studio
  // Turning paint into something a head can wear is slow, so the head waits for the brush to stop
  useEffect(() => { const wait = window.setTimeout(() => setTried(studio.frames()), 220); return () => clearTimeout(wait) }, [studio, version])
  useEffect(() => {
    const undo = (event: KeyboardEvent) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') { event.preventDefault(); studio.undo() } }
    window.addEventListener('keydown', undo, true)
    return () => { window.removeEventListener('keydown', undo, true); studio.lift() }
  }, [studio])
  const paint = (event: ReactPointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect(), at = (e: { clientX: number; clientY: number }) => studio.touch((e.clientX - box.left) / box.width * FACE_SIZE, (e.clientY - box.top) / box.height * FACE_SIZE)
    if (event.type === 'pointerdown') { if (event.button) return; event.currentTarget.setPointerCapture(event.pointerId); studio.lift(); at(event) }
    else if (event.currentTarget.hasPointerCapture(event.pointerId)) for (const e of event.nativeEvent.getCoalescedEvents?.() ?? [event]) at(e)
  }
  return <div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,1fr)_17rem]">
    <div>
      <div className="grid grid-cols-3 gap-2">{FRAMES.map((id, i) => <button key={id} type="button" aria-pressed={frame === i} onClick={() => studio.set({ frame: i })} className="key flex items-center gap-2 !p-2 text-left text-sm">
        <span className="relative size-11 shrink-0 overflow-hidden rounded-full" style={skin(color)}><Picture frame={i} version={version} className="size-full" /><Eyes /></span><span className="leading-tight">{FRAME_NAMES[i]}</span>
      </button>)}</div>
      <div role="img" aria-label={`Your ${FRAME_NAMES[frame].toLowerCase()} face, being painted`} onPointerDown={paint} onPointerMove={paint} onPointerUp={() => studio.lift()} onPointerCancel={() => studio.lift()}
        className="relative mx-auto mt-3 aspect-square w-full max-w-[min(25rem,58dvh)] cursor-crosshair touch-none select-none overflow-hidden rounded-full" style={skin(color)}>
        <Picture frame={frame} version={version} className="pointer-events-none size-full" />
        <Eyes />
      </div>
      <p className="mt-2 text-center text-sm text-[var(--quiet)]">{WHEN[frame]}</p>
    </div>

    <div className="space-y-3 text-sm">
      <div className="grid grid-cols-3 gap-1.5">{TOOLS.map(({ id, name, Icon }) => <button key={id} type="button" aria-pressed={tool === id} onClick={() => studio.set({ tool: id })} className="key !px-1 !py-2 text-center"><Icon aria-hidden className="mx-auto mb-1 size-4" />{name}</button>)}</div>
      <div className="grid grid-cols-7 gap-1.5">
        {PALETTE.map(shade => <button key={shade} type="button" aria-label={`Colour ${shade}`} aria-pressed={studio.color === shade} onClick={() => studio.set({ color: shade, ...(tool === 'eraser' ? { tool: 'brush' as const } : {}) })} className="aspect-square rounded-[2px] border border-[#d9d0b8]/40 aria-pressed:outline-2 aria-pressed:outline-offset-2 aria-pressed:outline-[var(--screen)]" style={{ background: shade }} />)}
        <label className="relative grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-[2px] border border-[#d9d0b8]/40 text-lg leading-none text-white" style={{ background: 'conic-gradient(#ff2233,#ffd700,#39c614,#05cdff,#9b3cf0,#ff2233)' }} title="Mix your own">+<input type="color" aria-label="Mix your own colour" value={studio.color} onChange={event => studio.set({ color: event.target.value })} className="absolute inset-0 cursor-pointer opacity-0" /></label>
      </div>
      <label className="flex items-center gap-3"><span className="w-10 shrink-0">Size</span><input type="range" min={3} max={60} value={studio.size} onChange={event => studio.set({ size: Number(event.target.value) })} className="min-w-0 flex-1 accent-[var(--screen)]" /></label>
      <div className="grid grid-cols-3 gap-1.5">
        <button type="button" disabled={!studio.canUndo} onClick={() => studio.undo()} className="key !px-1 text-center"><Undo2 aria-hidden className="mr-1 inline size-3.5" />Undo</button>
        <button type="button" onClick={() => studio.wipe()} className="key !px-1 text-center">Clear</button>
        <button type="button" onClick={() => studio.restore()} className="key !px-1 text-center">Start over</button>
      </div>
      {frame > 0 && <button type="button" onClick={() => studio.copyFrom(0)} className="key w-full text-center">Copy from not talking</button>}
      <div className="h-44 overflow-hidden rounded-[2px] border border-[var(--screen)]/20 bg-black/35"><Canvas camera={{ position: [0, 2, 2.35], fov: 40 }} onCreated={({ camera }) => camera.lookAt(0, 1.9, 0)}>
        <ambientLight intensity={1.6} /><directionalLight position={[2, 5, 4]} intensity={1.8} />
        <MiniAvatar color={color} speaking={LOUD[frame]} equipped={equipped} paint={tried} />
      </Canvas></div>
      <button type="button" onClick={() => { if (wearPaintedFace()) onWorn() }} className="key w-full !bg-[var(--screen)] !py-3 text-center font-stencil text-lg !text-[var(--ink)]">Wear this face</button>
      {mine.on && <button type="button" onClick={() => myFace.set({ on: false })} className="key key-warn w-full text-center">Wash it off</button>}
    </div>
  </div>
}
