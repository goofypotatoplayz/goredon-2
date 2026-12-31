import { useEffect, useMemo, useRef } from 'react'
import { BEASTS, isBeast, type Beast } from '@/lib/beasts'
import { useFrame, useThree } from '@react-three/fiber'
import { MathUtils, Vector3 } from 'three'
import type { Group, MeshBasicMaterial } from 'three'
import { BTM_REWARD, HUNT_SECONDS } from '@/lib/btm'
import { Kit } from '@/lib/cargoKit'
import { sheet } from '@/lib/cargoTextures'
import { MONSTERS, MONSTER_KINDS, type MonsterKind } from '@/lib/monster'
import { THEME } from '@/lib/theme'

/** The picture, in metres, and how many dots across and down each slide of it has */
const WIDE = 2.56, TALL = 1.44, W = 1024, H = 576
/** Seconds each one is on for, and how many of those go on sliding to the next */
const HOLD = 9, SLIDE = 1.1
/** How far off anyone could still read it */
const VISIBLE = 26

/** Everybody the channel warns about: whatever lives in the cargo hold, and whoever it happens to be in BTM */
type Star = MonsterKind | 'btm' | Exclude<Beast, 'peanut'>
const STARS: readonly Star[] = [...MONSTER_KINDS, 'btm', 'molten', 'dredge', 'coil', 'gantry', 'gunner', 'subject09', 'enforcer', 'outlaw', 'guard']
const GUIDE: Record<Star, { tag: string; ink: string; lines: string[] }> = {
  robot: { tag: 'Big. Yellow. Not your coworker.', ink: '#e8b52c', lines: [
    'Slow until it sees you. So do not be seen.',
    'Hide in a locker. It never worked out doors.',
    'Grabbed? Mash A like rent is due.',
    'Takes a lot of bullets. Bring friends to run slower than you.'] },
  creature: { tag: 'Has skin. Does not want it. Wants yours.', ink: '#d8655c', lines: [
    'You hear it before you see it. That is your head start.',
    'It climbs. Standing on a crate is not a plan.',
    'Lockers work. Hold still in there.',
    'Grabbed? Mash A before its face reaches your face.'] },
  mannequin: { tag: 'Ran away from a shop window. No face, no refunds.', ink: '#d9cba4', lines: [
    'She has no voice. Listen for heels.',
    'Slow strolling, quick hunting. Break line of sight.',
    'Lockers work. She is used to being outside the glass.',
    'Grabbed? Mash A. Compliments do not help.'] },
  mimic: { tag: 'Looks like crew. Could look like YOU.', ink: THEME.warn, lines: [
    'Friends talk back. Ask it something.',
    'NEVER follow anybody to the FLESH ROOM. No way out.',
    'Shoot it in the hallway: 1 shot pops the skin, 60 kill it.',
    'Hear a friend far away? Count your friends.'] },
  btm: { tag: 'Used to do birthdays. Meet him in BE THE MONSTER.', ink: '#ff4a38', lines: [
    'Twice your size, faster, and no legs. Do not race him.',
    'He takes arms first. You need those to move.',
    'Every 30 seconds he sees you. You see him. Awkward.',
    'Want to be him? Slot 3. One of you will be.'] },
  molten: { tag: 'Fell in a ladle with his mask on. LEVEL 20.', ink: '#d9713a', lines: [
    'One hand is iron. If it is orange, do not shake it.',
    'It takes a second to heat up. You will hear it.',
    'Slower than the others. Not slower than you.',
    'Hear bacon? That was somebody.'] },
  dredge: { tag: 'Diver. Never clocked off. Meet him at LEVEL 40.', ink: '#c39a55', lines: [
    'The anchor goes the way his arm goes. Watch his arm.',
    'It does not take an arm off. It takes you flat.',
    'Get round a corner while the chain is coming back.',
    'He is quicker than you. Everything here is.'] },
  coil: { tag: 'Half a face. Both arms are springs. LEVEL 60.', ink: '#c8413a', lines: [
    'Creaking means he is winding one up. Get behind something.',
    'If it shuts on you, you are going to him.',
    'If it shuts on a wall, he is coming to it.',
    'Nearly the biggest thing in the building, and nearly the quickest.'] },
  gantry: { tag: 'First prize. Nobody ever took it home. LEVEL 80.', ink: '#ff6a3a', lines: [
    'It moved the machines in the arcade. Then it won the bear.',
    'Both hands split open. The wire in there is always on.',
    'It has to stay close. Count to one and a half. That is all you get.',
    'If the wires are on you, run. They let go before it does.',
  ] },
  gunner: { tag: 'Missing in action. Most of him. LEVEL 100.', ink: '#d8b06a', lines: [
    'Went over the top in the morning. Most of him was back by lunch.',
    'Somebody wired a trench gun to the arm that was not there.',
    'If you hear the pump, you have as long as he takes to turn round.',
    'It goes the whole length of the map. Do not stand at the other end of it.',
  ] },
  subject09: { tag: 'Property of THE LABORATORY. Left without asking. LEVEL 120.', ink: '#c9d2bb', lines: [
    'It has legs. None of the others do. You do not.',
    'It goes up walls as fast as it goes along floors. So look up.',
    'No eyes. It hears you, or it smells you. Nobody wrote down which.',
    'If you can hear the saw, it is already in the room.',
  ] },
  enforcer: { tag: 'You were parked there for four minutes. LEVEL 140.', ink: '#d6f03c', lines: [
    'Top half of a skeleton, bottom half of a tow truck. No legs.',
    'His hooks go into anything. Walls, cars, rooftops, necks.',
    'If he has you by the head, he is about to pull. It only takes one.',
    'What comes off is yours to pick up. If you still have hands.',
  ] },
  outlaw: { tag: 'Hanged in the morning. Seen in the afternoon. LEVEL 160.', ink: '#e0a13c', lines: [
    'They hanged him outside his own bank. The bank built him again, and left the rope on.',
    'No legs. He was quoted for legs. He hovers, and you can hear it if he is behind you.',
    'It goes round twice before it goes off. That is all the warning there is.',
    'Do not hide behind something. Hide behind something he cannot see a wall from.',
  ] },
  guard: { tag: 'Stood at the gate until the gate gave up. LEVEL 180.', ink: '#e8c65a', lines: [
    'White helm, blue wings, and nobody has ever seen his feet. There are none.',
    'If you hear a choir, and then a horn, look at the floor. Then do not be on it.',
    'What comes out used to be people, down to about the ribs. Knock it off you, or get to a light.',
    'He keeps a castle. The gold lamps on its walls are holy. Light one and stand in it.',
  ] },
}
const FONT = '"600 Saira Condensed", "Saira Condensed", "Arial Narrow", Arial, sans-serif', STENCIL = '"Saira Stencil", "Arial Narrow", Arial, sans-serif'

/** Breaks a line of writing where it runs out of room. Gives back how far down it got. */
function write(pen: CanvasRenderingContext2D, words: string, x: number, y: number, room: number, tall: number) {
  let line = ''
  for (const word of words.split(' ')) {
    const longer = line ? `${line} ${word}` : word
    if (line && pen.measureText(longer).width > room) { pen.fillText(line, x, y); y += tall; line = word } else line = longer
  }
  pen.fillText(line, x, y)
  return y + tall
}

function drawSlide(pen: CanvasRenderingContext2D, kind: Star, index: number, face?: HTMLImageElement) {
  const { name, foot } = kind === 'btm' || isBeast(kind) ? { name: BEASTS[kind === 'btm' ? 'peanut' : kind].name, foot: `${HUNT_SECONDS / 60} MINUTES   /   WINNERS GET ${BTM_REWARD} DNA` } : (({ name, reward, health, counted }) => ({ name, foot: `${counted ? `${health[0]} BULLETS, ANY GUN` : `${health[0]} TO ${health[1]} HEALTH`}   /   PAYS ${reward[0]} TO ${reward[1]} DNA` }))(MONSTERS[kind]), { tag, ink, lines } = GUIDE[kind]
  pen.save()
  pen.translate(index * W, 0); pen.beginPath(); pen.rect(0, 0, W, H); pen.clip()
  pen.fillStyle = THEME.glass; pen.fillRect(0, 0, W, H)
  const glow = pen.createRadialGradient(220, 320, 20, 220, 320, 420)
  glow.addColorStop(0, `${ink}66`); glow.addColorStop(1, `${ink}00`)
  pen.fillStyle = glow; pen.fillRect(0, 0, 560, H)
  // Measuring lines behind it, like a mug shot
  pen.fillStyle = `${THEME.quiet}38`; pen.font = `22px ${FONT}`; pen.textAlign = 'left'; pen.textBaseline = 'middle'
  for (let i = 0; i < 6; i++) pen.fillRect(18, 118 + i * 72, 400, 2)
  if (face) pen.drawImage(face, 4, 62, 418, 488)
  pen.fillStyle = THEME.screen; pen.fillRect(0, 0, W, 54)
  pen.fillStyle = THEME.glass; pen.font = `34px ${STENCIL}`; pen.fillText('KNOW WHAT IS EATING YOU', 22, 29)
  pen.font = `26px ${FONT}`; pen.textAlign = 'right'; pen.fillText('CREW SAFETY CHANNEL', W - 22, 29)
  pen.textAlign = 'left'; pen.textBaseline = 'alphabetic'
  const x = 446, room = W - x - 26
  pen.fillStyle = ink; pen.font = `70px ${STENCIL}`; pen.fillText(name.toUpperCase(), x, 130, room - 14)
  pen.fillStyle = THEME.quiet; pen.font = `28px ${FONT}`
  let y = write(pen, tag, x, 170, room, 32) + 16
  pen.font = `33px ${FONT}`
  for (const words of lines) {
    pen.fillStyle = ink; pen.fillRect(x, y - 18, 11, 11)
    pen.fillStyle = THEME.text; y = write(pen, words, x + 26, y, room - 26, 35) + 9
  }
  pen.fillStyle = THEME.screen; pen.font = `29px ${FONT}`
  pen.fillText(foot, x, H - 44)
  STARS.forEach((k, i) => { pen.fillStyle = k === kind ? ink : `${THEME.quiet}55`; pen.fillRect(x + i * 46, H - 26, 38, 7) })
  // The lines of an old tube
  pen.fillStyle = 'rgba(0,0,0,0.17)'
  for (let line = 0; line < H; line += 4) pen.fillRect(0, line, W, 1.5)
  pen.restore()
}

let channel: ReturnType<typeof sheet> | null = null
/** Every set aboard is tuned to the same channel, so its picture is drawn once and kept */
function tuneIn() {
  if (channel) return channel
  const faces: Partial<Record<Star, HTMLImageElement>> = {}, texture = sheet(W * STARS.length, H, pen => STARS.forEach((kind, i) => drawSlide(pen, kind, i, faces[kind])), true, true)
  texture.repeat.x = 1 / STARS.length
  STARS.forEach((kind, i) => {
    const image = new Image()
    image.onload = () => { faces[kind] = image; drawSlide((texture.image as HTMLCanvasElement).getContext('2d')!, kind, i, image); texture.needsUpdate = true }
    image.src = `/images/monsters/${kind}.webp`
  })
  return channel = texture
}

const nothing = () => {}

/** A telly on a bracket that goes round everything aboard that wants to eat you, and what to do about each. Its middle is at `position` and it faces +Z. */
export function MonsterTV({ position, rotation, hung = 0 }: { position: [number, number, number]; rotation?: [number, number, number]; /** Metres of pole up to the ceiling. Without any, it is on a wall. */ hung?: number }) {
  const root = useRef<Group>(null), glass = useRef<MeshBasicMaterial>(null), camera = useThree(s => s.camera)
  const picture = useMemo(tuneIn, []), here = useMemo(() => [new Vector3(), new Vector3()], [])
  const frame = useMemo(() => {
    const kit = new Kit(), shell = '#24292a', edge = '#4a4d47'
    kit.stand(0, 0)
    kit.box([WIDE + 0.22, TALL + 0.24, 0.12], shell, [0, 0, -0.07])
    kit.box([WIDE * 0.7, TALL * 0.7, 0.16], shell, [0, 0, -0.18])
    for (const y of [-1, 1]) kit.box([WIDE + 0.26, 0.09, 0.15], edge, [0, y * (TALL / 2 + 0.075), -0.03])
    for (const x of [-1, 1]) kit.box([0.09, TALL + 0.24, 0.15], edge, [x * (WIDE / 2 + 0.085), 0, -0.03])
    if (hung) for (const x of [-0.7, 0.7]) { kit.tube([0.035, 0.035, hung], edge, [x, TALL * 0.2 + hung / 2, -0.24], undefined, 10); kit.box([0.26, 0.05, 0.26], edge, [x, TALL * 0.2 + hung, -0.24]) }
    else for (const x of [-0.5, 0.5]) kit.box([0.12, 0.8, 0.12], edge, [x, 0, -0.28])
    return kit.build()
  }, [hung])
  useEffect(() => () => frame.dispose(), [frame])
  useFrame(({ clock }) => {
    if (!root.current || !glass.current) return
    root.current.visible = root.current.getWorldPosition(here[0]).distanceTo(camera.getWorldPosition(here[1])) < VISIBLE
    if (!root.current.visible) return
    const t = clock.elapsedTime, page = Math.floor(t / HOLD)
    picture.offset.x = (page + MathUtils.smootherstep(t % HOLD, HOLD - SLIDE, HOLD)) % STARS.length / STARS.length
    // Ship's power
    const dip = Math.sin(t * 0.41) + Math.sin(t * 1.27) > 1.82 ? 0.72 : 1
    glass.current.color.setScalar(dip * (0.97 + Math.sin(t * 11) * 0.03))
  })
  return <group ref={root} name="monster-tv" position={position} rotation={rotation}>
    <mesh geometry={frame} castShadow raycast={nothing}><meshStandardMaterial vertexColors metalness={0.5} roughness={0.55} /></mesh>
    <mesh position={[0, 0, 0.002]} raycast={nothing}><planeGeometry args={[WIDE, TALL]} /><meshBasicMaterial ref={glass} map={picture} toneMapped={false} /></mesh>
    <mesh position={[WIDE / 2 + 0.085, -TALL / 2 - 0.07, 0.05]} raycast={nothing}><circleGeometry args={[0.016, 12]} /><meshBasicMaterial color={THEME.warn} toneMapped={false} /></mesh>
  </group>
}
