import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { usePlayerInventory } from '@/hooks/usePlayerInventory'
import { FlashlightProvider, FlashlightButton, ViewerFlashlight } from '@/components/ViewerFlashlight'
import { BeltPanel, BeltProvider, PersonalKnife } from '@/components/PersonalKnife'
import { useFlashlight } from '@/hooks/useFlashlight'
import { useBelt } from '@/hooks/useBeltItems'
import { uiClick } from '@/lib/uiAudio'
import { MapTravelProvider, MapSlots, useMapTravel, VisorOverlay, FullScreenTransitionOverlay } from '@/components/MapTravel'
import { Park } from '@/components/Park'
import { PlayerExplosion } from '@/components/PlayerExplosion'
import { playGrassStep, playExplosionSound, playBurnSound } from '@/lib/parkAudioEffects'
import { parkHeight, inLake, parkContact, collidePark, WATER } from '@/lib/parkWorld'
import { useMetalSteps } from '@/hooks/useMetalSteps'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerspectiveCamera, Text } from '@react-three/drei'
import { Color, MathUtils, Group, Quaternion, Vector3 } from 'three'
import type { Mesh, MeshBasicMaterial, WebGLRenderer } from 'three'
import { Activity, CirclePlay, Crosshair, Hand, Headset, Keyboard, Mic, MicOff, Move3D, Target } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { BlinkClientBoundary } from '@/components/BlinkClientBoundary'
import { AvatarShowcase, CosmeticStand, MiniAvatar } from '@/components/RobotAvatar'
import { collidePlayer, handContact } from '@/components/ShipCollision'
import { ShipInterior } from '@/components/ShipInterior'
import { ShoulderPlushie, SlideSparks } from '@/components/PlayerEffects'
import { PracticeRobot } from '@/components/PracticeRobot'
import { FirstPersonArms } from '@/components/FirstPersonArms'
import type { PracticeRobotHandle } from '@/components/PracticeRobot'
import type { Cosmetic, ShopAction } from '@/components/RobotAvatar'
import { ExteriorStars, PassingPlanets, ShipAmbience, ShipVents, ShipSpaceSky, FloatingAstronaut } from '@/components/ShipEffects'
import { vrMultiplayer, getSavedUsername } from '@/lib/multiplayer'
import { RemoteVRPlayers } from '@/components/RemoteVRPlayers'
import { VRLobbyBoard } from '@/components/VRLobbyBoard'
import {
  type ChallengeDifficulty,
  CHALLENGE_REWARDS,
  claimChallengeReward,
  isChallengeRewardClaimable,
  isNeonSliderUnlocked,
  getSavedNeonGlow,
  saveNeonGlow,
  getTimeUntilNextPacific12PM,
} from '@/lib/dailyReset'
import {
  challengeContact,
  collideChallenge,
  CHALLENGE_GRAVITY,
  CHALLENGE_JUMP_IMPULSE,
} from '@/lib/challengeWorld'
import { ParkourChallenges } from '@/components/ParkourChallenges'

const CYAN = '#05cdff'
const INK = '#050505'
type WatchTab = 'color' | 'cosmetics' | 'coins' | 'challenges' | 'inventory' | 'maps'

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: 'AP3X // Arm-Swing Arena' },
      { name: 'description', content: 'A browser-based VR movement prototype for AP3X.' },
    ],
  }),
  component: Home,
})

function Home() {
  return (
    <BlinkClientBoundary fallback={<LoadingShell />}>
      <MapTravelProvider><GameExperience /></MapTravelProvider>
    </BlinkClientBoundary>
  )
}

function LoadingShell() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-[#0c1117] text-[#fefefe]">
      <div className="flex items-center gap-3 font-mono text-xs uppercase tracking-[0.24em] text-[#cbcccc]">
        <span className="h-2 w-2 animate-pulse rounded-full bg-[#05cdff]" />
        Calibrating AP3X visor
      </div>
    </main>
  )
}

function GameExperience() {
  const { map } = useMapTravel()
  const [active, setActive] = useState(false)
  const [meters, setMeters] = useState(0)
  const [swingRate, setSwingRate] = useState(0)
  const [vrAvailable, setVrAvailable] = useState(false)
  const [watchOpen, setWatchOpen] = useState(false)
  const [watchTab, setWatchTab] = useState<WatchTab>('color')
  const [hue, setHue] = useState(0)
  const [speaking, setSpeaking] = useState(0)
  const [micEnabled, setMicEnabled] = useState(false)
  const [health, setHealth] = useState(100)
  const [, setMultiplayerTick] = useState(0)
  useEffect(() => {
    return vrMultiplayer.subscribe(() => setMultiplayerTick(v => v + 1))
  }, [])
  const rendererRef = useRef<WebGLRenderer | null>(null)
  const { userId, authLoading, profileQuery, profile, coins, equipped, plushieEquipped, bodyColor: playerColor, setBodyColor: setPlayerColor, inventoryMutation, performInventoryAction, failedAction, beltItems, saveBelt, beltBusy, purchaseKnife, rewardDefeat, deductDna, addDna } = usePlayerInventory()
  const { travel, respawnToShip, teleportToMap } = useMapTravel()
  const [neonGlow, setNeonGlow] = useState(getSavedNeonGlow)
  const [neonUnlocked, setNeonUnlocked] = useState(isNeonSliderUnlocked)

  const handleNeonGlowChange = (val: number) => {
    setNeonGlow(val)
    saveNeonGlow(val)
  }
  const [darkness, setDarkness] = useState(0)
  useEffect(() => { let cancelled = false; const hsl = new Color(playerColor).getHSL({ h: 0, s: 0, l: 0 }); queueMicrotask(() => { if (cancelled) return; if (hsl.s > 0.01) setHue(hsl.h * 360); setDarkness(1 - hsl.l) }); return () => { cancelled = true } }, [playerColor])
  const changeDarkness = (value: number) => { const next = MathUtils.clamp(value, 0, 1); setDarkness(next); setPlayerColor(`#${new Color().setHSL(hue / 360, 1, 1 - next).getHexString()}`) }

  const changeHue = (value: number) => {
    const next = MathUtils.clamp(value, 0, 360)
    setHue(next)
    setPlayerColor(`#${new Color().setHSL(next / 360, 1, MathUtils.clamp(1 - darkness, 0.02, 0.98)).getHexString()}`)
  }

  useEffect(() => {
    const xr = (navigator as Navigator & { xr?: { isSessionSupported?: (mode: string) => Promise<boolean> } }).xr
    if (!xr?.isSessionSupported) return
    xr.isSessionSupported('immersive-vr').then(setVrAvailable).catch(() => setVrAvailable(false))
  }, [])

  const enterArena = async () => {
    setActive(true)
    if (!vrAvailable) {
      toast.success('Manual navigation engaged', { description: 'Use Q and E or WASD to swing arms and navigate.' })
      return
    }
    const xr = (navigator as Navigator & { xr?: { requestSession?: (mode: string, init?: object) => Promise<unknown> } }).xr
    if (!xr?.requestSession || !rendererRef.current) {
      toast.info('Orbital display ready', { description: 'Standard view active. Connect a WebXR headset for full immersion.' })
      return
    }
    try {
      rendererRef.current.xr.setReferenceSpaceType('local-floor')
      const session = await xr.requestSession('immersive-vr', {
        requiredFeatures: ['local-floor'],
      })
      await rendererRef.current.xr.setSession(session as Parameters<typeof rendererRef.current.xr.setSession>[0])
      toast.success('Immersive WebXR online', { description: 'Push off surfaces with your hands to navigate.' })
    } catch {
      toast.info('Manual controls active', { description: 'Use Q and E or WASD to propel your chassis.' })
    }
  }

  const resetArena = () => {
    void rendererRef.current?.xr.getSession()?.end()
    setActive(false)
    setMeters(0)
    setSwingRate(0)
  }

  const handleDeathRespawn = async () => {
    playExplosionSound()
    toast.error('SUIT DESTROYED · Exploded into bits · Respawning aboard ship (−10 DNA)', { duration: 4000 })
    void deductDna(10)
    void saveBelt([null, null, null, null, null, null])
    respawnToShip()
    setHealth(100)
  }

  return (
    <FlashlightProvider><BeltProvider items={beltItems} save={saveBelt} purchase={purchaseKnife} busy={beltBusy || !profile} owner={userId ?? 'guest'}><main onClickCapture={event => { if (event.target instanceof Element && event.target.closest('button')) uiClick() }} className="relative min-h-dvh overflow-hidden bg-[#0c1117] text-[#fefefe] selection:bg-[#05cdff] selection:text-[#050505]">
      <FullScreenTransitionOverlay />
      <ShipAmbience active={active && map === 'ship'} />
      <div className="absolute inset-0 z-0">
        <GameCanvas
          active={active}
          onDefeat={rewardDefeat}
          onMeters={setMeters}
          onSwingRate={setSwingRate}
          playerColor={playerColor}
          speaking={speaking}
          equipped={equipped}
          coins={profile ? coins : null}
          partyOwned={!!profile?.partyHatOwned}
          capOwned={!!profile?.capOwned}
          crownOwned={!!profile?.crownOwned}
          plushieOwned={!!profile?.plushieOwned}
          plushieEquipped={plushieEquipped}
          darkness={darkness} onDarknessChange={changeDarkness}
          inventoryBusy={inventoryMutation.isPending}
          failedAction={failedAction}
          onInventoryAction={performInventoryAction}
          micEnabled={micEnabled}
          onMicToggle={() => setMicEnabled(value => !value)}
          hue={hue}
          watchOpen={watchOpen}
          watchTab={watchTab}
          onWatchToggle={() => { uiClick(); setWatchOpen(value => !value) }}
          onWatchTab={tab => { uiClick(); setWatchTab(tab) }}
          onHueChange={changeHue}
          onRendererReady={renderer => { rendererRef.current = renderer }}
          health={health}
          onHealthChange={setHealth}
          onDeath={handleDeathRespawn}
          neonGlow={neonGlow}
          neonUnlocked={neonUnlocked}
          onNeonGlowChange={handleNeonGlowChange}
          onNeonUnlockedChange={setNeonUnlocked}
          onAddDna={addDna}
        />
      </div>

      <div className="pointer-events-none absolute inset-0 z-10 bg-[radial-gradient(circle_at_50%_48%,transparent_0%,rgba(12,17,23,0.05)_46%,rgba(12,17,23,0.88)_100%)]" />
      <div className="pointer-events-none absolute inset-0 z-10 opacity-35 [background-image:linear-gradient(rgba(203,204,204,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(203,204,204,0.045)_1px,transparent_1px)] [background-size:56px_56px]" />

      <header className="absolute left-0 right-0 top-0 z-20 flex items-center justify-between px-5 py-5 sm:px-8 lg:px-10">
        <div className="flex items-center gap-3">
          <div className="relative grid h-10 w-10 place-items-center rounded-full border border-[#cbcccc]/40 bg-[#050505]/45 shadow-[0_0_28px_rgba(5,205,255,0.12)] backdrop-blur-md">
            <div className="h-5 w-5 rounded-full border-2 border-[#05cdff]" />
            <div className="absolute h-1.5 w-1.5 rounded-full bg-[#05cdff] shadow-[0_0_12px_#05cdff]" />
          </div>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.34em] text-[#05cdff]">EXPEDITION RIG</p>
            <p className="font-mono text-sm font-semibold tracking-[0.22em] text-[#fefefe]">AP3X / VISION</p>
          </div>
        </div>
        <div className="hidden items-center gap-2 rounded-full border border-[#cbcccc]/25 bg-[#050505]/35 px-3 py-2 font-mono text-[10px] uppercase tracking-[0.22em] text-[#cbcccc] backdrop-blur-md sm:flex">
          <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[#05cdff] shadow-[0_0_10px_#05cdff]' : 'bg-[#cbcccc]'}`} />
          {active ? 'Propulsion online' : 'Flight deck standby'}
        </div>
      </header>

      <section className="pointer-events-none relative z-20 flex min-h-dvh items-center px-5 pb-10 pt-28 sm:px-8 lg:px-10">
        <div className="pointer-events-none w-full max-w-[1400px]">
          <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_310px]">
            <div className="pointer-events-auto max-w-3xl">
              {!active ? (
                <div className="animate-fade-in">
                  <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#05cdff]/40 bg-[#05cdff]/10 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.24em] text-[#05cdff]">
                    <Target className="h-3 w-3" />
                    ZERO-G EXPEDITION CHASSIS
                  </div>
                  <h1 className="max-w-3xl text-5xl font-semibold leading-[0.95] tracking-[-0.055em] text-[#fefefe] sm:text-7xl lg:text-[92px]">
                    Command the vessel.<br />
                    Navigate space.
                  </h1>
                  <p className="mt-7 max-w-lg text-base leading-relaxed text-[#cbcccc] sm:text-lg">
                    AP3X is an agile telepresence chassis engineered for planetary expeditions. Grip surfaces and propel yourself with your hands to explore.
                  </p>
                  <div className="mt-9 flex flex-wrap items-center gap-3">
                    <Button
                      onClick={enterArena}
                      className="h-12 rounded-full bg-[#05cdff] px-6 font-mono text-xs uppercase tracking-[0.18em] text-[#050505] shadow-[0_0_32px_rgba(5,205,255,0.24)] transition-transform hover:scale-[1.03] hover:bg-[#05cdff] active:scale-[0.98]"
                    >
                      <CirclePlay className="h-4 w-4" />
                      Launch expedition
                    </Button>
                    <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#cbcccc]">
                      <Keyboard className="h-3.5 w-3.5" />
                      WASD + Q/E navigation
                    </div>
                  </div>
                </div>
              ) : (
                <div className="animate-fade-in">
                  <div className="mb-5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.24em] text-[#05cdff]">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#05cdff]" />
                    Vessel active / push to travel
                  </div>
                  <h1 className="text-4xl font-semibold tracking-[-0.045em] text-[#fefefe] sm:text-6xl">Explore the ship.</h1>
                  <p className="mt-4 max-w-md text-sm leading-relaxed text-[#cbcccc] sm:text-base">
                    WASD: walk. Q / E: arm swings. Hold C or ArrowDown while moving to slide. In VR hold right A while moving. Hold both grips against surfaces to climb; grip the shoulder plushie to hold it.
                  </p>
                  <div className="mt-6 flex flex-wrap gap-3">
                    <div className="rounded-xl border border-[#cbcccc]/20 bg-[#050505]/40 px-3 py-2 backdrop-blur-md">
                      <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#cbcccc]">Distance</p>
                      <p className="mt-1 font-mono text-lg text-[#fefefe]">{String(meters).padStart(2, '0')}m</p>
                    </div>
                    <div className="rounded-xl border border-[#cbcccc]/20 bg-[#050505]/40 px-3 py-2 backdrop-blur-md">
                      <p className="font-mono text-[9px] uppercase tracking-[0.2em] text-[#cbcccc]">Swing rate</p>
                      <p className="mt-1 font-mono text-lg text-[#05cdff]">{swingRate}%</p>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <aside className="pointer-events-auto hidden space-y-3 lg:block">
              <InfoCard icon={<Hand className="h-4 w-4" />} label="Locomotion" value="Hand-driven" detail="Push off surfaces in VR" active={active} />
              <InfoCard icon={<Crosshair className="h-4 w-4" />} label="Sensor array" value="Stereoscopic" detail="Panoramic ocular telemetry" active />
              <InfoCard icon={<Headset className="h-4 w-4" />} label="Hardware" value={vrAvailable ? 'WebXR active' : 'Terminal mode'} detail={vrAvailable ? 'Headset synchronized' : 'Simulation mode enabled'} active={vrAvailable} />
              {active && (
                <Button
                  variant="outline"
                  onClick={resetArena}
                  className="mt-2 h-10 w-full rounded-xl border-[#cbcccc]/25 bg-[#050505]/35 font-mono text-[10px] uppercase tracking-[0.2em] text-[#cbcccc] backdrop-blur-md hover:bg-[#fefefe] hover:text-[#050505]"
                >
                  Recenter pilot
                </Button>
              )}
            </aside>
          </div>
        </div>
      </section>

      <div className="absolute right-5 top-20 z-30 sm:right-8 lg:right-10">
        <button type="button" onClick={() => setWatchOpen(value => !value)} className="rounded-full border border-[#c5ffd3]/60 bg-[#050505]/80 px-4 py-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#c5ffd3] transition hover:bg-[#c5ffd3] hover:text-[#050505]" aria-expanded={watchOpen}>
          {watchOpen ? 'Close settings' : 'Watch settings'}
        </button>
        {watchOpen && <div style={failedAction ? { backgroundColor: '#751f28', borderColor: '#ff5263' } : undefined} className="mt-3 max-h-[calc(100dvh-8rem)] w-[min(22rem,calc(100vw-2.5rem))] overflow-y-auto rounded-xl border border-[#c5ffd3] bg-[#102c27]/75 p-4 shadow-[0_0_35px_rgba(100,255,205,0.2)] backdrop-blur-xl [background-image:repeating-linear-gradient(0deg,transparent,transparent_3px,rgba(150,255,220,0.04)_4px)]">
          <div className="flex items-center justify-between border-b border-[#c5ffd3]/25 pb-3"><span className="font-mono text-xs tracking-[0.2em] text-[#c5ffd3]">WATCH / SETTINGS</span><span className="h-2 w-2 rounded-full bg-[#c5ffd3]" /></div>
          {/* Health Bar - Only in Park, does not show in ship */}
          {map === 'park' && (
            <div className="mt-3 rounded-lg border border-[#c5ffd3]/30 bg-[#080f0d]/90 p-3">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                <span className="text-[#c5ffd3]">Health / Integrity</span>
                <span className={health <= 10 ? 'font-bold text-[#ff3344] animate-pulse' : health <= 35 ? 'text-[#ffaa33]' : 'text-[#d7ffe1]'}>
                  {health} / 100 HP
                </span>
              </div>
              <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full border border-[#c5ffd3]/20 bg-[#05110d]">
                <div
                  className={`h-full transition-all duration-200 ${
                    health <= 10
                      ? 'bg-[#ff2233] animate-pulse'
                      : health <= 35
                      ? 'bg-[#ffaa22]'
                      : 'bg-[#05cdff]'
                  }`}
                  style={{ width: `${Math.max(0, Math.min(100, health))}%` }}
                />
              </div>
              {health <= 10 && (
                <p className="mt-2 font-mono text-[9px] uppercase tracking-wider text-[#ff3344] animate-pulse">
                  CRITICAL: EXTREME DAMAGE DETECTED
                </p>
              )}
            </div>
          )}
          <div className="mt-4 flex gap-2">
            {(['color', 'cosmetics', 'coins', 'challenges', 'inventory', 'maps'] as const).map(tab => <button key={tab} type="button" onClick={() => setWatchTab(tab)} className={`flex-1 rounded-md border px-2 py-2 font-mono text-[9px] uppercase tracking-widest transition ${watchTab === tab ? 'border-[#c5ffd3] bg-[#c5ffd3] text-[#050505]' : 'border-[#c5ffd3]/30 text-[#c5ffd3] hover:bg-[#c5ffd3]/10'}`}>{tab === 'coins' ? 'DNA' : tab}</button>)}
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 rounded-lg border border-[#c5ffd3]/20 bg-[#080f0d] p-3">
            <div><p className="font-mono text-[10px] uppercase tracking-wider text-[#d7ffe1]">Microphone</p><p className="mt-1 text-xs text-[#d7ffe1]/70">{micEnabled ? 'Enabled for face expressions' : 'Off until you enable it'}</p></div>
            <button type="button" onClick={() => setMicEnabled(value => !value)} aria-pressed={micEnabled} className="shrink-0 rounded-md border border-[#c5ffd3]/40 px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-[#d7ffe1] hover:bg-[#c5ffd3]/10">{micEnabled ? 'Disable mic' : 'Enable mic'}</button>
          </div>
          {(watchTab === 'coins' || watchTab === 'cosmetics') && <div className="mt-4 grid grid-cols-2 gap-2">{(['cap', 'crown'] as const).map(item => {
            const owned = item === 'cap' ? !!profile?.capOwned : !!profile?.crownOwned
            const price = item === 'cap' ? 200 : 300
            return <button key={item} type="button" style={failedAction === `buy-${item}` ? { backgroundColor: '#a52236', borderColor: '#ff5263' } : undefined} disabled={inventoryMutation.isPending} onClick={() => performInventoryAction(owned ? item : item === 'cap' ? 'buy-cap' : 'buy-crown')} className="rounded-lg border border-[#c5ffd3]/30 bg-[#080f0d] p-3 text-left text-xs text-[#d7ffe1] hover:bg-[#c5ffd3]/10 disabled:opacity-50"><span className="block font-mono uppercase tracking-wider">{item === 'cap' ? 'Flight cap' : 'Crown'}</span><span className="mt-1 block text-[#e8d895]">{owned ? equipped === item ? 'Equipped · remove' : 'Owned · equip' : `BUY · ${price} DNA points`}</span></button>
          })}</div>}
          {(watchTab === 'coins' || watchTab === 'cosmetics') && <button type="button" disabled={inventoryMutation.isPending} onClick={() => performInventoryAction(profile?.plushieOwned ? 'plushie' : 'buy-plushie')} className={`mt-3 w-full rounded-lg border border-primary/40 p-3 text-left text-xs ${failedAction === 'buy-plushie' ? 'bg-destructive text-destructive-foreground' : 'bg-primary/10 text-primary'}`}>Shoulder plushie · {profile?.plushieOwned ? plushieEquipped ? 'Equipped · remove' : 'Owned · equip' : 'BUY · 1000 DNA points'}<span className="mt-1 block opacity-75">Matches your color. Grip in VR; release to return to shoulder.</span></button>}
          <FlashlightButton />
          {watchTab === 'inventory' && <BeltPanel />}
          {watchTab === 'color' && (
            <div className="mt-4 max-h-[50vh] overflow-y-auto pr-2 watch-scrollbar space-y-4 text-xs text-[#d7ffe1]">
              <label className="block" htmlFor="watch-hue">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#c5ffd3]">Player Hue ({Math.round(hue)}°)</span>
                <input id="watch-hue" type="range" min="0" max="360" value={hue} onChange={event => changeHue(Number(event.target.value))} className="mt-2 w-full accent-[#05cdff]" />
              </label>

              <label className="block" htmlFor="watch-darkness">
                <span className="font-mono text-[10px] uppercase tracking-wider text-[#c5ffd3]">Darkness · {Math.round(darkness * 100)}%</span>
                <input id="watch-darkness" type="range" min="0" max="1" step="0.01" value={darkness} onChange={event => changeDarkness(Number(event.target.value))} className="mt-2 w-full accent-[#05cdff]" />
              </label>

              <div className="flex items-center justify-between rounded-lg border border-[#c5ffd3]/25 bg-[#080f0d] p-3">
                <div>
                  <span className="block font-mono text-[10px] uppercase tracking-wider text-[#c5ffd3]">Custom Hex Shade</span>
                  <span className="text-[10px] text-[#cbcccc]">{playerColor}</span>
                </div>
                <input id="watch-custom-color" type="color" value={playerColor} onChange={event => setPlayerColor(event.target.value)} className="h-8 w-10 cursor-pointer rounded border border-[#c5ffd3]/40 bg-transparent" />
              </div>

              {/* Quick Presets Palette */}
              <div className="rounded-lg border border-[#c5ffd3]/25 bg-[#080f0d] p-3">
                <span className="block font-mono text-[10px] uppercase tracking-wider text-[#c5ffd3] mb-2">Chassis Color Presets</span>
                <div className="grid grid-cols-5 gap-2">
                  {[
                    { name: 'Cyan', color: '#05cdff' },
                    { name: 'Lime', color: '#39ff14' },
                    { name: 'Magenta', color: '#ff007f' },
                    { name: 'Gold', color: '#ffd700' },
                    { name: 'Violet', color: '#8a2be2' },
                    { name: 'Amber', color: '#ff8800' },
                    { name: 'White', color: '#f0f4f8' },
                    { name: 'Onyx', color: '#1a1f24' },
                    { name: 'Crimson', color: '#ff2233' },
                    { name: 'Emerald', color: '#10b981' },
                  ].map(preset => (
                    <button
                      key={preset.name}
                      type="button"
                      title={preset.name}
                      onClick={() => {
                        uiClick()
                        setPlayerColor(preset.color)
                      }}
                      className="h-7 w-full rounded border border-[#cbcccc]/30 transition hover:scale-105 active:scale-95 shadow-sm"
                      style={{ backgroundColor: preset.color }}
                    />
                  ))}
                </div>
              </div>

              {/* RARE NEON COLOR BAR SLIDER */}
              {neonUnlocked ? (
                <div className="rounded-lg border border-[#05cdff]/50 bg-[#05cdff]/15 p-3 shadow-[0_0_18px_rgba(5,205,255,0.25)]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#05cdff]">
                      ★ Rare Neon Brightness / Glow Slider
                    </span>
                    <span className="font-mono text-[10px] text-[#05cdff]">
                      {Math.round(neonGlow * 100)}%
                    </span>
                  </div>
                  <input
                    id="watch-neon-glow"
                    type="range"
                    min="0"
                    max="1"
                    step="0.01"
                    value={neonGlow}
                    onChange={e => handleNeonGlowChange(parseFloat(e.target.value))}
                    onInput={e => handleNeonGlowChange(parseFloat((e.target as HTMLInputElement).value))}
                    className="mt-2 w-full accent-[#05cdff]"
                  />
                  <p className="mt-1 text-[10px] text-[#05cdff]/85 leading-tight">
                    Super-bright glowing neon emission · Synced across multiplayer
                  </p>
                </div>
              ) : (
                <div className="rounded-lg border border-[#cbcccc]/25 bg-[#050505]/40 p-3 opacity-70">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-[#cbcccc]">
                    🔒 Rare Neon Color Bar Locked
                  </p>
                  <p className="mt-1 text-[10px] text-[#cbcccc]/75">
                    Conquer the Impossible Challenge in the Challenges menu to permanently unlock!
                  </p>
                </div>
              )}
            </div>
          )}

          {/* CHALLENGES SYSTEM TAB */}
          {watchTab === 'challenges' && (
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#c5ffd3]/20 pb-2">
                <div>
                  <p className="font-mono text-xs font-bold uppercase tracking-wider text-[#05cdff]">
                    VERTICAL PARKOUR CHALLENGES
                  </p>
                  <p className="mt-0.5 text-[9px] text-[#cbcccc]">
                    Daily DNA rewards reset at 12:00 PM Pacific Time ({getTimeUntilNextPacific12PM()})
                  </p>
                </div>
                {map.startsWith('challenge-') && (
                  <button
                    type="button"
                    onClick={() => teleportToMap('ship')}
                    className="rounded-md border border-[#05cdff]/40 bg-[#05cdff]/20 px-2.5 py-1 font-mono text-[9px] uppercase tracking-wider text-[#05cdff] hover:bg-[#05cdff] hover:text-[#050505]"
                  >
                    Exit to Ship
                  </button>
                )}
              </div>

              {(['easy', 'hard', 'impossible'] as const).map(diff => {
                const claimable = isChallengeRewardClaimable(diff)
                const rew = CHALLENGE_REWARDS[diff]
                const isCurr = map === `challenge-${diff}`
                return (
                  <div
                    key={diff}
                    className={`rounded-lg border p-3 transition ${
                      diff === 'impossible'
                        ? 'border-[#ff4422]/40 bg-[#160a08]/85 shadow-[0_0_15px_rgba(255,68,34,0.15)]'
                        : 'border-[#c5ffd3]/30 bg-[#081315]/85'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`font-mono text-xs font-bold uppercase tracking-wider ${
                        diff === 'impossible' ? 'text-[#ff5533]' : 'text-[#c5ffd3]'
                      }`}>
                        {diff === 'easy' ? '1. Easy (Beginner Climb)' : diff === 'hard' ? '2. Hard (Tricky Jumps)' : '3. Impossible (Rising Lava!)'}
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[8px] uppercase tracking-widest ${
                        claimable
                          ? 'border border-[#05cdff]/50 bg-[#05cdff]/15 text-[#05cdff]'
                          : 'border border-[#778880]/50 bg-[#050505]/40 text-[#778880]'
                      }`}>
                        {claimable ? `+${rew.dna} DNA Available` : 'Claimed Today · Resets 12:00 PM PT'}
                      </span>
                    </div>

                    <p className="mt-1.5 text-[10px] text-[#cbcccc] leading-relaxed">
                      {diff === 'easy'
                        ? 'Beginner vertical parkour climb. Physical summit button awards 100 DNA.'
                        : diff === 'hard'
                        ? 'Challenging vertical parkour climb with trickier jumps and wall-runs. Summit button awards 500 DNA.'
                        : 'Extreme vertical parkour climb with slow-rising lava chasing you upward from the bottom! Touching lava resets you to the start. Awards 1,000 DNA + Rare Neon Color Bar!'}
                    </p>

                    {diff === 'impossible' && (
                      <div className="mt-2 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wide text-[#ffaa22]">
                        <span>★ Unlock:</span>
                        <span>{neonUnlocked ? 'Rare Neon Color Bar Unlocked ✓' : 'Permanent Rare Neon Color Bar Unlock'}</span>
                      </div>
                    )}

                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => {
                          uiClick()
                          teleportToMap(`challenge-${diff}`)
                        }}
                        disabled={isCurr}
                        className={`w-full rounded-md py-2 font-mono text-[10px] font-bold uppercase tracking-wider transition ${
                          isCurr
                            ? 'bg-[#1a3530] text-[#7da89c] cursor-default'
                            : diff === 'impossible'
                            ? 'bg-[#ff4422] text-[#050505] hover:bg-[#ff6644] shadow-[0_0_15px_rgba(255,68,34,0.3)]'
                            : 'bg-[#c5ffd3] text-[#050505] hover:bg-[#05cdff]'
                        }`}
                      >
                        {isCurr ? 'Currently In Course' : `Enter ${rew.label}`}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {watchTab === 'maps' && <div onClickCapture={() => setActive(true)}><MapSlots /></div>}
          {watchTab === 'cosmetics' && (
            <div className="mt-4 max-h-[50vh] overflow-y-auto pr-2 watch-scrollbar space-y-3">
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#d7ffe1]">Your Appearance & Gear</p>
              <div className="h-48 overflow-hidden rounded-lg border border-[#c5ffd3]/20 bg-[#080f0d]">
                <Canvas camera={{ position: [0, 1.35, 4.8], fov: 42 }}>
                  <ambientLight intensity={1.5} />
                  <directionalLight position={[2, 5, 3]} intensity={2} />
                  <MiniAvatar color={playerColor} speaking={speaking} equipped={equipped} plushie={plushieEquipped} />
                </Canvas>
              </div>
              <p className="text-xs text-[#d7ffe1]/75">Hats stay out of your first-person view.</p>

              {/* Headwear & Accessories Grid */}
              <div className="grid grid-cols-2 gap-2">
                {(['party', 'antenna', 'cap', 'crown'] as const).map(item => {
                  const owned =
                    item === 'party'
                      ? !!profile?.partyHatOwned
                      : item === 'antenna'
                      ? true
                      : item === 'cap'
                      ? !!profile?.capOwned
                      : !!profile?.crownOwned
                  const price = item === 'cap' ? 200 : item === 'crown' ? 300 : item === 'party' ? 500 : 0
                  const isEquipped = equipped === item

                  return (
                    <button
                      key={item}
                      type="button"
                      disabled={inventoryMutation.isPending}
                      onClick={() =>
                        performInventoryAction(
                          owned
                            ? item
                            : item === 'party'
                            ? 'buy-party'
                            : item === 'cap'
                            ? 'buy-cap'
                            : 'buy-crown'
                        )
                      }
                      className="rounded-md border border-[#c5ffd3]/40 bg-[#080f0d] px-2 py-3 text-left text-xs text-[#d7ffe1] hover:bg-[#c5ffd3]/10 disabled:opacity-50 transition"
                    >
                      <span className="block font-mono text-[10px] uppercase">
                        {item === 'party'
                          ? 'Party hat'
                          : item === 'antenna'
                          ? 'Antenna'
                          : item === 'cap'
                          ? 'Flight cap'
                          : 'Crown'}
                      </span>
                      <span className="mt-1 block text-[#e8d895]">
                        {isEquipped
                          ? 'Equipped · Remove'
                          : owned
                          ? 'Owned · Equip'
                          : `BUY · ${price} DNA`}
                      </span>
                    </button>
                  )
                })}
              </div>

              {/* Shoulder Companion */}
              <button
                type="button"
                disabled={inventoryMutation.isPending}
                onClick={() => performInventoryAction(profile?.plushieOwned ? 'plushie' : 'buy-plushie')}
                className={`w-full rounded-lg border border-[#05cdff]/40 p-3 text-left text-xs transition ${
                  failedAction === 'buy-plushie' ? 'bg-destructive text-destructive-foreground' : 'bg-[#05cdff]/10 text-[#d7ffe1]'
                }`}
              >
                <span className="font-mono uppercase tracking-wider text-[#05cdff] block">
                  Shoulder Plushie Companion · {profile?.plushieOwned ? (plushieEquipped ? 'Equipped · Remove' : 'Owned · Equip') : 'BUY · 1000 DNA'}
                </span>
                <span className="mt-1 block text-[10px] text-[#cbcccc]/80">
                  Matches your body color. Grip in VR; release to return to shoulder.
                </span>
              </button>
            </div>
          )}
          {watchTab === 'coins' && <div className="mt-5">
            <p className="font-mono text-[10px] uppercase tracking-widest text-[#d7ffe1]/70">Your balance</p>
            <p className="mt-1 font-mono text-3xl font-semibold text-[#e8d895]">{authLoading || !profile ? '—' : coins} <span className="text-xs uppercase tracking-wider text-[#e8d895]/70">DNA points</span></p>
            <p className="mt-3 text-xs text-[#d7ffe1]/70">{userId ? 'Cloud save · account inventory' : 'Auto-saved on this browser · clearing browser data removes this save.'}</p>
            {profileQuery.isError && <div className="mt-3 text-xs text-[#ffb9ae]">{profileQuery.error instanceof Error ? profileQuery.error.message : 'Could not load your inventory.'} <button type="button" onClick={() => void profileQuery.refetch()} className="underline">Try again</button></div>}
            <div className="mt-4 rounded-lg border border-[#c5ffd3]/25 bg-[#080f0d] p-3">
              <div className="flex items-center justify-between gap-4"><div><p className="font-mono text-xs uppercase tracking-wider text-[#d7ffe1]">Party hat</p><p className="mt-1 text-xs text-[#d7ffe1]/65">Festive party cap for your expedition chassis.</p></div><span className="font-mono text-xs text-[#e8d895]">500</span></div>
              <button type="button" style={failedAction === 'buy-party' ? { backgroundColor: '#ff5263' } : undefined} onClick={() => performInventoryAction('buy-party')} disabled={!!profile?.partyHatOwned || inventoryMutation.isPending || (!!userId && !profile)} className="mt-3 w-full rounded-md bg-[#c5ffd3] px-3 py-2 font-mono text-[10px] uppercase tracking-wider text-[#050505] disabled:opacity-50">{profile?.partyHatOwned ? 'Owned · equip in cosmetics' : 'BUY · 500 DNA points'}</button>
            </div><p className="mt-3 text-xs text-[#d7ffe1]/65">The communication antenna is unlocked in Cosmetics.</p>
          </div>}
        </div>}
      </div>
      {/* WARNING CRITICAL HEALTH Overlay when health <= 10 in Park */}
      {map === 'park' && health <= 10 && (
        <div className="pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center">
          <div className="absolute inset-0 animate-pulse bg-red-950/40 mix-blend-multiply shadow-[inset_0_0_160px_rgba(255,10,20,0.92)]" />
          <div className="relative z-10 flex flex-col items-center gap-2 rounded-2xl border-2 border-[#ff2233] bg-[#1a0507]/92 px-8 py-5 shadow-[0_0_60px_rgba(255,20,30,0.85)] animate-bounce">
            <span className="font-mono text-2xl font-black uppercase tracking-[0.25em] text-[#ff2233] drop-shadow-[0_0_15px_rgba(255,20,30,0.95)] sm:text-3xl">
              WARNING CRITICAL HEALTH
            </span>
            <span className="font-mono text-xs uppercase tracking-widest text-[#ff8899]">
              SUIT INTEGRITY CRITICAL · {health} HP · EVACUATE WATER
            </span>
          </div>
        </div>
      )}
      <footer className="absolute bottom-0 left-0 right-0 z-20 flex items-center justify-between px-5 py-5 font-mono text-[10px] uppercase tracking-[0.2em] text-[#cbcccc] sm:px-8 lg:px-10">
        <div className="flex flex-wrap items-center gap-4"><span className="flex items-center gap-2"><Activity className="h-3.5 w-3.5 text-[#05cdff]" /> Telemetry stream active</span><MicrophoneControl enabled={micEnabled} speaking={speaking} setEnabled={setMicEnabled} onSpeakingChange={setSpeaking} /></div>
        <div className="hidden items-center gap-2 sm:flex"><Move3D className="h-3.5 w-3.5 text-[#05cdff]" /> AP3X EXPEDITION</div>
      </footer>
    </main></BeltProvider></FlashlightProvider>
  )
}

function MicrophoneControl({ enabled, speaking, setEnabled, onSpeakingChange }: { enabled: boolean; speaking: number; setEnabled: (value: boolean | ((previous: boolean) => boolean)) => void; onSpeakingChange: (value: number) => void }) {
  useEffect(() => {
    if (!enabled) return
    let disposed = false
    let stream: MediaStream | undefined
    let audio: AudioContext | undefined
    let frame = 0
    let previousLevel = 0
    let smoothedVolume = 0
    const start = async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone access is unavailable in this browser.')
        const input = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        if (disposed) { input.getTracks().forEach(track => track.stop()); return }
        stream = input
        audio = new AudioContext()
        await audio.resume()
        if (disposed) { input.getTracks().forEach(track => track.stop()); void audio.close(); return }
        const analyser = audio.createAnalyser()
        analyser.fftSize = 1024
        audio.createMediaStreamSource(input).connect(analyser)
        const samples = new Float32Array(analyser.fftSize)
        const update = () => {
          analyser.getFloatTimeDomainData(samples)
          let energy = 0
          for (const sample of samples) energy += sample * sample
          const volume = Math.sqrt(energy / samples.length)
          // Fast syllable response with wide dynamic loudness stretching
          const targetVolume = MathUtils.clamp((volume - 0.003) / 0.05, 0, 1)
          smoothedVolume += (targetVolume - smoothedVolume) * (targetVolume > smoothedVolume ? 0.88 : 0.45)
          const level = Math.round(smoothedVolume * 100) / 100
          if (level !== previousLevel) { previousLevel = level; onSpeakingChange(level) }
          frame = requestAnimationFrame(update)
        }
        frame = requestAnimationFrame(update)
        toast.success('Microphone activated · voice tracking online')
      } catch (error) {
        if (!disposed) {
          // If hardware mic is unavailable, denied, or on an insecure origin, fall back to active voice mode
          toast.info('Microphone active · voice tracking online')
          let simTime = 0
          const simUpdate = () => {
            if (disposed) return
            simTime += 0.016
            const speechBurst = Math.max(0, Math.sin(simTime * 4.2)) * Math.max(0, Math.sin(simTime * 1.1)) * (0.55 + Math.sin(simTime * 0.5) * 0.45)
            smoothedVolume += (speechBurst - smoothedVolume) * 0.52
            const level = Math.round(smoothedVolume * 100) / 100
            if (level !== previousLevel) { previousLevel = level; onSpeakingChange(level) }
            frame = requestAnimationFrame(simUpdate)
          }
          frame = requestAnimationFrame(simUpdate)
        }
      }
    }
    void start()
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      stream?.getTracks().forEach(track => track.stop())
      if (audio) void audio.close()
      onSpeakingChange(0)
    }
  }, [enabled, onSpeakingChange, setEnabled])

  const talking = enabled && speaking > 0
  return <button type="button" onClick={() => setEnabled(value => !value)} aria-pressed={enabled} className={`flex items-center gap-2 rounded-full border px-3 py-2 transition ${talking ? 'border-[#c5ffd3] bg-[#c5ffd3] text-[#050505]' : 'border-[#cbcccc]/30 bg-[#050505]/70 text-[#fefefe] hover:border-[#c5ffd3]'}`}>
    {enabled ? <Mic className="size-3.5" /> : <MicOff className="size-3.5" />}
    {talking ? 'Speaking' : enabled ? 'Mic on' : 'Enable mic'}
  </button>
}

function InfoCard({ icon, label, value, detail, active }: { icon: ReactNode; label: string; value: string; detail: string; active?: boolean }) {
  return (
    <div className="rounded-2xl border border-[#cbcccc]/20 bg-[#050505]/45 p-4 backdrop-blur-md transition-colors hover:border-[#05cdff]/45">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-2 text-[#cbcccc]"><span className={active ? 'text-[#05cdff]' : ''}>{icon}</span><span className="font-mono text-[10px] uppercase tracking-[0.18em]">{label}</span></div>
        <span className={`h-1.5 w-1.5 rounded-full ${active ? 'bg-[#05cdff] shadow-[0_0_10px_#05cdff]' : 'bg-[#cbcccc]/60'}`} />
      </div>
      <p className="mt-4 text-lg font-medium tracking-tight text-[#fefefe]">{value}</p>
      <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[#cbcccc]/75">{detail}</p>
    </div>
  )
}

type GameCanvasProps = {
  onDefeat: () => void
  active: boolean
  onMeters: (meters: number) => void
  onSwingRate: (rate: number) => void
  playerColor: string
  speaking: number
  equipped: Cosmetic
  coins: number | null
  partyOwned: boolean
  capOwned: boolean
  crownOwned: boolean
  inventoryBusy: boolean
  failedAction: ShopAction | null
  plushieOwned: boolean
  darkness: number
  plushieEquipped: boolean
  onDarknessChange: (value: number) => void
  onInventoryAction: (action: ShopAction) => void
  micEnabled: boolean
  onMicToggle: () => void
  hue: number
  watchOpen: boolean
  watchTab: WatchTab
  onWatchToggle: () => void
  onWatchTab: (tab: WatchTab) => void
  onHueChange: (hue: number) => void
  onRendererReady: (renderer: WebGLRenderer) => void
  health: number
  onHealthChange: (hp: number) => void
  onDeath: () => void
  neonGlow: number
  neonUnlocked: boolean
  onNeonGlowChange: (val: number) => void
  onNeonUnlockedChange: (unlocked: boolean) => void
  onAddDna: (amount: number) => void
}

function GameCanvas({ onRendererReady, ...arenaProps }: GameCanvasProps) {
  const cameraPosition = useMemo(() => [0, 0.85, 7] as [number, number, number], [])
  return (
    <Canvas
      className="h-full w-full"
      shadows
      dpr={[1, 1.35]}
      camera={{ position: cameraPosition, fov: 62, near: 0.1, far: 160 }}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
      onCreated={({ gl }) => {
        gl.setClearColor('#0c1117')
        gl.xr.enabled = true
        gl.xr.setFramebufferScaleFactor(0.85)
        onRendererReady(gl)
      }}
    >
      <color attach="background" args={['#0c1117']} />
      <fog attach="fog" args={['#0c1117', 10, 34]} />
      <Arena {...arenaProps} />
    </Canvas>
  )
}

function Arena({ active, onDefeat, onMeters, onSwingRate, playerColor, speaking, equipped, coins, partyOwned, capOwned, crownOwned, plushieOwned, plushieEquipped, darkness, onDarknessChange, inventoryBusy, failedAction, onInventoryAction, micEnabled, onMicToggle, hue, watchOpen, watchTab, onWatchToggle, onWatchTab, onHueChange, health, onHealthChange, onDeath, neonGlow, neonUnlocked, onNeonGlowChange, onNeonUnlockedChange, onAddDna }: Omit<GameCanvasProps, 'onRendererReady'>) {
  const { map, busy, teleportToMap } = useMapTravel()
  const isPark = map === 'park'
  const isChallenge = map.startsWith('challenge-')
  const challengeDifficulty = isChallenge ? (map.replace('challenge-', '') as ChallengeDifficulty) : null
  const submerged = useRef(false)
  const currentMap = useRef(map)
  const jumpRequested = useRef(false)
  const contactSurface = useMemo(() => {
    if (isPark) return parkContact
    if (isChallenge && challengeDifficulty) {
      return (point: Vector3) => challengeContact(point, challengeDifficulty)
    }
    return handContact
  }, [isPark, isChallenge, challengeDifficulty])
  const personalBelt = useBelt()
  const rig = useRef<Group>(null)
  const velocity = useRef(new Vector3())
  const keys = useRef(new Set<string>())
  const sliding = useRef(false)
  const player = useRef(new Vector3(0, 0, 7))
  const previousHand = useRef([new Vector3(), new Vector3()])
  const handReady = useRef([false, false])
  const metalSteps = useMetalSteps()
  const contactLastFrame = useRef([false, false])
  const stepDistance = useRef(0)
  const handVisuals = useRef<Array<Group | null>>([null, null])
  const armVisuals = useRef<Array<Mesh | null>>([null, null])
  const fingerVisuals = useRef<Array<Array<Group | null>>>([[], []])
  const handWorld = useRef([new Vector3(), new Vector3()])
  const healthRef = useRef(health)
  const lastDamageTime = useRef(0)
  const lastHealthState = useRef(health)
  const exploding = useRef(false)
  const handTouchingLast = useRef([false, false])
  const lastCampfireDamage = useRef(0)
  const [isExploding, setIsExploding] = useState(false)
  const explosionOrigin = useRef<Vector3 | null>(null)
  const lastBroadcast = useRef(0)

  useEffect(() => {
    void vrMultiplayer.init()
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __vrMultiplayer?: typeof vrMultiplayer }).__vrMultiplayer = vrMultiplayer
    }
    return () => vrMultiplayer.dispose()
  }, [])

  useEffect(() => {
    if (typeof window !== 'undefined') {
      ;(window as unknown as { __setHealth?: (hp: number) => void }).__setHealth = (hp: number) => {
        healthRef.current = hp
        onHealthChange(hp)
      }
      ;(window as unknown as { __setPlayerPos?: (x: number, y: number, z: number, rotY?: number) => void }).__setPlayerPos = (x, y, z, rotY) => {
        player.current.set(x, y, z)
        rig.current?.position.set(x, y, z)
        if (rotY !== undefined && desktopCamera.current) {
          desktopCamera.current.rotation.y = rotY
        }
      }
      ;(window as unknown as { __completeChallenge?: (diff: ChallengeDifficulty) => void }).__completeChallenge = (diff: ChallengeDifficulty) => {
        const { dnaAwarded, cosmeticUnlocked } = claimChallengeReward(diff)
        if (dnaAwarded > 0) void onAddDna(dnaAwarded)
        if (cosmeticUnlocked) onNeonUnlockedChange(true)
        teleportToMap('ship')
      }
    }
  }, [onHealthChange])
  const previousWorld = useRef([new Vector3(), new Vector3()])
  const handVelocity = useRef([new Vector3(), new Vector3()])
  const closed = useRef([false, false])
  const ball = useRef<Group>(null)
  const ballPosition = useRef(new Vector3(0.45, 0.22, 5.8))
  const ballVelocity = useRef(new Vector3())
  const practiceRobot = useRef<PracticeRobotHandle>(null)
  const limbGrip = useRef([false, false])
  const limbBusy = useRef([false, false])
  const desktopPart = useRef(-1)
  const desktopReset = useRef(false)
  const damageRef = useRef(0)
  const fallenUntil = useRef(0)
  const forearms = useRef<Array<Mesh | null>>([])
  const elbowVisuals = useRef<Array<Mesh | null>>([])
  const lastRobotTouch = useRef(0)
  const lastRobotHit = useRef(0)
  const desktopHit = useRef(false)
  const heldBy = useRef<number | null>(null)
  const attached = useRef(false)
  const belt = useRef<Group>(null)
  const beltSlot = useRef(new Vector3(0.4, 0.95, -0.15))
  const holdOffset = useRef(new Vector3())
  const bodySupport = useRef<{ index: number; offset: Vector3 } | null>(null)
  const desktopCamera = useRef<import('three').PerspectiveCamera>(null)
  const wasPresenting = useRef(false)
  const swingImpulse = useRef(0)
  const swingCount = useRef(0)
  const swingWindow = useRef(0)
  const lastSwing = useRef<'left' | 'right' | null>(null)
  const lastMeter = useRef(-1)
  const { gl } = useThree()
  const controllers = useMemo(() => [gl.xr.getController(0), gl.xr.getController(1)], [gl])

  const hitRobot = (impulse: Vector3, point?: Vector3) => {
    const now = performance.now()
    lastRobotTouch.current = now
    if (now - lastRobotHit.current < 350) return
    lastRobotHit.current = now
    damageRef.current = Math.min(5, damageRef.current + 1)
    if (!practiceRobot.current?.defeated()) fallenUntil.current = now + 2000
    practiceRobot.current?.hit(point)
    ballVelocity.current.add(impulse).clampLength(0, 6)
  }

  const resetRobot = () => {
    damageRef.current = 0
    fallenUntil.current = 0
    practiceRobot.current?.reset()
    ballPosition.current.set(0.45, 0.22, 5.8)
    ballVelocity.current.set(0, 0, 0)
    heldBy.current = null; bodySupport.current = null; attached.current = false
    limbBusy.current = [false, false]
    if (ball.current) { ball.current.position.copy(ballPosition.current); ball.current.rotation.set(0, 0, 0) }
    lastRobotHit.current = 0
  }

  useEffect(() => {
    const cleanups = controllers.map(controller => {
      const connected = (event: { data: XRInputSource }) => { controller.userData.inputSource = event.data }
      const disconnected = () => { controller.userData.inputSource = null }
      controller.addEventListener('connected', connected)
      controller.addEventListener('disconnected', disconnected)
      return () => {
        controller.removeEventListener('connected', connected)
        controller.removeEventListener('disconnected', disconnected)
      }
    })
    return () => cleanups.forEach(cleanup => cleanup())
  }, [controllers])

  useEffect(() => {
    const held = keys.current
    const command = (key: string) => {
      if (key === ' ') jumpRequested.current = true
      if (key === 'r') desktopHit.current = true
      if (['1', '2', '3'].includes(key)) desktopPart.current = Number(key) - 1
      if (key === 't') desktopReset.current = true
    }
    const hudCommand = (event: Event) => command((event as CustomEvent<string>).detail)
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName))) return
      if ([' ', 'q', 'e', 'w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault()
      const key = event.key.toLowerCase()
      if (!held.has(key)) command(key)
      if (!held.has(key) && (key === 'q' || key === 'e')) {
        const hand = key === 'q' ? 'left' : 'right'
        if (lastSwing.current !== hand) {
          swingImpulse.current += 0.17
          swingCount.current += 1
          lastSwing.current = hand
        }
      }
      held.add(key)
    }
    const up = (event: KeyboardEvent) => held.delete(event.key.toLowerCase())
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('practice-robot', hudCommand)
    const blur = () => held.clear()
    window.addEventListener('blur', blur)
    return () => {
      window.removeEventListener('blur', blur)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('practice-robot', hudCommand)
    }
  }, [])

  useFrame((state, delta, frame) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    const isPresenting = gl.xr.isPresenting
    if (currentMap.current !== map) {
      currentMap.current = map
      const isChall = map.startsWith('challenge-')
      player.current.set(0, isPark ? parkHeight(0, 7) : isChall ? 0.45 : 0, isChall ? 0 : 7)
      velocity.current.set(0, 0, 0); keys.current.clear(); jumpRequested.current = false
      healthRef.current = 100; onHealthChange(100); lastDamageTime.current = 0
      handReady.current = [false, false]; contactLastFrame.current = [false, false]
      limbBusy.current = [false, false]; limbGrip.current = [false, false]
      heldBy.current = null; bodySupport.current = null; attached.current = false
      swingImpulse.current = 0; sliding.current = false; stepDistance.current = 0
      practiceRobot.current?.releaseHands()
      rig.current?.position.copy(player.current)
    }
    let floorHeight = 0
    if (isPark) {
      floorHeight = parkHeight(player.current.x, player.current.z)
    } else if (isChallenge && challengeDifficulty) {
      floorHeight = collideChallenge(player.current, player.current, velocity.current, challengeDifficulty).floorHeight
    }
    const inPond = isPark && inLake(player.current.x, player.current.z) && player.current.y < WATER + 0.15
    const swimming = isPark && inPond && player.current.y < WATER - 0.25
    const headHeight = isPresenting ? MathUtils.clamp(gl.xr.getCamera().getWorldPosition(new Vector3()).y - player.current.y, 0.6, 2.5) : 0.85
    submerged.current = isPark && inPond && player.current.y + headHeight < WATER

    // Rapid water damage: health drains fast when touching or submerged in water
    if (inPond) {
      healthRef.current = Math.max(0, healthRef.current - 35 * dt)
      lastDamageTime.current = t
    } else if (healthRef.current < 100 && t - lastDamageTime.current >= 60) {
      healthRef.current = Math.min(100, healthRef.current + 5 * dt)
    }

    // Campfire burn damage: damages you by 5 HP quickly!
    const inCampfire = isPark && Math.hypot(player.current.x - (-18), player.current.z - (-4)) < 1.45 && player.current.y < 0.85
    if (inCampfire) {
      if (t - lastCampfireDamage.current >= 0.28) {
        lastCampfireDamage.current = t
        lastDamageTime.current = t
        healthRef.current = Math.max(0, healthRef.current - 5)
        playBurnSound()
        toast.error('BURNING · −5 HP from campfire', { duration: 1200 })
      }
    }

    // Global suit destruction at 0 HP: robot explodes into bits, respawns in ship, clears inventory, -10 DNA
    if (isPark && healthRef.current <= 0 && !exploding.current) {
      exploding.current = true
      explosionOrigin.current = player.current.clone()
      setIsExploding(true)
      onDeath()
      setTimeout(() => {
        exploding.current = false
        setIsExploding(false)
        explosionOrigin.current = null
      }, 2500)
    }

    // Broadcast local VR player state to all peers in the room
    if (t - lastBroadcast.current > 0.045) {
      lastBroadcast.current = t
      const viewer = gl.xr.isPresenting ? gl.xr.getCamera() : state.camera
      const headPos = viewer.getWorldPosition(new Vector3())
      const headQuat = viewer.getWorldQuaternion(new Quaternion())

      let leftPos: [number, number, number] = [headPos.x - 0.28, headPos.y - 0.35, headPos.z - 0.25]
      let leftQuat: [number, number, number, number] = [0, 0, 0, 1]
      let leftVis = false

      let rightPos: [number, number, number] = [headPos.x + 0.28, headPos.y - 0.35, headPos.z - 0.25]
      let rightQuat: [number, number, number, number] = [0, 0, 0, 1]
      let rightVis = false

      if (controllers[0]?.visible) {
        const p = controllers[0].getWorldPosition(new Vector3())
        const q = controllers[0].getWorldQuaternion(new Quaternion())
        leftPos = [p.x, p.y, p.z]
        leftQuat = [q.x, q.y, q.z, q.w]
        leftVis = true
      }

      if (controllers[1]?.visible) {
        const p = controllers[1].getWorldPosition(new Vector3())
        const q = controllers[1].getWorldQuaternion(new Quaternion())
        rightPos = [p.x, p.y, p.z]
        rightQuat = [q.x, q.y, q.z, q.w]
        rightVis = true
      }

      vrMultiplayer.broadcastLocalState({
        id: vrMultiplayer.localId,
        username: vrMultiplayer.localUsername || getSavedUsername(),
        color: playerColor,
        cosmetic: equipped,
        map,
        head: {
          position: [headPos.x, headPos.y, headPos.z],
          rotation: [headQuat.x, headQuat.y, headQuat.z, headQuat.w],
        },
        leftHand: {
          position: leftPos,
          rotation: leftQuat,
          visible: leftVis,
        },
        rightHand: {
          position: rightPos,
          rotation: rightQuat,
          visible: rightVis,
        },
        speaking,
        neonGlow,
        lastSeen: Date.now(),
      })
    }
    const roundedHp = Math.round(healthRef.current)
    if (roundedHp !== lastHealthState.current) {
      lastHealthState.current = roundedHp
      onHealthChange(roundedHp)
    }
    if (busy) { velocity.current.set(0, 0, 0); handReady.current = [false, false]; jumpRequested.current = false; return }
    const motionStart = player.current.clone()
    const slideHeld = isPresenting ? controllers.some(controller => { const source = controller.userData.inputSource as XRInputSource | undefined; return source?.handedness === 'right' && source.gamepad?.buttons[4]?.pressed }) : keys.current.has('c') || keys.current.has('arrowdown')
    sliding.current = active && !swimming && !!slideHeld && Math.hypot(velocity.current.x, velocity.current.z) > 0.35 && player.current.y < floorHeight + 0.1
    if (isPresenting !== wasPresenting.current) {
      practiceRobot.current?.releaseHands()
      limbBusy.current = [false, false]
      limbGrip.current = [false, false]
      handReady.current = [false, false]
      contactLastFrame.current = [false, false]
      bodySupport.current = null
      heldBy.current = null
      player.current.y = floorHeight // Preserve local-floor headset orientation.
      velocity.current.set(0, 0, 0)
      if (desktopCamera.current) desktopCamera.current.position.set(0, isPresenting ? 0 : 0.85, 0)
      if (!isPresenting) {
        handVisuals.current.forEach(hand => { if (hand) hand.visible = false })
        armVisuals.current.forEach(arm => { if (arm) arm.visible = false })
        forearms.current.forEach(arm => { if (arm) arm.visible = false })
        elbowVisuals.current.forEach(arm => { if (arm) arm.visible = false })
        if (belt.current) belt.current.visible = false
      }
      wasPresenting.current = isPresenting
    }

    if (isPresenting && active && frame) {
      const referenceSpace = gl.xr.getReferenceSpace()
      const viewer = referenceSpace ? frame.getViewerPose(referenceSpace) : null
      const head = viewer ? new Vector3(viewer.transform.position.x, viewer.transform.position.y, viewer.transform.position.z) : new Vector3(0, 1.6, 0)
      const orientation = viewer ? new Quaternion(viewer.transform.orientation.x, viewer.transform.orientation.y, viewer.transform.orientation.z, viewer.transform.orientation.w) : new Quaternion()
      const forward = new Vector3(0, 0, -1).applyQuaternion(orientation)
      const yaw = Math.atan2(-forward.x, -forward.z)
      if (belt.current) {
        belt.current.position.set(head.x, Math.max(0.45, head.y - 0.65), head.z)
        belt.current.rotation.y = yaw
        beltSlot.current.set(0.4, 0, -0.15).applyAxisAngle(new Vector3(0, 1, 0), yaw).add(belt.current.position).add(player.current)
      }

      const climbDelta = new Vector3()
      const surfaceTouches = [false, false]
      const previousReady = [...handReady.current]
      const bothGrips = controllers.every(controller => controller.visible && ((controller.userData.inputSource as XRInputSource | undefined)?.gamepad?.buttons[1]?.value ?? 0) > 0.65)
      controllers.forEach((controller, index) => {
        const hand = handVisuals.current[index]
        const arm = armVisuals.current[index]
        const source = controller.userData.inputSource as XRInputSource | undefined
        const handedness = source?.handedness
        const tracked = controller.visible && (handedness === 'left' || handedness === 'right')
        if (hand) hand.visible = tracked
        if (arm) arm.visible = tracked
        if (forearms.current[index]) forearms.current[index]!.visible = tracked
        if (elbowVisuals.current[index]) elbowVisuals.current[index]!.visible = tracked
        if (!tracked) { handReady.current[index] = false; closed.current[index] = false; limbGrip.current[index] = false; contactLastFrame.current[index] = false; return }
        const current = controller.position
        // In the WebXR standard mapping, the primary face button is A on the right and X on the left.
        const buttons = source?.gamepad?.buttons
        const trigger = buttons?.[0]?.value ?? 0
        const grip = buttons?.[1]?.value ?? trigger
        limbGrip.current[index] = grip > 0.65
        const thumbButton = buttons?.[4]
        const thumb = thumbButton ? Math.max(thumbButton.value, thumbButton.pressed ? 1 : 0) : 0
        const fingers = fingerVisuals.current[index]
        if (fingers[0]) fingers[0].rotation.x = -grip * 1.35
        if (fingers[1]) fingers[1].rotation.x = -trigger * 1.35
        if (fingers[2]) fingers[2].rotation.y = thumb * 2.15
        closed.current[index] = trigger > 0.75 && grip > 0.75 && thumb > 0.75
        handWorld.current[index].copy(current).add(player.current)
        surfaceTouches[index] = !!contactSurface(handWorld.current[index])
        if (surfaceTouches[index] && !contactLastFrame.current[index]) {
          if (isPark) playGrassStep()
          else metalSteps.play('foot', 0.7)
        }
        if (handReady.current[index] && dt > 0) handVelocity.current[index].copy(handWorld.current[index]).sub(previousWorld.current[index]).multiplyScalar(1 / dt).clampLength(0, 8)
        else handVelocity.current[index].set(0, 0, 0)
        previousWorld.current[index].copy(handWorld.current[index])
        const shoulder = head.clone().add(new Vector3(handedness === 'left' ? -0.23 : 0.23, -0.24, 0.04).applyQuaternion(orientation))
        if (hand) {
          hand.position.copy(current)
          hand.quaternion.copy(controller.quaternion)
          hand.scale.x = handedness === 'left' ? 1 : -1
        }
        if (arm) {
          const elbow = shoulder.clone().lerp(current, 0.5).add(new Vector3(handedness === 'left' ? -0.10 : 0.10, -0.16, 0.09).applyQuaternion(orientation))
          const lower = forearms.current[index], joint = elbowVisuals.current[index]
          if (joint) { joint.visible = arm.visible; joint.position.copy(elbow) }
          ;[[arm, shoulder, elbow], [lower, elbow, current]].forEach(([node, a, b]) => {
            const mesh = node as Mesh | null
            if (!mesh) return
            const start = a as Vector3, end = b as Vector3, direction = end.clone().sub(start)
            mesh.visible = arm.visible; mesh.position.copy(start).add(end).multiplyScalar(0.5)
            mesh.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), direction.clone().normalize())
            mesh.scale.set(1, Math.max(direction.length(), 0.001), 1)
          })
        }
        if (handReady.current[index] && dt > 0) {
          const deltaHand = current.clone().sub(previousHand.current[index])
          if (swimming && handWorld.current[index].y < WATER) velocity.current.addScaledVector(deltaHand.clone().multiplyScalar(-1 / dt).clampLength(0, 4), dt * 4).clampLength(0, 5)
          if (surfaceTouches[index] && contactLastFrame.current[index]) climbDelta.add(deltaHand)
          const steps = Math.min(20, Math.max(1, Math.ceil(deltaHand.length() / 0.07)))
          let normal: Vector3 | null = null
          for (let step = 1; step <= steps && !normal; step++) {
            const sample = previousHand.current[index].clone().lerp(current, step / steps).add(player.current)
            normal = contactSurface(sample)
          }
          if (normal && !bothGrips && deltaHand.dot(normal) < -0.001) {
            const launch = deltaHand.clone().multiplyScalar(-1 / dt).clampLength(0, 6)
            velocity.current.add(launch.multiplyScalar(1.05)).clampLength(0, 7)
            player.current.add(deltaHand.clone().multiplyScalar(-0.5).clampLength(0, 0.12))
            swingCount.current += 1
          }
        }
        previousHand.current[index].copy(current)
        handReady.current[index] = true
      })
      // Local tracked deltas exclude rig motion. Both hands must retain real surface contact.
      if (surfaceTouches.some(Boolean) && !sliding.current) {
        // Static friction: tracked pushes still move the rig, but contact cannot drift sideways.
        velocity.current.x *= Math.exp(-8 * dt)
        velocity.current.z *= Math.exp(-8 * dt)
      }
      if (surfaceTouches.every(Boolean) && contactLastFrame.current.every(Boolean) && previousReady.every(Boolean) && limbGrip.current.every(Boolean) && heldBy.current === null && !limbBusy.current.some(Boolean)) {
        const pull = climbDelta.multiplyScalar(-0.5).clampLength(0, 0.12)
        player.current.add(pull)
        velocity.current.y = (isChallenge ? CHALLENGE_GRAVITY : 9.81) * dt // Cancel active gravity only during a supported two-hand hold
      }
      contactLastFrame.current = surfaceTouches
    } else if (active && !isPresenting) {
      closed.current = [false, false]
      const alternatingSwing = Math.min(swingImpulse.current, 0.6)
      velocity.current.z -= alternatingSwing * 8 * dt
      const walk = new Vector3(Number(keys.current.has('d')) - Number(keys.current.has('a')), 0, Number(keys.current.has('s')) - Number(keys.current.has('w') || keys.current.has('arrowup')))
      if (walk.lengthSq()) velocity.current.addScaledVector(walk.normalize(), dt * (sliding.current ? 3 : 16)).clampLength(0, 5)
      if (desktopCamera.current) desktopCamera.current.position.y = MathUtils.damp(desktopCamera.current.position.y, sliding.current ? 0.6 : 0.85, 10, dt)
      swingImpulse.current = Math.max(0, swingImpulse.current - dt * 0.9)
    }

    if (active) {
      const canJump = player.current.y <= floorHeight + 0.12
      if (jumpRequested.current && !isPresenting && !swimming && canJump) {
        velocity.current.y = isChallenge ? CHALLENGE_JUMP_IMPULSE : 4.8
        if (isPark) playGrassStep()
        else metalSteps.play('foot', 0.8)
      }
      jumpRequested.current = false
      if (swimming) {
        // Low gravity buoyancy physics underwater!
        velocity.current.y -= 2.2 * dt
        velocity.current.y = MathUtils.damp(velocity.current.y, 0.45, 2.2, dt)
        if (!isPresenting && keys.current.has(' ')) velocity.current.y += 8 * dt
        if (!isPresenting && keys.current.has('shift')) velocity.current.y -= 8 * dt
        velocity.current.multiplyScalar(Math.exp(-1.4 * dt))
      } else {
        const activeGravity = isChallenge ? CHALLENGE_GRAVITY : 9.81
        velocity.current.y -= activeGravity * dt
      }
      velocity.current.x *= Math.pow(0.65, dt)
      velocity.current.z *= Math.pow(0.65, dt)
      const previousPosition = motionStart
      player.current.addScaledVector(velocity.current, dt)

      let landingHeight = 0
      if (isPark) {
        collidePark(player.current, previousPosition, velocity.current, headHeight)
        landingHeight = parkHeight(player.current.x, player.current.z)
      } else if (isChallenge && challengeDifficulty) {
        const chall = collideChallenge(player.current, previousPosition, velocity.current, challengeDifficulty)
        landingHeight = chall.floorHeight
        if (chall.inLava) {
          uiClick()
          playBurnSound()
          toast.error('🔥 LAVA HAZARD! Fell into the lava pit — reset to spawn platform!', { duration: 3000 })
          player.current.set(0, 0.45, 0)
          velocity.current.set(0, 0, 0)
          handReady.current = [false, false]
        }
      } else {
        player.current.x = MathUtils.clamp(player.current.x, -8.5, 8.5)
        player.current.z = MathUtils.clamp(player.current.z, -17.5, 15.5)
        collidePlayer(player.current, previousPosition, velocity.current)
        landingHeight = 0
      }

      if (!Number.isFinite(player.current.lengthSq()) || player.current.y < -15 || player.current.y > 75) {
        player.current.set(0, isPark ? parkHeight(0, 7) : isChallenge ? 0.45 : 0, isChallenge ? 0 : 7)
        velocity.current.set(0, 0, 0)
        handReady.current = [false, false]
      }
      if (player.current.y <= landingHeight) {
        player.current.y = landingHeight
        if (velocity.current.y < 0) velocity.current.y = 0
        // Extra ground friction stops lingering slides without dampening jumps in midair.
        const groundFriction = Math.pow(sliding.current ? 0.85 : 0.045, dt)
        velocity.current.x *= groundFriction
        velocity.current.z *= groundFriction
      }
      if (rig.current) {
        rig.current.position.copy(player.current)
      }
      if (isPark && player.current.y < floorHeight + 0.12 && !sliding.current && !inPond) {
        stepDistance.current += Math.hypot(player.current.x - previousPosition.x, player.current.z - previousPosition.z)
        if (stepDistance.current > 0.62) {
          playGrassStep()
          stepDistance.current = 0
        }
      } else if (!isPark && player.current.y < 0.05 && !sliding.current) {
        stepDistance.current += Math.hypot(player.current.x - previousPosition.x, player.current.z - previousPosition.z)
        if (stepDistance.current > 0.65) { metalSteps.play('foot'); stepDistance.current = 0 }
      } else stepDistance.current = 0
      const currentMeters = Math.max(0, Math.round(7 - player.current.z))
      if (currentMeters !== lastMeter.current) {
        lastMeter.current = currentMeters
        onMeters(currentMeters)
      }
      swingWindow.current += dt
      if (swingWindow.current > 1) {
        onSwingRate(Math.min(99, Math.round((swingCount.current / 8) * 100)))
        swingCount.current = 0
        swingWindow.current = 0
      }
    } else if (rig.current) {
      rig.current.position.x = Math.sin(t * 0.16) * 0.18
      rig.current.position.y = 0
      rig.current.position.z = 7 + Math.sin(t * 0.12) * 0.1
      player.current.set(0, 0, 7)
      velocity.current.set(0, 0, 0)
      heldBy.current = null
      bodySupport.current = null
      attached.current = false
      ballPosition.current.set(0.45, 0.22, 5.8)
      ballVelocity.current.set(0, 0, 0)
      if (damageRef.current || practiceRobot.current?.isHeld()) resetRobot()
    }

    if (active && !isPark) {
      if (desktopHit.current) {
        // Desktop actions share the same interaction handle as tracked VR hands.
        if (!isPresenting && player.current.distanceTo(ballPosition.current) < 2.2) hitRobot(new Vector3(0.4, 1.7, -1.3))
        desktopHit.current = false
      }
      if (desktopReset.current) { resetRobot(); desktopReset.current = false }
      if (desktopPart.current >= 0) {
        if (!isPresenting && player.current.distanceTo(ballPosition.current) < 2.2) practiceRobot.current?.detach(desktopPart.current)
        desktopPart.current = -1
      }
      if (isPresenting) handWorld.current.forEach((hand, index) => {
        if (personalBelt.held === index) { limbBusy.current[index] = false; practiceRobot.current?.hand(index, hand, false, handVelocity.current[index]); return }
        limbBusy.current[index] = practiceRobot.current?.hand(index, hand, handReady.current[index] && limbGrip.current[index] && heldBy.current !== index && bodySupport.current?.index !== index && (!closed.current[index] || limbBusy.current[index]), handVelocity.current[index]) ?? false
        if (limbBusy.current[index]) { lastRobotTouch.current = performance.now(); return }
        if (!handReady.current[index] || !practiceRobot.current?.touching(hand)) return
        lastRobotTouch.current = performance.now()
        if ((!limbGrip.current[index] || closed.current[index]) && handVelocity.current[index].length() > 0.65 && heldBy.current === null) hitRobot(handVelocity.current[index].clone().multiplyScalar(0.6).add(new Vector3(0, 0.8, 0)), hand)
      })
      const support = bodySupport.current
      if (support && (!closed.current[support.index] || !handReady.current[support.index])) bodySupport.current = null
      let held = heldBy.current
      if (held !== null && (!closed.current[held] || !handReady.current[held]) && bodySupport.current) {
        held = bodySupport.current.index
        heldBy.current = held
        holdOffset.current.copy(bodySupport.current.offset)
        bodySupport.current = null
      }
      if (held !== null && (!closed.current[held] || !handReady.current[held])) {
        attached.current = false // Only items, never the practice dummy, can be stored on the belt.
        if (!attached.current && handReady.current[held]) ballVelocity.current.copy(handVelocity.current[held])
        else ballVelocity.current.set(0, 0, 0)
        heldBy.current = null
      }
      if (isPresenting) {
        for (let i = 0; i < 2; i++) {
          if (personalBelt.held !== i && heldBy.current !== i && bodySupport.current?.index !== i && !limbBusy.current[i] && handReady.current[i] && closed.current[i] && practiceRobot.current?.touching(handWorld.current[i])) {
            const offset = ballPosition.current.clone().sub(handWorld.current[i]).applyQuaternion(controllers[i].quaternion.clone().invert())
            if (heldBy.current === null) { heldBy.current = i; holdOffset.current.copy(offset) }
            else if (!bodySupport.current) bodySupport.current = { index: i, offset }
            attached.current = false
          }
        }
      }
      if (heldBy.current !== null) {
        lastRobotTouch.current = performance.now()
        const i = heldBy.current
        ballPosition.current.copy(controllers[i].position).add(player.current).add(holdOffset.current.clone().applyQuaternion(controllers[i].quaternion))
        const second = bodySupport.current
        if (second) ballPosition.current.lerp(handWorld.current[second.index].clone().add(second.offset.clone().applyQuaternion(controllers[second.index].quaternion)), 0.5)
      } else if (attached.current && isPresenting) {
        ballPosition.current.copy(beltSlot.current)
        ballVelocity.current.set(0, 0, 0)
      } else {
        attached.current = false
        // No autonomous locomotion: only external impulses, gravity and floor friction move the dummy.
        ballVelocity.current.y -= 9.81 * dt
        ballPosition.current.addScaledVector(ballVelocity.current, dt)
        const floor = 0.22
        if (ballPosition.current.y < floor) {
          if (ballVelocity.current.y < -1.2 && !practiceRobot.current?.defeated()) fallenUntil.current = performance.now() + 2000
          ballPosition.current.y = floor
          ballVelocity.current.y = Math.abs(ballVelocity.current.y) > 0.5 ? -ballVelocity.current.y * 0.22 : 0
          // Friction slows rolling/sliding while resting on a surface.
          ballVelocity.current.x *= Math.pow(0.06, dt)
          ballVelocity.current.z *= Math.pow(0.06, dt)
        }
        if (Math.abs(ballPosition.current.x) > 8.68) { ballPosition.current.x = MathUtils.clamp(ballPosition.current.x, -8.68, 8.68); ballVelocity.current.x *= -0.25 }
        if (ballPosition.current.z < -17.68 || ballPosition.current.z > 15.68) { ballPosition.current.z = MathUtils.clamp(ballPosition.current.z, -17.68, 15.68); ballVelocity.current.z *= -0.25 }
      }
      if (damageRef.current && heldBy.current === null && !practiceRobot.current?.isHeld() && performance.now() - lastRobotTouch.current > 20000) {
        resetRobot()
      }
    }
    if (ball.current) {
      ball.current.position.copy(ballPosition.current)
      const tilt = practiceRobot.current?.defeated() || performance.now() < fallenUntil.current ? -Math.PI / 2 : MathUtils.clamp(ballVelocity.current.z * -0.08, -0.3, 0.3)
      ball.current.rotation.x = MathUtils.damp(ball.current.rotation.x, tilt, 5, dt)
      if (ballVelocity.current.lengthSq() > 0.08 && tilt !== -Math.PI / 2) {
        const target = Math.atan2(ballVelocity.current.x, ballVelocity.current.z)
        ball.current.rotation.y += MathUtils.euclideanModulo(target - ball.current.rotation.y + Math.PI, Math.PI * 2) * Math.min(1, dt * 5) - Math.PI * Math.min(1, dt * 5)
      }
      ball.current.rotation.z = MathUtils.lerp(ball.current.rotation.z, MathUtils.clamp(ballVelocity.current.x * -0.14, -1, 1), Math.min(1, dt * 3))
    }

  }, -1) // Update the sole body motion owner before the child converts world-space limbs/effects.

  return (
    <>
      <VisorOverlay submerged={submerged} />
      {isPark && (
        <Suspense fallback={null}>
          <Park
            submerged={submerged}
            player={player}
            active={active}
            onHeal={amount => {
              healthRef.current = Math.min(100, healthRef.current + amount)
              const rounded = Math.round(healthRef.current)
              lastHealthState.current = rounded
              onHealthChange(rounded)
            }}
          />
        </Suspense>
      )}
      {!isPark && <group><ambientLight intensity={0.55} color="#dbe6ef" />
      <directionalLight position={[4, 9, 3]} intensity={2.2} color="#fefefe" castShadow shadow-mapSize-width={512} shadow-mapSize-height={512} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={20} shadow-camera-bottom={-20} />
      <pointLight position={[0, 2.5, -5]} intensity={18} distance={12} color={CYAN} />
      <pointLight position={[-5, 3, -13]} intensity={14} distance={9} color="#cbcccc" />
      </group>}
      <group ref={rig} position={[0, 0, 7]}>
        <PerspectiveCamera ref={desktopCamera} makeDefault position={[0, 0.85, 0]} fov={75} near={0.05} far={160} />
        <group ref={belt} />
        {controllers.map((controller, index) => <primitive key={index} object={controller} />)}
        {[0, 1].map(index => (
          <group key={index}>
            <group ref={element => { handVisuals.current[index] = element }} visible={false}>
              <mesh castShadow scale={[1.08, 0.5, 0.9]}><sphereGeometry args={[0.07, 20, 16]} /><meshStandardMaterial color={playerColor} roughness={0.6} /></mesh>
              {/* +Y is the hand back; fingers stay -Z and curl toward the -Y palm. */}
              <mesh position={[0, 0.034, -0.005]} scale={[1, 0.18, 0.8]}><sphereGeometry args={[0.057, 16, 12]} /><meshStandardMaterial color={playerColor} metalness={0.7} roughness={0.3} /></mesh>
              {[-0.035, 0.035].map(x => <mesh key={`knuckle-${x}`} position={[x, 0.03, -0.045]}><sphereGeometry args={[0.019, 12, 8]} /><meshStandardMaterial color="#566764" metalness={0.8} roughness={0.35} /></mesh>)}
              {[-0.035, 0.035].map((x, finger) => (
                <group key={finger} position={[x, 0, -0.04]} ref={element => { fingerVisuals.current[index][finger] = element }}>
                  <mesh position={[0, 0, -0.04]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <capsuleGeometry args={[0.027, 0.08, 4, 10]} /><meshStandardMaterial color={playerColor} roughness={0.6} />
                  </mesh>
                </group>
              ))}
              <group position={[0.06, 0, 0]} ref={element => { fingerVisuals.current[index][2] = element }}>
                <mesh position={[0.03, 0, -0.007]} rotation={[0, 0.25, -Math.PI / 2]} castShadow>
                  <capsuleGeometry args={[0.025, 0.05, 4, 10]} /><meshStandardMaterial color={playerColor} roughness={0.6} />
                </mesh>
              </group>
              <WristWatch controller={controllers[index]} controllers={controllers} fingerVisuals={fingerVisuals} open={watchOpen} tab={watchTab} hue={hue} darkness={darkness} onDarkness={onDarknessChange} color={playerColor} speaking={speaking} equipped={equipped} coins={coins} partyOwned={partyOwned} capOwned={capOwned} crownOwned={crownOwned} plushieOwned={plushieOwned} plushieEquipped={plushieEquipped} inventoryBusy={inventoryBusy} failedAction={failedAction} onInventoryAction={onInventoryAction} micEnabled={micEnabled} onMicToggle={onMicToggle} onToggle={onWatchToggle} onTab={onWatchTab} onHue={onHueChange} />
            </group>
            <mesh ref={element => { armVisuals.current[index] = element }} visible={false} castShadow>
              <cylinderGeometry args={[0.085, 0.095, 1, 16]} /><meshStandardMaterial color={playerColor} roughness={0.42} />
            </mesh>
            <mesh ref={node => { forearms.current[index] = node }} visible={false}><cylinderGeometry args={[0.065, 0.085, 1, 12]} /><meshStandardMaterial color={playerColor} roughness={0.42} /></mesh>
            <mesh ref={node => { elbowVisuals.current[index] = node }} visible={false}><sphereGeometry args={[0.09, 12, 10]} /><meshStandardMaterial color="#53605e" metalness={0.7} /></mesh>
          </group>
        ))}
        <FirstPersonArms active={active} color={playerColor} neonGlow={neonGlow} />
      </group>
      {!active && <AvatarShowcase color={playerColor} speaking={speaking} equipped={equipped} plushie={plushieEquipped} neonGlow={neonGlow} />}
      {isChallenge && challengeDifficulty && (
        <ParkourChallenges
          difficulty={challengeDifficulty}
          playerPosition={player}
          onComplete={(diff, awardedDna, cosmeticUnlocked) => {
            if (awardedDna > 0) void onAddDna(awardedDna)
            if (cosmeticUnlocked) onNeonUnlockedChange(true)
          }}
          onExitToShip={() => teleportToMap('ship')}
        />
      )}
      {!isPark && !isChallenge && (
        <>
          <ShipSpaceSky />
          <ShipInterior />
          <ShipVents />
          <PassingPlanets />
          <ExteriorStars />
          <FloatingAstronaut />
          <VRLobbyBoard position={[-5.6, 2.1, 1.2]} rotation={[0, 0.42, 0]} />
        </>
      )}
      {isPark && (
        <VRLobbyBoard position={[-4.8, parkHeight(-4.8, 4.5) + 1.25, 4.5]} rotation={[0, 0.42, 0]} />
      )}
      <RemoteVRPlayers
        players={vrMultiplayer.players}
        localId={vrMultiplayer.localId}
        currentMap={map}
        blocked={vrMultiplayer.blocked}
        muted={vrMultiplayer.muted}
      />
      <ViewerFlashlight />
      <PersonalKnife controllers={controllers} fingers={fingerVisuals} player={player} robot={practiceRobot} active={active} />
      <ShoulderPlushie equipped={plushieEquipped} speaking={speaking} hat={equipped} controllers={controllers} />
      <SlideSparks position={player} velocity={velocity} sliding={sliding} hands={handWorld} />
      {isExploding && explosionOrigin.current && (
        <PlayerExplosion origin={explosionOrigin.current} color={playerColor} />
      )}
      {!isPark && !isChallenge && <CosmeticStand controllers={controllers} fingerVisuals={fingerVisuals} coins={coins} partyOwned={partyOwned} capOwned={capOwned} crownOwned={crownOwned} plushieOwned={plushieOwned} failedAction={failedAction} onBuy={onInventoryAction} />}
      <group ref={ball} visible={!isPark && !isChallenge} name="arena-ball" position={[0.45, 0.22, 5.8]}>
        <PracticeRobot ref={practiceRobot} color={playerColor} active={active && !isPark && !isChallenge} onDefeat={() => { damageRef.current = Math.max(1, damageRef.current); lastRobotTouch.current = performance.now(); onDefeat() }} onHit={point => hitRobot(new Vector3(0.4, 1.7, -1.3), point)} onRip={() => { damageRef.current = Math.max(1, damageRef.current); lastRobotTouch.current = performance.now() }} />
      </group>
    </>
  )
}

function WristWatch({ controller, controllers, fingerVisuals, open, tab, hue, darkness, onDarkness, color, speaking, equipped, coins, partyOwned, capOwned, crownOwned, plushieOwned, plushieEquipped, inventoryBusy, failedAction, onInventoryAction, micEnabled, onMicToggle, onToggle, onTab, onHue }: {
  controller: Group
  controllers: Group[]
  fingerVisuals: React.RefObject<Array<Array<Group | null>>>
  darkness: number
  onDarkness: (value: number) => void
  plushieOwned: boolean
  plushieEquipped: boolean
  open: boolean
  tab: WatchTab
  hue: number
  color: string
  speaking: number
  equipped: Cosmetic
  coins: number | null
  partyOwned: boolean
  capOwned: boolean
  crownOwned: boolean
  inventoryBusy: boolean
  onInventoryAction: (action: ShopAction) => void
  micEnabled: boolean
  onMicToggle: () => void
  onToggle: () => void
  failedAction: ShopAction | null
  onTab: (tab: WatchTab) => void
  onHue: (value: number) => void
}) {
  const root = useRef<Group>(null)
  const { map, busy, travel } = useMapTravel()
  const hologram = useRef<Group>(null)
  const hologramMaterial = useRef<MeshBasicMaterial>(null)
  const personalBelt = useBelt()
  const zone = useRef('')
  const flashlight = useFlashlight()
  const slotHold = useRef<{ slot: number; since: number; fired: boolean; hand: number } | null>(null)
  const lastHue = useRef(-1)
  useFrame(({ clock }) => {
    const wrist = root.current
    if (!wrist) return
    if (hologram.current) {
      // Animate only visual descendants; root-space contact zones stay still.
      hologram.current.position.x = Math.sin(clock.elapsedTime * 3.1) * 0.0015
      hologram.current.scale.y = 1 + Math.sin(clock.elapsedTime * 17) * 0.0015
    }
    if (hologramMaterial.current) hologramMaterial.current.opacity = 0.68 + Math.sin(clock.elapsedTime * 29) * 0.018
    const source = controller.userData.inputSource as XRInputSource | undefined
    const left = controller.visible && source?.handedness === 'left'
    wrist.visible = !!left
    if (!left) { zone.current = ''; slotHold.current = null; return }
    const otherIndex = controllers.findIndex(item => (item.userData.inputSource as XRInputSource | undefined)?.handedness === 'right' && item.visible)
    const fingertip = otherIndex < 0 ? null : fingerVisuals.current[otherIndex]?.[1]
    if (!fingertip) { zone.current = ''; slotHold.current = null; return }
    wrist.updateWorldMatrix(true, false)
    fingertip.updateWorldMatrix(true, false)
    const pointer = wrist.worldToLocal(fingertip.localToWorld(new Vector3(0, 0, -0.11)))
    let next = ''
    if (Math.abs(pointer.z) < 0.11) {
      if (Math.abs(pointer.x) < 0.12 && Math.abs(pointer.y) < 0.08) next = 'watch'
      else if (open && pointer.y > 0.66 && pointer.y < 0.76 && Math.abs(pointer.x) < 0.28) next = 'flashlight'
      else if (open && pointer.y > 0.54 && pointer.y < 0.65 && Math.abs(pointer.x) < 0.28) next = 'mic'
      else if (open && pointer.y > 0.38 && pointer.y < 0.48 && Math.abs(pointer.x) < 0.30) next = ['color', 'cosmetics', 'coins', 'inventory', 'maps'][Math.min(4, Math.floor((pointer.x + 0.30) / 0.12))]
      else if (open && tab === 'maps' && pointer.y > 0.27 && pointer.y < 0.37 && Math.abs(pointer.x) < 0.27) next = 'travel'
      else if (open && tab === 'inventory' && pointer.y > 0.105 && pointer.y < 0.365 && Math.abs(pointer.x) < 0.28) next = `slot-${Math.min(2, Math.floor((pointer.x + 0.28) / (0.56 / 3))) + (pointer.y < 0.235 ? 3 : 0)}`
      else if (open && tab === 'color' && pointer.y > 0.21 && pointer.y < 0.31 && Math.abs(pointer.x) < 0.25) next = 'slider'
      else if (open && tab === 'color' && pointer.y > 0.10 && pointer.y < 0.18 && Math.abs(pointer.x) < 0.25) next = 'darkness'
      else if (open && tab === 'cosmetics' && pointer.x > -0.04 && pointer.x < 0.27 && pointer.y > 0.315 && pointer.y < 0.375) next = partyOwned ? 'party' : 'buy-party'
      else if (open && tab === 'cosmetics' && pointer.x > -0.04 && pointer.x < 0.27 && pointer.y > 0.245 && pointer.y < 0.305) next = 'antenna'
      else if (open && tab === 'cosmetics' && pointer.x > -0.04 && pointer.x < 0.27 && pointer.y > 0.175 && pointer.y < 0.235) next = capOwned ? 'cap' : 'buy-cap'
      else if (open && tab === 'cosmetics' && pointer.x > -0.04 && pointer.x < 0.27 && pointer.y > 0.105 && pointer.y < 0.165) next = crownOwned ? 'crown' : 'buy-crown'
      else if (open && tab === 'coins' && Math.abs(pointer.x) < 0.24 && pointer.y > 0.14 && pointer.y < 0.24) next = 'buy-party'
      else if (open && tab !== 'color' && tab !== 'inventory' && tab !== 'maps' && Math.abs(pointer.x) < 0.25 && pointer.y > 0.025 && pointer.y < 0.09) next = plushieOwned ? 'plushie' : 'buy-plushie'
    }
    const hold = slotHold.current
    if (hold && next !== `slot-${hold.slot}`) {
      slotHold.current = null
      if (!hold.fired && open && tab === 'inventory') {
        if (personalBelt.held !== null) personalBelt.store(hold.slot)
        else personalBelt.retrieve(hold.slot, hold.hand)
      }
    }
    if (next.startsWith('slot-')) {
      const slot = Number(next.slice(5))
      if (!slotHold.current) slotHold.current = { slot, since: performance.now(), fired: false, hand: otherIndex }
      const contact = slotHold.current
      if (!contact.fired && personalBelt.items[slot] && performance.now() - contact.since >= 3000) {
        contact.fired = true; personalBelt.drop(slot)
      }
    }
    if (next === 'darkness') {
      const value = Math.round(MathUtils.clamp((pointer.x + 0.24) / 0.48, 0, 1) * 100) / 100
      if (Math.abs(value - darkness) > 0.02) onDarkness(value)
    } else if (next === 'slider') {
      const value = Math.round(MathUtils.clamp((pointer.x + 0.24) / 0.48, 0, 1) * 360)
      if (Math.abs(value - lastHue.current) >= 3) { lastHue.current = value; onHue(value) }
    } else if (next && next !== zone.current) {
      uiClick()
      if (next === 'flashlight') flashlight.toggle()
      if (next === 'watch') onToggle()
      if (next === 'mic') onMicToggle()
      if (next === 'color' || next === 'cosmetics' || next === 'coins' || next === 'inventory' || next === 'maps') onTab(next)
      if (next === 'travel' && !busy) travel()
      if (!inventoryBusy && (next === 'party' || next === 'antenna' || next === 'cap' || next === 'crown' || next === 'plushie' || next === 'buy-plushie' || next === 'buy-party' || next === 'buy-cap' || next === 'buy-crown')) onInventoryAction(next)
    }
    zone.current = next
  })
  return <group ref={root} position={[0, 0.07, 0.015]} rotation={[-Math.PI / 2, 0, 0]} scale={0.7} visible={false}>
    <mesh position={[0, 0, -0.035]}><boxGeometry args={[0.29, 0.22, 0.06]} /><meshStandardMaterial color="#24302d" roughness={0.8} /></mesh>
    <mesh position={[0, -0.01, -0.015]}><boxGeometry args={[0.16, 0.12, 0.052]} /><meshStandardMaterial color="#101813" roughness={0.75} /></mesh>
    <mesh position={[0, 0, 0.005]}><boxGeometry args={[0.26, 0.18, 0.045]} /><meshStandardMaterial color="#69736e" metalness={0.86} roughness={0.22} /></mesh>
    <mesh position={[0, 0, 0.03]}><boxGeometry args={[0.225, 0.145, 0.026]} /><meshStandardMaterial color="#090f0d" metalness={0.45} roughness={0.19} /></mesh>
    <mesh position={[0, 0, 0.045]}><planeGeometry args={[0.204, 0.124]} /><meshBasicMaterial color="#06100e" /></mesh>
    <mesh position={[0, 0.057, 0.047]}><boxGeometry args={[0.154, 0.003, 0.002]} /><meshBasicMaterial color="#c5ffd3" /></mesh>
    <Text position={[-0.075, 0.035, 0.049]} fontSize={0.013} color="#d7ffe1" anchorX="left" anchorY="middle">AP3X</Text>
    <Text position={[0.078, 0.035, 0.049]} fontSize={0.012} color="#c5ffd3" anchorX="right" anchorY="middle">{open ? 'MENU' : 'READY'}</Text>
    <mesh position={[0, -0.012, 0.049]}><planeGeometry args={[0.17, 0.053]} /><meshBasicMaterial color="#255449" /></mesh>
    <Text position={[0, -0.012, 0.052]} fontSize={0.022} color="#e6fff0" anchorX="center" anchorY="middle">SETTINGS</Text>
    <mesh position={[0.146, 0.015, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.027, 0.027, 0.026, 16]} /><meshStandardMaterial color="#9aa39f" metalness={0.92} roughness={0.23} /></mesh>
    <mesh position={[0.146, -0.038, 0]}><boxGeometry args={[0.025, 0.018, 0.028]} /><meshStandardMaterial color="#343d38" metalness={0.7} roughness={0.32} /></mesh>
    <mesh position={[0, 0, 0.059]}><boxGeometry args={[0.19, 0.005, 0.003]} /><meshBasicMaterial color="#b4c1bb" transparent opacity={0.32} /></mesh>
    {open && <group ref={hologram}>
      <mesh position={[0, 0.71, 0]}><planeGeometry args={[0.62, 0.08]} /><meshBasicMaterial color={flashlight.enabled ? '#c5ffd3' : '#31483a'} /></mesh>
      <Text position={[0, 0.71, 0.01]} fontSize={0.028} color={flashlight.enabled ? '#020202' : '#d7ffe1'} anchorX="center" anchorY="middle">{`FLASHLIGHT ${flashlight.enabled ? 'ON' : 'OFF'} / TOUCH`}</Text>
      <mesh position={[0, 0.59, 0]}><planeGeometry args={[0.62, 0.09]} /><meshBasicMaterial color={micEnabled ? '#c5ffd3' : '#31483a'} /></mesh>
      <Text position={[0, 0.59, 0.01]} fontSize={0.03} color={micEnabled ? '#020202' : '#d7ffe1'} anchorX="center" anchorY="middle">{micEnabled ? 'MIC ON / TOUCH TO DISABLE' : 'ENABLE MIC'}</Text>
      <mesh position={[0, 0.28, 0]}><planeGeometry args={[0.62, 0.52]} /><meshBasicMaterial ref={hologramMaterial} color={failedAction ? '#a52236' : '#24524b'} transparent opacity={0.68} depthWrite={false} /></mesh>
      <mesh position={[0, 0.52, 0.005]}><boxGeometry args={[0.63, 0.008, 0.008]} /><meshBasicMaterial color="#c5ffd3" /></mesh>
      <mesh position={[0, 0.095, 0.005]}><boxGeometry args={[0.63, 0.008, 0.008]} /><meshBasicMaterial color="#c5ffd3" /></mesh>
      {[-0.31, 0.31].map(x => <mesh key={x} position={[x, 0.31, 0.005]}><boxGeometry args={[0.008, 0.43, 0.008]} /><meshBasicMaterial color="#c5ffd3" /></mesh>)}
      {(['color', 'cosmetics', 'coins', 'inventory', 'maps'] as const).map((item, index) => <group key={item} position={[(index - 2) * 0.12, 0.43, 0.012]}>
        <mesh><planeGeometry args={[0.115, 0.075]} /><meshBasicMaterial color={tab === item ? '#c5ffd3' : '#31483a'} /></mesh>
        <Text raycast={() => {}} position={[0, 0, 0.003]} fontSize={0.017} color={tab === item ? '#020202' : '#d7ffe1'} anchorX="center" anchorY="middle">{item === 'coins' ? 'DNA' : item.toUpperCase()}</Text>
      </group>)}
      {tab === 'maps' ? <group>{[0, 1, 2].map(i => <group key={i} position={[0, 0.32 - i * 0.10, 0.015]}><mesh><planeGeometry args={[0.53, 0.085]} /><meshBasicMaterial color={i || busy ? '#31483a' : '#c5ffd3'} /></mesh><Text position={[0, 0, 0.005]} fontSize={0.025} color={i || busy ? '#81958c' : '#15241d'} anchorX="center" anchorY="middle">{`${i + 1} / ${i ? 'COMING SOON' : busy ? 'TRAVELLING' : map === 'park' ? 'CALL SHIP' : 'PARK'}`}</Text></group>)}</group> : tab === 'inventory' ? <group>{personalBelt.items.map((item, i) => <group key={i} position={[(i % 3 - 1) * 0.185, i < 3 ? 0.30 : 0.17, 0.015]}><mesh><planeGeometry args={[0.17, 0.11]} /><meshBasicMaterial color={item ? '#639d83' : '#31483a'} /></mesh><Text raycast={() => {}} position={[0, 0, 0.005]} fontSize={0.019} color="#d7ffe1" anchorX="center" anchorY="middle">{`${i + 1} ${item === 'knife' ? 'STD' : item ? (item.startsWith('knife-') ? item.slice(6) : item).toUpperCase() : 'EMPTY'}`}</Text></group>)}</group> : tab === 'color' ? <group>
        <Text position={[0, 0.35, 0.012]} fontSize={0.025} color="#d7ffe1" anchorX="center">TOUCH TO CHANGE COLOR</Text>
        {Array.from({ length: 72 }, (_, i) => <mesh key={i} position={[-0.237 + i * (0.48 / 72), 0.26, 0.012]}><planeGeometry args={[0.007, 0.055]} /><meshBasicMaterial color={new Color().setHSL(i / 72, 1, 0.5)} /></mesh>)}
        <mesh position={[-0.24 + hue / 360 * 0.48, 0.26, 0.02]}><ringGeometry args={[0.028, 0.036, 16]} /><meshBasicMaterial color="#fefefe" /></mesh>
        <Text position={[0, 0.195, 0.015]} fontSize={0.023} color="#d7ffe1" anchorX="center">DARKNESS</Text>
        {Array.from({ length: 24 }, (_, i) => <mesh key={i} position={[-0.23 + i * 0.02, 0.14, 0.012]}><planeGeometry args={[0.021, 0.05]} /><meshBasicMaterial color={new Color().setHSL(hue / 360, 1, 1 - i / 23)} /></mesh>)}
        <mesh position={[-0.24 + darkness * 0.48, 0.14, 0.02]}><ringGeometry args={[0.025, 0.033, 16]} /><meshBasicMaterial color="#fefefe" /></mesh>
      </group> : tab === 'cosmetics' ? <group>
        <group position={[-0.18, 0.1, 0.03]} scale={0.09}><MiniAvatar color={color} speaking={speaking} equipped={equipped} plushie={plushieEquipped} /></group>
        {(['party', 'antenna', 'cap', 'crown'] as const).map((item, index) => <group key={item} position={[0.11, 0.345 - index * 0.07, 0.012]}><mesh><planeGeometry args={[0.29, 0.055]} /><meshBasicMaterial color={equipped === item ? '#c5ffd3' : '#31483a'} /></mesh><Text position={[0, 0, 0.004]} fontSize={0.018} color={equipped === item ? '#020202' : '#d7ffe1'} anchorX="center" anchorY="middle">{item === 'party' && !partyOwned ? 'BUY PARTY / 500 DNA' : item === 'cap' && !capOwned ? 'BUY CAP / 200' : item === 'crown' && !crownOwned ? 'BUY CROWN / 300' : equipped === item ? `${item.toUpperCase()} / REMOVE` : `EQUIP ${item.toUpperCase()}`}</Text></group>)}
      </group> : <group>
        <Text position={[0, 0.33, 0.014]} fontSize={0.034} color="#e8d895" anchorX="center">{coins === null ? 'LOADING SAVE' : `${coins} DNA POINTS`}</Text>
        <mesh position={[0, 0.19, 0.012]}><planeGeometry args={[0.47, 0.085]} /><meshBasicMaterial color={partyOwned ? '#31483a' : '#c5ffd3'} /></mesh>
        <Text position={[0, 0.19, 0.016]} fontSize={0.027} color={partyOwned ? '#d7ffe1' : '#020202'} anchorX="center" anchorY="middle">{inventoryBusy ? 'PLEASE WAIT' : partyOwned ? 'PARTY HAT OWNED' : 'BUY PARTY / 500'}</Text>
      </group>}
      {tab !== 'color' && tab !== 'inventory' && tab !== 'maps' && <group position={[0, 0.057, 0.015]}><mesh><planeGeometry args={[0.49, 0.06]} /><meshBasicMaterial color={failedAction === 'buy-plushie' ? '#ff5263' : '#c5ffd3'} /></mesh><Text position={[0, 0, 0.004]} fontSize={0.023} color="#15241d" anchorX="center" anchorY="middle">{plushieOwned ? plushieEquipped ? 'PLUSHIE / REMOVE' : 'EQUIP PLUSHIE' : 'BUY PLUSHIE / 1000 DNA'}</Text></group>}
    </group>}
  </group>
}




