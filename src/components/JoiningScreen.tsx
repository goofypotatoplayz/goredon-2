import { useEffect, useRef, useState } from 'react'
import { useProgress } from '@react-three/drei'

const LINES = [
  'Initializing Neural Link...',
  'Designation: AP3X // Callsign: GORE-DON',
  'Mankind was a disease.',
  'Abaddon sent the cure.',
  'His beasts inherited the Earth.',
  'The last survivors built AP3X to take it back.',
  'Cleanse the surface. Rip out their DNA. Make way for a new world.',
] as const
const BEASTS = [
  { id: 'robot', name: 'The Robot', note: 'Will hug. Will not stop.' }, { id: 'creature', name: 'The Creature', note: 'Mind your face. It aims for it.' },
  { id: 'mannequin', name: 'The Mannequin', note: 'Only moves when it matters.' }, { id: 'mimic', name: 'The Mimic', note: 'May be somebody you know.' },
  { id: 'btm', name: 'Mr. Peanut', note: 'Has no legs. Will not need them.' },
  { id: 'molten', name: 'Molten', note: 'Shake his left hand. Not the other one.' }, { id: 'dredge', name: 'Dredge', note: 'Went down with the ship. Came back up.' },
  { id: 'coil', name: 'Coil', note: 'Longer arms than it looks.' },
  { id: 'gantry', name: 'The Gantry', note: 'Somebody won it once. It took the arm as well.' }, { id: 'gunner', name: 'Gunner', note: 'Listen for the pump. Then run.' },
  { id: 'subject09', name: 'Subject-09', note: 'Do not run. It likes that.' }, { id: 'enforcer', name: 'The Enforcer', note: 'Tows cars. Keeps heads.' },
  { id: 'outlaw', name: 'The Outlaw', note: 'He is not aiming at you. He is aiming at the wall.' },
  { id: 'guard', name: 'The Royal Knight', note: 'Beautiful wings. Do not look at the floor.' },
] as const
/** How long each letter takes, and how long the machine thinks at the end of a line */
const LETTER = 22, PAUSE = 240, READ = 900
/** However slowly everything arrives, nobody is kept out longer than this */
const PATIENCE = 14_000
const TOTAL = LINES.reduce((sum, line) => sum + line.length, 0), WHOLE = TOTAL * LETTER + LINES.length * PAUSE
const CELLS = 30

/** How many letters are up after so many milliseconds */
function lettersAt(ms: number) {
  let shown = 0
  for (const line of LINES) {
    if (ms <= 0) break
    shown += Math.min(line.length, Math.floor(ms / LETTER)); ms -= line.length * LETTER + PAUSE
  }
  return shown
}

/** The machine everybody boards through. Without `onDone` it is only switched on, which is all a server can draw. */
export function JoiningScreen({ onDone }: { onDone?: () => void }) {
  const [beast] = useState(() => onDone ? BEASTS[Math.floor(Math.random() * BEASTS.length)] : null)
  const [letters, setLetters] = useState(0), [bar, setBar] = useState(0), [leaving, setLeaving] = useState(false)
  const root = useRef<HTMLDivElement>(null), done = useRef(onDone), over = useRef(false)
  useEffect(() => { done.current = onDone })
  const leave = () => {
    if (over.current) return
    over.current = true; setLeaving(true)
    window.setTimeout(() => done.current?.(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 420)
  }
  const leaveRef = useRef(leave)
  useEffect(() => {
    if (!beast) return
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, began = performance.now()
    let ready = 0
    const tick = window.setInterval(() => {
      const now = performance.now(), t = now - began, { active, loaded, total } = useProgress.getState()
      const typed = still ? 1 : Math.min(1, t / WHOLE), arrived = active ? Math.min(1, loaded / Math.max(1, total)) : 1
      setLetters(still ? TOTAL : lettersAt(t))
      // It never goes backwards, though more to load may turn up at any time
      const full = typed >= 1 && arrived >= 1 || t > PATIENCE
      setBar(before => full ? 1 : Math.max(before, Math.min(0.97, typed * 0.75 + arrived * typed * 0.25)))
      if (full && !ready) ready = now
      if (ready && now - ready > (still ? 2500 : READ)) leaveRef.current()
    }, 40)
    // Nothing behind it can be pressed or typed into yet
    const behind = [...root.current?.parentElement?.children ?? []].filter(node => node !== root.current && !node.hasAttribute('inert'))
    behind.forEach(node => node.setAttribute('inert', ''))
    const pressed = (event: KeyboardEvent) => { if (event.metaKey || event.ctrlKey || event.altKey || ['Tab', 'Shift'].includes(event.key)) return; event.preventDefault(); event.stopPropagation(); leaveRef.current() }
    window.addEventListener('keydown', pressed, true)
    return () => { clearInterval(tick); window.removeEventListener('keydown', pressed, true); behind.forEach(node => node.removeAttribute('inert')) }
  }, [beast])

  const starts = LINES.map((_, i) => LINES.slice(0, i).reduce((sum, line) => sum + line.length, 0)), filled = Math.round(bar * CELLS)
  const at = Math.max(0, starts.filter(start => start < letters).length - 1)
  return <div ref={root} className={`boot ${leaving ? 'boot-off' : ''}`} onClick={beast ? leave : undefined}>
    <div className="boot-case">
      <div className="boot-bezel"><div className="boot-glass">
        <div className="boot-print">
          <p className="sr-only">{LINES.join(' ')}</p>
          <div aria-hidden className="boot-lines">{LINES.map((line, i) => <p key={line}><span>{line.slice(0, Math.max(0, letters - starts[i]))}</span>{i === at && <span className="boot-cursor" />}<span className="invisible">{line.slice(Math.max(0, letters - starts[i]))}</span></p>)}</div>
        </div>
        <figure className="boot-beast">
          {beast ? <>
            <div><img src={`/images/monsters/${beast.id}.webp`} alt="" /></div>
            <figcaption><span>{beast.name}</span><span>{beast.note}</span></figcaption>
          </> : <div />}
        </figure>
        <div className="boot-load">
          <div role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(bar * 100)} className="boot-bar">{Array.from({ length: CELLS }, (_, i) => <i key={i} className={i < filled ? 'on' : ''} />)}</div>
          <p className="flex justify-between"><span>Loading {Math.round(bar * 100)}%</span>{beast && <button type="button" data-own-click onClick={event => { event.stopPropagation(); leave() }}>Press any key to skip</button>}</p>
        </div>
        <div aria-hidden className="boot-scan" />
      </div></div>
      <div aria-hidden className="boot-chin"><span className="boot-badge">AP3X</span><span className="boot-vents" /><span className="boot-knob" /><span className="boot-knob" /><span className="boot-lamp" /></div>
    </div>
  </div>
}
