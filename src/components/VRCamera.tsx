import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Text } from './GameText'
import { MathUtils, PerspectiveCamera, Quaternion, SRGBColorSpace, Vector3, WebGLRenderTarget } from 'three'
import type { Group, Mesh, MeshBasicMaterial, Object3D, Scene, ShaderMaterial, WebGLRenderer } from 'three'
import { toast } from 'sonner'
import { uiClick } from '@/lib/uiAudio'
import { cameraRoom, CONTROLS, DEFAULT_SETUP, FOV, fovAt, fovSlide, nextView, pressed, TRACK, type CameraSetup, type Control } from '@/lib/cameraControls'
import { playShutterSound } from '@/lib/gameSounds'
import { firstPersonOnly, nameTags } from '@/lib/filming'
import { FRAME_RATE, MAX_SECONDS, savePhoto, startRecording, type Clip, type Recording } from '@/lib/videoRecorder'
import { limbs } from '@/lib/limbs'
import { OwnBody } from './RemoteVRPlayers'

/** Just the picture on the camera's little screen, until something is being recorded */
const PREVIEW = { width: 480, height: 270, rate: 15 }
/** A headset already draws everything twice, once for each eye, so it films a little smaller */
const VIDEO = { screen: { width: 1280, height: 720 }, headset: { width: 960, height: 540 } }
const PHOTO = { width: 1920, height: 1080 }
/** Reach of a hand around the middle of the camera, and of a fingertip around its red button */
const GRAB = 0.21, PRESS = 0.034
const BUTTON = new Vector3(0.103, 0.012, 0.047)
/** On a computer it is held up in front of the face; the lens still points where the player looks. */
const ON_SCREEN = new Vector3(0.2, -0.05, -0.52)
/** In first person it floats here, low and to the left, turned towards the player */
const BESIDE = new Vector3(-0.24, -0.34, -0.5)
/** A selfie is taken from beyond the camera, as if it were on a stick, so the player fits in the picture */
const STICK = { hand: 0.32, screen: 0.5 }
const VIEW = 2, NOBODY = null
type Holder = 0 | 1 | typeof VIEW | typeof NOBODY
type Take = 'ready' | 'recording' | 'saving'

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
const UP = new Vector3(0, 1, 0)
const ABOUT_FACE = new Quaternion().setFromAxisAngle(UP, Math.PI)

/** The renderer finishes pictures for a target marked like this exactly as it does for the screen, so filming needs no second set of shaders. */
function makeTarget() {
  const target = new WebGLRenderTarget(PREVIEW.width, PREVIEW.height, { samples: 4 }) as WebGLRenderTarget & { isXRRenderTarget: boolean }
  target.texture.colorSpace = SRGBColorSpace
  target.texture.internalFormat = 'RGBA8'
  target.isXRRenderTarget = true
  return target
}

/**
 * Draws the world as the lens sees it: the player's whole body, but not their floating arms or the
 * camera itself. Through the player's own eyes (no `body`) it is the other way round.
 */
function film(gl: WebGLRenderer, scene: Scene, lens: PerspectiveCamera, target: WebGLRenderTarget, prop: Object3D, body: Object3D | null) {
  const { xr, shadowMap } = gl
  const before = { target: gl.getRenderTarget(), xr: xr.enabled, shadows: shadowMap.autoUpdate }
  const hidden = [prop, ...body ? firstPersonOnly : []].filter(item => item.visible)
  const tags = [...nameTags].map(tag => ({ tag, was: tag.quaternion.clone() }))
  const facing = lens.getWorldQuaternion(new Quaternion())
  hidden.forEach(item => { item.visible = false })
  tags.forEach(({ tag }) => { tag.parent?.getWorldQuaternion(tag.quaternion).invert().multiply(facing) })
  if (body) body.visible = true
  xr.enabled = false; shadowMap.autoUpdate = false
  try {
    gl.setRenderTarget(target)
    gl.render(scene, lens)
  } finally {
    gl.setRenderTarget(before.target)
    xr.enabled = before.xr; shadowMap.autoUpdate = before.shadows
    if (body) body.visible = false
    hidden.forEach(item => { item.visible = true })
    tags.forEach(({ tag, was }) => { tag.quaternion.copy(was) })
  }
}

/**
 * A video camera to carry around. In a headset the left controller's Y button brings it to the hand
 * and gripping it picks it up; on a computer V takes it out and B shoots. The panel under its screen
 * picks where it films from, video or photo, selfie, and how wide it sees.
 */
export function VRCamera({ controllers, fingerVisuals, active, hidden, map, hand }: {
  controllers: Group[]
  fingerVisuals: RefObject<Array<Array<Group | null>>>
  active: boolean
  /** Keeps filming, but out of the player's way */
  hidden: boolean
  map: string
  /** Tells the rest of the game which hand is busy with the camera */
  hand: RefObject<number | null>
}) {
  const { gl } = useThree()
  const [out, setOut] = useState(false)
  const [take, setTake] = useState<Take>('ready')
  const [seconds, setSeconds] = useState(0)
  const [notice, setNotice] = useState('')
  const prop = useRef<Group>(null)
  const body = useRef<Group>(null)
  const dots = useRef<Group>(null)
  const flash = useRef<Mesh>(null)
  const [setup, setSetup] = useState<CameraSetup>(DEFAULT_SETUP)
  const lens = useMemo(() => new PerspectiveCamera(FOV.start, PREVIEW.width / PREVIEW.height, 0.04, 160), [])
  const target = useMemo(makeTarget, [])
  const recording = useRef<Recording | null>(null)
  const state = useRef({
    setup: DEFAULT_SETUP, snap: false, flash: 0, sliding: [false, false], yaw: 0, jump: true,
    out: false, holder: NOBODY as Holder, take: 'ready' as Take, startedAt: 0, nextFrame: 0, seconds: 0,
    grips: [false, false], triggers: [true, true], touches: [false, false], summon: false, presenting: false, moved: false,
    buffers: [] as Uint8Array[], reading: 0, sent: 0, shown: 0,
    grabAt: new Vector3(), grabTurn: new Quaternion(),
  })
  const scratch = useMemo(() => ({ hand: new Vector3(), turn: new Quaternion(), head: new Vector3(), ahead: new Vector3(), tip: new Vector3(), spot: new Vector3(), aim: new Vector3() }), [])

  const say = (text: string) => setNotice(text)
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 5000)
    return () => clearTimeout(timer)
  }, [notice])

  const holdWith = (holder: Holder) => {
    state.current.holder = holder
    hand.current = holder === 0 || holder === 1 ? holder : null
  }
  const setPhase = (phase: Take) => { state.current.take = phase; setTake(phase) }

  const begin = () => {
    const now = state.current, size = gl.xr.isPresenting ? VIDEO.headset : VIDEO.screen
    if (!now.out || now.take !== 'ready') return
    try {
      recording.current = startRecording(size.width, size.height)
    } catch (error) {
      say('CANNOT RECORD HERE')
      toast.error(error instanceof Error ? error.message : 'Could not start recording')
      return
    }
    target.setSize(size.width, size.height)
    now.buffers = [0, 1].map(() => new Uint8Array(size.width * size.height * 4))
    now.reading = 0; now.sent = 0; now.shown = 0; now.nextFrame = 0; now.startedAt = performance.now(); now.seconds = 0
    setSeconds(0); say('')
    setPhase('recording')
    uiClick()
  }
  const finish = async () => {
    const reel = recording.current
    if (!reel || state.current.take !== 'recording') return
    setPhase('saving')
    uiClick()
    let clip: Clip | null = null
    try { clip = await reel.stop() } catch { /* Told below */ }
    recording.current = null
    target.setSize(PREVIEW.width, PREVIEW.height)
    setPhase('ready')
    if (clip) { say('SENT TO DOWNLOADS'); toast.success('Tape saved to your Downloads', { description: `${clip.name} · ${clock(clip.seconds ?? 0)}` }) }
    else { say('NOTHING RECORDED'); toast.error('The tape came out blank', { description: 'Nothing was saved. Roll it again.' }) }
  }
  const shoot = () => {
    const now = state.current
    if (now.take === 'recording') void finish()
    else if (!now.setup.photo) begin()
    else if (now.out && now.take === 'ready') { now.snap = true; setPhase('saving') }
  }
  /** The frame loop has just been asked for a photo: take it, then send it off. */
  const takePhoto = (scene: Scene, group: Group) => {
    const now = state.current, big = makeTarget(), pixels = new Uint8Array(PHOTO.width * PHOTO.height * 4)
    now.snap = false; now.flash = 1
    playShutterSound()
    big.setSize(PHOTO.width, PHOTO.height)
    film(gl, scene, lens, big, group, now.setup.view === 'first' ? null : body.current)
    void gl.readRenderTargetPixelsAsync(big, 0, 0, PHOTO.width, PHOTO.height, pixels)
      .then(() => savePhoto(pixels, PHOTO.width, PHOTO.height)).catch(() => null)
      .then(photo => {
        big.dispose()
        if (state.current.take === 'saving') setPhase('ready')
        if (photo) { say('PHOTO SENT TO DOWNLOADS'); toast.success('Photo sent to your Downloads', { description: photo.name }) }
        else { say('NO PHOTO TAKEN'); toast.error('The photo came out blank', { description: 'Nothing was saved. Take it again.' }) }
      })
  }

  const change = (next: Partial<CameraSetup>) => {
    const now = state.current
    // A video in progress is finished before the camera turns into a photo camera
    if (next.photo !== undefined && now.take !== 'ready') return
    if (next.view && next.view !== now.setup.view) now.jump = true
    now.setup = { ...now.setup, ...next }
    lens.fov = now.setup.fov
    lens.updateProjectionMatrix()
    setSetup(now.setup)
  }
  const press = (control: Control) => {
    const { selfie } = state.current.setup
    uiClick()
    if (control === 'video' || control === 'photo') change({ photo: control === 'photo' })
    // A selfie is the player pointing the camera at themselves, so it has to be in their hands
    else if (control === 'selfie') change({ selfie: !selfie, view: 'hand' })
    else change({ view: control, selfie: false })
  }

  const show = (visible: boolean) => { state.current.out = visible; setOut(visible); if (!visible) holdWith(NOBODY) }
  const putAway = () => { void finish(); if (state.current.snap) { state.current.snap = false; setPhase('ready') } show(false) }

  // The page and the frame loop both need the newest version of these
  const actions = useRef({ shoot, finish, putAway, show, press, change, takePhoto })
  useEffect(() => { actions.current = { shoot, finish, putAway, show, press, change, takePhoto } })

  useEffect(() => {
    if (!active) return
    const down = (event: KeyboardEvent) => {
      if (event.repeat || event.ctrlKey || event.metaKey || event.altKey || gl.xr.isPresenting) return
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName))) return
      const key = event.key.toLowerCase(), now = state.current
      if (key === 'v') {
        uiClick()
        if (now.out && now.holder === VIEW) actions.current.putAway()
        else { actions.current.show(true); holdWith(VIEW) }
      }
      if (!now.out) return
      if (key === 'b') actions.current.shoot()
      if (key === 'n') actions.current.press(nextView(now.setup.view))
      if (key === 'p') actions.current.press(now.setup.photo ? 'video' : 'photo')
      if (key === 'j') actions.current.press('selfie')
    }
    // Held down, these keep zooming
    const zoom = (event: KeyboardEvent) => {
      const { out, setup: { fov } } = state.current
      if (!out || gl.xr.isPresenting || (event.key !== '[' && event.key !== ']')) return
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName))) return
      actions.current.change({ fov: MathUtils.clamp(fov + (event.key === '[' ? -4 : 4), FOV.min, FOV.max) })
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keydown', zoom)
    // Leaving the game saves what was filmed so far
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keydown', zoom); actions.current.putAway() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active, gl])
  useEffect(() => { state.current.moved = true; state.current.jump = true }, [map])
  const room = useRef(cameraRoom(map))
  useEffect(() => { room.current = cameraRoom(map) }, [map])
  useEffect(() => () => target.dispose(), [target])

  useFrame(({ scene, camera }, delta) => {
    const group = prop.current, now = state.current
    if (!group || !active) return
    const inHeadset = gl.xr.isPresenting, time = performance.now()
    if (inHeadset !== now.presenting) {
      now.presenting = inHeadset
      void actions.current.finish()
      if (now.out && inHeadset) { holdWith(NOBODY); now.moved = true }
      else if (now.out) holdWith(VIEW)
    }
    camera.getWorldPosition(scratch.head)
    camera.getWorldDirection(scratch.ahead)
    // Looking straight up or down says nothing about which way they face
    if (Math.hypot(scratch.ahead.x, scratch.ahead.z) > 0.12) now.yaw = Math.atan2(-scratch.ahead.x, -scratch.ahead.z)
    const yaw = now.yaw, { view, selfie } = now.setup

    if (inHeadset) controllers.forEach((controller, i) => {
      const source = controller.userData.inputSource as XRInputSource | undefined
      const buttons = controller.visible ? source?.gamepad?.buttons : undefined
      controller.getWorldPosition(scratch.hand); controller.getWorldQuaternion(scratch.turn)

      // Y is the upper face button on the left controller
      if (source?.handedness === 'left') {
        const pressed = !!buttons?.[5]?.pressed && !!limbs.arms[0] // Without that arm, it is how the arm gets about
        if (pressed && !now.summon && now.holder === NOBODY) {
          uiClick()
          if (now.out && now.take === 'ready' && (view === 'first' || group.position.distanceTo(scratch.hand) < 0.45)) actions.current.show(false)
          else {
            actions.current.show(true)
            group.position.set(0, 0.06, -0.24).applyAxisAngle(UP, yaw).add(scratch.hand)
            group.quaternion.setFromAxisAngle(UP, yaw)
          }
        }
        now.summon = pressed
      }

      const grip = (buttons?.[1]?.value ?? 0) > 0.65, trigger = buttons?.[0]?.value ?? 0
      if (now.out && grip && !now.grips[i] && now.holder !== i && group.position.distanceTo(scratch.hand) < GRAB) {
        holdWith(i as 0 | 1)
        scratch.turn.invert()
        now.grabAt.copy(group.position).sub(scratch.hand).applyQuaternion(scratch.turn)
        now.grabTurn.copy(scratch.turn).multiply(group.quaternion)
        now.triggers[i] = true // A trigger already squeezed has to be let go first
        uiClick()
      }
      if (now.holder === i && !grip) holdWith(NOBODY)
      now.grips[i] = grip
      if (now.holder === i) {
        controller.getWorldQuaternion(scratch.turn)
        group.position.copy(now.grabAt).applyQuaternion(scratch.turn).add(scratch.hand)
        group.quaternion.copy(scratch.turn).multiply(now.grabTurn)
        if (trigger > 0.75 && !now.triggers[i]) { now.triggers[i] = true; actions.current.shoot() }
        else if (trigger < 0.35) now.triggers[i] = false
      }
    })
    else if (now.holder === VIEW) {
      camera.getWorldQuaternion(group.quaternion)
      group.position.copy(ON_SCREEN).applyQuaternion(group.quaternion).add(scratch.head)
    }

    // Through the player's eyes, the camera itself keeps up with them too
    if (view === 'first' && now.out && now.holder === NOBODY) {
      scratch.spot.copy(BESIDE).applyAxisAngle(UP, yaw).add(scratch.head)
      group.position.lerp(scratch.spot, now.moved ? 1 : 1 - Math.exp(-7 * delta))
      group.lookAt(scratch.head)
      now.moved = false
    }

    // Left behind on another map, or in front of a desk: bring it along
    if (now.moved) {
      now.moved = false
      if (now.out && now.holder === NOBODY) {
        group.position.set(0, -0.25, -0.6).applyAxisAngle(UP, yaw).add(scratch.head)
        group.quaternion.setFromAxisAngle(UP, yaw)
      }
    }
    if (!now.out) return
    group.updateMatrixWorld()

    // ---- Where the picture is taken from
    if (view === 'first') { lens.position.copy(scratch.head); camera.getWorldQuaternion(lens.quaternion) }
    else if (view === 'hand') {
      const onScreen = now.holder === VIEW
      group.localToWorld(lens.position.set(0, 0.012, selfie ? -(onScreen ? STICK.screen : STICK.hand) : -0.12))
      lens.quaternion.copy(group.quaternion)
      if (selfie) {
        lens.quaternion.multiply(ABOUT_FACE)
        // Held off to the side of the screen, it still aims at the player
        if (onScreen) lens.lookAt(scratch.aim.copy(scratch.head).setY(scratch.head.y + 0.16))
      }
    } else {
      // Facing the player from in front, or following behind their shoulder, and never outside the walls
      const front = view === 'second'
      scratch.spot.set(front ? 0 : 0.3, front ? 0.1 : 0.5, front ? -2.2 : 2.3).applyAxisAngle(UP, yaw)
      room.current(scratch.head, scratch.spot)
      const follow = now.jump ? 1 : 1 - Math.exp(-6 * delta)
      lens.position.lerp(scratch.spot.add(scratch.head), follow)
      scratch.aim.set(0, front ? -0.25 : -0.1, front ? 0 : -2).applyAxisAngle(UP, yaw).add(scratch.head)
      lens.lookAt(scratch.aim)
    }
    now.jump = false

    // The red button, pressed with a fingertip of the other hand
    if (inHeadset) controllers.forEach((controller, i) => {
      const finger = fingerVisuals.current[i]?.[1]
      let touching = false, sliding = false, control: Control | null = null
      if (finger && controller.visible && now.holder !== i) {
        finger.updateWorldMatrix(true, false)
        group.worldToLocal(finger.localToWorld(scratch.tip.set(0, 0, -0.11)))
        touching = scratch.tip.distanceTo(BUTTON) < PRESS
        const { x, y, z } = scratch.tip
        if (!touching && Math.abs(z - PANEL_FACE) < 0.022) {
          sliding = now.sliding[i] || (!now.touches[i] && onSlider(x, y))
          if (!sliding) control = pressed(x, y)
          if (sliding && fovAt(x) !== now.setup.fov) actions.current.change({ fov: fovAt(x) })
        }
      }
      if (touching && !now.touches[i]) actions.current.shoot()
      if (control && !now.touches[i]) actions.current.press(control)
      now.touches[i] = touching || sliding || !!control
      now.sliding[i] = sliding
    })

    const live = now.take === 'recording'
    if (dots.current) dots.current.visible = live
    if (live) {
      const passed = Math.floor((time - now.startedAt) / 1000)
      if (passed !== now.seconds) { now.seconds = passed; setSeconds(passed) }
      if (passed >= MAX_SECONDS || !recording.current?.running()) void actions.current.finish()
    }

    now.flash = Math.max(0, now.flash - delta * 5)
    if (flash.current) { flash.current.visible = now.flash > 0; (flash.current.material as MeshBasicMaterial).opacity = now.flash }
    if (now.snap) { actions.current.takePhoto(scene, group); return }

    // Filming draws the whole world again, so it only happens as often as the video needs
    if (time < now.nextFrame - 2) return
    now.nextFrame = Math.max(time, now.nextFrame + 1000 / (live ? FRAME_RATE : PREVIEW.rate))
    film(gl, scene, lens, target, group, view === 'first' ? null : body.current)

    const reel = recording.current, buffer = live && reel?.running() ? now.buffers.pop() : undefined
    if (!reel || !buffer) return // Both buffers still on their way back: skip a frame rather than fall behind
    const order = ++now.sent
    void gl.readRenderTargetPixelsAsync(target, 0, 0, reel.width, reel.height, buffer).then(() => {
      if (recording.current !== reel) return
      if (order > now.shown) {
        if (!now.shown) now.startedAt = performance.now()
        now.shown = order; reel.frame(buffer)
      }
      now.buffers.push(buffer)
    }).catch(() => { if (recording.current === reel) now.buffers.push(buffer) })
  })

  const onClick = (run: () => void) => (event: { stopPropagation: () => void }) => { event.stopPropagation(); run() }
  const inHeadset = gl.xr.isPresenting
  const line = take === 'recording' ? `REC ${clock(seconds)}` : take === 'saving' ? 'SAVING' : notice || (setup.photo ? inHeadset ? 'TRIGGER TAKES A PHOTO' : 'B TAKES A PHOTO' : inHeadset ? 'TRIGGER RECORDS' : 'B RECORDS / CLICK TO SET DOWN')
  return <>
    <group ref={prop} name="video-camera" visible={out && !hidden}>
      {out && <CameraModel
        picture={target}
        recording={take === 'recording'}
        dots={dots}
        flash={flash}
        setup={setup}
        onControl={press}
        onFov={fov => change({ fov })}
        line={line}
        onBody={onClick(() => { if (gl.xr.isPresenting) return; uiClick(); holdWith(state.current.holder === VIEW ? NOBODY : VIEW) })}
        onRecord={onClick(shoot)}
      />}
    </group>
    <group ref={body} visible={false}>{out && <Suspense fallback={null}><OwnBody /></Suspense>}</group>
  </>
}

/** Front of the panel under the screen, and the bar on it that sets how wide the lens sees */
const PANEL_FACE = 0.042
const onSlider = (x: number, y: number) => Math.abs(y - TRACK.y) < 0.021 && x > TRACK.from - 0.015 && x < TRACK.to + 0.015

const SHOW_PICTURE = {
  vertexShader: 'varying vec2 spot; void main() { spot = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  // The picture is already finished, colours and all, so it goes on the screen untouched
  fragmentShader: 'uniform sampler2D picture; uniform float mirror; varying vec2 spot; void main() { gl_FragColor = vec4(texture2D(picture, vec2(mix(spot.x, 1.0 - spot.x, mirror), spot.y)).rgb, 1.0); }',
}

type Press = (event: { stopPropagation: () => void }) => void

/** The lens looks down -Z; the screen and the red button face whoever holds it. */
function CameraModel({ picture, recording, dots, flash, setup, line, onControl, onFov, onBody, onRecord }: { picture: WebGLRenderTarget; recording: boolean; dots: RefObject<Group | null>; flash: RefObject<Mesh | null>; setup: CameraSetup; line: string; onControl: (control: Control) => void; onFov: (fov: number) => void; onBody: Press; onRecord: Press }) {
  const uniforms = useMemo(() => ({ picture: { value: picture.texture }, mirror: { value: 0 } }), [picture])
  const screen = useRef<ShaderMaterial>(null)
  const button = useRef<Mesh>(null)
  // People expect to see themselves as in a mirror; what is saved is the right way round
  useFrame(() => { if (screen.current) screen.current.uniforms.mirror.value = setup.selfie ? 1 : 0 })
  useFrame((_, delta) => { if (button.current) button.current.position.z = MathUtils.damp(button.current.position.z, recording ? 0.041 : 0.047, 18, delta) })
  return <group>
    <group onClick={onBody}>
      <mesh castShadow><boxGeometry args={[0.27, 0.156, 0.08]} /><meshStandardMaterial color="#4a555e" roughness={0.6} metalness={0.15} /></mesh>
      <mesh position={[0, 0.054, -0.001]}><boxGeometry args={[0.272, 0.012, 0.082]} /><meshStandardMaterial color="#d9a441" roughness={0.5} metalness={0.4} /></mesh>
      {/* Handle over the top */}
      {[-0.075, 0.075].map(x => <mesh key={x} position={[x, 0.097, 0]}><boxGeometry args={[0.02, 0.042, 0.03]} /><meshStandardMaterial color="#14181b" roughness={0.7} /></mesh>)}
      <mesh position={[0, 0.121, 0]} rotation={[0, 0, Math.PI / 2]} castShadow><capsuleGeometry args={[0.014, 0.15, 6, 12]} /><meshStandardMaterial color="#14181b" roughness={0.8} /></mesh>
      {/* Rubber grips */}
      {[-1, 1].map(side => <mesh key={side} position={[side * 0.139, -0.012, 0]} castShadow><capsuleGeometry args={[0.02, 0.09, 6, 12]} /><meshStandardMaterial color="#0f1214" roughness={0.95} /></mesh>)}
      {/* Lens */}
      <group position={[0, 0.012, -0.04]} rotation={[Math.PI / 2, 0, 0]}>
        <mesh position={[0, -0.018, 0]} castShadow><cylinderGeometry args={[0.052, 0.056, 0.036, 32]} /><meshStandardMaterial color="#14181b" roughness={0.45} metalness={0.5} /></mesh>
        <mesh position={[0, -0.052, 0]} castShadow><cylinderGeometry args={[0.046, 0.044, 0.04, 32]} /><meshStandardMaterial color="#2b3238" roughness={0.5} metalness={0.5} /></mesh>
        <mesh position={[0, -0.038, 0]}><cylinderGeometry args={[0.0475, 0.0475, 0.005, 32]} /><meshStandardMaterial color="#d9a441" roughness={0.4} metalness={0.5} /></mesh>
        <mesh position={[0, -0.0725, 0]}><cylinderGeometry args={[0.036, 0.036, 0.003, 32]} /><meshStandardMaterial color="#0a1a2a" roughness={0.05} metalness={0.9} /></mesh>
        <mesh position={[0.012, -0.0745, 0.012]}><cylinderGeometry args={[0.006, 0.006, 0.002, 12]} /><meshBasicMaterial color="#b9dcff" /></mesh>
      </group>
      {/* Screen */}
      <mesh position={[-0.026, 0.004, 0.041]}><boxGeometry args={[0.202, 0.122, 0.004]} /><meshStandardMaterial color="#050607" roughness={0.4} /></mesh>
      <mesh position={[-0.026, 0.009, 0.0438]}><planeGeometry args={[0.192, 0.108]} /><shaderMaterial ref={screen} uniforms={uniforms} vertexShader={SHOW_PICTURE.vertexShader} fragmentShader={SHOW_PICTURE.fragmentShader} /></mesh>
      <mesh ref={flash} visible={false} raycast={() => {}} position={[-0.026, 0.009, 0.0442]}><planeGeometry args={[0.192, 0.108]} /><meshBasicMaterial color="#ffffff" transparent toneMapped={false} /></mesh>
      <mesh position={[-0.026, -0.063, 0.042]}><planeGeometry args={[0.202, 0.018]} /><meshBasicMaterial color={recording ? '#6d0f16' : '#0b1013'} /></mesh>
      <Suspense fallback={null}><Text raycast={() => {}} position={[-0.026, -0.063, 0.0435]} fontSize={0.0095} color="#fefefe" anchorX="center" anchorY="middle">{line}</Text></Suspense>
    </group>
    <ControlPanel setup={setup} busy={recording} onControl={onControl} onFov={onFov} />
    {/* Record button */}
    <group onClick={onRecord}>
      <mesh position={[BUTTON.x, BUTTON.y, 0.041]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.023, 0.023, 0.006, 28]} /><meshStandardMaterial color="#c9ced2" roughness={0.3} metalness={0.8} /></mesh>
      <mesh ref={button} position={[BUTTON.x, BUTTON.y, 0.047]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.018, 0.018, 0.012, 28]} /><meshStandardMaterial color={setup.photo ? '#f2f5f7' : '#e3202e'} emissive={setup.photo ? '#9fb0bc' : '#e3202e'} emissiveIntensity={recording ? 1.1 : 0.35} roughness={0.4} /></mesh>
    </group>
    {/* Recording lights: one for whoever is in the shot, one for whoever films */}
    <group ref={dots} visible={false}>
      <mesh position={[-0.098, 0.028, -0.043]}><sphereGeometry args={[0.014, 16, 12]} /><meshBasicMaterial color="#ff1a2b" toneMapped={false} /></mesh>
      <mesh position={[-0.11, 0.051, 0.0445]}><circleGeometry args={[0.0065, 20]} /><meshBasicMaterial color="#ff1a2b" toneMapped={false} /></mesh>
    </group>
  </group>
}

const LABELS: Record<Control, string> = { hand: 'HAND', first: '1ST', second: '2ND', third: '3RD', video: 'VIDEO', photo: 'PHOTO', selfie: 'SELFIE' }

function ControlPanel({ setup, busy, onControl, onFov }: { setup: CameraSetup; busy: boolean; onControl: (control: Control) => void; onFov: (fov: number) => void }) {
  const face = useRef<Mesh>(null)
  const spot = useMemo(() => new Vector3(), [])
  const sliding = useRef(false)
  // Letting go of the mouse anywhere lets go of the bar
  useEffect(() => {
    const stop = () => { sliding.current = false }
    window.addEventListener('pointerup', stop)
    return () => window.removeEventListener('pointerup', stop)
  }, [])
  /** Mouse position in the camera's own space */
  const at = (point: Vector3) => face.current!.parent!.worldToLocal(spot.copy(point))
  const isOn = (control: Control) => control === 'video' ? !setup.photo : control === 'photo' ? setup.photo : control === 'selfie' ? setup.selfie : setup.view === control && !setup.selfie
  const handle = TRACK.from + fovSlide(setup.fov) * (TRACK.to - TRACK.from)
  return <group>
    <mesh position={[0, -0.148, 0.03]} castShadow><boxGeometry args={[0.27, 0.136, 0.02]} /><meshStandardMaterial color="#1b2126" roughness={0.7} metalness={0.2} /></mesh>
    <mesh
      ref={face}
      name="camera-panel"
      position={[0, -0.148, 0.0405]}
      onClick={event => event.stopPropagation()}
      onPointerDown={event => {
        event.stopPropagation()
        const { x, y } = at(event.point), control = pressed(x, y)
        if (onSlider(x, y)) { sliding.current = true; onFov(fovAt(x)) } else if (control) onControl(control)
      }}
      onPointerMove={event => { if (sliding.current) { event.stopPropagation(); onFov(fovAt(at(event.point).x)) } }}
    ><planeGeometry args={[0.266, 0.132]} /><meshBasicMaterial color="#0b1013" /></mesh>
    {CONTROLS.map(({ id, x, y, width, height }) => {
      const on = isOn(id), dim = busy && (id === 'video' || id === 'photo') && !on
      return <group key={id} position={[x, y, PANEL_FACE - 0.001]}>
        <mesh raycast={() => {}}><planeGeometry args={[width, height]} /><meshBasicMaterial color={on ? '#d9a441' : '#2b343b'} toneMapped={false} /></mesh>
        <Suspense fallback={null}><Text raycast={() => {}} position={[0, 0, 0.001]} fontSize={0.013} color={on ? '#0b1013' : dim ? '#6c7880' : '#fefefe'} anchorX="center" anchorY="middle">{LABELS[id]}</Text></Suspense>
      </group>
    })}
    <group position={[0, TRACK.y, PANEL_FACE - 0.001]}>
      <Suspense fallback={null}>
        <Text raycast={() => {}} position={[-0.126, 0, 0.001]} fontSize={0.013} color="#fefefe" anchorX="left" anchorY="middle">FOV</Text>
        <Text raycast={() => {}} position={[0.127, 0, 0.001]} fontSize={0.013} color="#fefefe" anchorX="right" anchorY="middle">{`${setup.fov}°`}</Text>
      </Suspense>
      <mesh raycast={() => {}} position={[(TRACK.from + TRACK.to) / 2, 0, 0]}><planeGeometry args={[TRACK.to - TRACK.from, 0.008]} /><meshBasicMaterial color="#3d4850" toneMapped={false} /></mesh>
      <mesh raycast={() => {}} position={[(TRACK.from + handle) / 2, 0, 0.0005]}><planeGeometry args={[Math.max(0.001, handle - TRACK.from), 0.008]} /><meshBasicMaterial color="#d9a441" toneMapped={false} /></mesh>
      <mesh raycast={() => {}} position={[handle, 0, 0.003]}><boxGeometry args={[0.012, 0.028, 0.006]} /><meshBasicMaterial color="#fefefe" toneMapped={false} /></mesh>
    </group>
  </group>
}
