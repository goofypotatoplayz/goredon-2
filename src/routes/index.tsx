import { Slugs } from '@/components/Slugs'
import { Bursts } from '@/components/Bursts'
import { Streaks } from '@/components/Streaks'
import { GunPlay } from '@/components/GunPlay'
import { LooseThings } from '@/components/LooseThings'
import { LimbPlay } from '@/components/LimbPlay'
import { TrophyWall } from '@/components/TrophyWall'
import { bodyLook, eyesOf, limbs as limbsMine, yawIn } from '@/lib/limbs'
import { tidyUp } from '@/lib/limbWork'
import { flies, glide, WINGS } from '@/lib/knightFlight'
import { LimbFights } from '@/components/LimbFights'
import { carry, FAR, hangsAt, landing } from '@/lib/carry'
import { holding } from '@/lib/looseWork'
import { groundOf, inBtm } from '@/lib/ground'
import { pushed } from '@/lib/moved'
import { inSandbox, SANDBOX_SPAWNS } from '@/lib/sandbox'
import { inWarzone } from '@/lib/warzone'
import { inLaboratory, LAB, labRoomAt } from '@/lib/laboratory'
import { inWest } from '@/lib/wildwest'
import { inManor, manorUnderfoot } from '@/lib/manor'
import { wreckage } from '@/lib/wreckage'
import { ALARM, bounceOff, carAt, inStreet, streetUnderfoot } from '@/lib/stripmall'
import { setOff } from '@/lib/carAlarm'
import { Suspense, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'
import { createFileRoute } from '@tanstack/react-router'
import { usePlayerInventory } from '@/hooks/usePlayerInventory'
import { FlashlightProvider, FlashlightButton, ViewerFlashlight } from '@/components/ViewerFlashlight'
import { BeltPanel, BeltProvider, KnifeModel, PersonalKnife } from '@/components/PersonalKnife'
import { useFlashlight } from '@/hooks/useFlashlight'
import { useBelt } from '@/hooks/useBeltItems'
import { uiClick } from '@/lib/uiAudio'
import { HoldButton, SETTINGS_HOLD_MS } from '@/components/HoldButton'
import { ColossalPlay, ColossalPrompt } from '@/components/ColossalPlay'
import { SandBricks, SandPrompt } from '@/components/SandBricks'
import { LastCallPlay, LastCallPrompt } from '@/components/LastCallPlay'
import { PoisonFx } from '@/components/PoisonFx'
import { table } from '@/lib/lastCallTable'
import { colossal, colossalCarry, colossalContact, colossalFloor, colossalHud, collideColossal, THROW } from '@/lib/colossal'
import { minced } from '@/lib/colossalGame'
import { drift, FloorOnly, mod, steerBy, wayOut } from '@/lib/mod'
import { headOf as limpHead, impact, pushes, wadingIn } from '@/lib/colossalBody'
import { SHAKES } from '@/lib/colossalBodies'
import { extras, PIN } from '@/lib/colossalExtras'
import { SEATED } from '@/lib/brickRigs'
import { pilot } from '@/lib/rigPilot'
import { sand } from '@/lib/sandBricks'
import { MapTravelProvider, MapSlots, useMapTravel, VisorOverlay, FullScreenTransitionOverlay } from '@/components/MapTravel'
import type { GameMap } from '@/components/MapTravel'
import { ChallengeModal } from '@/components/ChallengeModal'
import { CursePicker, CurseTorch, GoldenAuras, useClimb } from '@/components/Curses'
import { climb as shaft, CURSE_IDS, CURSES, gripOf, payFor, timesFor, timesText } from '@/lib/curses'
import { playMusic, setMusicMuted, stopMusic } from '@/lib/gameMusic'
import { getAudio, tape } from '@/lib/audioOutput'
import { playCanvasSound, playFallSound, playPuffSound, playBrickLandSound, playBurnSound, playClampSound, playGiantStepSound, playGrabSound, playLandSound, playLeapSound, playPistonStepSound, playPressSound, playResizeSound, playScrapeSound, playTalonSound, type Ground } from '@/lib/gameSounds'
import { blink, calmCamera, feelCamera, jolt, land, recoilPitch, type Motion } from '@/lib/cameraFeel'
import { buzz, connectHaptics, handOf } from '@/lib/haptics'
import { blood } from '@/lib/blood'
import { LevelSound } from '@/components/LevelSound'
import { Visor } from '@/components/Visor'
import { cleanName, NO_NAME } from '@/lib/playerName'
import { download, videoClips } from '@/lib/videoRecorder'
import { firstPersonOnly } from '@/lib/filming'
import { NameForm } from '@/components/PlayerName'
import { VRCamera } from '@/components/VRCamera'
import { askForMicBeforeVR, isMicWanted, micProblem, openMic, saveMicWanted, type Mic as OpenMic } from '@/lib/mic'
import { useMetalSteps } from '@/hooks/useMetalSteps'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useTexture } from '@react-three/drei'
import { PerspectiveCamera } from '@react-three/drei'
import { FONTS, Text } from '@/components/GameText'
import { Color, Euler, MathUtils, Group, Object3D, Quaternion, Vector3 } from 'three'
import type { Mesh, MeshBasicMaterial, WebGLRenderer } from 'three'
import { Mic, MicOff, Pencil, Volume2, VolumeX, X } from 'lucide-react'
import { toast } from 'sonner'
import { underneath } from '@/lib/grinding'
import { fine, LITTLE, shrink, SMALL } from '@/lib/shrinkWatch'
import { ShrinkWatch, ShrinkWatchWorks } from '@/components/ShrinkWatch'
import { TitleScreen } from '@/components/TitleScreen'
import { CloudsMap } from '@/components/CloudsMap'
import { CloudFluff } from '@/components/CloudFluff'
import { CloudsPlay } from '@/components/CloudsPlay'
import { KeysNote } from '@/components/KeysNote'
import { TuningPanel } from '@/components/TuningPanel'
import { ComfortControls } from '@/components/ComfortControls'
import { FEEL, isTuning } from '@/lib/tuning'
import { GAME, THEME } from '@/lib/theme'
import { BrowserOnly } from '@/components/BrowserOnly'
import { AvatarShowcase, FaceDrawing, HeadCosmetic, MiniAvatar } from '@/components/RobotAvatar'
import { BodyCosmetic } from '@/components/Wardrobe'
import { Bone, BONE_FINGERS, BONE_THUMB } from '@/components/Bones'
import { ByHand, OwnFidgets } from '@/components/Fidgets'
import { LimbWear, Skin } from '@/components/Outfits'
import { OwnPocketJackpot } from '@/components/PocketJackpot'
import { OwnTipple } from '@/components/PoisonBottle'
import { OwnNapkin } from '@/components/TuxedoCloth'
import { OwnBuddy } from '@/components/Buddy'
import { JerrysBus } from '@/components/JerrysBus'
import { nearBus } from '@/lib/bus'
import { isBody, isClothes, isGear, isWorn, type Cosmetic, type GearId, type Outfit, type Owned, type ShopAction } from '@/lib/cosmetics'
import { collidePlayer, handContact, shipFloor } from '@/components/ShipCollision'
import { BODY_RADIUS, DESKTOP_BODY_HEIGHT } from '@/lib/solids'
import { currentLift, EYE_HEIGHT, standingLift } from '@/lib/startHeight'
import { LOBBY_BOARD } from '@/lib/lobbyBoard'
import { ShipInterior } from '@/components/ShipInterior'
import { ShoulderPlushie, SlideSparks } from '@/components/PlayerEffects'
import { Blood, BloodOn, InTheEyes } from '@/components/Blood'
import { Goose } from '@/components/Goose'
import { Kitty } from '@/components/Kitty'
import { ShopPanel } from '@/components/ShopPanel'
import { COSMETICS, SHOP, type ShopEntry } from '@/lib/shop'
import { itemLabel } from '@/lib/knives'
import { PracticeRobot } from '@/components/PracticeRobot'
import { FirstPersonArms } from '@/components/FirstPersonArms'
import type { PracticeRobotHandle } from '@/components/PracticeRobot'
import { ExteriorStars, PassingPlanets, ShipVents, ShipSpaceSky, FloatingAstronaut } from '@/components/ShipEffects'
import { vrMultiplayer } from '@/lib/multiplayer'
import { RemoteVRPlayers } from '@/components/RemoteVRPlayers'
import { VRLobbyBoard } from '@/components/VRLobbyBoard'
import { ModCodeStand } from '@/components/ModCodeStand'
import { OwnerSwitches } from '@/components/OwnerSwitches'
import { WatchCase, WatchHologram } from '@/components/WatchCase'
import { dnaText, isOwning, owner, spaced } from '@/lib/owner'
import { FaintHands, ModPanel, ModWristMenu } from '@/components/ModWristMenu'
import {
  type ChallengeDifficulty,
  type ChallengeReward,
  isChallengeRewardClaimable,
  isImpossibleBeaten,
  getSavedNeonGlow,
  GLOW_STRENGTH,
  saveNeonGlow,
  getTimeUntilNextPacific12PM,
} from '@/lib/dailyReset'
import {
  applyFriction,
  challengeContact,
  challengeFloor,
  collideChallenge,
  getChallengePlatforms,
  CHALLENGE_FRICTION,
  CHALLENGE_GRAVITY,
  CHALLENGE_JUMP_IMPULSE,
} from '@/lib/challengeWorld'
import { Arriving } from '@/components/Arriving'
import { ParkourChallenges } from '@/components/ParkourChallenges'
import { CargoShip } from '@/components/CargoShip'
import { CargoPlay } from '@/components/CargoPlay'
import { OwnBreath, RotSample } from '@/components/SkyWear'
import { CargoHud } from '@/components/CargoHud'
import { MallPlay } from '@/components/MallPlay'
import { MallHud, NoInternet, useMallHud } from '@/components/MallHud'
import { SelfDestruct, SelfDestructWatch } from '@/components/SelfDestruct'
import { IronGlove, MonsterPalm, MonsterSleeve, MonsterViewArms, OwnChain, OwnHooks, OwnSprings, OwnWires, wristOf } from '@/components/TheMonster'
import { armsLeft, isTorn } from '@/lib/btm'
import { LevelBar, MonsterPicker, portraitOf } from '@/components/MonsterPicker'
import { BEAST_IDS, BEASTS, beastOpen, hooks, runs, type Beast } from '@/lib/beasts'
import { MORE, type Rank } from '@/lib/levels'
import { grip as gripFloor } from '@/lib/footing'
import { collideMall, mallContact, mallFloor, waitingSpot } from '@/lib/mall'
import { hangFrom, mallRun } from '@/lib/mallRun'
import { idle, LOW, wayOf } from '@/lib/runner'
import { OwnLegs } from '@/components/Subject'
import { inLiner, linerZone } from '@/lib/liner'
import { inPark, parkZone, rideSlide } from '@/lib/park'
import { HARDEST, JUMP, pushOff } from '@/lib/push'
import { AFLOAT, splash, swim, waterAt } from '@/lib/water'
import { inSilo, siloZone } from '@/lib/silo'
import { areaAt, cargoContact, cargoFloor, collideCargo, inFront, LOCKERS, overShaft, SHAFT, SPAWN } from '@/lib/cargoLayout'
import { CEILING, CLOUD_SPAWNS, cloudContact, cloudFloor, collideClouds, FALLS, lifts } from '@/lib/clouds'
import { feather, Glider, holdOf, type Hold } from '@/lib/cloudWings'
import { storm } from '@/lib/skyDragon'
import { twister } from '@/lib/skyTwister'
import { dust, dusted } from '@/lib/cloudDust'
import { cloudGoing } from '@/lib/cloudPlay'
import { cargoHud, cargoRun } from '@/lib/cargoRun'
import { carts } from '@/lib/carts'
import { CartPrompt, Carts } from '@/components/Carts'
import { Motes } from '@/components/Motes'
import { handLift, missingLegs } from '@/lib/lowBody'
import { Climb, CLIMB, feelRound, wallInFront, type Hand } from '@/lib/climb'
import { BeastCalls } from '@/components/BeastCalls'
import { LimbScratches, useScratches } from '@/components/Scratches'
import { Bubbles, GearShow, PlayerGear } from '@/components/Gear'
import { OwnWounds, useRuin } from '@/components/OwnWounds'
import { Statue } from '@/components/Statue'
import { JoiningScreen } from '@/components/JoiningScreen'
import { FacePaint } from '@/components/FacePaint'
import { DnaStands } from '@/components/DnaStand'
import { FaceEasel } from '@/components/FaceEasel'
import { easel, LIMP } from '@/lib/easel'
import { useMyFace } from '@/components/PaintedFace'
import { useShipLook } from '@/hooks/useShipLook'
import { lookCode, myFace } from '@/lib/facePaint'
import { dressed, tryOn } from '@/lib/tryOn'
import { OwnPet, OwnTrick, TicketConfetti } from '@/components/BusToys'
import { DECK_STATUE } from '@/lib/statue'
import { toys } from '@/lib/toys'
import { isGun, isShopGun } from '@/lib/guns'

const DUMMY_RADIUS = 0.25
/** Starting places side by side, so players who join together do not appear inside each other. */
const START_SPOTS = [-2.4, -1.2, 0, 1.2, 2.4]
type WatchTab = 'color' | 'cosmetics' | 'shop' | 'coins' | 'challenges' | 'inventory' | 'maps' | 'owner'

export const Route = createFileRoute('/')({
  head: () => ({
    meta: [
      { title: 'GORE-DON | Three crates came aboard' },
      { name: 'description', content: 'A handmade VR horror game for your browser. Three things got loose in the cargo hold. Hide in the lockers, shoot what you can, and get back behind the gate.' },
    ],
  }),
  component: Home,
})

function Home() {
  return (
    <BrowserOnly fallback={<LoadingShell />}>
      <MapTravelProvider><GameExperience /></MapTravelProvider>
    </BrowserOnly>
  )
}

/** What is on screen until the game itself can run: the same machine, still warming up */
function LoadingShell() {
  return <main className="min-h-dvh bg-[#0e100f]"><h1 className="sr-only">GORE-DON</h1><JoiningScreen /></main>
}

function GameExperience() {
  const { map, destination, teleportToMap } = useMapTravel()
  const [active, setActive] = useState(false)
  const [tuning] = useState(isTuning)
  const [vrAvailable, setVrAvailable] = useState(false)
  const [watchOpen, setWatchOpen] = useState(false), owns = useSyncExternalStore(owner.subscribe, () => owner.get().yes, () => false)
  const [selectedTab, setWatchTab] = useState<WatchTab>('color')
  // Challenges only offer Maps; the chosen tab comes back once the player leaves them.
  const inChallenge = destination.startsWith('challenge-')
  const mall = useMallHud(), inSandbox = destination === 'sandbox', inHunt = map === 'mall' && mall.phase === 'hunt', noInternet = inHunt && mall.role === 'survivor'
  const watchTab: WatchTab = inChallenge ? 'maps' : selectedTab
  const [hue, setHue] = useState(0)
  const [speaking, setSpeaking] = useState(0)
  const [micEnabled, setMicEnabled] = useState(false)
  /** Whether launching turns the mic on */
  const [micWanted, setMicWanted] = useState(isMicWanted)
  const chooseMicForLaunch = (on: boolean) => { setMicWanted(on); saveMicWanted(on); if (!on) setMicEnabled(false) }
  const chooseMic = (on: boolean) => { setMicWanted(on); saveMicWanted(on); setMicEnabled(on) }
  const [challengesOpen, setChallengesOpen] = useState(false), curses = useClimb().wanted
  const [selectedChallenge, setSelectedChallenge] = useState<ChallengeDifficulty | null>(null)
  const [muted, setMuted] = useState(false)
  // The page's text and cards step aside while the player is using the multiplayer board or shopping in the bus.
  const [atBoard, setAtBoard] = useState(false)
  // Nothing on the page covers the jump scare.
  const [scared, setScared] = useState(false)
  const [, setMultiplayerTick] = useState(0)
  useEffect(() => {
    return vrMultiplayer.subscribe(() => setMultiplayerTick(v => v + 1))
  }, [])
  const playerName = vrMultiplayer.localUsername
  const [nameDraft, setNameDraft] = useState('')
  const [nameMissing, setNameMissing] = useState(false)
  const [editingName, setEditingName] = useState(false)
  const nameInput = useRef<HTMLInputElement>(null)
  /** Saves what is typed. Without a usable name it points at the field and returns false. */
  const saveTypedName = () => {
    if (!cleanName(nameDraft)) { setNameMissing(true); nameInput.current?.focus(); return false }
    vrMultiplayer.setUsername(nameDraft)
    setNameMissing(false); setEditingName(false)
    return true
  }
  const typeName = (value: string) => { setNameDraft(value); setNameMissing(false) }
  const rendererRef = useRef<WebGLRenderer | null>(null)
  useEffect(() => { void owner.remember() }, [])
  const { rank, levelUp, survive, rot, beast, chooseBeast, userId, authLoading, profileQuery, profile, coins, owned, equipped, outfit, plushieEquipped, gear, bodyColor: playerColor, setBodyColor: setPlayerColor, inventoryMutation, performInventoryAction, failedAction, beltItems, saveBelt, beltBusy, guns, purchaseItem, rewardDefeat, rewardChallenge, earn, post } = usePlayerInventory()
  const [neonGlow, setNeonGlow] = useState(getSavedNeonGlow)
  const [booting, setBooting] = useState(true)
  const paint = useMyFace()
  const [neonUnlocked, setNeonUnlocked] = useState(isImpossibleBeaten)

  const handleNeonGlowChange = (val: number) => {
    setNeonGlow(val)
    saveNeonGlow(val)
  }
  const beatChallenge = async (difficulty: ChallengeDifficulty) => {
    const reward = await rewardChallenge(difficulty, shaft.times)
    // Show the new glow off straight away; the bar turns it up or down from there.
    if (reward.unlocked && neonGlow === 0) handleNeonGlowChange(0.7)
    setNeonUnlocked(isImpossibleBeaten())
    return reward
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

  // Music follows the destination, so the old track stops the moment a trip begins.
  useEffect(() => {
    if (active) playMusic(destination)
    else stopMusic()
  }, [active, destination])
  useEffect(() => stopMusic, [])

  const toggleMuted = () => {
    setMusicMuted(!muted)
    setMuted(!muted)
  }

  const goToMap = (target: GameMap) => {
    setChallengesOpen(false)
    if (!playerName && !saveTypedName()) { setWatchOpen(false); return }
    setActive(true)
    playMusic(target) // Called straight from the click so autoplay rules allow it.
    if (target !== destination) teleportToMap(target)
  }

  const chooseChallenge = (difficulty: ChallengeDifficulty) => {
    setSelectedChallenge(difficulty)
    goToMap(`challenge-${difficulty}`)
  }

  const enterArena = async (target: GameMap = destination) => {
    if (!playerName && !saveTypedName()) return
    if (micWanted) {
      // Answering the browser's question can use up the click that VR needs to start
      if (vrAvailable && await askForMicBeforeVR() && navigator.userActivation?.isActive === false) {
        toast.info('Press that slip once more to go into VR')
        return
      }
      setMicEnabled(true)
    }
    setActive(true)
    playMusic(target)
    if (target !== destination) teleportToMap(target)
    if (!vrAvailable) {
      return
    }
    const xr = (navigator as Navigator & { xr?: { requestSession?: (mode: string, init?: object) => Promise<unknown> } }).xr
    if (!xr?.requestSession || !rendererRef.current) {
      toast.info('No headset answered', { description: 'Playing on this screen instead.' })
      return
    }
    try {
      rendererRef.current.xr.setReferenceSpaceType('local-floor')
      const session = await xr.requestSession('immersive-vr', {
        requiredFeatures: ['local-floor'],
      })
      await rendererRef.current.xr.setSession(session as Parameters<typeof rendererRef.current.xr.setSession>[0])
      toast('Push off the floor and walls to move', { description: 'Arms only. Your legs are on back order.' })
    } catch {
      toast.info('The headset said no', { description: 'Playing on this screen instead. Walk with WASD.' })
    }
  }

  const resetArena = () => {
    mod.land()
    void rendererRef.current?.xr.getSession()?.end()
    setActive(false)
  }

  return (
    <FlashlightProvider><BeltProvider guns={guns} items={beltItems} save={saveBelt} purchase={purchaseItem} busy={beltBusy || !profile} owner={userId ?? 'guest'}><main onClickCapture={event => { if (event.target instanceof Element && event.target.closest('button:not([data-own-click])')) uiClick() }} className="relative min-h-dvh overflow-hidden bg-[#0e100f] text-[#f1ead8] selection:bg-[#c9a227] selection:text-[#050505]">
      <FullScreenTransitionOverlay />
      <div className="absolute inset-0 z-0">
        <GameCanvas
          active={active}
          muted={muted}
          onDefeat={rewardDefeat}
          onKill={(dna, name) => void earn(dna, `off ${name.replace('The ', 'the ')}`)}
          wallet={profile && !authLoading ? userId ?? 'guest' : null}
          onPost={post}
          onEarn={(dna, why, quiet) => void earn(dna, why, quiet)}
          playerColor={playerColor}
          speaking={speaking}
          equipped={equipped}
          rank={rank}
          onLevel={many => void levelUp(many)}
          onSurvive={() => void survive()}
          onRotten={() => void rot()}
          beast={beast}
          onBeast={id => void chooseBeast(id)}
          coins={profile ? coins : null}
          outfit={outfit}
          owned={owned}
          plushieEquipped={plushieEquipped}
          gear={gear}
          darkness={darkness} onDarknessChange={changeDarkness}
          inventoryBusy={inventoryMutation.isPending}
          failedAction={failedAction}
          onInventoryAction={performInventoryAction}
          micEnabled={micEnabled}
          onMicToggle={() => chooseMic(!micEnabled)}
          hue={hue}
          watchOpen={watchOpen}
          watchTab={watchTab}
          onWatchToggle={() => { uiClick(); setWatchOpen(value => !value) }}
          onWatchTab={tab => { uiClick(); setWatchTab(tab) }}
          onHueChange={changeHue}
          onRendererReady={renderer => { rendererRef.current = renderer }}
          onTravel={goToMap}
          onChooseChallenge={chooseChallenge}
          neonGlow={neonGlow}
          neonUnlocked={neonUnlocked}
          onNeonGlowChange={handleNeonGlowChange}
          onChallengeBeaten={beatChallenge}
          onAtBoard={setAtBoard}
          onScare={value => { setScared(value); if (value) { setWatchOpen(false); setEditingName(false) } }}
        />
      </div>

      {/* The title screen is framed in shadow; it lifts once the player is aboard */}
      <div className={`pointer-events-none absolute inset-0 z-10 bg-[linear-gradient(90deg,rgba(14,16,15,0.94)_0%,rgba(14,16,15,0.7)_38%,rgba(14,16,15,0.12)_70%,rgba(14,16,15,0.5)_100%)] transition-opacity duration-700 ${active ? 'opacity-0' : ''}`} />
      <div className={`grime pointer-events-none absolute inset-0 z-10 transition-opacity duration-700 ${active ? 'opacity-40' : 'opacity-100'}`} />

      {active && <header className="pointer-events-none absolute left-5 top-4 z-20 leading-none sm:left-8 lg:left-10" style={{ visibility: scared ? 'hidden' : undefined }}>
        <p className="sprayed font-stencil text-4xl text-[#d9d0b8] [filter:drop-shadow(0_1px_2px_#0e100f)]">GORE-DON</p>
        <p className="mt-1.5 text-base text-[#d9d0b8] [text-shadow:0_1px_3px_#0e100f]">{destination === 'cargo' ? 'Cargo hold, CS-07' : inSandbox ? 'The sandbox' : destination === 'colossal' ? 'A bedroom, 1986' : destination === 'lastcall' ? 'Last Call. Do not get up' : destination === 'clouds' ? 'The Clouds. Under the dock' : destination === 'mall' ? inHunt ? mall.venue === 'silo' ? 'The missile silo' : mall.venue === 'warzone' ? 'The war zone' : mall.venue === 'laboratory' ? 'The laboratory' : mall.venue === 'stripmall' ? 'The midnight strip mall' : mall.venue === 'wildwest' ? 'Small Mercy, pop. falling' : mall.venue === 'manor' ? "Abaddon's Evil Manor Castle" : mall.venue === 'arcade' ? 'The Last Quarter' : mall.venue === 'liner' ? 'The sunken liner' : mall.venue === 'park' ? 'The abandoned waterpark' : 'The abandoned mall' : 'Be the Monster, waiting room' : inChallenge ? 'The lift shaft' : 'Crew deck'}</p>
      </header>}

      {active && map === 'cargo' && <CargoHud dna={profile ? coins : null} />}
      {active && inBtm(map) && <MallHud />}
      {active && (map === 'cargo' || inSandbox) && !scared && <CartPrompt />}
      {active && map === 'colossal' && <ColossalPrompt />}
      {active && inSandbox && !scared && <SandPrompt />}
      {active && map === 'lastcall' && <LastCallPrompt />}
      {active && !scared && <ModPanel hatOn={equipped === 'modhat'} onHat={() => { if (!inventoryMutation.isPending) performInventoryAction('modhat') }} crownOn={equipped === 'ownercrown'} onCrown={() => { if (!inventoryMutation.isPending) performInventoryAction('ownercrown') }} />}

      {!active
        ? <section className="relative z-20 flex min-h-dvh items-center px-5 pb-24 pt-20 sm:px-8 lg:px-[6vw]">
          <TitleScreen playerName={playerName} nameDraft={nameDraft} nameMissing={nameMissing} nameInput={nameInput} onNameChange={typeName} onNameSave={saveTypedName} micWanted={micWanted} onMic={() => chooseMicForLaunch(!micWanted)} vr={vrAvailable} onEnter={where => void enterArena(where)} />
        </section>
        : <aside className="pointer-events-none absolute bottom-20 right-5 z-20 hidden justify-end sm:right-8 sm:flex lg:right-10" style={{ visibility: atBoard || scared ? 'hidden' : undefined }}><KeysNote level={destination === 'cargo' ? 'cargo' : inSandbox ? mall.form ? 'monster' : 'sandbox' : destination === 'colossal' ? 'colossal' : destination === 'lastcall' ? 'lastcall' : destination === 'clouds' ? 'clouds' : destination === 'mall' ? mall.role === 'monster' ? 'monster' : 'mall' : inChallenge ? 'challenge' : 'ship'} gear={gear} hat={equipped} /></aside>}

      <div className="absolute right-5 top-5 z-30 sm:right-8 lg:right-10">
        <div className="flex items-center justify-end gap-2">
          {playerName && <button type="button" onClick={() => { typeName(playerName); setWatchOpen(false); setEditingName(value => !value) }} aria-expanded={editingName} title="Change name" className="chip flex min-w-0 items-center gap-2">
            <span className="hidden max-w-36 truncate font-medium sm:block">{playerName}</span>
            <Pencil aria-hidden className="size-3.5 shrink-0" /> Change name
          </button>}
          <button type="button" onClick={toggleMuted} aria-pressed={muted} aria-label={muted ? 'Unmute music' : 'Mute music'} title={muted ? 'Unmute music' : 'Mute music'} className={`chip grid !w-9 shrink-0 place-items-center !px-0 ${muted ? '!text-[#e08258]' : ''}`}>
            {muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
          </button>
          <HoldButton open={watchOpen} onOpen={() => { setEditingName(false); setWatchOpen(true) }} onClose={() => setWatchOpen(false)} className="chip shrink-0">
            {watchOpen ? 'Close settings' : 'Hold for settings'}
          </HoldButton>
        </div>
        {editingName && playerName && <div className="ml-auto mt-3 w-[min(24rem,calc(100vw-2.5rem))] rounded-[2px] border border-[#d9d0b8]/60 bg-[#161813]/95 p-4 shadow-xl backdrop-blur-xl">
          <NameForm input={nameInput} value={nameDraft} error={nameMissing} onChange={typeName} onSave={saveTypedName} onCancel={() => setEditingName(false)} autoFocus />
        </div>}
        {!scared && !watchOpen && !editingName && <VideoClips />}
        {watchOpen && <div style={failedAction ? { backgroundColor: 'var(--warn-dim)' } : undefined} className="unit watch-scrollbar mt-3 max-h-[calc(100dvh-6rem)] w-[min(24rem,calc(100vw-2.5rem))] overflow-y-auto p-4">
          <p className="flex items-end justify-between border-b border-[var(--screen)]/35 pb-2 leading-none"><span className="font-stencil text-2xl text-[var(--screen)]">Watch / Settings</span><span className="text-right text-sm text-[var(--quiet)]">Level {rank.level}<span className="mt-1 block text-[var(--screen)]">{profile ? `${dnaText(coins)} DNA` : 'Loading'}</span></span></p>
          {inHunt && mall.role !== 'watching' && <SelfDestruct />}
          {noInternet ? <div className="mt-4"><NoInternet /></div> : <>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {(inChallenge ? (['maps'] as const) : (['color', 'cosmetics', 'shop', 'coins', 'challenges', 'inventory', 'maps', ...(owns ? ['owner' as const] : [])] as const)).map(tab => <button key={tab} type="button" onClick={() => setWatchTab(tab)} aria-pressed={watchTab === tab} className="key flex-auto !px-1.5 text-center text-sm">{tab === 'coins' ? 'DNA' : tab === 'owner' ? 'Owner' : tab === 'maps' ? 'Maps' : tab === 'color' ? 'Paint' : tab === 'cosmetics' ? 'Wear' : tab === 'inventory' ? 'Belt' : tab === 'challenges' ? 'Shaft' : 'Shop'}</button>)}
          </div>
          {watchTab === 'cosmetics' && <div className="mt-4"><MonsterPicker rank={rank} beast={beast} onBeast={id => void chooseBeast(id)} onLevel={many => void levelUp(many)} ready={!!profile} /></div>}
          {!inChallenge && <div className="mt-4 flex items-center justify-between gap-3 rounded-[2px] border border-[var(--screen)]/20 bg-black/35 p-3">
            <div><p className="text-sm text-[var(--text)]">Radio</p><p className="mt-1 text-xs text-[var(--text)]/70">{micEnabled ? `On, ${micReach()}` : 'Off, nobody can hear you'}</p></div>
            <button type="button" onClick={() => chooseMic(!micEnabled)} aria-pressed={micEnabled} className="key shrink-0 text-sm">{micEnabled ? 'Switch off' : 'Switch on'}</button>
          </div>}
          {!inChallenge && <FlashlightButton />}
          <ComfortControls />
          {watchTab === 'inventory' && <BeltPanel />}
          {watchTab === 'owner' && <div className="mt-4"><OwnerSwitches crownOn={equipped === 'ownercrown'} onCrown={() => { if (!inventoryMutation.isPending) performInventoryAction('ownercrown') }} /></div>}
          {watchTab === 'color' && (
            <div className="mt-4 max-h-[50vh] overflow-y-auto pr-2 watch-scrollbar space-y-4 text-xs text-[var(--text)]">
              <label className="block" htmlFor="watch-hue">
                <span className="text-sm text-[var(--text)]">Paint</span>
                <input id="watch-hue" type="range" min="0" max="360" value={hue} onChange={event => changeHue(Number(event.target.value))} className="mt-2 w-full accent-[var(--screen)]" />
              </label>

              <label className="block" htmlFor="watch-darkness">
                <span className="text-sm text-[var(--text)]">Darker</span>
                <input id="watch-darkness" type="range" min="0" max="1" step="0.01" value={darkness} onChange={event => changeDarkness(Number(event.target.value))} className="mt-2 w-full accent-[var(--screen)]" />
              </label>

              <div className="flex items-center justify-between rounded-[2px] border border-[var(--screen)]/20 bg-black/35 p-3">
                <div>
                  <span className="block text-sm text-[var(--text)]">Mix your own</span>
                  <span className="text-sm text-[var(--quiet)]">{playerColor}</span>
                </div>
                <input id="watch-custom-color" type="color" value={playerColor} onChange={event => setPlayerColor(event.target.value)} className="h-8 w-10 cursor-pointer rounded border border-[var(--text)]/40 bg-transparent" />
              </div>

              {/* Quick Presets Palette */}
              <div className="rounded-[2px] border border-[var(--screen)]/20 bg-black/35 p-3">
                <span className="block text-sm text-[var(--text)] mb-2">Tins on the shelf</span>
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
                      className="h-7 w-full rounded border border-[var(--quiet)]/30 transition hover:scale-105 active:scale-95 shadow-sm"
                      style={{ backgroundColor: preset.color }}
                    />
                  ))}
                </div>
              </div>

              {/* RARE NEON COLOR BAR SLIDER */}
              {neonUnlocked ? (
                <div className="rounded-[2px] border border-[var(--screen)]/50 bg-[var(--screen)]/15 p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-bold text-[var(--screen)]">
                      Glow
                    </span>
                    <span className="text-sm text-[var(--screen)]">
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
                    className="mt-2 w-full accent-[var(--screen)]"
                  />
                  <p className="mt-1 text-sm text-[var(--screen)]/85 leading-tight">
                    How hard your whole body glows. Everyone else sees it too, and so do they.
                  </p>
                </div>
              ) : (
                <div className="rounded-[2px] border border-[var(--quiet)]/25 bg-[#050505]/40 p-3 opacity-70">
                  <p className="text-sm text-[var(--quiet)]">
                    Glow: locked
                  </p>
                  <p className="mt-1 text-sm text-[var(--quiet)]/75">
                    Get to the top of Impossible and you can light yourself up.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* CHALLENGES SYSTEM TAB */}
          {watchTab === 'challenges' && (
            <div className="mt-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--screen)]/20 pb-2">
                <div>
                  <p className="font-stencil text-lg leading-none text-[var(--screen)]">
                    The lift shaft
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--quiet)]">
                    The buttons pay out once a day. They refill at noon Pacific, in {getTimeUntilNextPacific12PM()}.
                  </p>
                </div>
              </div>

              <CursePicker />
              {(['easy', 'hard', 'impossible'] as const).map(diff => {
                const claimable = isChallengeRewardClaimable(diff)
                const isCurr = map === `challenge-${diff}`
                return (
                  <div
                    key={diff}
                    className={`rounded-[2px] border p-3 transition ${
                      diff === 'impossible'
                        ? 'border-[var(--warn)]/40 bg-[var(--warn-dim)]/40'
                        : 'border-[var(--screen)]/25 bg-black/35'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-xs font-bold ${
                        diff === 'impossible' ? 'text-[var(--warn)]' : 'text-[var(--text)]'
                      }`}>
                        {diff === 'easy' ? 'Easy' : diff === 'hard' ? 'Hard' : 'Impossible'}
                      </span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${
                        claimable
                          ? 'border border-[var(--screen)]/50 bg-[var(--screen)]/15 text-[var(--screen)]'
                          : 'border border-[var(--quiet)]/50 bg-[#050505]/40 text-[var(--quiet)]'
                      }`}>
                        {claimable ? `${payFor(diff, timesFor(curses))} DNA waiting` : 'Paid out today'}
                      </span>
                    </div>

                    <p className="mt-1.5 text-sm text-[var(--quiet)] leading-relaxed">
                      {diff === 'easy'
                        ? 'Fourteen metres, wide pads, short hops. Slap the button at the top.'
                        : diff === 'hard'
                        ? 'Small pads, long gaps, and the melt coming up behind you. Rusty ones drop soon after you land.'
                        : 'Fifty-eight metres. Every pad drops, and the melt is quicker than you think. Demon horns at the top.'}
                    </p>

                    {diff === 'impossible' && (
                      <div className="mt-2 flex items-center gap-1.5 text-xs text-[var(--warn)]">
                        <span>Also up there:</span>
                        <span>{neonUnlocked ? 'horns and glow, both yours' : 'demon horns, and a glow'}</span>
                      </div>
                    )}

                    <div className="mt-3">
                      <button
                        type="button"
                        onClick={() => {
                          uiClick()
                          chooseChallenge(diff)
                        }}
                        disabled={isCurr}
                        className={`key w-full text-sm ${diff === 'impossible' ? 'key-warn' : ''}`}
                      >
                        {isCurr ? 'You are in it' : 'Climb'}
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
          {watchTab === 'maps' && <MapSlots onOpenChallenges={() => setChallengesOpen(true)} onCargo={() => { setWatchOpen(false); goToMap('cargo') }} onMonster={() => { setWatchOpen(false); goToMap('mall') }} onSandbox={() => { setWatchOpen(false); goToMap('sandbox') }} onColossal={() => { setWatchOpen(false); goToMap('colossal') }} onLastCall={() => { setWatchOpen(false); goToMap('lastcall') }} onClouds={() => { setWatchOpen(false); goToMap('clouds') }} />}
          </>}
          {destination !== 'ship' && (
            <button
              type="button"
              onClick={() => { setWatchOpen(false); goToMap('ship') }}
              className="key key-warn mt-3 w-full !py-3 font-stencil text-lg"
            >
              Return to ship
            </button>
          )}
          {!noInternet && (watchTab === 'shop' || watchTab === 'cosmetics') && (
            <div className="mt-4 max-h-[50vh] overflow-y-auto pr-2 watch-scrollbar space-y-3">
              {watchTab === 'cosmetics' && <button type="button" onClick={() => { setWatchOpen(false); easel.enter(false) }} className="key flex w-full items-center justify-between gap-3 !p-3 text-left">
                <span><span className="block font-stencil text-xl leading-none">Face paint</span><span className="mt-1 block text-sm opacity-80">Pick one, or draw your own. Your body waits for you.</span></span>
                <span className="shrink-0 text-sm">Free</span>
              </button>}
              <ShopPanel
                cosmeticsOnly={watchTab === 'cosmetics'}
                coins={profile ? coins : null}
                owned={owned}
                equipped={equipped}
                outfit={outfit}
                plushieEquipped={plushieEquipped}
                gear={gear}
                busy={inventoryMutation.isPending}
                failedAction={failedAction}
                onAction={performInventoryAction}
              />
              <p className="pt-1 text-sm text-[var(--text)]">On you now</p>
              <div className="h-48 overflow-hidden rounded-[2px] border border-[var(--screen)]/20 bg-black/35">
                <Canvas camera={{ position: [0, 1.35, 4.8], fov: 42 }} onCreated={({ camera }) => camera.lookAt(0, 1.35, 0)}>
                  <ambientLight intensity={1.5} />
                  <directionalLight position={[2, 5, 3]} intensity={2} />
                  <MiniAvatar color={playerColor} speaking={speaking} equipped={equipped} outfit={outfit} plushie={plushieEquipped} neonGlow={neonGlow} gear={gear} paint={paint} />
                </Canvas>
              </div>
              <p className="text-xs text-[var(--text)]/75">One hat, one coat, and as many toys as you can carry. You only see them in a mirror, but everyone else gets a good look. The plushie rides on your arm. Grip it to hold it.</p>
            </div>
          )}
          {watchTab === 'coins' && <div className="mt-5">
            {profile && <div className="mb-4 rounded-[2px] border border-[var(--screen)]/25 bg-black/35 p-3"><LevelBar rank={rank} onLevel={many => void levelUp(many)} /><p className="mt-2 text-xs text-[var(--text)]/75">Levels are bought, and each one costs {MORE} DNA more than the last. {(next => next ? `${BEASTS[next].name} opens at level ${BEASTS[next].level}.` : 'Every monster is yours, under Wear.')(BEAST_IDS.find(id => !beastOpen(id, rank.level)))}</p></div>}
            <p className="text-sm text-[var(--text)]/70">Banked</p>
            <p className="mt-1 text-3xl font-semibold text-[var(--screen)]">{authLoading || !profile ? '—' : dnaText(coins)} <span className="text-xs text-[var(--screen)]/70">DNA</span></p>
            <p className="mt-3 text-xs text-[var(--text)]/70">{userId ? 'Saved to your account.' : 'Saved in this browser only. Clear its data and this goes too.'}</p>
            {profileQuery.isError && <div className="mt-3 text-xs text-[var(--warn)]">{profileQuery.error instanceof Error ? profileQuery.error.message : 'Your save would not open.'} <button type="button" onClick={() => void profileQuery.refetch()} className="underline">Try again</button></div>}
            <button type="button" onClick={() => setWatchTab('shop')} className="key mt-4 w-full text-sm">Spend it</button>
          </div>}
          <p className="mt-4 text-sm text-[var(--text)]/50"><a href="https://sketchfab.com/3d-models/sea-dragon-367b0f964b0f47239d1f0ec49ef4821f" target="_blank" rel="noreferrer" className="underline">&quot;Sea Dragon&quot; model</a> by C.J..Goldman, CC BY 4.0, given a tail and laid flat for GORE-DON. <a href="https://sketchfab.com/3d-models/goose-c0cf164370124d81b2737e864bf38205" target="_blank" rel="noreferrer" className="underline">&quot;Goose&quot; model</a> by nodoxi, CC BY 4.0, rigged for GORE-DON as Puppy. <a href="https://sketchfab.com/3d-models/propeller-cap-39bf95ca02654177bcb82d2c63e27f7e" target="_blank" rel="noreferrer" className="underline">&quot;propeller cap&quot; model</a> by noitamina_, CC BY 4.0, recoloured for GORE-DON. <a href="https://sketchfab.com/3d-models/robot-f71780758a79469d9988793e3a4a0f74" target="_blank" rel="noreferrer" className="underline">&quot;robot&quot; model</a> by ONEPUT, CC BY 4.0, rigged and darkened for GORE-DON. <a href="https://sketchfab.com/3d-models/mannequin-female-5e9898a1ac2048d89fbcdfdb55f8c6b0" target="_blank" rel="noreferrer" className="underline">&quot;Mannequin Female&quot; model</a> by SketchPunk, CC BY 4.0, weathered and animated for GORE-DON. <a href="https://sketchfab.com/3d-models/creature-rigged-7e2e11ee98e340349c9f726dd34f7ffe" target="_blank" rel="noreferrer" className="underline">&quot;creature ( rigged)&quot; model</a> by aziz, CC BY 4.0, re-rigged for GORE-DON as the Mimic. <a href="https://sketchfab.com/3d-models/jackson-guitar-low-poly-3d-model-96bb25a14f8b41bdaf40dbd588e6dbc2" target="_blank" rel="noreferrer" className="underline">&quot;Jackson Guitar (Low poly 3D model)&quot;</a> by 1MEDOVICK1, CC BY 4.0, slimmed down for GORE-DON as the bass. Lettering: Saira by Omnibus-Type, Covered By Your Grace by Kimberly Geswein and VT323 by Peter Hull, all SIL Open Font License.</p>
        </div>}
      </div>
      <ChallengeModal
        open={challengesOpen}
        onOpenChange={setChallengesOpen}
        destination={destination}
        selected={selectedChallenge}
        onSelect={chooseChallenge}
        onReturnToShip={() => goToMap('ship')}
      />
      <footer className="absolute bottom-0 left-0 right-0 z-20 flex items-center justify-between gap-3 px-5 py-5 text-base sm:px-8 lg:px-10" style={{ visibility: scared ? 'hidden' : undefined }}>
        <MicrophoneControl enabled={micEnabled} speaking={speaking} choose={chooseMic} setEnabled={setMicEnabled} onSpeakingChange={setSpeaking} />
        {active && <button type="button" onClick={resetArena} className="chip">Back to the docket</button>}
      </footer>
      <FacePaint color={playerColor} speaking={speaking} />
      {tuning && <TuningPanel />}
      {booting && <JoiningScreen onDone={() => setBooting(false)} />}
    </main></BeltProvider></FlashlightProvider>
  )
}

/** Videos filmed this visit, in case the browser did not let one through to Downloads */
function VideoClips() {
  const clips = useSyncExternalStore(videoClips.subscribe, videoClips.get, videoClips.get)
  if (!clips.length) return null
  return <section aria-label="Your videos and photos" className="ml-auto mt-3 w-[min(22rem,calc(100vw-2.5rem))] rounded-[2px] border border-[#d9d0b8]/50 bg-[#161813]/95 p-3 backdrop-blur-xl">
    <div className="flex items-start justify-between gap-3">
      <p className="text-xs leading-relaxed text-[#d9d0b8]">These went to your Downloads folder. If one is missing, save it again before you close the game.</p>
      <button type="button" onClick={videoClips.clear} aria-label="Remove this list" title="Remove this list" className="grid size-7 shrink-0 place-items-center rounded-full text-[#d9d0b8] transition hover:bg-[#d9d0b8] hover:text-[#050505]"><X className="size-4" /></button>
    </div>
    <ul className="mt-2 space-y-1.5">{clips.map(clip => <li key={clip.url} className="flex items-center justify-between gap-3 text-xs">
      <span className="min-w-0"><span className="block truncate text-[#f1ead8]">{clip.name}</span><span className="text-[#a9a797]">{clip.seconds === null ? 'Photo' : `${clip.seconds} sec`}, {clip.megabytes.toFixed(1)} MB</span></span>
      <button type="button" onClick={() => download(clip)} className="shrink-0 rounded-[2px] border border-[#d9d0b8]/50 px-3 py-1.5 text-[#d9d0b8] transition hover:bg-[#d9d0b8] hover:text-[#050505]">Save again</button>
    </li>)}</ul>
  </section>
}

/** Who this microphone is really reaching, as reported by the other players' own games */
function micReach() {
  const { heard, others } = vrMultiplayer.voiceReach()
  if (!others) return 'nobody else is in your room yet'
  return heard === others ? others === 1 ? 'the other player hears you' : `all ${others} other players hear you` : `${heard} of ${others} players hear you`
}

function MicrophoneControl({ enabled, speaking, choose, setEnabled, onSpeakingChange }: { enabled: boolean; speaking: number; choose: (on: boolean) => void; setEnabled: (on: boolean) => void; onSpeakingChange: (value: number) => void }) {
  useEffect(() => {
    if (!enabled) return
    let disposed = false
    let mic: OpenMic | undefined
    let source: MediaStreamAudioSourceNode | undefined
    let frame = 0
    let previousLevel = 0
    let smoothedVolume = 0
    const start = async () => {
      try {
        const input = await openMic()
        if (disposed) { input.close(); return }
        mic = input
        input.track?.addEventListener('ended', () => { if (!disposed) { setEnabled(false); toast.error('Your microphone was disconnected') } })
        // Send it first: nothing below is needed for others to hear
        vrMultiplayer.setMic(input.stream)
        toast.success('Radio on', { description: 'Everyone in your room can hear you.' })
        const audio = getAudio()
        if (!audio) return
        const analyser = audio.createAnalyser()
        analyser.fftSize = 1024
        source = audio.createMediaStreamSource(input.stream)
        source.connect(analyser)
        source.connect(tape(audio)) // Videos hear the player too, but they never hear themselves
        const samples = new Float32Array(analyser.fftSize)
        const started = performance.now()
        let alive = false
        const update = () => {
          analyser.getFloatTimeDomainData(samples)
          let energy = 0
          for (const sample of samples) energy += sample * sample
          const volume = Math.sqrt(energy / samples.length)
          // A working mic always picks up a trace of noise, so perfect silence means it is muted somewhere else
          if (volume > 0) alive = true
          else if (!alive && audio.state === 'running' && performance.now() - started > 8000) { alive = true; toast.warning('Your microphone is on but silent', { description: 'Check the mute switch on your headset or computer.' }) }
          // Fast syllable response with wide dynamic loudness stretching
          const targetVolume = MathUtils.clamp((volume - 0.003) / 0.05, 0, 1)
          smoothedVolume += (targetVolume - smoothedVolume) * (targetVolume > smoothedVolume ? 0.88 : 0.45)
          // Steps fine enough for a mouth: each one redraws the page, which the game would feel at every wobble
          const level = Math.round(smoothedVolume * 16) / 16
          if (level !== previousLevel) { previousLevel = level; onSpeakingChange(level) }
        }
        // A timer, not animation frames: those stop on the page while a headset is showing VR
        frame = window.setInterval(update, 33)
      } catch (error) {
        if (disposed) return
        // Never pretend to be on: nobody would hear anything
        setEnabled(false)
        toast.error('Microphone unavailable', { description: micProblem(error) })
      }
    }
    void start()
    return () => {
      disposed = true
      clearInterval(frame)
      if (mic) vrMultiplayer.setMic(null)
      source?.disconnect()
      mic?.close()
      onSpeakingChange(0)
    }
  }, [enabled, onSpeakingChange, setEnabled])

  const talking = enabled && speaking > 0
  const { heard, others } = vrMultiplayer.voiceReach()
  return <button type="button" onClick={() => choose(!enabled)} aria-pressed={enabled} title={enabled ? 'Turn your microphone off' : 'Turn your microphone on'} className={`chip flex items-center gap-2 ${talking ? '!bg-[#c9a227] !text-[#1c1a12]' : ''}`}>
    {enabled ? <Mic className="size-3.5" /> : <MicOff className="size-3.5" />}
    {!enabled ? 'Radio off' : `${talking ? 'Talking' : 'Radio on'}${others ? `, ${heard} of ${others} hear you` : ''}`}
  </button>
}

type GameCanvasProps = {
  onDefeat: () => void
  /** DNA for destroying one of the cargo ship's monsters */
  onKill: (reward: number, name: string) => void
  active: boolean
  muted: boolean
  playerColor: string
  speaking: number
  equipped: Cosmetic
  outfit: Outfit
  owned: Owned
  coins: number | null
  inventoryBusy: boolean
  failedAction: ShopAction | null
  darkness: number
  plushieEquipped: boolean
  gear: readonly GearId[]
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
  onTravel: (map: GameMap) => void
  onChooseChallenge: (difficulty: ChallengeDifficulty) => void
  neonGlow: number
  neonUnlocked: boolean
  onNeonGlowChange: (val: number) => void
  onChallengeBeaten: (difficulty: ChallengeDifficulty) => Promise<ChallengeReward>
  onAtBoard: (near: boolean) => void
  onScare: (scared: boolean) => void
  /** DNA won in BTM */
  /** Whose it is, once their save has been found */
  wallet: string | null
  /** DNA into a box, or out of one */
  onPost: (dna: number) => Promise<void>
  onEarn: (dna: number, why: string, /** It is up on a counter already, and nobody wants telling twice */ quiet?: boolean) => void
  /** What level they are, and which Monster they turn into */
  rank: Rank
  beast: Beast
  onBeast: (id: Beast) => void
  /** Whether they walk about as it when nobody is being hunted */
  /** Buys that many levels */
  onLevel: (many: number) => void
  /** Still alive when the lights came on in BTM */
  onSurvive: () => void
  onRotten: () => void
}

function GameCanvas({ onRendererReady, ...arenaProps }: GameCanvasProps) {
  const cameraPosition = useMemo(() => [0, EYE_HEIGHT, 7] as [number, number, number], [])
  return (
    <Canvas
      className="h-full w-full"
      shadows
      dpr={[1, 1.35]}
      camera={{ position: cameraPosition, fov: 62, near: 0.1, far: 160 }}
      gl={{ antialias: false, alpha: false, powerPreference: 'high-performance' }}
      onCreated={({ gl, scene }) => {
        if (import.meta.env.DEV) Object.assign(window, { __scene: scene, __renderer: gl })
        gl.setClearColor('#0e100f')
        gl.xr.enabled = true
        gl.xr.setFramebufferScaleFactor(0.85)
        onRendererReady(gl)
      }}
    >
      <color attach="background" args={['#0e100f']} />
      <fog attach="fog" args={['#0e100f', 10, 34]} />
      <Arena {...arenaProps} />
    </Canvas>
  )
}

/** Working room for the Arena's frame, so walking about makes no litter for the headset to stop and clear up */
const V = () => new Vector3()
const scratch = () => ({
  feet: V(), from: V(), head: V(), turn: new Quaternion(), forward: V(), climbed: V(), shoulder: V(), elbow: V(), wrist: V(), moved: V(), sample: V(), shove: V(), away: V(),
  gaze: V(), body: V(), before: V(), stride: V(), gap: V(), walk: V(), seen: V(), look: new Quaternion(), lookOut: new Quaternion(), hand: V(), handTurn: new Quaternion(), steer: V(), way: V(), touches: [false, false], reached: [V(), V()],
})
const UP = new Vector3(0, 1, 0), along = new Vector3()
/** A cylinder a metre long, stretched between two joints */
function stretch(mesh: Mesh | null, a: Vector3, b: Vector3, visible: boolean) {
  if (!mesh) return
  const length = along.copy(b).sub(a).length()
  mesh.visible = visible; mesh.position.copy(a).add(b).multiplyScalar(0.5)
  if (length > 1e-6) mesh.quaternion.setFromUnitVectors(UP, along.divideScalar(length))
  mesh.scale.set(1, Math.max(length, 0.001), 1)
}

/** However big a Monster is, it gets through a door the size of this many people. The biggest of them stoops. */
const STOOP = 2
/** Rooms floored with gratings over the pipework instead of solid deck */
const GRATED = ['engine', 'thruster-bay', 'thruster', 'server']
/** How much further a Monster goes than anybody else for the same shove, and how hard one jumps from a flat screen: about four and a half metres up */
const MONSTER_LEAP = 1.4, MONSTER_JUMP = 8.8
/** What the player's boots are landing on */
function underfoot(map: GameMap, x: number, z: number, y = 0): Ground {
  if (blood.splats.some(s => s.alive && s.full > 0.35 && Math.abs(s.position.y - y) < 0.06 && Math.hypot(s.position.x - x, s.position.z - z) < s.size * 0.5)) return 'wet'
  if (map === 'cargo' && areaAt(x, z)?.id.endsWith('flesh')) return 'wet'
  if (map === 'mall' && waterAt(x, y + 0.3, z) > y + 0.02) return 'wet'
  // Gratings all the way up it, and concrete in the rooms
  if (map === 'mall' && inSilo(z)) return siloZone(x, y, z) === 'shaft' ? 'plate' : 'deck'
  if (map === 'mall' && inLiner(z)) { const zone = linerZone(x, y + 0.3, z); return zone === 'boiler' || zone === 'trunk' || zone === 'lock' ? 'plate' : 'deck' }
  // The tower is all grating, and so is anything anybody slides down
  if (inBtm(map) && (inWarzone(z) || inSandbox(z))) return 'deck'
  if (map === 'mall' && inStreet(z)) return streetUnderfoot({ x, y, z })
  if (map === 'mall' && inWest(z)) return 'deck'
  if (map === 'mall' && inManor(z)) return manorUnderfoot(x, y, z)
  if (map === 'mall' && inLaboratory(z)) return y > 1 || labRoomAt(x - LAB.x, z - LAB.z)?.floor === 'plate' ? 'plate' : 'deck'
  if (map === 'mall' && inPark(z)) return y > 1 || parkZone(x, y, z) === 'tube' ? 'plate' : 'deck'
  return map.startsWith('challenge-') || map === 'cargo' && GRATED.includes(areaAt(x, z)?.id ?? '') ? 'plate' : 'deck'
}

function Arena({ active, muted, onDefeat, onKill, playerColor, speaking, equipped: ownHat, outfit: ownClothes, owned, coins, plushieEquipped: ownPlushie, gear: ownGear, darkness, onDarknessChange, inventoryBusy, failedAction, wallet, onPost, onInventoryAction, micEnabled, onMicToggle, hue, watchOpen, watchTab, onWatchToggle, onWatchTab, onHueChange, onTravel, onChooseChallenge, neonGlow, neonUnlocked, onNeonGlowChange, onChallengeBeaten, onAtBoard, onScare, onEarn, onRotten, onSurvive, onLevel, rank, beast, onBeast }: Omit<GameCanvasProps, 'onRendererReady'>) {
  const { map, busy: travelling, teleportToMap } = useMapTravel(), painting = useSyncExternalStore(easel.subscribe, easel.isOpen, () => false), /** On the way somewhere, or off painting their face: either way, not here */ busy = travelling || painting
  /** What they really have on, and what everybody sees, which is that with whatever the mirror on the bus is lending them */
  const real = useMemo(() => ({ hat: ownHat, clothes: ownClothes, plushie: ownPlushie, gear: ownGear }), [ownHat, ownClothes, ownPlushie, ownGear]), lent = useSyncExternalStore(tryOn.subscribe, () => tryOn.get().what, () => null)
  const { hat: equipped, clothes, plushie: plushieEquipped, gear } = useMemo(() => dressed(real, lent), [real, lent])
  const isChallenge = map.startsWith('challenge-'), isCargo = map === 'cargo', isMall = inBtm(map), isSandbox = map === 'sandbox', isColossal = map === 'colossal', isLastCall = map === 'lastcall', isClouds = map === 'clouds', isShip = map === 'ship'
  /** Maps where the mouse turns the view */
  const looks = isCargo || isMall || isColossal || isLastCall || isClouds, /** Aboard the ship it only turns it while it is dragged */ turns = looks || isShip, dining = useSyncExternalStore(table.subscribe, () => table.get().me, () => 'waiting' as const), brickTorn = useSyncExternalStore(colossalHud.subscribe, () => colossalHud.get().torn, () => 0)
  /** Arms of theirs with something else on the shoulder, or nothing, and whether their head has gone off on its own */
  const hiddenArms = useSyncExternalStore(limbsMine.subscribe, () => limbsMine.hidden, () => 0), headAway = useSyncExternalStore(limbsMine.subscribe, () => limbsMine.here && limbsMine.out, () => false)
  const little = useSyncExternalStore(shrink.subscribe, shrink.isSmall, shrink.isSmall), hasWatch = gear.includes('shrinkwatch'), mall = useMallHud(), /** What is left of it, after a wall */ outfit = underneath(clothes, isMall ? mall.worn : 0), shape: Beast | null = isColossal || isLastCall ? null : isMall && mall.role === 'monster' ? mall.beast : mall.phase === 'waiting' || !isMall ? mall.form : null, monster = !!shape, noInternet = isMall && !isSandbox && mall.phase === 'hunt' && mall.role === 'survivor'
  const challengeDifficulty = isChallenge ? (map.replace('challenge-', '') as ChallengeDifficulty) : null, cursed = useClimb().on, dark = isChallenge && cursed.includes('dark'), lone = isChallenge && cursed.includes('arm')
  const currentMap = useRef(map)
  const jumpRequested = useRef(false)
  /** Subject-09 has legs. What the sticks are doing with them, and which were already clicked. */
  const duckRequested = useRef(false), stick = useRef(idle()), clicked = useRef([false, false]), drop = useRef(0)
  /** How far under water, 0 to 1, how fast each hand is going compared to the rest of them, and whether they are on their way down a slide */
  const swimming = useRef(0), strokes = useRef([new Vector3(), new Vector3()]), chute = useRef(false)
  const solidSurface = useMemo(() => {
    const course = challengeDifficulty, whole = isChallenge && course ? (point: Vector3) => challengeContact(point, course) : isCargo ? cargoContact : isMall ? mallContact : isColossal ? colossalContact : isLastCall ? () => null : isClouds ? cloudContact : handContact
    return (point: Vector3) => shrink.small ? fine(whole, point, SMALL) : whole(point)
  }, [isChallenge, isCargo, isMall, isColossal, isLastCall, isClouds, challengeDifficulty])
  /** Two wings, and what the hands on the ends of them are asking for. And whether they have gone over the edge in the hold, or have just come out of the bottom of it. */
  const wings = useRef(new Glider()), holds = useRef<Hold>({ pitch: 0, bank: 0, look: 0 }), plunging = useRef(false), beatAt = useRef(0)
  const personalBelt = useBelt()
  const s = useMemo(scratch, []), floorOnly = useMemo(() => new FloorOnly(), []), wasGhost = useRef(false)
  const rig = useRef<Group>(null)
  const velocity = useRef(new Vector3())
  /** Reused every frame somebody has hold of this player */
  // In costume wherever people stand about. In the sandbox the console has the last word, unless they have only just asked.
  const heldEyes = useRef({ eyes: new Vector3(), gaze: new Vector3(), to: new Vector3(), monster: new Vector3() })
  const keys = useRef(new Set<string>())
  const sliding = useRef(false)
  const player = useRef(new Vector3(0, 0, 7))
  /** Where the body stands relative to the rig: a headset wearer can step away from its centre. */
  const bodyOffset = useRef(new Vector3())
  const bodyHeight = useRef(DESKTOP_BODY_HEIGHT)
  /** How much of the space under a headset wearer nothing is standing in. The deck stops their chin, not their feet; hands do the rest. */
  const legs = useRef(0)
  const [startSpot] = useState(() => START_SPOTS[Math.floor(Math.random() * START_SPOTS.length)])
  const wasActive = useRef(false), wasCarried = useRef(false)
  /** Headsets report real eye height, far too tall to reach the ground by hand. The ground is raised to fix that. */
  const vrGround = useRef<{ base: XRReferenceSpace | null; standing: number | null; measureUntil: number; lift: number }>({ base: null, standing: null, measureUntil: 0, lift: 0 })
  /** Puts the body, wherever it stands in the play space, on the map's spawn point. */
  const spawn = () => {
    // Feet go straight onto the surface, so nobody starts in mid-air.
    if (challengeDifficulty) player.current.set(startSpot * 0.25, getChallengePlatforms(challengeDifficulty).solids[0].top, 0)
    else if (isCargo) player.current.set(SPAWN.x + startSpot * 0.45, 0, SPAWN.z)
    else if (isSandbox) { const spot = SANDBOX_SPAWNS[Math.floor(Math.random() * SANDBOX_SPAWNS.length)]; player.current.set(spot.x, spot.y, spot.z) }
    else if (isMall) { const spot = waitingSpot(Math.floor(Math.random() * 8)); player.current.set(spot.x, spot.y, spot.z) }
    else if (isColossal) { const spot = colossal.spot(false); player.current.copy(spot.at); if (!gl.xr.isPresenting) desktopCamera.current?.rotation.set(-0.3, spot.yaw, 0) }
    else if (isLastCall) { table.stand(player.current); table.recentre++ }
    // Out of the bottom of the ship, or off the edge and round again: either way they come in at the top
    else if (isClouds) { const spot = CLOUD_SPAWNS[Math.floor(Math.random() * CLOUD_SPAWNS.length)], drops = cloudGoing.falling; cloudGoing.falling = false; cloudGoing.floats = drops; player.current.set(spot.x, drops ? 13 : 0, spot.z) }
    else player.current.set(startSpot, 0, 7)
    player.current.sub(bodyOffset.current)
    vrGround.current.standing = null // Measure again, in case the player sat down or stood up since.
    velocity.current.set(0, 0, 0)
    handReady.current = [false, false]
  }
  const previousHand = useRef([new Vector3(), new Vector3()])
  const handReady = useRef([false, false])
  const steel = useMetalSteps()
  /** Nothing in a playroom rings when it is trodden on */
  const metalSteps = useMemo(() => isClouds ? { hand: (_: number, loud = 1) => playPuffSound(loud * 0.5), foot: (_: Ground, loud = 1) => playPuffSound(loud * 0.35) } : !isColossal ? steel : { hand: (_: number, loud = 1) => playBrickLandSound(loud * 0.35), foot: (_: Ground, loud = 1) => colossal.tiny ? playBrickLandSound(loud * 0.2) : playGiantStepSound(loud * 0.14) }, [isColossal, isClouds, steel])
  const contactLastFrame = useRef([false, false])
  /** Whether each hand was already up against something, for `wreckage` */
  const fistIn = useRef([false, false])
  const stepDistance = useRef(0)
  /** Between the rig and the flat screen's camera: bobs, sways and shakes. Never moves in a headset. */
  const shaker = useRef<Group>(null), neck = useRef<Group>(null)
  const motion = useRef<Motion>({ speed: 0, grounded: true, sliding: false, strafe: 0, step: 0, foot: 0, still: true })
  /** How far the last shots have pushed the view up */
  const kicked = useRef(0)
  /** Metres per second downward while in the air, and seconds since the slide last made a noise */
  const soar = useRef(0), falling = useRef(0), scraped = useRef(0)
  /** Seconds left of having had a floor underfoot, which is all that keeps somebody running down a flight of stairs from flying off the top of it */
  const lately = useRef(0)
  const handVisuals = useRef<Array<Group | null>>([null, null])
  const armVisuals = useRef<Array<Mesh | null>>([null, null])
  const fingerVisuals = useRef<Array<Array<Group | null>>>([[], []])
  const handWorld = useRef([new Vector3(), new Vector3()])
  const handTouchingLast = useRef([false, false])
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
      ;(window as unknown as { __setPlayerPos?: (x: number, y: number, z: number, rotY?: number, rotX?: number) => void }).__setPlayerPos = (x, y, z, rotY, rotX) => {
        player.current.set(x, y, z)
        rig.current?.position.set(x, y, z)
        if (rotY !== undefined && desktopCamera.current) {
          desktopCamera.current.rotation.y = rotY
          if (rotX !== undefined) desktopCamera.current.rotation.x = rotX
        }
      }
    }
  }, [])
  // BTM moves people about: into the mall, and back to the shop
  useEffect(() => {
    if (!isMall) return
    mallRun.place = spot => {
      bodyOffset.current.multiplyScalar(0)
      player.current.set(spot.x, spot.y, spot.z); velocity.current.set(0, 0, 0); handReady.current = [false, false]; contactLastFrame.current = [false, false]
      keys.current.clear(); jumpRequested.current = false; swingImpulse.current = 0; vrGround.current.standing = null
      rig.current?.position.copy(player.current)
      if (!gl.xr.isPresenting) desktopCamera.current?.rotation.set(0, spot.yaw, 0)
    }
    return () => { mallRun.place = () => {} }
  })
  // And Colossal, when somebody is made a different size
  useEffect(() => {
    if (!isColossal) return
    colossal.place = (at, yaw) => {
      player.current.copy(at).sub(bodyOffset.current); velocity.current.set(0, 0, 0); handReady.current = [false, false]; contactLastFrame.current = [false, false]
      keys.current.clear(); jumpRequested.current = false; swingImpulse.current = 0; vrGround.current.standing = null; climb.drop()
      if (rig.current) { rig.current.rotation.y = 0; rig.current.position.copy(player.current); rig.current.updateMatrixWorld(true) }
      if (!gl.xr.isPresenting) desktopCamera.current?.rotation.set(colossal.tiny ? 0 : -0.3, yaw, 0)
    }
    return () => { colossal.place = () => {} }
  })
  useEffect(() => { vrMultiplayer.hush(painting); return () => vrMultiplayer.hush(false) }, [painting])
  const ground = useMemo(() => groundOf(map), [map])
  const previousWorld = useRef([new Vector3(), new Vector3()])
  const handVelocity = useRef([new Vector3(), new Vector3()])
  const closed = useRef([false, false])
  const ball = useRef<Group>(null)
  const ballPosition = useRef(new Vector3(0.45, 0.22, 5.8))
  const ballVelocity = useRef(new Vector3())
  const practiceRobot = useRef<PracticeRobotHandle>(null)
  const limbGrip = useRef([false, false])
  const limbBusy = useRef([false, false])
  /** The hand carrying the video camera, which then does nothing else */
  const cameraHand = useRef<number | null>(null)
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
  /** Hanging off things: by the hands in a headset, and hand over hand up a wall on a keyboard */
  const climb = useMemo(() => new Climb(), []), hauled = useRef(new Vector3()), scaling = useRef({ held: 0, on: 0, reach: 0, hand: 0 })
  /** Whether that controller has something in it that is not a wall */
  /** Pulling at a piece of themselves, or holding one, or not there. Nothing else in Colossal or at the table is any of that hand's business. */
  const apart = (index: number) => { const side = (controllers[index].userData.inputSource as XRInputSource | undefined)?.handedness === 'left' ? 0 : 1; return limbsMine.pulling[side] || !!holding(side) || !limbsMine.arms[side] }
  /** And the other way about: a hand with something in it that is not a piece of anybody */
  const engaged = (index: number) => climb.has(index) || handFull(index) || isLastCall && table.mine?.hand === index || isColossal && colossal.holds[(controllers[index].userData.inputSource as XRInputSource | undefined)?.handedness === 'left' ? 0 : 1]
  /** F and the mouse, for whatever the map does with them, once the pieces have had first refusal */
  const spare = () => { if (limbsMine.reaching || limbsMine.crawl) return false; const now = grabbed.current; grabbed.current = false; return now }
  const handFull = (index: number) => toys.cuddling[index] || cameraHand.current === index || limbBusy.current[index] || personalBelt.held === index || heldBy.current === index || !!sand.hands[index]
  const attached = useRef(false)
  const belt = useRef<Group>(null)
  const beltSlot = useRef(new Vector3(0.4, 0.95, -0.15))
  const holdOffset = useRef(new Vector3())
  const bodySupport = useRef<{ index: number; offset: Vector3 } | null>(null)
  const desktopCamera = useRef<import('three').PerspectiveCamera>(null)
  const wasPresenting = useRef(false)
  /** The way the keys are walking them */
  const strolling = useRef(new Vector3())
  const swingImpulse = useRef(0)
  const lastSwing = useRef<'left' | 'right' | null>(null)
  const atBoard = useRef(false)
  /** While the goose has the player, he moves the view and nothing else does. */
  const caught = useRef(false)
  /** The chair at Last Call: where it is, how far a headset's owner is from the middle of their own floor, and which chair that was worked out for */
  const dinner = useRef({ key: '', at: new Vector3(), off: new Vector3(), worn: 0 })
  /** The cargo ship locker the player is standing in, or -1 */
  const rode = useRef(false), inLocker = useRef(-1), lockerSpot = useRef(new Vector3())
  /** Mouse held down on the cargo ship */
  const firing = useRef(false), mouseDown = useRef(false), /** Pressed since anybody last asked, however briefly */ tapped = useRef(false)
  /** R and F, each until whoever wants to know has asked */
  const racked = useRef(false), grabbed = useRef(false)
  const [scared, setScared] = useState(false)
  // Nothing to be done with an easel once something is after you
  useEffect(() => { if (isMall && mall.phase === 'hunt' || scared || travelling || !active) easel.leave() }, [isMall, mall.phase, scared, travelling, active])
  const armSeat = useRef<Object3D>(null)
  const dusty = useSyncExternalStore(dust.subscribe, dust.get, () => 0), armColor = dusted(playerColor, dusty), scratches = useScratches(), ruin = useRuin(), paint = useMyFace()
  /** Where bubbles come out of the arm drawn on a flat screen */
  const nozzle = useRef<Object3D>(null)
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

  // The other players' games are told when nobody is in there any more
  useEffect(() => {
    vrMultiplayer.headsetOn = () => gl.xr.isPresenting ? gl.xr.getSession()?.visibilityState !== 'hidden' : null
    return () => { vrMultiplayer.headsetOn = () => null }
  }, [gl])
  useEffect(() => { connectHaptics(() => gl.xr.getSession()?.inputSources ?? []) }, [gl])
  /** Hands the view back exactly as the mouse left it */
  const settleView = () => {
    if (desktopCamera.current) desktopCamera.current.rotation.x -= kicked.current
    kicked.current = 0; calmCamera()
  }
  const burn = (caughtBy?: string) => {
    tidyUp() // Whatever they had off is a long way up, or a long way down
    if (!caughtBy) playBurnSound(); buzz('both', FEEL.haptics.caught, 300); jolt(0.8); blink()
    const streak = shaft.fail()
    toast.error(caughtBy ? `${caughtBy} got to you. Start again from the bottom.` : 'The floor really was lava. Start again from the bottom.', { duration: 2600, ...(streak && { description: `That was ${streak} in a row. Now it is none.` }) })
    spawn()
  }

  const beginScare = () => {
    settleView()
    caught.current = true
    setScared(true); onScare(true)
    ;[handVisuals, armVisuals, forearms, elbowVisuals].forEach(set => set.current.forEach(item => { if (item) item.visible = false }))
    practiceRobot.current?.releaseHands()
    heldBy.current = null; bodySupport.current = null; attached.current = false
  }
  /** `at` is where they broke free. Without it they died, and start again. */
  const endScare = (at?: { x: number; z: number }) => {
    if (!caught.current) return
    caught.current = false
    setScared(false); onScare(false); carts.out = null; rode.current = false
    keys.current.clear(); jumpRequested.current = false; swingImpulse.current = 0
    limbBusy.current = [false, false]; contactLastFrame.current = [false, false]
    inLocker.current = -1
    blink()
    if (at) { player.current.set(at.x, 0, at.z).sub(bodyOffset.current); velocity.current.set(0, 0, 0); handReady.current = [false, false] } else spawn()
    rig.current?.position.copy(player.current)
    rig.current?.quaternion.identity()
  }
  /** Top of the right upper arm: tracked arm in VR, the drawn arm on screen. */
  const plushieSeat = (out: Vector3) => {
    if (gl.xr.isPresenting) {
      const right = controllers.findIndex(controller => controller.visible && (controller.userData.inputSource as XRInputSource | undefined)?.handedness === 'right')
      const arm = right < 0 ? null : armVisuals.current[right]
      // The arm runs from shoulder (-0.5) to elbow (0.5) along its own length
      if (arm?.visible) { arm.localToWorld(out.set(0, -0.22, 0)).y += 0.085; return }
      const camera = desktopCamera.current
      if (camera) { camera.getWorldPosition(out).add(new Vector3(0.23, -0.16, 0.04).applyAxisAngle(new Vector3(0, 1, 0), new Euler().setFromQuaternion(camera.getWorldQuaternion(new Quaternion()), 'YXZ').y)) }
      return
    }
    if (armSeat.current) armSeat.current.getWorldPosition(out)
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
      if (key === 'r') desktopHit.current = racked.current = true
      if (key === 'f') { if (pilot.wants) pilot.asked = true; else if (sand.wants) sand.pressed = true; else if (cloudGoing.wants) cloudGoing.asked = true; else if (carts.wantsF) carts.asked = true; else grabbed.current = true }
      if (key === 'g') { if (cloudGoing.wants) cloudGoing.asked = true; else tapped.current = true }
      if (['1', '2', '3'].includes(key)) desktopPart.current = Number(key) - 1
      if (key === 't') desktopReset.current = true
    }
    const hudCommand = (event: Event) => command((event as CustomEvent<string>).detail)
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName))) return
      if ([' ', 'q', 'e', 'w', 'a', 's', 'd', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) event.preventDefault()
      const key = event.key.toLowerCase()
      if (key === 'c' && !event.repeat) duckRequested.current = true
      if (!held.has(key)) command(key)
      if (!held.has(key) && (key === 'q' || key === 'e')) {
        const hand = key === 'q' ? 'left' : 'right'
        const torn = mallRun.torn | mallRun.lacked | limbsMine.gone | (shaft.get().running && shaft.has('arm') ? 1 : 0), gone = limbsMine.crawl || isTorn(torn, `${hand}-arm`), lone = armsLeft(torn) === 1
        // One arm can still drag its owner along, at half the pace
        if (!gone && !colossal.busy && (lone || lastSwing.current !== hand)) {
          swingImpulse.current += lone ? 0.085 : 0.17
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

  // The cargo ship and the mall are played with the mouse: it turns the view, and holding it down fires, or grabs
  useEffect(() => {
    if (!looks || !active) return
    const canvas = gl.domElement, camera = desktopCamera.current
    let dragging = false
    if (camera) camera.rotation.set(0, 0, 0, 'YXZ')
    const locked = () => document.pointerLockElement === canvas
    const down = (event: PointerEvent) => {
      if (gl.xr.isPresenting || event.button !== 0) return
      if (locked()) { if (cloudGoing.wants) cloudGoing.asked = true; else mouseDown.current = tapped.current = true; return }
      dragging = true
      // Refused on some devices; dragging turns the view there
      try { void (canvas.requestPointerLock() as Promise<void> | undefined)?.catch?.(() => {}) } catch { /* Dragging still works */ }
    }
    const up = () => { mouseDown.current = false; dragging = false }
    const move = (event: PointerEvent) => {
      if (!camera || caught.current || gl.xr.isPresenting || !locked() && !dragging) return
      camera.rotation.y -= event.movementX * 0.0023
      camera.rotation.x = MathUtils.clamp(camera.rotation.x - event.movementY * 0.0023, -1.35, 1.35)
    }
    canvas.addEventListener('pointerdown', down); window.addEventListener('pointerup', up); window.addEventListener('pointermove', move); window.addEventListener('blur', up)
    return () => {
      canvas.removeEventListener('pointerdown', down); window.removeEventListener('pointerup', up); window.removeEventListener('pointermove', move); window.removeEventListener('blur', up)
      up()
      if (locked()) document.exitPointerLock()
      if (camera) camera.rotation.set(0, 0, 0, 'XYZ')
    }
  }, [looks, active, gl])
  useShipLook(isShip, active, desktopCamera, gl)
  // Opening settings needs the pointer back
  useEffect(() => { if (watchOpen && document.pointerLockElement) document.exitPointerLock() }, [watchOpen])
  // Number keys draw and put away belt items, since the settings panel is no place to be with a robot behind you
  const drawSlot = useRef((_slot: number) => {})
  useEffect(() => {
    drawSlot.current = slot => {
      if (!isCargo || !active || caught.current || gl.xr.isPresenting) return
      const item = personalBelt.items[slot], same = personalBelt.held !== null && personalBelt.heldItem === item
      if (personalBelt.held !== null) personalBelt.store()
      if (item && !same) personalBelt.retrieve(slot)
    }
  })
  useEffect(() => {
    const pressed = (event: KeyboardEvent) => {
      if (event.repeat || event.target instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName)) return
      const slot = '123456'.indexOf(event.key)
      if (event.key.length === 1 && slot >= 0) drawSlot.current(slot)
    }
    window.addEventListener('keydown', pressed)
    return () => window.removeEventListener('keydown', pressed)
  }, [])

  /** Has just become a different size, on the spot: their eyes stay over the same bit of floor, and nobody grows up inside of a wall */
  const resized = (was: number, size: number) => {
    const feet = player.current.clone().add(bodyOffset.current); feet.y += legs.current; bodyOffset.current.multiplyScalar(size / was); legs.current *= size / was
    if (size > was) { const floor = (at: Vector3) => challengeDifficulty ? challengeFloor(at, challengeDifficulty) : isCargo ? cargoFloor(at) : isMall ? mallFloor(at) : shipFloor(at), room = landing(feet, DESKTOP_BODY_HEIGHT - 0.1, solidSurface, floor); if (room) feet.copy(room) }
    player.current.copy(feet).sub(bodyOffset.current).y -= legs.current; rig.current?.position.copy(player.current); velocity.current.set(0, 0, 0); falling.current = 0; climb.drop(); vrGround.current.standing = null
  }
  /** The other watch. A round of Be The Monster locks it, and that puts anybody small back how they were. */
  const minded = () => {
    const now = performance.now(), feels = (small: boolean) => { blink(); playResizeSound(small); buzz('both', 0.8, 220) }
    if (shrink.lock(isMall && !isSandbox && mall.phase !== 'waiting')) { feels(false); toast('Your watch has locked itself.', { description: 'Not during a round. You are your proper size again.', duration: 3200 }) }
    if (shrink.small && (isColossal || isLastCall || !hasWatch || mallRun.shape || currentMap.current !== map)) { shrink.set(false); feels(false) }
    if (!shrink.asked || isColossal || isLastCall) return; shrink.asked = false
    const did = shrink.press(now, shrink.small, !hasWatch || !active || busy || caught.current || !!mallRun.shape || !!carry.by || carry.mine.some(Boolean) || !!carts.mine || cargoRun.locker >= 0 || !!cargoRun.hold || cargoRun.dying || climb.hanging)
    if (did === 'locked') { playPressSound(0.4); buzz('both', 0.3, 60); toast('Locked.', { description: 'Not during a round of Be The Monster. It knows.', duration: 2200, id: 'shrink' }) } else if (did === 'busy') toast('Not just now.', { description: 'Put down whatever it is, or get out of it.', duration: 2000, id: 'shrink' })
    else if (typeof did === 'boolean') { shrink.set(did); feels(did); toast(did ? 'A tenth of the size.' : 'Your proper size.', { description: did ? 'The same button puts you back. Mind the furniture.' : 'Mind who you stand on.', duration: 2600, id: 'shrink' }) }
  }
  useFrame((state, delta, frame) => {
    const dt = Math.min(delta, 0.05)
    const t = state.clock.elapsedTime
    if (hasWatch || shrink.small) minded(); const little = shrink.small
    // The Monster is the same player in a play space twice the size: twice as tall, twice the reach, and further with every push
    const form = isColossal || isLastCall ? null : mallRun.shape, size = isColossal || isLastCall ? 1 : little ? SMALL : mallRun.size, quick = (little ? LITTLE.quick : form ? isMall && mallRun.isMonster && !isSandbox ? mallRun.beast.speed : 1 + (BEASTS[form].speed - 1) * 0.4 : 1) * limbsMine.pace, torn = (isMall ? mallRun.torn | mallRun.lacked : isColossal ? colossal.torn : 0) | limbsMine.gone | (isChallenge && shaft.has('arm') ? 1 : 0), arms = armsLeft(torn)
    const held = isMall && mallRun.victim.held(performance.now()), limp = isMall && mallRun.burstUntil > 0 || limbsMine.outUntil > 0 || isColossal && !!colossal.limp, pulled = held ? mallRun.pulled : 0
    if (rig.current && rig.current.scale.x !== size) { if (little || rig.current.scale.x === SMALL) resized(rig.current.scale.x, size); rig.current.scale.setScalar(size); handReady.current = [false, false]; contactLastFrame.current = [false, false] }
    // Moderators. None of it gets anybody out of a Monster's hand.
    const powers = mod.get(), able = active && !held && !limp, ghost = powers.noclip && able, contactSurface = ghost ? floorOnly.contact : solidSurface
    /** It gets about on a stick, and its arms push off nothing (src/lib/runner.ts) */
    /** And so does anybody who is up on a pair of somebody else's arms */
    const strides = !form && limbsMine.walks && !carts.mine && !pilot.sat && !carry.by && !held && !limp && !ghost && !(isColossal && (colossal.ride || colossal.gut || colossal.by))
    const legged = runs(form) || strides, limbs = strides ? limbsMine.runner : mallRun.legs, stilts = strides ? limbsMine.stilts : 0, whole = DESKTOP_BODY_HEIGHT * Math.min(size, STOOP) + stilts, wide = size > 1.5 ? 0.5 : BODY_RADIUS * Math.min(1, size)
    if ((isMall || legged) && !gl.xr.isPresenting) bodyHeight.current = legged && limbs.low ? whole * LOW : whole
    // A cart takes anybody with nothing better to do, who is not a monster
    carts.welcome = !(isCargo || isSandbox) || !active || caught.current || busy || carry.by || held || limp || limbsMine.head || cargoRun.locker >= 0 || cargoRun.hold || cargoRun.dying || pushed.flying || little || pilot.sat ? 'busy' : isSandbox && mallRun.form ? 'monster' : 'yes'
    firing.current = !carts.driving && !pilot.sat && !sand.hands[1] && (!!limbsMine.crawl || isCargo || isShip || isSandbox && !mallRun.shape || isMall && limbsMine.armed) && !gl.xr.isPresenting && (mouseDown.current || keys.current.has('g'))
    const isPresenting = gl.xr.isPresenting
    if (shaker.current) {
      const m = motion.current
      m.still = !active || isPresenting || caught.current || busy
      feelCamera(shaker.current, dt, m)
      if (isColossal && active) limpHead(shaker.current, desktopCamera.current?.position ?? shaker.current.position, dt, isPresenting)
      const up = m.still ? 0 : recoilPitch()
      if (desktopCamera.current && !caught.current) desktopCamera.current.rotation.x += up - kicked.current
      kicked.current = up
      // Worked out again below, unless something else has hold of the player
      m.speed = 0; m.sliding = false; m.strafe = 0
    }
    if (currentMap.current !== map) {
      currentMap.current = map
      inLocker.current = -1
      spawn()
      keys.current.clear(); jumpRequested.current = false
      contactLastFrame.current = [false, false]
      limbBusy.current = [false, false]; limbGrip.current = [false, false]
      heldBy.current = null; bodySupport.current = null; attached.current = false
      swingImpulse.current = 0; sliding.current = false; stepDistance.current = 0
      practiceRobot.current?.releaseHands()
      rig.current?.position.copy(player.current)
      if (rig.current) rig.current.rotation.y = 0
    }
    if (active && !wasActive.current) { spawn(); rig.current?.position.copy(player.current); if (rig.current) rig.current.rotation.y = 0 }
    wasActive.current = active
    const feet = s.feet.copy(player.current).add(bodyOffset.current); feet.y += legs.current
    const floorHeight = challengeDifficulty ? challengeFloor(feet, challengeDifficulty) : isCargo ? cargoFloor(feet) : isMall ? mallFloor(feet) : isColossal ? colossalFloor(feet) : isLastCall ? 0 : isClouds ? cloudFloor(feet) : shipFloor(feet)

    const { x: hereX, z: hereZ } = player.current, near = active && isShip && (Math.hypot(hereX - LOBBY_BOARD.x, hereZ - LOBBY_BOARD.z) < 2.6 || nearBus(hereX, hereZ, 1.6))
    if (near !== atBoard.current) { atBoard.current = near; onAtBoard(near) }

    // Broadcast local VR player state to all peers in the room
    if (t - lastBroadcast.current > 0.045) {
      lastBroadcast.current = t
      // The scene camera rides on the rig; the headset's own camera only knows the play space.
      const headPos = eyesOf(state.camera, s.seen)
      const headQuat = bodyLook(state.camera, s.look)

      // Controller order is not guaranteed, so match hands by handedness. Untracked hands are posed by the viewer.
      const handState = (side: 'left' | 'right') => {
        const controller = painting ? undefined : controllers.find(item => item.visible && (item.userData.inputSource as XRInputSource | undefined)?.handedness === side)
        const p = controller ? limbsMine.longer(side === 'left' ? 0 : 1, controller.getWorldPosition(s.hand), headPos, yawIn(headQuat)) : headPos
        const q = controller?.getWorldQuaternion(s.handTurn) ?? headQuat
        return {
          position: [p.x, p.y, p.z] as [number, number, number],
          rotation: [q.x, q.y, q.z, q.w] as [number, number, number, number],
          visible: !!controller,
        }
      }

      // Nobody in: it hangs from wherever they left it, with its chin on its chest
      const empty = painting && !cloudGoing.eaten ? s.handTurn.setFromEuler(new Euler(-LIMP.nod, yawIn(headQuat), LIMP.loll, 'YXZ')) : null
      vrMultiplayer.broadcastLocalState({
        id: vrMultiplayer.localId,
        username: vrMultiplayer.localUsername || NO_NAME,
        color: playerColor,
        cosmetic: equipped,
        outfit: clothes,
        map,
        head: {
          position: cloudGoing.eaten ? [cloudGoing.eaten.x, cloudGoing.eaten.y, cloudGoing.eaten.z] : [headPos.x, headPos.y - (empty ? LIMP.sinks : 0), headPos.z],
          rotation: empty ? [empty.x, empty.y, empty.z, empty.w] : [headQuat.x, headQuat.y, headQuat.z, headQuat.w],
        },
        leftHand: handState('left'),
        rightHand: handState('right'),
        speaking: painting ? 0 : speaking, painting: painting || undefined,
        neonGlow,
        plushie: plushieEquipped,
        small: little || undefined, cloud: dust.step || undefined,
        unseen: powers.unseen || undefined, aura: isShip && shaft.golden || undefined,
        gear: [...gear], playing: toys.playing, notes: toys.notes, blowing: toys.blowing, glowing: toys.glowing, fidget: toys.fidget, pocket: toys.pocket, toy: toys.flown, buddy: toys.buddy, tipple: toys.tipple, trick: toys.trick, limbs: limbsMine.told(state.camera.getWorldQuaternion(s.lookOut)),
        face: myFace.get().on ? myFace.get().id ?? undefined : undefined, look: lookCode(myFace.worn()),
        ...(isColossal ? { tiny: colossal.tiny || undefined, gut: colossal.gut?.who, chest: colossal.gut?.chest || undefined, arms: colossal.tiny && colossal.tools.some(Boolean) ? colossal.tools : undefined, hunt: minced() } : (isMall || mallRun.form) && { hunt: mallRun.told() }), ...(isMall && { beast }),
        ...(isCargo && {
          scratches: cargoHud.get().scratches, hidden: cargoRun.locker >= 0, down: cargoRun.dying, hold: cargoRun.hold ?? undefined, ruin: cargoRun.ruin,
        }),
        cart: pilot.sat ? { id: SEATED + pilot.sat, seat: 0 } : isColossal ? colossal.ride ? { id: `mini-${colossal.ride.which}`, seat: colossal.ride.seat } : undefined : carts.mine ?? undefined,
        ...((isCargo || isShip || isSandbox && !mallRun.shape) && !carts.driving && isGun(personalBelt.heldItem) && !(isCargo && (cargoRun.dying || cargoRun.hold)) && {
          gun: personalBelt.heldItem,
          gunLeft: personalBelt.held !== null && personalBelt.held < 2 && (controllers[personalBelt.held].userData.inputSource as XRInputSource | undefined)?.handedness === 'left',
        }),
        lastSeen: Date.now(),
      })
    }
    if (caught.current || busy || carry.by || carts.mine || !active) climb.drop()
    if (caught.current) { velocity.current.set(0, 0, 0); handReady.current = [false, false]; return }
    if (busy || limbsMine.crawl) { velocity.current.set(0, 0, 0); handReady.current = [false, false]; jumpRequested.current = false; return }
    if (wasGhost.current && !ghost && able) {
      const out = wayOut(feet, Math.max(0.6, bodyHeight.current - 0.1), ground)
      if (out) { blink(); velocity.current.set(0, 0, 0); handReady.current = [false, false]; if (out === 'lost') spawn(); else player.current.copy(out).sub(bodyOffset.current).y -= legs.current }
    }
    wasGhost.current = ghost || wasGhost.current && !able
    /** Which way they are flying, up to 1 long. In a headset that is wherever a squeezed hand points; on a screen, wherever they are looking. */
    const steer = s.steer.set(0, 0, 0)
    if (able && !carts.mine && (powers.fly || powers.hover && !gl.xr.isPresenting)) {
      if (gl.xr.isPresenting) controllers.forEach((controller, index) => {
        const source = controller.userData.inputSource as XRInputSource | undefined, side = source?.handedness === 'left' ? 0 : 1, buttons = source?.gamepad?.buttons
        const press = Math.max(buttons?.[0]?.value ?? 0, buttons?.[1]?.value ?? 0)
        if (!controller.visible || press < 0.15 || handFull(index) || holding(side) || carts.lifting(side) || carry.mine[side]) return
        steer.addScaledVector(s.way.set(0, 0, -1).applyQuaternion(controller.quaternion), press)
      })
      else {
        steerBy(steer, keys.current, desktopCamera.current!.rotation, powers.fly)
        if (!powers.fly) steer.multiplyScalar(0.4)
      }
      steer.clampLength(0, 1)
    }
    const steering = steer.lengthSq() > 1e-4, weightless = steering || powers.hover && able
    if (ghost) { floorOnly.floor = floorHeight; floorOnly.floating = weightless }
    const motionStart = s.from.copy(player.current)
    const slideHeld = isPresenting ? controllers.some(controller => { const source = controller.userData.inputSource as XRInputSource | undefined; return source?.handedness === 'right' && source.gamepad?.buttons[4]?.pressed }) : keys.current.has('c') || keys.current.has('arrowdown')
    // Nobody slides anywhere in BTM. There is enough running about.
    sliding.current = active && !isMall && !weightless && !!slideHeld && arms > 0 && !held && !limp && Math.hypot(velocity.current.x, velocity.current.z) > 0.35 && (player.current.y + legs.current < floorHeight + 0.1 || isPresenting && contactLastFrame.current.some(Boolean))
    if (isPresenting !== wasPresenting.current) {
      practiceRobot.current?.releaseHands()
      limbBusy.current = [false, false]
      limbGrip.current = [false, false]
      handReady.current = [false, false]
      contactLastFrame.current = [false, false]
      bodySupport.current = null
      heldBy.current = null
      if (floorHeight > -Infinity) player.current.y = floorHeight // Preserve local-floor headset orientation.
      bodyOffset.current.set(0, 0, 0)
      vrGround.current = { base: null, standing: null, measureUntil: 0, lift: 0 }
      bodyHeight.current = DESKTOP_BODY_HEIGHT * Math.min(size, STOOP); legs.current = 0
      velocity.current.set(0, 0, 0)
      if (desktopCamera.current) desktopCamera.current.position.set(0, isPresenting ? 0 : EYE_HEIGHT, 0)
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
      let groundMoved = false
      const viewer = referenceSpace ? frame.getViewerPose(referenceSpace) : null
      if (viewer && referenceSpace) {
        const ground = vrGround.current
        const realEyes = viewer.transform.position.y + ground.lift
        ground.base ??= referenceSpace
        if (ground.standing === null) { ground.standing = 0; ground.measureUntil = t + 2 }
        // Two seconds covers a headset that is still being put on.
        if (t < ground.measureUntil) ground.standing = Math.max(ground.standing, standingLift(realEyes))
        const lift = currentLift(ground.standing, realEyes)
        if (Math.abs(lift - ground.lift) > 0.01) {
          // Applies from the next frame, to the head and both hands alike.
          ground.lift = lift
          gl.xr.setReferenceSpace(ground.base.getOffsetReferenceSpace(new XRRigidTransform({ x: 0, y: lift, z: 0 })))
          groundMoved = true
        }
      }
      const head = viewer ? s.head.set(viewer.transform.position.x, viewer.transform.position.y, viewer.transform.position.z) : s.head.set(0, 1.6, 0)
      const orientation = viewer ? s.turn.set(viewer.transform.orientation.x, viewer.transform.orientation.y, viewer.transform.orientation.z, viewer.transform.orientation.w) : s.turn.identity()
      const forward = s.forward.set(0, 0, -1).applyQuaternion(orientation)
      const yaw = Math.atan2(-forward.x, -forward.z)
      bodyOffset.current.set(head.x, 0, head.z).multiplyScalar(size)
      legs.current = missingLegs(head.y) * size
      // It is as tall as whoever is wearing it, until it goes down. Then the floor comes up to meet them.
      drop.current = legged ? MathUtils.damp(drop.current, limbs.low ? Math.max(0, Math.min(head.y, EYE_HEIGHT) - FEEL.subject.lowEyes) * size : -stilts, FEEL.subject.duckRate, dt) : 0
      if (legged) legs.current = Math.max(0, head.y - EYE_HEIGHT) * size + drop.current
      bodyHeight.current = legged ? whole * (limbs.low ? LOW : 1) : MathUtils.clamp(head.y + 0.1 - missingLegs(head.y), 0.35, 1.9) * Math.min(size, STOOP)
      if (legged) stick.current.way.set(0, 0, 0)
      if (belt.current) {
        // Round their middle, but never under the deck
        belt.current.position.set(head.x, Math.max(0.45, head.y - 0.65, (floorHeight - player.current.y) / size + 0.14), head.z)
        belt.current.rotation.y = yaw
        beltSlot.current.set(0.4, 0, -0.15).applyAxisAngle(UP, yaw).add(belt.current.position).add(player.current)
      }

      const climbDelta = s.climbed.set(0, 0, 0), nobody: Hand = { at: player.current, shut: false, free: false, touching: null, over: 0 }, gripping: Hand[] = [nobody, nobody]
      // The last frame's list and this one's, turn about
      const surfaceTouches = s.touches; surfaceTouches[0] = surfaceTouches[1] = false
      let lift = 0
      let pushing = false, propped = false
      let touchingSide = false
      const wereReady = handReady.current[0] && handReady.current[1]
      const bothGrips = controllers.every(controller => controller.visible && ((controller.userData.inputSource as XRInputSource | undefined)?.gamepad?.buttons[1]?.value ?? 0) > 0.65)
      controllers.forEach((controller, index) => {
        const hand = handVisuals.current[index]
        const arm = armVisuals.current[index]
        const source = controller.userData.inputSource as XRInputSource | undefined
        const handedness = source?.handedness
        // An arm that has been pulled off is neither seen nor any use
        const tracked = controller.visible && (handedness === 'left' || handedness === 'right') && !isTorn(torn | pulled, `${handedness}-arm`)
        if (hand) hand.visible = tracked
        if (arm) arm.visible = tracked
        if (forearms.current[index]) forearms.current[index]!.visible = tracked
        if (elbowVisuals.current[index]) elbowVisuals.current[index]!.visible = tracked
        if (!tracked) { handReady.current[index] = false; closed.current[index] = false; limbGrip.current[index] = false; contactLastFrame.current[index] = false; return }
        // On the end of a long arm it is a good deal further off than whatever is holding the controller
        const buckle = handedness === 'left' ? 0 : 1; limbsMine.folded[buckle] = handFull(index) || cameraHand.current === index
        const current = limbsMine.longer(buckle, s.reached[index].copy(controller.position), head, yaw)
        // In the WebXR standard mapping, the primary face button is A on the right and X on the left.
        const buttons = source?.gamepad?.buttons
        const trigger = buttons?.[0]?.value ?? 0
        const grip = buttons?.[1]?.value ?? trigger
        limbGrip.current[index] = grip > 0.65 && cameraHand.current !== index
        const thumbButton = buttons?.[4]
        if (legged) {
          // Left goes, and clicks to jump. Right only clicks, to go down on all fours or get up again.
          const left = handedness === 'left', axes = source?.gamepad?.axes ?? [], down = !!buttons?.[3]?.pressed, side = left ? 0 : 1
          if (left) wayOf(axes[2] ?? axes[0] ?? 0, axes[3] ?? axes[1] ?? 0, yaw, stick.current.way)
          if (down && !clicked.current[side]) { if (left) jumpRequested.current = true; else duckRequested.current = true }
          clicked.current[side] = down
        }
        const thumb = thumbButton ? Math.max(thumbButton.value, thumbButton.pressed ? 1 : 0) : 0
        const fingers = fingerVisuals.current[index]
        if (fingers[0]) fingers[0].rotation.x = -grip * 1.35
        if (fingers[1]) fingers[1].rotation.x = -trigger * 1.35
        if (fingers[2]) fingers[2].rotation.y = thumb * 1.55
        closed.current[index] = trigger > 0.75 && grip > 0.75 && thumb > 0.75
        handWorld.current[index].copy(current).multiplyScalar(size).add(player.current)
        const mine: 0 | 1 = handedness === 'left' ? 0 : 1, taken = isColossal && colossal.holds[mine]
        const touched = legged || carts.mine || taken ? null : contactSurface(handWorld.current[index]), hung = climb.has(index)
        gripping[index] = { at: handWorld.current[index], shut: grip > (hung ? 0.4 : 0.65) || isColossal && extras.shut(mine, !!touched || hung, trigger > 0.5), free: !limbsMine.pulling[mine] && !steering && !isChallenge && !legged && !taken && !carts.mine && !held && !limp && !sliding.current && !chute.current && !handFull(index) && !(form && mallRun.busy[mine]) && !carts.lifting(mine) && !carry.mine[mine] && !holding(mine), touching: null, over: handWorld.current[index].y - floorHeight }
        const wants = gripping[index]; if (wants.shut && wants.free) wants.touching = hung ? touched : feelRound(contactSurface, wants.at, CLIMB.reach * (hooks(form) ? 2.2 : 1) * size)
        surfaceTouches[index] = !!touched
        if (touched && touched.y > 0.5 && !hung) lift = Math.max(lift, handLift(contactSurface, handWorld.current[index]))
        if (touched && touched.y > 0.5 && !hung) propped = true
        if (touched && Math.abs(touched.y) < 0.5) touchingSide = true
        if (surfaceTouches[index] && !contactLastFrame.current[index]) {
          const speed = handVelocity.current[index].length()
          metalSteps.hand(index, 0.35 + speed * 0.2)
          if (isMall && speed > ALARM.smack * Math.max(1, mallRun.size * 0.7) && inStreet(handWorld.current[index].z)) { const { x, y, z } = handWorld.current[index]; setOff(carAt(x, y, z, 0.25), true, speed / 6) }
          buzz(handOf(controller), FEEL.haptics.touch * Math.min(1, 0.45 + speed * 0.2), 35)
        }
        // A fist through a wall, if it is a wall that has a through. Something on legs has nothing to push off, so it never got as far as touching anything above. Everybody else can manage a window.
        if (isMall && inWest(handWorld.current[index].z)) {
          const pressed = !!touched || legged && !!contactSurface(handWorld.current[index]), speed = handVelocity.current[index].length(), big = Math.max(1, mallRun.size * 0.7)
          if (pressed && !fistIn.current[index] && speed > ALARM.smack * big) wreckage.strike(handWorld.current[index].clone(), handVelocity.current[index].clone().normalize(), mallRun.isMonster ? (0.6 + mallRun.size * 0.24) * Math.min(1.7, speed / (3.6 * big)) : 0.3)
          fistIn.current[index] = pressed
        }
        if (handReady.current[index] && dt > 0) handVelocity.current[index].copy(handWorld.current[index]).sub(previousWorld.current[index]).multiplyScalar(1 / dt).clampLength(0, 8 * size)
        else handVelocity.current[index].set(0, 0, 0)
        previousWorld.current[index].copy(handWorld.current[index])
        const shoulder = s.shoulder.set(handedness === 'left' ? -0.23 : 0.23, -0.24, 0.04).applyQuaternion(orientation).add(head)
        if (hand) {
          hand.position.copy(current)
          hand.quaternion.copy(controller.quaternion)
          hand.scale.x = handedness === 'left' ? 1 : -1
        }
        if (arm) {
          const elbow = s.elbow.set(handedness === 'left' ? -0.10 : 0.10, -0.16, 0.09).applyQuaternion(orientation).addScaledVector(shoulder, 0.5).addScaledVector(current, 0.5)
          const joint = elbowVisuals.current[index]
          if (joint) { joint.visible = arm.visible; joint.position.copy(elbow) }
          // A Monster's arm stops at its wrist, which is a good way behind whatever is holding the controller
          const wrist = form ? wristOf(form, handedness === 'left' ? 0 : 1, current, controller.quaternion, s.wrist, 1 / BEASTS[form].size) : current
          stretch(arm, shoulder, elbow, arm.visible); stretch(forearms.current[index], elbow, wrist, arm.visible)
        }
        if (handReady.current[index] && dt > 0) {
          const deltaHand = s.moved.copy(current).sub(previousHand.current[index]).multiplyScalar(size * mallRun.drag)
          strokes.current[index].lerp(s.shove.copy(deltaHand).divideScalar(dt), 0.5)
          if (surfaceTouches[index] && contactLastFrame.current[index]) climbDelta.add(deltaHand)
          const steps = Math.min(20, Math.max(1, Math.ceil(deltaHand.length() / 0.07)))
          let normal: Vector3 | null = null
          for (let step = 1; step <= steps && !normal && !legged && !taken; step++) {
            const sample = s.sample.copy(previousHand.current[index]).lerp(current, step / steps).multiplyScalar(size).add(player.current)
            normal = contactSurface(sample)
          }
          if (normal && !carts.mine && !hung && !bothGrips && !held && !limp && deltaHand.dot(normal) < -0.001) {
            const shove = s.shove.copy(deltaHand).divideScalar(dt)
            if (isChallenge) velocity.current.add(shove.multiplyScalar(-1).clampLength(0, 6).multiplyScalar(1.05)).clampLength(0, 7)
            // A tap is only a tap, and a Monster's shove is worth more than anybody else's
            else pushOff(velocity.current, shove, size, HARDEST * quick * (size > 1 ? MONSTER_LEAP : 1))
            player.current.add(s.away.copy(deltaHand).multiplyScalar(-0.5).clampLength(0, 0.12 * size))
            pushing = true
          }
        }
        previousHand.current[index].copy(current)
        handReady.current[index] = true
      })
      // ---- Hanging off something by one hand or the other
      const climbed = climb.step(gripping, dt, size, hauled.current)
      for (const { hand } of climbed.news) { metalSteps.hand(hand, 0.9); if (hooks(form)) playClampSound(0.7); else playGrabSound(true); buzz(handOf(controllers[hand]), 0.85, 70) }
      controllers.forEach((controller, index) => { const side = (controller.userData.inputSource as XRInputSource | undefined)?.handedness; if (side === 'left' || side === 'right') mallRun.hung[side === 'left' ? 0 : 1] = climb.has(index) })
      if (climb.hanging) { player.current.add(hauled.current); velocity.current.set(0, weightless ? 0 : 9.81 * dt, 0); pushed.flying = false; falling.current = 0 }
      else if (climbed.flung) velocity.current.copy(climbed.flung)
      // Stuck means stuck: the hand is drawn where it took hold, not wherever the real one has drifted to
      handVisuals.current.forEach((hand, index) => { const at = climb.at(index); if (hand && at) hand.position.copy(at).sub(player.current).divideScalar(size) })
      // Local tracked deltas exclude rig motion. Both hands must retain real surface contact.
      if (surfaceTouches.some(Boolean) && !steering && !climb.hanging && !climbed.flung && !sliding.current && !chute.current) {
        // Static friction: tracked pushes still move the rig, but contact cannot drift sideways.
        if (!isChallenge) applyFriction(velocity.current, pushing ? 8 : FEEL.move.planted, dt)
        else if (!pushing) {
          applyFriction(velocity.current, gripOf('hand', shaft.get().on), dt)
          if (touchingSide) applyFriction(velocity.current, CHALLENGE_FRICTION.wall, dt, true)
        }
      }
      if (isChallenge && surfaceTouches.every(Boolean) && contactLastFrame.current.every(Boolean) && wereReady && limbGrip.current.every(Boolean) && heldBy.current === null && !limbBusy.current.some(Boolean)) {
        const pull = climbDelta.multiplyScalar(-0.5).clampLength(0, 0.12 * size)
        player.current.add(pull)
        velocity.current.y = weightless ? 0 : CHALLENGE_GRAVITY * dt // Cancel active gravity only during a supported two-hand hold
      }
      // A hand flat on something holds its owner up. Nothing else does.
      if (propped && !climb.hanging && velocity.current.y <= 0) { player.current.y += lift; velocity.current.y = weightless ? 0 : (isChallenge ? CHALLENGE_GRAVITY : 9.81) * dt }
      s.touches = contactLastFrame.current; contactLastFrame.current = surfaceTouches
      if (groundMoved) handReady.current = [false, false] // The jump in hand height is not a push.
    } else if (active && !isPresenting) {
      closed.current = [false, false]
      const alternatingSwing = legged || wings.current.on ? 0 : Math.min(swingImpulse.current, 0.6)
      // Where the mouse turns the view, forwards is wherever the player looks
      const heading = limbsMine.yaw ?? (turns ? desktopCamera.current?.rotation.y ?? 0 : 0)
      velocity.current.x -= Math.sin(heading) * alternatingSwing * 8 * dt
      velocity.current.z -= Math.cos(heading) * alternatingSwing * 8 * dt
      // Nobody goes left without a left arm, or anywhere without either
      const walk = s.walk.set(0, 0, 0); if (!(held || limp || !arms || weightless || wings.current.on || pushed.flying || swimming.current > AFLOAT)) walk.set(Number(keys.current.has('d') && !isTorn(torn, 'right-arm')) - Number(keys.current.has('a') && (isChallenge || !isTorn(torn, 'left-arm'))), 0, Number(keys.current.has('s')) - Number(keys.current.has('w') || keys.current.has('arrowup'))).applyAxisAngle(UP, heading)
      strolling.current.copy(walk); if (alternatingSwing > 0.05) { strolling.current.x -= Math.sin(heading); strolling.current.z -= Math.cos(heading) }
      if (legged) stick.current.way.copy(walk).clampLength(0, 1); else if (walk.lengthSq()) {
        const vertical = velocity.current.y
        velocity.current.addScaledVector(walk.normalize(), dt * (sliding.current ? 3 : FEEL.move.push) * quick * (arms / 2))
        if (!isShip) {
          // Cap running speed only: capping the jump too would leave platforms out of reach at normal gravity
          velocity.current.setY(0).clampLength(0, FEEL.move.runSpeed * quick * mallRun.drag * (arms < 2 ? 0.6 : 1)).setY(vertical)
        } else velocity.current.clampLength(0, FEEL.move.runSpeed)
      }
      limbsMine.folded.fill(false)
      if (desktopCamera.current) desktopCamera.current.position.y = MathUtils.damp(desktopCamera.current.position.y, limp ? 0.16 : sliding.current ? 0.6 : legged && limbs.low ? FEEL.subject.lowEyes : EYE_HEIGHT + stilts, limp ? 5 : legged ? FEEL.subject.duckRate : 10, dt)
      swingImpulse.current = Math.max(0, swingImpulse.current - dt * 0.9)
    }

    // ---- Sat down, or out of their body and looking at it. Nobody walks anywhere at this table (components/LastCallPlay.tsx).
    if (isLastCall && active) {
      const chair = dinner.current, yaw = table.stand(chair.at), node = desktopCamera.current
      chair.worn = isPresenting ? chair.worn + dt : 0
      // Headsets take a moment to say which way they are facing, so once more when they have
      const key = `${table.place}:${isPresenting}:${chair.worn > 0.7}`
      if (rig.current && key !== chair.key) {
        chair.key = key; blink(); settleView(); chair.off.set(0, 0, 0)
        if (isPresenting) {
          const gaze = state.camera.getWorldDirection(new Vector3()); rig.current.rotation.y += yaw - Math.atan2(-gaze.x, -gaze.z)
          chair.off.copy(bodyOffset.current).applyAxisAngle(rig.current.up, rig.current.rotation.y).negate()
        } else { rig.current.rotation.y = 0; node?.rotation.set(table.away() ? -0.36 : 0.04, yaw, 0) }
      }
      player.current.copy(chair.at).add(chair.off); rig.current?.position.copy(player.current)
      velocity.current.set(0, 0, 0); handReady.current = [false, false]; contactLastFrame.current = [false, false]; jumpRequested.current = duckRequested.current = false; swingImpulse.current = 0; falling.current = 0; climb.drop()
      return
    }
    dinner.current.key = ''

    // ---- In somebody's hand, or in something with two seats. Whoever has them has moved them already (components/ColossalPlay.tsx).
    if (pilot.sat || isColossal && (colossal.ride || colossal.by || colossal.gut?.way)) {
      velocity.current.set(0, 0, 0); handReady.current = [false, false]; contactLastFrame.current = [false, false]; jumpRequested.current = duckRequested.current = false; swingImpulse.current = 0; falling.current = 0; climb.drop()
      rig.current?.position.copy(player.current)
      return
    }
    // ---- On the back of something. That has moved, so they have.
    if (isClouds && active) { storm.place(performance.now()); twister.place(performance.now()); const under = s.gap.copy(player.current).add(bodyOffset.current); under.y += legs.current; if (storm.carry(under, s.away) || twister.carry(under, s.away)) { player.current.add(s.away); rig.current?.position.copy(player.current); for (const hand of [0, 1]) if (handReady.current[hand]) previousWorld.current[hand].add(s.away) } }
    if (isColossal && colossal.out) { const { at, going } = colossal.out; colossal.out = null; if (at) { if (isPresenting) blink(); player.current.copy(at).sub(bodyOffset.current).y -= legs.current } rig.current?.position.copy(player.current); velocity.current.copy(going); pushed.flying = colossal.aloft; handReady.current = [false, false] }

    // ---- On somebody, or on something with a motor in it. That has moved, so they have.
    if (isColossal && active) {
      const under = player.current.clone().add(bodyOffset.current); under.y += legs.current
      const was = colossal.on, moved = colossalCarry(under, climb, Math.min(delta, 0.6), extras.pins ? { ...SHAKES, grip: SHAKES.grip * PIN.holds } : SHAKES)
      if (moved) { player.current.add(moved.by); rig.current?.position.copy(player.current); for (const hand of [0, 1]) if (handReady.current[hand]) previousWorld.current[hand].add(moved.by); if (moved.flung) { climb.drop(); velocity.current.copy(moved.flung); pushed.flying = true; jolt(0.4); buzz('both', 0.9, 200) } }
      // Off it, and still going whichever way it was
      else if (was && !climb.hanging) velocity.current.add(colossal.momentum.clone().clampLength(0, 12))
    }

    // ---- In a cart, which has already put them wherever it is (components/Carts.tsx). Getting out is up to them.
    if (carts.mine) {
      velocity.current.set(0, 0, 0); handReady.current = [false, false]; contactLastFrame.current = [false, false]; jumpRequested.current = false; swingImpulse.current = 0; falling.current = 0; rode.current = true
      rig.current?.position.copy(player.current)
      return
    }
    if (rode.current) {
      rode.current = false; velocity.current.set(0, 0, 0); handReady.current = [false, false]
      if (carts.out && active) { if (isPresenting) blink(); player.current.copy(carts.out).sub(bodyOffset.current).y -= legs.current; rig.current?.position.copy(player.current) }
      carts.out = null
    }

    if (isCargo && active) {
      if (cargoRun.locker !== inLocker.current) {
        const next = LOCKERS[cargoRun.locker], spot = next ?? inFront(LOCKERS[inLocker.current])
        inLocker.current = cargoRun.locker
        blink(); settleView()
        player.current.set(spot.x, 0, spot.z).sub(bodyOffset.current)
        lockerSpot.current.copy(player.current)
        rig.current?.position.copy(player.current)
        // Face out through the slits
        if (next && !isPresenting && desktopCamera.current) desktopCamera.current.rotation.set(0, next.yaw + Math.PI, 0)
        // Headset players are facing the locker as they climb in. Everything else assumes an unturned play space, so this only lasts while they hide.
        if (rig.current) {
          rig.current.rotation.y = 0
          if (next && isPresenting) {
            const gaze = state.camera.getWorldDirection(new Vector3())
            rig.current.rotation.y = next.yaw + Math.PI - Math.atan2(-gaze.x, -gaze.z)
            rig.current.position.copy(bodyOffset.current).applyAxisAngle(rig.current.up, rig.current.rotation.y).negate().add(new Vector3(next.x, 0, next.z))
          }
        }
        velocity.current.set(0, 0, 0); handReady.current = [false, false]; contactLastFrame.current = [false, false]
      }
      if (inLocker.current >= 0) {
        player.current.copy(lockerSpot.current); velocity.current.set(0, 0, 0)
        handReady.current = [false, false]; jumpRequested.current = false; swingImpulse.current = 0
        return
      }
    }

    // ---- Carried about by the front of their shirt. Walls are somebody else's problem until they are put down.
    if (active && carry.by) {
      const by = vrMultiplayer.players.get(carry.by.who), hand = by && (carry.by.hand ? by.rightHand : by.leftHand), eyes = eyesOf(state.camera, heldEyes.current.eyes)
      if (by && hand) {
        const holder = heldEyes.current.monster.set(...by.head.position), at = hand.visible ? heldEyes.current.gaze.set(...hand.position) : heldEyes.current.gaze.set(0.24, -0.26, -0.75).multiplyScalar(by.hunt?.tall ?? 1).applyQuaternion(new Quaternion(...by.head.rotation)).add(holder)
        const going = hangsAt(at, holder, heldEyes.current.to).sub(eyes); if (going.length() > FAR) carry.by = null; else { velocity.current.copy(going).multiplyScalar(14).clampLength(0, 24); player.current.addScaledVector(velocity.current, dt) }
      }
      rig.current?.position.copy(player.current); handReady.current = [false, false]; contactLastFrame.current = [false, false]; jumpRequested.current = false; swingImpulse.current = 0; wasCarried.current = true
      return
    }
    if (wasCarried.current) {
      wasCarried.current = false; const feet = player.current.clone().add(bodyOffset.current); feet.y += legs.current
      const down = landing(feet, Math.max(0.6, bodyHeight.current - 0.1), ground.contact, ground.floor); if (down) player.current.copy(down).sub(bodyOffset.current).y -= legs.current; velocity.current.set(0, 0, 0)
    }
    if (active) {
      if (pushed.by.lengthSq()) { velocity.current.add(pushed.by); pushed.by.set(0, 0, 0) }
      if (pushed.launch) { const { at, going } = pushed.launch; pushed.launch = null; velocity.current.copy(going); pushed.flying = going.length() > 2; if (at) player.current.copy(at).sub(bodyOffset.current).y -= legs.current; else if (going.y > 0) player.current.y += 0.06 }
      const beaten = jumpRequested.current, canJump = player.current.y + legs.current <= floorHeight + 0.12 || isColossal && wadingIn(feet) > 0.5, running = legged && !held && !limp && !weightless && swimming.current < AFLOAT
      stick.current.leap = running && jumpRequested.current; stick.current.duck = running && duckRequested.current; duckRequested.current = false
      if (jumpRequested.current && !legged && !isPresenting && canJump && arms > 0 && !held && !limp && !weightless) {
        velocity.current.y = little ? LITTLE.jump : isChallenge ? CHALLENGE_JUMP_IMPULSE : size > 1 ? MONSTER_JUMP : JUMP
        metalSteps.foot(underfoot(map, feet.x, feet.z, feet.y), 0.8)
      }
      const jumping = jumpRequested.current && !weightless && (!isPresenting || legged) && arms > 0 && !held && !limp, fallSpeedNow = -velocity.current.y
      jumpRequested.current = false
      // Somebody small who has been thrown weighs next to nothing, until they stop
      if (isColossal && colossal.aloft && !pushed.flying) colossal.aloft = false
      const thrown = isColossal && colossal.aloft; if (thrown) velocity.current.multiplyScalar(Math.exp(-THROW.drag * dt))
      // The Royal Knight's wings: A, held, or Space, and off he goes wherever he is looking
      const winged = flies(form) && !held && !limp && !weightless && !ghost, flapping = winged && (isPresenting ? controllers.some(c => c.visible && (c.userData.inputSource as XRInputSource | undefined)?.handedness === 'right' && !!(c.userData.inputSource as XRInputSource).gamepad?.buttons[4]?.pressed) : keys.current.has(' '))
      soar.current = flapping ? soar.current + dt : 0; const soaring = mallRun.aloft = flapping && (isPresenting || soar.current > WINGS.wait)
      // ---- Canvas on both shoulders and nothing underfoot (lib/cloudWings.ts). Nothing above this has any say in where that goes either.
      const sail = wings.current, hover = player.current.y + legs.current - floorHeight
      if (!isClouds || !limbsMine.winged || held || limp || weightless || climb.hanging) { if (sail.on) sail.stop() }
      else if (cloudGoing.thrown) { sail.stop(); if (velocity.current.y < 1) cloudGoing.thrown = false }
      else if (!sail.on && hover > (velocity.current.y > 0.5 ? 1 : 0.45)) { sail.start(velocity.current, isPresenting ? yawIn(bodyLook(state.camera, s.look)) : desktopCamera.current?.rotation.y ?? 0); pushed.flying = false; playCanvasSound(0.7); buzz('both', 0.5, 120) }
      // Straight up off the ground, if they are lit and that is where anybody is standing
      if (isClouds && limbsMine.winged && limbsMine.burning && !sail.on && !cloudGoing.thrown && hover <= 0.45) velocity.current.y = Math.max(velocity.current.y, 5.4)
      if (sail.on) {
        const hold = holds.current
        if (isPresenting) { holdOf(limbsMine.hands[0], limbsMine.turns[0], limbsMine.hands[1], limbsMine.turns[1], yawIn(bodyLook(state.camera, s.look)), hold); const down = -(strokes.current[0].y + strokes.current[1].y) / 2; if (strokes.current.every(one => one.y < -1.1) && sail.flap(down)) { playCanvasSound(Math.min(1, down / 3)); buzz('both', 0.6, 90) } }
        else {
          const has = (...names: string[]) => Number(names.some(name => keys.current.has(name))), node = desktopCamera.current
          hold.look = node?.rotation.y ?? 0; hold.pitch = MathUtils.clamp((node?.rotation.x ?? 0) * 1.05 + has('s', 'arrowdown') * 0.55 - has('w', 'arrowup') * 0.6, -1, 1); hold.bank = MathUtils.damp(hold.bank, has('d') - has('a'), 6, dt)
          // Going round takes the view round with it, or they would be flying sideways
          if (node && hold.bank) node.rotation.y -= hold.bank * 0.95 * dt
          if (beaten && sail.flap(3)) playCanvasSound(0.8)
        }
        sail.step(dt, velocity.current, hold, lifts(feet.x, feet.y, feet.z), limbsMine.burning); falling.current = 0; cloudGoing.floats = false
        if (t > beatAt.current) { beatAt.current = t + 0.9 - Math.min(0.55, sail.speed * 0.02) + Math.random() * 0.3; if (sail.speed > 13) { playCanvasSound(Math.min(0.5, (sail.speed - 11) * 0.035)); buzz('both', 0.12 + sail.speed * 0.008, 60) } }
      }
      if (!isClouds) dust.fade(dt)
      const spread = limbsMine.spread; spread.k = MathUtils.damp(spread.k, sail.on ? 1 : 0, 6, dt); spread.pitch = MathUtils.damp(spread.pitch, sail.on ? holds.current.pitch : 0, 7, dt); spread.bank = sail.on ? sail.lean : spread.bank * Math.exp(-7 * dt); cloudGoing.speed = sail.on ? sail.speed : 0
      if (shaker.current && isClouds && !isPresenting) shaker.current.rotation.z = MathUtils.damp(shaker.current.rotation.z, sail.on ? -sail.lean * 0.3 : 0, 5, dt)
      // Coming down with nothing to come down on, or with half of what it takes
      if (isClouds && !sail.on && (cloudGoing.floats || limbsMine.sails(0) || limbsMine.sails(1)) && hover > 0.3) { velocity.current.y -= 9.81 * dt; feather(velocity.current, isPresenting ? null : strolling.current, dt); falling.current = Math.min(falling.current, 3.6) }
      else if (!running && !weightless && !soaring && !sail.on) velocity.current.y -= (isChallenge ? CHALLENGE_GRAVITY : 9.81) * dt * (thrown ? THROW.falls : little ? LITTLE.falls : 1)
      // ---- The big wind. From a way off it is only a wind; near enough to, and it has them, and nothing above this has any say in it at all.
      if (isClouds && !held && !weightless) {
        const wind = twister.blow(dt, feet, velocity.current, performance.now(), s.stride)
        if (wind === 'has') { if (sail.on) sail.stop(); pushed.flying = true; falling.current = 0; cloudGoing.floats = true; if (t > beatAt.current) { beatAt.current = t + 0.4; playCanvasSound(0.7); buzz('both', 0.6, 200) } }
        else if (wind === 'throws') { pushed.flying = true; cloudGoing.thrown = cloudGoing.floats = true; playFallSound(1); playCanvasSound(1); jolt(0.7); buzz('both', 1, 500) }
        else if (wind === 'house') { if (isPresenting) blink(); player.current.copy(s.stride).sub(bodyOffset.current).y -= legs.current; rig.current?.position.copy(player.current); handReady.current = [false, false]; pushed.flying = false; cloudGoing.floats = false; falling.current = 0; playLandSound(0.9); jolt(0.5); buzz('both', 0.8, 220) }
        else if (wind === 'pulls') pushed.flying = true
      }
      // On a keyboard: Space, held, with a wall in the way. Hand over hand until there is no more of it, and then over.
      const climber = scaling.current, eager = !isPresenting && !weightless && !winged && !isChallenge && !legged && keys.current.has(' ') && !held && !limp && arms > 0 && swimming.current < AFLOAT && !sliding.current
      climber.held = eager ? climber.held + dt : 0
      if (climber.held > 0.2) {
        const looking = desktopCamera.current?.rotation.y ?? 0, wall = wallInFront(contactSurface, feet, looking, EYE_HEIGHT * size, wide)
        if (wall >= 0) {
          const pins = isColossal && extras.pins === 2; if (pins) extras.climbing = true
          const speed = CLIMB.speed * (keys.current.has('s') ? -1 : 1) * Math.sqrt(size) * (arms / 2) * (pins ? PIN.quick : 1)
          velocity.current.y = speed; pushed.flying = false; climber.on = 0.3; falling.current = 0; if (wall === 0) { velocity.current.x = -Math.sin(looking) * 1.6; velocity.current.z = -Math.cos(looking) * 1.6 }
          if ((climber.reach -= Math.abs(speed) * dt) <= 0) { climber.reach = 0.5 * size; climber.hand = climber.hand ? 0 : 1; metalSteps.hand(climber.hand, 0.7); playGrabSound(false) }
        } else if (climber.on > 0) { velocity.current.x = -Math.sin(looking) * 2.2; velocity.current.z = -Math.cos(looking) * 2.2 }
      }
      climber.on = Math.max(0, climber.on - dt)
      if (!pushed.flying && !running && !sail.on) { velocity.current.x *= Math.pow(0.65, dt); velocity.current.z *= Math.pow(0.65, dt) }
      if (soaring) { glide(velocity.current, state.camera.getWorldDirection(s.gaze), dt, player.current.y + legs.current - floorHeight); pushed.flying = chute.current = false; falling.current = 0 }
      if (weightless) { drift(velocity.current, steering ? steer.multiplyScalar(FEEL.mod.flySpeed) : null, dt); pushed.flying = chute.current = false; falling.current = 0 }
      if (isMall && !held && !weightless) {
        const spot = player.current.clone().add(bodyOffset.current); spot.y += legs.current
        const level = waterAt(spot.x, spot.y + 0.2, spot.z), tall = isPresenting ? Math.max(0.5, bodyHeight.current / Math.min(size, STOOP) * size) : EYE_HEIGHT * size, was = swimming.current
        const look = state.camera.getWorldDirection(new Vector3()), side = new Vector3(-look.z, 0, look.x).normalize(), has = (...names: string[]) => Number(names.some(name => keys.current.has(name)))
        const stroke = legged && isPresenting && !limp ? stick.current.way.clone().setY(look.y * stick.current.way.length()).clampLength(0, 1) : isPresenting || limp || !arms ? null : new Vector3().addScaledVector(look, has('w', 'arrowup') - has('s')).addScaledVector(side, has('d') - has('a')).add(new Vector3(0, has(' ') * 1.1 - has('c', 'arrowdown') * 1.1, 0)).clampLength(0, 1)
        const under = swimming.current = swim(velocity.current, { feet: spot, tall, size, quick, level, look, stroke, hands: isPresenting && !limp && !legged ? [0, 1].filter(i => handReady.current[i] && !contactLastFrame.current[i]).map(i => ({ at: handWorld.current[i], going: strokes.current[i] })) : [] }, dt)
        // Out over the side: only with a head already out, and something to get out on is up to them
        if (jumping && under > 0.3 && under < 0.97) velocity.current.y = Math.max(velocity.current.y, (size > 1 ? MONSTER_JUMP * 0.8 : 4.9))
        if (!was && under > 0 && fallSpeedNow > 1.5 || was > 0.05 && !under && velocity.current.y > 2.5) splash(spot.x, level, spot.z, Math.min(1, Math.abs(fallSpeedNow) / 9 * Math.min(1.6, size)))
        const rode = under < 0.5 && !limp ? rideSlide(spot, velocity.current, dt) : -1
        chute.current = rode >= 0
        // Gone after by the scruff of the neck, or by both springs
        if (mallRun.haul.lengthSq() > 0.01) velocity.current.copy(mallRun.haul)
      } else swimming.current = 0
      if (held) {
        // Goes wherever the hand goes, feet off the floor
        const eyes = eyesOf(state.camera, heldEyes.current.eyes), gaze = state.camera.getWorldDirection(heldEyes.current.gaze), monster = vrMultiplayer.players.get((mallRun.sandbox ? mallRun.holder : mallRun.match.monster) ?? ''), fall = velocity.current.y
        const reeled = mallRun.victim.snatched(performance.now()) !== null, lifted = hangFrom(heldEyes.current.to, Math.atan2(-gaze.x, -gaze.z), heldEyes.current.monster.set(...(monster?.head.position ?? [0, 0, 0])), performance.now())
        velocity.current.copy(heldEyes.current.to).sub(eyes).multiplyScalar(reeled ? 14 : 9).clampLength(0, reeled ? 22 : 7)
        if (!lifted) velocity.current.setY(Math.min(0, fall))
        handReady.current = [false, false]
      } else if (limp && !(isColossal && colossal.aloft)) { const left = isColossal && colossal.tiny ? Math.exp(-3.2 * dt) : 0; velocity.current.x *= left; velocity.current.z *= left } // Along the floor, for as long as it takes. Out of a toaster they are limp and still on their way somewhere
      // ---- Legs. Nothing above this has any say in where they go.
      const onFloor = player.current.y + legs.current <= floorHeight + 0.1
      if (running && !chute.current) {
        const from = heldEyes.current.to.copy(player.current).add(bodyOffset.current); from.y += legs.current
        const did = limbs.step(dt, velocity.current, { feet: from, stick: stick.current, contact: contactSurface, grounded: onFloor || lately.current > 0, wide, tall: whole, ...(strides && { pace: 0.58 + limbsMine.stock * 0.42, walls: !isChallenge }) })
        if (did === 'leap') { playLeapSound(strides ? 0.4 : 0.9); buzz('both', 0.8, 160); lately.current = 0 } else if (did === 'let-go') playClampSound(0.4); else if (did === 'took-hold') { playPistonStepSound(0.9); buzz('both', 0.6, 90) }
      } else if (legged) { limbs.climbing = limbs.over = false; if (chute.current) velocity.current.y -= 9.81 * dt }
      if (isColossal) pushes(velocity.current, feet, dt, isPresenting ? null : strolling.current, isPresenting && !limp ? [0, 1].filter(i => handReady.current[i] && !contactLastFrame.current[i]).map(i => strokes.current[i]) : [])
      const previousPosition = motionStart
      const fallSpeed = -velocity.current.y, rushing = isColossal ? velocity.current.clone() : null
      let landingHeight = 0
      // A slide covers twice the ground. It is taken as two ordinary strides, each checked for walls, so speed never carries anyone through one.
      // Fourteen metres a second is a good deal more than the thickness of a wall every frame, so that is cut into as many short ones as it takes.
      const far = velocity.current.length() * dt, parts = running ? Math.max(1, Math.ceil(far / 0.2)) : !sliding.current && far > 0.28 ? Math.ceil(far / 0.2) : 0, boost = parts || (sliding.current ? Math.max(1, FEEL.move.slideBoost) : 1)
      for (let stride = 0; stride < boost; stride++) {
        const strideStart = stride ? s.stride.copy(player.current) : previousPosition, share = parts ? dt / parts : Math.min(1, boost - stride) * dt
        if (parts) {
          // Up a step without noticing, and down one without leaving the ground
          if (stride && player.current.y < landingHeight) player.current.y = landingHeight
          player.current.addScaledVector(velocity.current, share)
        } else if (stride) { player.current.x += velocity.current.x * share; player.current.z += velocity.current.z * share } else player.current.addScaledVector(velocity.current, dt)
        // Collide the body, not the rig centre, then move the rig by the same correction.
        const body = s.body.copy(player.current).add(bodyOffset.current)
        const previousBody = s.before.copy(strideStart).add(bodyOffset.current)
        const low = legs.current
        body.y += low; previousBody.y += low
        const settled = () => { player.current.copy(body).sub(bodyOffset.current); player.current.y -= low }
        if (ghost) landingHeight = weightless ? -Infinity : ground.floor(body) - low
        else if (isChallenge && challengeDifficulty) {
          const chall = collideChallenge(body, previousBody, velocity.current, challengeDifficulty, bodyHeight.current, wide)
          settled()
          landingHeight = chall.floorHeight - low
          if (chall.pressingWall) applyFriction(velocity.current, CHALLENGE_FRICTION.wall, dt, true)
          if (chall.inLava) {
            burn()
            break
          }
        } else if (isCargo) {
          landingHeight = collideCargo(body, previousBody, velocity.current, bodyHeight.current, wide) - low
          settled()
        } else if (isMall) {
          landingHeight = collideMall(body, previousBody, velocity.current, bodyHeight.current, wide) - low
          settled()
        } else if (isClouds) {
          landingHeight = collideClouds(body, previousBody, velocity.current, bodyHeight.current, wide) - low
          settled()
        } else if (isColossal) {
          landingHeight = collideColossal(body, previousBody, velocity.current, bodyHeight.current) - low
          settled()
        } else {
          landingHeight = collidePlayer(body, previousBody, velocity.current, bodyHeight.current, wide) - low
          // The practice dummy is solid too: walking into it shoves it aside.
          const gap = s.gap.set(ballPosition.current.x - body.x, 0, ballPosition.current.z - body.z), apart = gap.length()
          const reach = BODY_RADIUS + DUMMY_RADIUS
          if (apart < reach && Math.abs(ballPosition.current.y - body.y) < 0.9 && heldBy.current === null && !practiceRobot.current?.isHeld() && !practiceRobot.current?.defeated()) {
            if (apart > 1e-3) gap.divideScalar(apart); else gap.set(0, 0, -1)
            ballPosition.current.addScaledVector(gap, reach - apart)
          }
          settled()
        }
      }

      // Up as far as the sky and down as far as the cellar, and no further
      if (weightless) player.current.y = MathUtils.clamp(player.current.y, -12, 70)
      // Over the edge in the dock yard. There is nothing down there to hit, and by the time there would be they are somewhere else.
      if (isCargo && player.current.y + legs.current < -0.6 && overShaft(feet.x, feet.z)) {
        if (!plunging.current) { plunging.current = true; playFallSound(1); buzz('both', 0.5, 600) }
        if (player.current.y < SHAFT.gone && !busy) { cloudGoing.falling = true; teleportToMap('clouds'); playMusic('clouds') }
      } else plunging.current = false
      // Past here it is not up to them any more (components/DragonMeal.tsx)
      if (isClouds && player.current.y < FALLS - 26) { cloudGoing.falling = true; blink(); sail.stop() }
      if (!Number.isFinite(player.current.lengthSq()) || player.current.y < (isClouds ? FALLS - 26 : isCargo ? -90 : -15) || player.current.y > (isClouds ? CEILING + 2 : 75)) {
        pushed.flying = false
        spawn()
      }
      if (rushing) impact(rushing, velocity.current, player.current.y <= landingHeight + 0.001 && rushing.y <= 0, performance.now())
      if (running && lately.current > 0 && !limbs.climbing && !limbs.over && velocity.current.y <= 0 && player.current.y > landingHeight && player.current.y < landingHeight + 0.38) player.current.y = landingHeight
      lately.current = legged && player.current.y <= landingHeight + 0.01 && velocity.current.y <= 0 ? 0.08 : Math.max(0, lately.current - dt)
      if (legged) mallRun.feet.copy(player.current).add(bodyOffset.current).y += legs.current
      if (player.current.y <= landingHeight) {
        player.current.y = landingHeight
        if (velocity.current.y <= 0) { pushed.flying = false; cloudGoing.floats = false; if (sail.on) { if (sail.speed > 6) { playCanvasSound(0.9); buzz('both', 0.6, 130) } sail.stop() } }
        if (velocity.current.y < 0) velocity.current.y = 0
        // Somebody's suspension. It gives back most of what it was given, and it tells everybody.
        if (isMall && fallSpeed > 1.4 && inStreet(player.current.z)) {
          const car = carAt(player.current.x + bodyOffset.current.x, player.current.y + legs.current, player.current.z + bodyOffset.current.z, 0.25)
          if (car >= 0) { velocity.current.y = bounceOff(fallSpeed); pushed.flying = true; if (fallSpeed > ALARM.land) setOff(car, true, fallSpeed / 9) }
        }
        // Extra ground friction stops lingering slides without dampening jumps in midair.
        if (steering) { /* Up and away */ } else if (isChallenge) {
          const walking = !isPresenting && ['w', 'a', 's', 'd', 'arrowup'].some(key => keys.current.has(key))
          applyFriction(velocity.current, gripOf(sliding.current ? 'sliding' : walking ? 'walking' : 'ground', shaft.get().on), dt)
        } else if (!chute.current && !running) {
          gripFloor(velocity.current, isPresenting ? null : strolling.current, sliding.current, dt)
        }
      }
      if (rig.current) {
        rig.current.position.copy(player.current)
      }
      // ---- What the body feels of all that
      const grounded = !held && !chute.current && swimming.current < AFLOAT && player.current.y < landingHeight + 0.05 || isPresenting && contactLastFrame.current.some(Boolean), m = motion.current
      const travelled = legged && (limbs.climbing || limbs.over) ? player.current.distanceTo(previousPosition) : Math.hypot(player.current.x - previousPosition.x, player.current.z - previousPosition.z), speed = travelled / Math.max(dt, 0.001)
      const x = player.current.x + bodyOffset.current.x, z = player.current.z + bodyOffset.current.z
      if (!grounded) falling.current = weightless ? 0 : Math.max(0, fallSpeed)
      else if (falling.current > 1.6) {
        const weight = MathUtils.clamp(falling.current / 7, 0.2, 1)
        land(falling.current); if (isClouds) playPuffSound(0.4 + weight * 0.6); else playLandSound(weight * FEEL.sound.footsteps); buzz('both', FEEL.haptics.footstep * (1 + weight * 3), 50 + weight * 50)
        falling.current = 0; stepDistance.current = 0
      } else falling.current = 0
      if ((grounded || legged && (limbs.climbing || limbs.over)) && !sliding.current) {
        // Strides lengthen with speed, so running sounds like running and not like a faster walk
        const stride = legged ? FEEL.subject.stride * (limbs.low ? 0.34 : 0.55 + 0.45 * Math.min(1, speed / FEEL.subject.runSpeed)) : FEEL.move.stride + FEEL.move.strideGrowth * Math.min(speed, 7)
        stepDistance.current += travelled
        if (stepDistance.current > stride) {
          const strength = MathUtils.clamp(speed / 5, 0.35, 1.1)
          if (legged) (limbs.low || strides ? playTalonSound : playPistonStepSound)(strength * 0.75 * FEEL.sound.footsteps); else metalSteps.foot(underfoot(map, x, z, feet.y), strength); if (isClouds && !cloudGoing.swept && twister.inside < 0) dust.add()
          buzz(m.foot % 2 ? 'right' : 'left', FEEL.haptics.footstep * strength, 28)
          stepDistance.current = 0; m.foot = (m.foot + 1) % 2
        }
        m.step = Math.min(1, stepDistance.current / stride)
      } else { stepDistance.current = 0; m.step = 0 }
      if (sliding.current) {
        const strength = MathUtils.clamp(speed / 8, 0.2, 1)
        if ((scraped.current -= dt) <= 0) { scraped.current = 0.11 + Math.random() * 0.08; playScrapeSound(strength * FEEL.sound.footsteps); buzz('both', FEEL.haptics.slide * strength, 110) }
      } else scraped.current = 0
      const facing = desktopCamera.current?.rotation.y ?? 0
      m.speed = Math.min(12, speed); m.grounded = grounded; m.sliding = sliding.current
      m.strafe = velocity.current.x * Math.cos(facing) - velocity.current.z * Math.sin(facing)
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

    if (active) {
      if (desktopHit.current) {
        // Desktop actions share the same interaction handle as tracked VR hands.
        if (isShip && !isPresenting && player.current.distanceTo(ballPosition.current) < 2.2) hitRobot(new Vector3(0.4, 1.7, -1.3).applyAxisAngle(UP, desktopCamera.current?.rotation.y ?? 0))
        desktopHit.current = false
      }
      if (desktopReset.current) { resetRobot(); desktopReset.current = false }
      if (desktopPart.current >= 0) {
        if (isShip && !isPresenting && player.current.distanceTo(ballPosition.current) < 2.2) practiceRobot.current?.detach(desktopPart.current)
        desktopPart.current = -1
      }
      if (isPresenting) handWorld.current.forEach((hand, index) => {
        if (!isShip || personalBelt.held === index || cameraHand.current === index) { limbBusy.current[index] = false; practiceRobot.current?.hand(index, hand, false, handVelocity.current[index]); return }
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
          if (isShip && personalBelt.held !== i && cameraHand.current !== i && heldBy.current !== i && bodySupport.current?.index !== i && !limbBusy.current[i] && handReady.current[i] && closed.current[i] && practiceRobot.current?.touching(handWorld.current[i])) {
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
        const ballBefore = s.before.copy(ballPosition.current)
        ballPosition.current.addScaledVector(ballVelocity.current, dt)
        const floor = 0.22 + (!isShip ? 0 : collidePlayer(ballPosition.current, ballBefore, ballVelocity.current, 0.8))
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
      <VisorOverlay />
      <Visor motion={motion} />
      <LevelSound level={isCargo ? 'cargo' : isSandbox ? 'sandbox' : isMall ? 'mall' : isColossal ? 'colossal' : isLastCall ? 'lastcall' : isClouds ? 'clouds' : isChallenge ? 'challenge' : 'ship'} active={active && !busy} muted={muted} />
      <group><ambientLight name={isCargo ? 'cargo-ambient' : 'ambient'} intensity={isLastCall || isMall || isClouds ? 0 : isColossal ? 0.5 : isCargo ? 0.72 : isChallenge ? dark ? 0 : 0.62 : 1.3} color={isMall ? '#8c96b8' : isColossal ? '#f4ece0' : isCargo ? '#a5ad98' : isChallenge ? '#d8b89a' : '#d9cba8'} />
      <hemisphereLight name={isCargo ? 'cargo-sky' : 'sky'} intensity={isMall || isLastCall || isClouds ? 0 : isColossal ? 1.15 : isCargo ? 0.5 : isChallenge ? dark ? 0 : 0.7 : 1.3} color={isMall ? '#7f8fc0' : isColossal ? '#e6eef5' : isCargo ? '#99a890' : isChallenge ? '#6f6a5c' : '#f3e2b8'} groundColor={isMall ? '#1a1218' : isColossal ? '#b79a72' : isCargo ? '#12130e' : isChallenge ? '#e0601f' : '#5a4f3c'} />
      {/* The cargo ship and the mall bring their own lamps; they have no sun and cast no shadows, which keeps headsets smooth */}
      {!looks && <><directionalLight position={[4, 9, 3]} intensity={dark ? 0 : isChallenge ? 1.7 : 1.35} color="#ffe2b0" castShadow shadow-mapSize-width={512} shadow-mapSize-height={512} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={20} shadow-camera-bottom={-20} />
      <pointLight position={[0, 2.5, -5]} intensity={dark ? 0 : 26} distance={15} color="#ffbe6e" />
      <pointLight position={[-5, 3, -13]} intensity={dark ? 0 : 20} distance={11} color="#cfd6b0" /></>}
      </group>
      <group ref={rig} position={[0, 0, 7]}>
        <group ref={neck}><group ref={shaker}><PerspectiveCamera ref={desktopCamera} makeDefault position={[0, EYE_HEIGHT, 0]} fov={75} near={0.05} far={160} /></group></group>
        <group ref={belt} />
        <ModWristMenu controllers={controllers} fingerVisuals={fingerVisuals} hatOn={equipped === 'modhat'} onHat={() => { if (!inventoryBusy) onInventoryAction('modhat') }} crownOn={equipped === 'ownercrown'} onCrown={() => { if (!inventoryBusy) onInventoryAction('ownercrown') }} />
        {controllers.map((controller, index) => <primitive key={index} object={controller} />)}
        {[0, 1].map(index => (
          <group key={index}>
            <group ref={element => { handVisuals.current[index] = element; return firstPersonOnly.ref(element) }} name="own-arms" visible={false}>
              {shape ? <><MonsterPalm beast={shape} controller={controllers[index]} index={index} /><group position={[0, 0, -0.09]} ref={element => { fingerVisuals.current[index] = [null, element, null] }} /></> : <>
              <group name="palm"><OwnHand controller={controllers[index]} glove={gear.includes('moltenglove')} indoors={!isMall}>
              <Boned outfit={outfit} controller={controllers[index]} bone={fresh => <Bone of="palm" fresh={fresh} />}>
              <mesh castShadow scale={[1.08, 0.5, 0.9]}><sphereGeometry args={[0.07, 20, 16]} /><Skin outfit={outfit} part="hand" color={armColor} glow={neonGlow * GLOW_STRENGTH} roughness={0.6} /></mesh>
              {/* +Y is the hand back; fingers stay -Z and curl toward the -Y palm. */}
              <mesh position={[0, 0.034, -0.005]} scale={[1, 0.18, 0.8]}><sphereGeometry args={[0.057, 16, 12]} /><Skin outfit={outfit} part="hand" color={armColor} glow={neonGlow * GLOW_STRENGTH} metalness={0.7} roughness={0.3} /></mesh>
              {[-0.035, 0.035].map(x => <mesh key={`knuckle-${x}`} position={[x, 0.03, -0.045]}><sphereGeometry args={[0.019, 12, 8]} /><meshStandardMaterial color="#566764" metalness={0.8} roughness={0.35} /></mesh>)}
              </Boned>
              {[-0.035, 0.035].map((x, finger) => (
                <group key={finger} position={[x, 0, -0.04]} ref={element => { fingerVisuals.current[index][finger] = element }}>
                  <Boned outfit={outfit} controller={controllers[index]} bone={fresh => BONE_FINGERS.slice(finger * 2, finger * 2 + 2).map(({ at, size }) => <group key={at[0]} position={[at[0] - x, 0.001, at[2] + 0.04]} scale={size}><Bone of="digit" fresh={fresh} /></group>)}><mesh position={[0, 0, -0.04]} rotation={[Math.PI / 2, 0, 0]} castShadow>
                    <capsuleGeometry args={[0.027, 0.08, 4, 10]} /><Skin outfit={outfit} part="hand" color={armColor} glow={neonGlow * GLOW_STRENGTH} roughness={0.6} />
                  </mesh></Boned>
                </group>
              ))}
              <group position={[0.06, 0, 0]} ref={element => { fingerVisuals.current[index][2] = element }}>
                <Boned outfit={outfit} controller={controllers[index]} bone={fresh => <group position={[BONE_THUMB[0] - 0.06, BONE_THUMB[1], BONE_THUMB[2]]} rotation={[0, -0.95, 0]} scale={0.86}><Bone of="digit" fresh={fresh} /></group>}><mesh position={[0.02, -0.006, -0.024]} rotation={[0, 0.82, -Math.PI / 2]} castShadow>
                  <capsuleGeometry args={[0.025, 0.05, 4, 10]} /><Skin outfit={outfit} part="hand" color={armColor} glow={neonGlow * GLOW_STRENGTH} roughness={0.6} />
                </mesh></Boned>
              </group>
              </OwnHand></group>
              </>}
              {/* A monster in a hunt has no use for one. In the sandbox it is how anybody gets out of there. */}
              {hasWatch && !shape && <ShrinkWatch controller={controllers[index]} controllers={controllers} fingerVisuals={fingerVisuals} />}
              {(!shape || !isMall || isSandbox || mall.phase === 'waiting') && <WristWatch rank={rank} beast={beast} onBeast={onBeast} onLevel={onLevel} cutOff={noInternet} neonUnlocked={neonUnlocked} neonGlow={neonGlow} onNeonGlow={onNeonGlowChange} controller={controllers[index]} controllers={controllers} fingerVisuals={fingerVisuals} open={watchOpen} tab={watchTab} hue={hue} darkness={darkness} onDarkness={onDarknessChange} color={playerColor} speaking={speaking} equipped={ownHat} coins={coins} outfit={ownClothes} owned={owned} plushieEquipped={ownPlushie} gear={ownGear} inventoryBusy={inventoryBusy} failedAction={failedAction} onInventoryAction={onInventoryAction} micEnabled={micEnabled} onMicToggle={onMicToggle} onToggle={onWatchToggle} onTab={onWatchTab} onHue={onHueChange} onTravel={onTravel} onChooseChallenge={onChooseChallenge} />}
            </group>
            <mesh ref={element => { armVisuals.current[index] = element; return firstPersonOnly.ref(element) }} name="own-arms" visible={false} castShadow>
              {shape ? <MonsterSleeve beast={shape} part="upper" controller={controllers[index]} index={index} /> : <Boned outfit={outfit} controller={controllers[index]} bone={fresh => <Bone of="upper-metre" fresh={fresh} />}><mesh castShadow><cylinderGeometry args={[0.085, 0.095, 1, 16]} /><Skin outfit={outfit} color={armColor} glow={neonGlow * GLOW_STRENGTH} roughness={0.42} /></mesh>
              <LimbWear outfit={outfit} part="upper" top={0.085} bottom={0.095} />{dusty > 0 && <CloudFluff step={dusty} top={0.085} bottom={0.095} seed={index + 1} stretch={0.3} />}{(scratches > 2 || outfit === 'survivor') && <LimbScratches top={0.085} bottom={0.095} height={0.8} wrap={Math.PI * 2} turns={2} />}</Boned>}
            </mesh>
            <mesh ref={node => { forearms.current[index] = node; return firstPersonOnly.ref(node) }} name="own-arms" visible={false}>{shape ? <MonsterSleeve beast={shape} part="fore" controller={controllers[index]} index={index} /> : <Boned outfit={outfit} controller={controllers[index]} bone={fresh => <Bone of="fore-metre" fresh={fresh} />}><mesh><cylinderGeometry args={[0.065, 0.085, 1, 12]} /><Skin outfit={outfit} color={armColor} glow={neonGlow * GLOW_STRENGTH} roughness={0.42} /></mesh><LimbWear outfit={outfit} part="fore" top={0.065} bottom={0.085} />{dusty > 0 && <CloudFluff step={dusty} top={0.065} bottom={0.085} seed={index + 4} stretch={0.3} />}{(scratches > index || outfit === 'survivor') && <LimbScratches top={0.065} bottom={0.085} height={0.8} wrap={Math.PI * 2} turns={2} />}</Boned>}</mesh>
            <mesh ref={node => { elbowVisuals.current[index] = node; return firstPersonOnly.ref(node) }} name="own-arms" visible={false}>{shape ? <MonsterSleeve beast={shape} part="elbow" controller={controllers[index]} index={index} /> : <Boned outfit={outfit} controller={controllers[index]} bone={() => null}><mesh><sphereGeometry args={[0.09, 12, 10]} /><meshStandardMaterial color="#53605e" metalness={0.7} /></mesh></Boned>}</mesh>
          </group>
        ))}
        {!scared && !monster && !mall.dying && !(isLastCall && dining === 'ghost') && !headAway && <FirstPersonArms torn={isMall ? mall.torn : isColossal ? brickTorn : lone ? 1 : 0} pulled={(isMall ? mall.pulled : 0) | hiddenArms} active={active} color={armColor} dusty={dusty} neonGlow={neonGlow} seat={armSeat} scratches={scratches} ruin={ruin} bubbles={gear.includes('bubblegun')} nozzle={nozzle} outfit={outfit} gear={gear} indoors={!isMall} />}
        <OwnWounds controllers={controllers} uppers={armVisuals} forearms={forearms} hands={handVisuals} color={playerColor} />
        {/* Always mounted: adding a light later would stall the game while every surface recompiles. */}
        <pointLight position={[0, 0.6, -0.5]} color={playerColor} intensity={dark ? 0 : neonGlow * 9} distance={5} decay={1.7} />
      </group>
      {!active && <AvatarShowcase color={playerColor} speaking={speaking} equipped={equipped} outfit={outfit} plushie={plushieEquipped} neonGlow={neonGlow} gear={gear} paint={paint} />}
      {isChallenge && challengeDifficulty && (
        // Without this boundary, loading the course textures suspends the whole page and cancels the trip.
        <Suspense fallback={<Arriving words="OPENING THE SHAFT" below="mind the first step" />}>
          <ParkourChallenges
            key={challengeDifficulty}
            difficulty={challengeDifficulty}
            playerPosition={player}
            onLavaBurn={() => burn()}
            onCaught={() => burn('Mr. Peanut')}
            controllers={controllers}
            fingerVisuals={fingerVisuals}
            onComplete={onChallengeBeaten}
            onExitToShip={() => teleportToMap('ship')}
          />
          <BloodOn map={map} />
        </Suspense>
      )}
      {isCargo && (
        <Suspense fallback={<Arriving words="LETTING YOU IN" below="stay near the lockers" />}>
          <CargoShip />
          <TrophyWall />
          <Blood />
          <CargoPlay active={active} player={player} playSpace={rig} screenCamera={desktopCamera} controllers={controllers} fingerVisuals={fingerVisuals} firing={firing} onCaught={beginScare} onReleased={endScare} onKill={onKill} onRotten={onRotten} />
        </Suspense>
      )}
      {isMall && (
        <Suspense fallback={<Arriving words="UNLOCKING THE SHUTTERS" below="mind the peanut" />}>
          <MallPlay key={map} sandbox={isSandbox} racking={() => { const now = racked.current; racked.current = false; return now }} muted={muted} beast={beast} active={active} controllers={controllers} fingerVisuals={fingerVisuals} pressing={() => { const now = !limbsMine.armed && (mouseDown.current || keys.current.has('g') || tapped.current); tapped.current = false; return now }} tearing={() => keys.current.has('g')} playerColor={playerColor} till={{ coins: coins ?? 0, owned, gear, failedAction, onAction: onInventoryAction }} onEarn={onEarn} onSurvive={onSurvive} />
          <Blood />
        </Suspense>
      )}
      {isColossal && (
        <Suspense fallback={<Arriving words="TIPPING OUT THE BRICKS" below="mind your feet" />}>
          <BloodOn map="colossal" />
          <ColossalPlay active={active && !busy} rig={rig} player={player} camera={desktopCamera} controllers={controllers} fingerVisuals={fingerVisuals} keys={keys} color={playerColor} grabbing={spare} racking={() => { const now = racked.current; racked.current = false; return now }} pressing={() => !limbsMine.crawl && (mouseDown.current || keys.current.has('g'))} busyHand={index => climb.has(index) || cameraHand.current === index || apart(index)} />
        </Suspense>
      )}
      {isLastCall && (
        <Suspense fallback={<Arriving words="LAYING THE TABLE" below="sit up straight" />}>
          <BloodOn map="lastcall" />
          <LastCallPlay active={active && !busy} camera={desktopCamera} controllers={controllers} keys={keys} grabbing={spare} racking={() => { const now = racked.current; racked.current = false; return now }} clicking={() => { const now = tapped.current && !limbsMine.crawl; tapped.current = false; return now }} busyHand={apart} />
        </Suspense>
      )}
      {isClouds && (
        <Suspense fallback={<Arriving words="FALLING" below="this may take a moment" />}>
          <CloudsMap />
          <BloodOn map="clouds" />
          <CloudsPlay active={active && !busy} player={player} offset={bodyOffset} controllers={controllers} camera={desktopCamera} coins={coins ?? 0} rig={rig} guest={{ color: playerColor, equipped, outfit, gear, paint }} onCaught={beginScare} onReleased={endScare} onEarn={onEarn} onHold={() => teleportToMap('cargo')} clicking={() => { const now = tapped.current && !limbsMine.crawl; tapped.current = false; return now }} />
        </Suspense>
      )}
      {shape && <MonsterViewArms beast={shape} camera={desktopCamera} />}{shape === 'dredge' && <OwnChain />}{shape === 'coil' && <OwnSprings />}{shape === 'enforcer' && <OwnHooks />}{shape === 'gantry' && <OwnWires beast="gantry" />}{runs(shape) && <OwnLegs />}{isMall && <SelfDestructWatch controllers={controllers} />}
      {isShip && (
        <>
          <ShipSpaceSky />
          <GoldenAuras feet={player} />
          <ShipInterior />
          <ShipVents />
          <Statue {...DECK_STATUE} />
          <PassingPlanets />
          <ExteriorStars />
          <FloatingAstronaut />
          <Suspense fallback={null}>
            <Kitty player={player} controllers={controllers} active={active} />
          </Suspense>
          <BloodOn map="ship" />
          <Suspense fallback={null}>
            <Goose
              active={active}
              rig={rig}
              camera={desktopCamera}
              controllers={controllers}
              robot={practiceRobot}
              dummy={ballPosition}
              playerColor={playerColor}
              equipped={equipped}
              outfit={outfit}
              onMeal={() => { lastRobotTouch.current = performance.now() - 14000 }}
              onCaught={beginScare}
              onReleased={endScare}
            />
          </Suspense>
          <VRLobbyBoard controllers={controllers} fingerVisuals={fingerVisuals} />
          <ModCodeStand controllers={controllers} fingerVisuals={fingerVisuals} />
        </>
      )}
      <RemoteVRPlayers
        players={vrMultiplayer.players}
        localId={vrMultiplayer.localId}
        currentMap={map}
        blocked={vrMultiplayer.blocked}
        muted={vrMultiplayer.muted}
      />
      {/* He has asked for the lights to be left alone */}
      {!isLastCall && <ViewerFlashlight />}{hasWatch && <ShrinkWatchWorks active={active && !busy} />}
      <OwnFidgets gear={gear} active={active} hidden={isLastCall || little || scared || monster || isMall && mall.dying} controllers={controllers} elbows={elbowVisuals} />
      <OwnTipple gear={gear} active={active} hidden={isLastCall || little || scared || monster || isMall && mall.dying} controllers={controllers} />
      <OwnTrick gear={gear} hat={equipped} active={active} hidden={isLastCall || little || scared || monster || isMall && mall.dying} controllers={controllers} ground={ground} />
      <OwnPet gear={gear} active={active} hidden={isLastCall || little || scared || monster || isMall && mall.dying} />
      <TicketConfetti ground={ground} />
      {outfit === 'waitersuit' && !shape && <OwnNapkin controllers={controllers} elbows={elbowVisuals} />}
      <OwnPocketJackpot gear={gear} active={active} hidden={isLastCall || little || scared || monster || isMall && mall.dying} controllers={controllers} elbows={elbowVisuals} ground={ground} indoors={!isMall} />
      {outfit === 'dragonoutfit' && active && !scared && !monster && !mall.dying && <OwnBreath speaking={micEnabled ? speaking : 0} />}
      <OwnBuddy gear={gear} color={playerColor} active={active} hidden={isLastCall || little || scared || monster || isMall && mall.dying} controllers={controllers} ground={ground} speaking={speaking} busy={index => cameraHand.current === index || limbBusy.current[index] || personalBelt.held === index || heldBy.current === index} />
      <PlayerGear gear={gear} active={active} hidden={isLastCall || little || scared || monster || isMall && mall.dying} controllers={controllers} elbows={elbowVisuals} screenNozzle={nozzle} />
      <Bubbles />
      <Bursts ground={ground} />
      <InTheEyes glass={!isColossal} />
      <PoisonFx ground={ground} map={map} />
      {(isMall || isSandbox) && <Slugs />}
      <Streaks />
      {(isShip || isMall) && <GunPlay key={map} map={map} only={isMall && !isSandbox} active={active && !scared && !shape} ground={ground} controllers={controllers} firing={firing} robot={practiceRobot} />}
      {(isCargo || isSandbox) && active && <Carts key={`carts-${map}`} map={map} active={active} ground={ground} rig={rig} player={player} camera={desktopCamera} controllers={controllers} keys={keys} busyHand={index => handFull(index) || holding(((controllers[index].userData.inputSource as XRInputSource | undefined)?.handedness === 'left' ? 0 : 1) as 0 | 1) !== null} />}
      {isSandbox && <BeastCalls active={active && !busy} />}
      {isSandbox && <SandBricks key={`bricks-${map}`} active={active && !busy && !scared} space={rig} player={player} screen={desktopCamera} controllers={controllers} fingerVisuals={fingerVisuals} keys={keys} pressing={() => mouseDown.current || keys.current.has('g')} busyHand={index => handFull(index) || holding(((controllers[index].userData.inputSource as XRInputSource | undefined)?.handedness === 'left' ? 0 : 1) as 0 | 1) !== null} />}
      <LimbPlay active={active && !busy && !scared} map={map} ground={ground} controllers={controllers} keys={keys} rig={rig} screen={desktopCamera} neck={neck} looks={turns} uppers={armVisuals} forearms={forearms} elbows={elbowVisuals} hands={handVisuals} robot={practiceRobot} firing={firing} color={playerColor} blocked={engaged} grabbing={() => { const now = grabbed.current; grabbed.current = false; return now }} />
      <LimbFights active={active && !busy && (!scared || isCargo)} map={map} ground={ground} controllers={controllers} keys={keys} respawn={() => { if (isChallenge) shaft.fail(); spawn(); rig.current?.position.copy(player.current) }} blocked={engaged} />
      <LooseThings active={active && !busy && !scared} limbsOnly={isColossal || isLastCall} map={map} ground={ground} controllers={controllers} blocked={engaged} grabbing={() => { const now = grabbed.current; grabbed.current = false; return now }} />
      <DnaStands map={map} active={active && !busy && !scared} ground={ground} player={player} offset={bodyOffset} controllers={controllers} fingerVisuals={fingerVisuals} coins={coins ?? 0} who={wallet} onPost={onPost} />
      <FaceEasel controllers={controllers} color={playerColor} speaking={speaking} />
      <PersonalKnife controllers={controllers} fingers={fingerVisuals} player={player} robot={practiceRobot} active={active && !scared && !monster && !isColossal && !isLastCall} />
      <ShoulderPlushie equipped={plushieEquipped && !scared && !monster && !mall.dying && !(mall.torn & 2)} speaking={speaking} hat={equipped} controllers={controllers} seat={plushieSeat} />
      <VRCamera controllers={controllers} fingerVisuals={fingerVisuals} active={active} hidden={scared} map={map} hand={cameraHand} />
      {dark && <CurseTorch />}
      {active && !isColossal && !isLastCall && !isClouds && !dark && <Motes key={`air-${isMall ? 'btm' : isChallenge ? 'challenge' : map}`} map={isCargo ? 'cargo' : isMall ? 'btm' : isChallenge ? 'challenge' : 'ship'} />}
      <FaintHands />
      <SlideSparks position={player} velocity={velocity} sliding={sliding} hands={handWorld} />
      {isShip && <Suspense fallback={null}>
        <JerrysBus controllers={controllers} fingerVisuals={fingerVisuals} player={player} coins={coins} owned={owned} equipped={ownHat} outfit={ownClothes} plushieEquipped={ownPlushie} gear={ownGear} failedAction={failedAction} onAction={onInventoryAction} upstairs={{ active: active && !busy && !scared, rank, beast, onBeast, onLevel, owned, color: playerColor, speaking, paint, worn: real }} />
      </Suspense>}
      <group ref={ball} visible={isShip} name="arena-ball" position={[0.45, 0.22, 5.8]}>
        <PracticeRobot ref={practiceRobot} color={playerColor} active={active && isShip} onDefeat={() => { damageRef.current = Math.max(1, damageRef.current); lastRobotTouch.current = performance.now(); onDefeat() }} onHit={point => hitRobot(new Vector3(0.4, 1.7, -1.3), point)} onRip={() => { damageRef.current = Math.max(1, damageRef.current); lastRobotTouch.current = performance.now() }} />
      </group>
    </>
  )
}

/** Skin, or the bones of it: all of a skeleton is bone, and so is the right arm of anybody who lived through BTM */
function Boned({ outfit, controller, bone, children }: { outfit: Outfit; controller: Group; bone: (fresh: boolean) => ReactNode; children: ReactNode }) {
  return outfit === 'skeleton' ? <>{bone(false)}</> : outfit === 'survivor' ? <ByHand controller={controller} right={bone(true)} other={children} /> : <>{children}</>
}
/** A hand, unless it is the right one and there is a Molten glove over it. Fingers under a glove still move: the watch is pressed with one. */
const OwnHand = ({ controller, glove, indoors, children }: { controller: Group; glove: boolean; indoors: boolean; children: ReactNode }) => <ByHand controller={controller} right={glove ? <group scale={[-1, 1, 1]}><IronGlove on={() => toys.glowing} indoors={indoors} /></group> : null} other={children} same={!glove} />

/** Shop cells on the watch: two columns, clear of the tab bar above. */
const MONSTER = { id: 'monster', type: 'Monster', name: 'Monster', price: 0 } as const
const FACE_PAINT = { id: 'face-paint', type: 'Paint', name: 'Face paint', price: 0 } as const
const HORNS = { id: 'horns', type: 'Cosmetic', name: 'Demon horns', price: 0 } as const
const MOD_HAT = { id: 'modhat', type: 'Cosmetic', name: 'Moderator Hat', price: 0 } as const
const OWNER_CROWN = { id: 'ownercrown', type: 'Cosmetic', name: 'Owner\'s Crown', price: 0 } as const
const SURVIVOR = { id: 'survivor', type: 'Cosmetic', name: 'BTM survivor', price: 0 } as const
const ROT = { id: 'rot', type: 'Cosmetic', name: 'Rot', price: 0 } as const
/** Nobody sells these. They have to be earned, and this is where. */
const WON_AT: Partial<Record<string, string>> = { horns: 'TOP OF IMPOSSIBLE', survivor: 'LIVE THROUGH BTM', rot: '5 MIN ALIVE ON CARGO' }
type WatchEntry = ShopEntry | typeof MONSTER | typeof HORNS | typeof SURVIVOR | typeof ROT | typeof MOD_HAT | typeof OWNER_CROWN | typeof FACE_PAINT
/** How far apart the places to go are on the watch, top to bottom, when there are that many of them */
const mapRow = (many: number) => 0.36 / Math.max(7, many)
const WATCH_TABS = ['color', 'cosmetics', 'shop', 'coins', 'inventory', 'maps'] as const, OWNERS_TABS = [...WATCH_TABS, 'owner'] as const
/** The middle of each switch on the owner's page. High up, since the bottom of the page is behind the watch. */
const ownerRow = (i: number) => 0.354 - i * 0.066
/** Cells that fit on the watch at once; the rest is a page turn away */
const WATCH_PAGE = 8
const watchShopCell = (index: number) => ({ x: index % 2 ? 0.15 : -0.15, y: 0.36 - Math.floor(index / 2) * 0.062 })

const WatchPortrait = ({ beast }: { beast: Beast }) => { const picture = useTexture(portraitOf(beast)); return <mesh position={[-0.106, 0, 0.004]} raycast={() => {}}><planeGeometry args={[0.042, 0.0525]} /><meshBasicMaterial map={picture} toneMapped={false} /></mesh> }
/** The cards on the watch, one to a Monster and one over, for picking from. `x` and `y` are the middle of each. */
const BEAST_CARD = { across: 5, x: (i: number) => (i % 5 - 2) * 0.1145, y: (i: number) => 0.322 - Math.floor(i / 5) * 0.12, wide: 0.1095, tall: 0.114 }
function BeastCards({ rank, beast }: { rank: Rank; beast: Beast }) {
  const pictures = useTexture(BEAST_IDS.map(portraitOf))
  return <group>
    {BEAST_IDS.map((id, i) => { const on = id === beast, open = beastOpen(id, rank.level); return <group key={id} position={[BEAST_CARD.x(i), BEAST_CARD.y(i), 0.012]}>
      <mesh><planeGeometry args={[BEAST_CARD.wide, BEAST_CARD.tall]} /><meshBasicMaterial color={on ? THEME.screen : THEME.screenDim} /></mesh>
      <mesh position={[-0.0225, 0.011, 0.002]} raycast={() => {}}><planeGeometry args={[0.06, 0.075]} /><meshBasicMaterial map={pictures[i]} color={open ? '#ffffff' : '#3d4442'} toneMapped={false} /></mesh>
      <Text raycast={() => {}} position={[0.031, 0.011, 0.004]} fontSize={0.0128} color={on ? THEME.ink : open ? THEME.screen : THEME.warn} anchorX="center" anchorY="middle">{on ? 'ON' : open ? 'EQUIP' : `LV ${BEASTS[id].level}`}</Text>
      <Text raycast={() => {}} position={[0, -0.043, 0.004]} fontSize={0.0128} color={on ? THEME.ink : THEME.text} anchorX="center" anchorY="middle">{BEASTS[id].name.toUpperCase()}</Text>
    </group> })}
    <Text position={[-0.275, 0.124, 0.014]} fontSize={0.0175} color={THEME.screen} anchorX="left" anchorY="middle">{`LEVEL ${rank.level}`}</Text>
    <Text position={[0.275, 0.124, 0.014]} fontSize={0.014} color={THEME.text} anchorX="right" anchorY="middle">{rank.price ? `${dnaText(rank.coins)} DNA` : 'AS FAR AS IT GOES'}</Text>
    <mesh position={[0, 0.102, 0.012]}><planeGeometry args={[0.55, 0.011]} /><meshBasicMaterial color={THEME.screenDim} /></mesh>
    <mesh position={[-0.275 + 0.275 * Math.max(0.004, rank.share), 0.102, 0.014]}><planeGeometry args={[0.55 * Math.max(0.004, rank.share), 0.011]} /><meshBasicMaterial color={THEME.screen} /></mesh>
    <group position={[-0.187, 0.056, 0.012]}><mesh><planeGeometry args={[0.176, 0.05]} /><meshBasicMaterial color={THEME.screenDim} /></mesh><Text raycast={() => {}} position={[0, 0, 0.004]} fontSize={0.019} color={THEME.text} anchorX="center" anchorY="middle">BACK</Text></group>
    <LevelKeys rank={rank} at={LEVEL_KEYS.beasts} />
  </group>
}
/** Where the two keys that buy levels are, on either of the pages that have them */
const LEVEL_KEYS = { beasts: { y: 0.056, tall: 0.05, x: [-0.004, 0.187], wide: 0.176 }, coins: { y: 0.087, tall: 0.072, x: [-0.12, 0.12], wide: 0.23 } } as const
type KeyRow = typeof LEVEL_KEYS[keyof typeof LEVEL_KEYS]
const levelKeyAt = (at: KeyRow, x: number, y: number) => Math.abs(y - at.y) > at.tall / 2 ? -1 : at.x.findIndex(k => Math.abs(x - k) < at.wide / 2)
function LevelKeys({ rank, at }: { rank: Rank; at: KeyRow }) {
  if (!rank.price) return null
  return <>{[{ many: 1, price: rank.price }, { many: rank.many, price: rank.manyPrice }].map(({ many, price }, i) => { const can = rank.coins >= price; return <group key={i} position={[at.x[i], at.y, 0.012]}>
    <mesh><planeGeometry args={[at.wide, at.tall]} /><meshBasicMaterial color={can ? THEME.screen : THEME.screenDim} /></mesh>
    <Text raycast={() => {}} position={[0, at.tall * 0.17, 0.004]} fontSize={0.0165} color={can ? THEME.ink : THEME.text} anchorX="center" anchorY="middle">{`+${many} LEVEL${many > 1 ? 'S' : ''}`}</Text>
    <Text raycast={() => {}} position={[0, -at.tall * 0.23, 0.004]} fontSize={0.0138} color={can ? THEME.ink : THEME.warn} anchorX="center" anchorY="middle">{`${price} DNA`}</Text>
  </group> })}</>
}

function WristWatch({ rank, beast, onBeast, onLevel, cutOff, neonUnlocked, neonGlow, onNeonGlow, controller, controllers, fingerVisuals, open: asked, tab, hue, darkness, onDarkness, color, speaking, equipped, outfit, owned, coins, plushieEquipped, gear, inventoryBusy, failedAction, onInventoryAction, micEnabled, onMicToggle, onToggle, onTab, onHue, onTravel, onChooseChallenge }: {
  rank: Rank
  beast: Beast
  onBeast: (id: Beast) => void
  /** Whether they walk about as it when nobody is being hunted */
  onLevel: (many: number) => void
  /** Hunted: it finds no signal, and will not do anything else */
  cutOff: boolean
  neonUnlocked: boolean
  neonGlow: number
  onNeonGlow: (value: number) => void
  controller: Group
  controllers: Group[]
  fingerVisuals: React.RefObject<Array<Array<Group | null>>>
  darkness: number
  onDarkness: (value: number) => void
  plushieEquipped: boolean
  gear: readonly GearId[]
  open: boolean
  tab: WatchTab
  hue: number
  color: string
  speaking: number
  equipped: Cosmetic
  outfit: Outfit
  owned: Owned
  coins: number | null
  inventoryBusy: boolean
  onInventoryAction: (action: ShopAction) => void
  micEnabled: boolean
  onMicToggle: () => void
  onToggle: () => void
  failedAction: ShopAction | null
  onTab: (tab: WatchTab) => void
  onHue: (value: number) => void
  onTravel: (map: GameMap) => void
  onChooseChallenge: (difficulty: ChallengeDifficulty) => void
}) {
  const root = useRef<Group>(null), tip = useRef(new Vector3()), open = asked && !cutOff
  const { destination, busy } = useMapTravel()
  // The page's pop-up is invisible inside a headset, so the wrist menu lists the difficulties itself.
  const [challengesOpen, setChallengesOpen] = useState(false), [cursesOpen, setCursesOpen] = useState(false), cursed = useClimb()
  const inChallenge = destination.startsWith('challenge-'), away = destination !== 'ship', torch = !inChallenge || cursed.on.includes('dark')
  const returnRow = { label: 'RETURN TO SHIP', enabled: !busy, active: false, warn: true, run: () => { setChallengesOpen(false); onTravel('ship') } }
  const mapRows: { label: string; enabled: boolean; active: boolean; warn?: boolean; run: () => void }[] = challengesOpen && cursesOpen
    ? [
        ...CURSE_IDS.map(id => ({ label: `${CURSES[id].name.toUpperCase()} +${CURSES[id].bonus * 100}%`, enabled: true, active: cursed.wanted.includes(id), run: () => shaft.toggle(id) })),
        { label: cursed.running ? 'BACK. COUNTS NEXT START' : `BACK. ${timesText(timesFor(cursed.wanted))} DNA`, enabled: true, active: false, run: () => setCursesOpen(false) },
      ]
    : challengesOpen
    ? [
        ...(['easy', 'hard', 'impossible'] as const).map(difficulty => ({ label: difficulty.toUpperCase(), enabled: !busy, active: destination === `challenge-${difficulty}`, run: () => { setChallengesOpen(false); onChooseChallenge(difficulty) } })),
        { label: `CURSES: ${cursed.wanted.length ? `${timesText(timesFor(cursed.wanted))} DNA` : 'NONE'}`, enabled: true, active: false, run: () => setCursesOpen(true) },
        away ? returnRow : { label: 'BACK', enabled: true, active: false, run: () => setChallengesOpen(false) },
      ]
    : [
        { label: busy ? 'ON THE WAY' : 'SLOT 1: LIFT SHAFT', enabled: !busy, active: false, run: () => { setCursesOpen(false); setChallengesOpen(true) } },
        { label: 'SLOT 2: CARGO HOLD', enabled: !busy && destination !== 'cargo', active: destination === 'cargo', run: () => onTravel('cargo') },
        { label: 'SLOT 3: BE THE MONSTER', enabled: !busy && destination !== 'mall', active: destination === 'mall', run: () => onTravel('mall') },
        { label: 'SLOT 4: SANDBOX', enabled: !busy && destination !== 'sandbox', active: destination === 'sandbox', run: () => onTravel('sandbox') },
        { label: 'SLOT 5: COLOSSAL', enabled: !busy && destination !== 'colossal', active: destination === 'colossal', run: () => onTravel('colossal') },
        { label: 'SLOT 6: LAST CALL', enabled: !busy && destination !== 'lastcall', active: destination === 'lastcall', run: () => onTravel('lastcall') },
        { label: 'SLOT 7: CLOUDS', enabled: !busy && destination !== 'clouds', active: destination === 'clouds', run: () => onTravel('clouds') },
        ...(away ? [returnRow] : []),
      ]
  const [shopPage, setShopPage] = useState(0), [atMonsters, setAtMonsters] = useState(false)
  const allEntries: readonly WatchEntry[] = tab === 'cosmetics' ? [MONSTER, FACE_PAINT, ...(owned.ownercrown ? [OWNER_CROWN] : []), ...(owned.modhat ? [MOD_HAT] : []), ...COSMETICS.filter(entry => owned[entry.id]), HORNS, SURVIVOR, ROT] : SHOP
  const pages = Math.ceil(allEntries.length / WATCH_PAGE), page = Math.min(shopPage, pages - 1)
  const entries = allEntries.slice(page * WATCH_PAGE, (page + 1) * WATCH_PAGE)
  const worn = { hat: equipped, clothes: outfit, plushie: plushieEquipped, gear }
  const paint = useMyFace()
  const { yes: owns, on: owning, key: ownerKey } = useSyncExternalStore(owner.subscribe, owner.get, owner.get)
  // The switch stays on the watch when it is off, or there would be no way back
  const tabs: readonly WatchTab[] = owns ? OWNERS_TABS : WATCH_TABS, tabWide = 0.6 / tabs.length, [telling, setTelling] = useState(false)
  useEffect(() => { if (!telling) return; const timer = setTimeout(() => setTelling(false), 15_000); return () => clearTimeout(timer) }, [telling])
  useEffect(() => { setTelling(false) }, [open, tab])
  const crowned = owning && equipped === 'ownercrown', ownerRows = [
    { label: 'OWNER RANK', says: owning ? 'ON' : 'OFF', lit: owning, dead: false, run: () => owner.use(!owning) },
    { label: 'OWNER CROWN', says: crowned ? 'ON' : 'OFF', lit: crowned, dead: !owning, run: () => { if (!inventoryBusy) onInventoryAction('ownercrown') } },
    { label: 'OWNER KEY', says: telling ? 'HIDE' : 'SHOW', lit: telling, dead: false, run: () => setTelling(!telling) },
  ]
  const hologramMaterial = useRef<MeshBasicMaterial>(null)
  const personalBelt = useBelt()
  const zone = useRef('')
  /** A finger on the watch face. Brushing off it for a moment does not count as letting go. */
  const watchHold = useRef({ since: 0, last: -Infinity, spent: false })
  const holdBar = useRef<Mesh>(null)
  const flashlight = useFlashlight()
  const watchReach = vrMultiplayer.voiceReach()
  const slotHold = useRef<{ slot: number; since: number; fired: boolean; hand: number } | null>(null)
  const lastHue = useRef(-1)
  useFrame(({ clock }) => {
    const wrist = root.current
    if (!wrist) return
    if (hologramMaterial.current) hologramMaterial.current.opacity = 0.68 + Math.sin(clock.elapsedTime * 29) * 0.018
    const source = controller.userData.inputSource as XRInputSource | undefined
    const left = controller.visible && source?.handedness === 'left'
    wrist.visible = !!left
    if (!left || cutOff) { zone.current = ''; slotHold.current = null; watchHold.current.spent = true; if (holdBar.current) holdBar.current.visible = false; return }
    const otherIndex = controllers.findIndex(item => (item.userData.inputSource as XRInputSource | undefined)?.handedness === 'right' && item.visible)
    const fingertip = otherIndex < 0 ? null : fingerVisuals.current[otherIndex]?.[1]
    if (!fingertip) { zone.current = ''; slotHold.current = null; return }
    wrist.updateWorldMatrix(true, false)
    fingertip.updateWorldMatrix(true, false)
    const pointer = wrist.worldToLocal(fingertip.localToWorld(tip.current.set(0, 0, -0.11)))
    let next = ''
    if (Math.abs(pointer.z) < 0.11) {
      if (Math.abs(pointer.x) < 0.12 && Math.abs(pointer.y) < 0.08) next = 'watch'
      else if (open && torch && pointer.y > 0.66 && pointer.y < 0.76 && Math.abs(pointer.x) < 0.28) next = 'flashlight'
      else if (open && pointer.y > 0.54 && pointer.y < 0.65 && Math.abs(pointer.x) < 0.28) next = 'mic'
      else if (open && pointer.y > 0.38 && pointer.y < 0.48 && Math.abs(pointer.x) < 0.30) next = inChallenge ? 'maps' : tabs[Math.min(tabs.length - 1, Math.floor((pointer.x + 0.30) / tabWide))]
      else if (open && tab === 'owner') { const row = ownerRows.findIndex((_, i) => Math.abs(pointer.y - ownerRow(i)) < 0.031 && Math.abs(pointer.x) < 0.265); if (row >= 0) next = `own-${row}` }
      else if (open && tab === 'maps' && pointer.y > 0.01 && pointer.y < 0.37 && Math.abs(pointer.x) < 0.27) next = `map-${Math.min(mapRows.length - 1, Math.floor((0.37 - pointer.y) / mapRow(mapRows.length)))}`
      else if (open && tab === 'inventory' && pointer.y > 0.165 && pointer.y < 0.378 && Math.abs(pointer.x) < 0.28) next = `slot-${Math.min(2, Math.floor((pointer.x + 0.28) / (0.56 / 3))) + (pointer.y < 0.27 ? 3 : 0)}`
      else if (open && tab === 'color' && pointer.y > 0.265 && pointer.y < 0.345 && Math.abs(pointer.x) < 0.25) next = 'slider'
      else if (open && tab === 'color' && pointer.y > 0.175 && pointer.y < 0.25 && Math.abs(pointer.x) < 0.25) next = 'darkness'
      else if (open && tab === 'color' && neonUnlocked && pointer.y > 0.085 && pointer.y < 0.16 && Math.abs(pointer.x) < 0.25) next = 'glow'
      else if (open && tab === 'cosmetics' && atMonsters) {
        const card = BEAST_IDS.findIndex((_, i) => Math.abs(pointer.x - BEAST_CARD.x(i)) < BEAST_CARD.wide / 2 && Math.abs(pointer.y - BEAST_CARD.y(i)) < BEAST_CARD.tall / 2 - 0.003)
        if (card >= 0) next = `beast-${BEAST_IDS[card]}`; else if (pointer.y > 0.03 && pointer.y < 0.082 && pointer.x > -0.28 && pointer.x < -0.1) next = 'beasts-shut'; else { const buys = levelKeyAt(LEVEL_KEYS.beasts, pointer.x, pointer.y); if (buys >= 0) next = `level-${buys}` }
      }
      else if (open && (tab === 'shop' || tab === 'cosmetics') && pointer.y > 0.07 && pointer.y < 0.38) {
        const entry = entries.find((_, index) => { const cell = watchShopCell(index); return Math.abs(pointer.x - cell.x) < 0.14 && Math.abs(pointer.y - cell.y) < 0.029 })
        if (pages > 1 && pointer.y < 0.147 && Math.abs(pointer.x) > 0.13 && Math.abs(pointer.x) < 0.29) next = pointer.x < 0 ? 'page-back' : 'page-next'
        else if (entry) next = entry.type === 'Cosmetic' && !owned[entry.id] ? WON_AT[entry.id] ? '' : `buy-${entry.id}` : entry.id
      }
      else if (open && tab === 'coins') { const buys = levelKeyAt(LEVEL_KEYS.coins, pointer.x, pointer.y); if (buys >= 0) next = `level-${buys}`; else if (Math.abs(pointer.x) < 0.24 && pointer.y > 0.14 && pointer.y < 0.24) next = 'shop' }
    }
    // Opening the menu takes a two second hold; closing it is a tap.
    const press = watchHold.current, touchTime = performance.now()
    if (next === 'watch') {
      if (zone.current !== 'watch' && touchTime - press.last > 250) {
        press.since = touchTime; press.spent = open
        uiClick()
        if (open) { setChallengesOpen(false); onToggle() }
      } else if (!press.spent && touchTime - press.since >= SETTINGS_HOLD_MS) {
        press.spent = true
        setChallengesOpen(false); onToggle()
      }
      press.last = touchTime
    }
    if (holdBar.current) {
      const filled = !press.spent && touchTime - press.last < 250 ? MathUtils.clamp((touchTime - press.since) / SETTINGS_HOLD_MS, 0, 1) : 0
      holdBar.current.visible = filled > 0
      holdBar.current.scale.x = Math.max(filled, 0.001)
      holdBar.current.position.x = -0.085 * (1 - filled)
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
    if (next === 'glow') {
      const value = Math.round(MathUtils.clamp((pointer.x + 0.24) / 0.48, 0, 1) * 50) / 50
      if (Math.abs(value - neonGlow) >= 0.02) onNeonGlow(value)
    } else if (next === 'darkness') {
      const value = Math.round(MathUtils.clamp((pointer.x + 0.24) / 0.48, 0, 1) * 100) / 100
      if (Math.abs(value - darkness) > 0.02) onDarkness(value)
    } else if (next === 'slider') {
      const value = Math.round(MathUtils.clamp((pointer.x + 0.24) / 0.48, 0, 1) * 360)
      if (Math.abs(value - lastHue.current) >= 3) { lastHue.current = value; onHue(value) }
    } else if (next && next !== 'watch' && next !== zone.current) {
      uiClick()
      if (next === 'flashlight') flashlight.toggle()
      if (next === 'mic') onMicToggle()
      if (next === 'color' || next === 'cosmetics' || next === 'shop' || next === 'coins' || next === 'inventory' || next === 'maps' || next === 'owner') { setChallengesOpen(false); setShopPage(0); setAtMonsters(false); onTab(next) }
      if (next.startsWith('level-') && rank.price) onLevel(next === 'level-0' ? 1 : rank.many)
      if (next.startsWith('own-')) { const row = ownerRows[Number(next.slice(4))]; if (row && !row.dead) row.run() }
      if (next === 'monster') setAtMonsters(true)
      if (next === 'beasts-shut') setAtMonsters(false)
      const chosen = BEAST_IDS.find(id => next === `beast-${id}`); if (chosen) onBeast(chosen)
      if (next === 'page-back' || next === 'page-next') setShopPage((page + (next === 'page-next' ? 1 : pages - 1)) % pages)
      if (next.startsWith('map-')) { const row = mapRows[Number(next.slice(4))]; if (row?.enabled) row.run() }
      if (next === 'face-paint') easel.enter(true)
      if (next === 'cookie' || next === 'treat') personalBelt.buy(next, SHOP.find(entry => entry.id === next)!.price)
      if (next === 'random-knife') personalBelt.take(otherIndex)
      if (isShopGun(next)) personalBelt.buyShopGun(next)
      const wearable = next.replace('buy-', '')
      if (!inventoryBusy && allEntries.some(entry => entry.type === 'Cosmetic' && entry.id === wearable)) onInventoryAction(next as ShopAction)
    }
    zone.current = next
  })
  return <group ref={root} name="wrist-watch" position={[0, 0.07, 0.015]} rotation={[-Math.PI / 2, 0, 0]} scale={0.7} visible={false}>
    <WatchCase owner={owning} cutOff={cutOff} open={open} dna={coins === null ? '...' : `${dnaText(coins)} DNA`} level={rank.level} mic={micEnabled} holdBar={holdBar} />
    {open && <WatchHologram owner={owning} warn={!!failedAction}>
      {torch && <>
      <mesh position={[0, 0.71, 0]}><planeGeometry args={[0.62, 0.08]} /><meshBasicMaterial color={flashlight.enabled ? THEME.screen : THEME.screenDim} /></mesh>
      <Text position={[0, 0.71, 0.01]} fontSize={0.028} color={flashlight.enabled ? THEME.ink : THEME.text} anchorX="center" anchorY="middle">{`TORCH ${flashlight.enabled ? 'ON' : 'OFF'}`}</Text>
      </>}
      <mesh position={[0, 0.59, 0]}><planeGeometry args={[0.62, 0.09]} /><meshBasicMaterial color={micEnabled ? THEME.screen : THEME.screenDim} /></mesh>
      <Text position={[0, 0.59, 0.01]} fontSize={0.03} color={micEnabled ? THEME.ink : THEME.text} anchorX="center" anchorY="middle">{micEnabled ? watchReach.others ? `RADIO ON, ${watchReach.heard} OF ${watchReach.others} HEAR YOU` : 'RADIO ON' : 'RADIO OFF'}</Text>
      <mesh position={[0, 0.28, 0]}><planeGeometry args={[0.62, 0.52]} /><meshBasicMaterial ref={hologramMaterial} color={failedAction ? THEME.warnDim : THEME.glass} transparent opacity={0.68} depthWrite={false} /></mesh>
      {(inChallenge ? (['maps'] as const) : tabs).map((item, index) => <group key={item} position={[inChallenge ? 0 : (index - (tabs.length - 1) / 2) * tabWide, 0.43, 0.012]}>
        <mesh><planeGeometry args={[inChallenge ? 0.595 : tabWide - 0.004, 0.075]} /><meshBasicMaterial color={tab === item ? THEME.screen : THEME.screenDim} /></mesh>
        <Text raycast={() => {}} position={[0, 0, 0.003]} fontSize={inChallenge ? 0.017 : 0.0135} color={tab === item ? THEME.ink : THEME.text} anchorX="center" anchorY="middle">{item === 'coins' ? 'DNA' : item === 'cosmetics' ? 'WEAR' : item === 'inventory' ? 'BELT' : item === 'color' ? 'PAINT' : item === 'maps' ? 'MAPS' : item.toUpperCase()}</Text>
      </group>)}
      {tab === 'maps' ? <group>{mapRows.map((row, i) => {
        const tall = 0.05, edge = row.warn ? THEME.warn : THEME.screen
        return <group key={i} position={[0, 0.37 - (i + 0.5) * mapRow(mapRows.length), 0.015]}>
          <mesh><planeGeometry args={[0.53, tall]} /><meshBasicMaterial color={row.active ? THEME.screen : row.warn ? THEME.warnDim : row.enabled ? THEME.screenDim : THEME.glass} /></mesh>
          {/* A lit bar down the side of anything that can be pressed */}
          <mesh position={[-0.258, 0, 0.002]}><planeGeometry args={[0.014, tall]} /><meshBasicMaterial color={row.enabled || row.active ? edge : '#2b3a3b'} /></mesh>
          <Text raycast={() => {}} position={[-0.232, 0, 0.005]} fontSize={0.027} color={row.active ? THEME.ink : row.warn ? '#ffd9d2' : row.enabled ? THEME.text : '#6f8280'} anchorX="left" anchorY="middle">{row.label}</Text>
        </group>
      })}</group> : tab === 'owner' ? <group name="watch-owner">
        {ownerRows.map(({ label, says, lit, dead }, i) => <group key={label} position={[0, ownerRow(i), 0.012]}>
          <mesh><planeGeometry args={[0.53, 0.058]} /><meshBasicMaterial color={lit ? '#f2b92e' : dead ? THEME.glass : '#4a340a'} /></mesh>
          <Text raycast={() => {}} position={[-0.24, 0, 0.004]} fontSize={0.027} color={lit ? THEME.ink : dead ? '#6f8280' : THEME.text} anchorX="left" anchorY="middle">{label}</Text>
          <Text raycast={() => {}} position={[0.24, 0, 0.004]} fontSize={0.027} color={lit ? THEME.ink : dead ? '#6f8280' : THEME.text} anchorX="right" anchorY="middle">{says}</Text>
        </group>)}
        <Text position={[0, 0.168, 0.014]} fontSize={telling ? 0.034 : 0.0175} color={telling ? '#f2b92e' : THEME.text} anchorX="center" anchorY="middle">{telling && ownerKey ? spaced(ownerKey) : owning ? 'THERE IS ONLY ONE OF YOU' : 'JUST A PLAYER. EVERYTHING IS PUT AWAY'}</Text>
        <Text position={[0, 0.13, 0.014]} fontSize={0.0135} maxWidth={0.54} textAlign="center" color={THEME.quiet} anchorX="center" anchorY="middle">{telling ? 'TYPE IT INTO THE MODERATOR KEYPAD ON ANYTHING ELSE. TELL NOBODY' : ' '}</Text>
      </group> : tab === 'inventory' ? <group>{personalBelt.items.map((item, i) => <group key={i} position={[(i % 3 - 1) * 0.185, i < 3 ? 0.325 : 0.215, 0.015]}><mesh><planeGeometry args={[0.17, 0.1]} /><meshBasicMaterial color={item ? '#1f5a66' : THEME.screenDim} /></mesh><Text raycast={() => {}} position={[0, 0, 0.005]} fontSize={0.017} maxWidth={0.16} textAlign="center" color={THEME.screen} anchorX="center" anchorY="middle">{`${i + 1} ${item ? itemLabel(item).replace(' knife', '').toUpperCase() : 'EMPTY'}`}</Text></group>)}</group> : tab === 'color' ? <group>
        <Text position={[0, 0.375, 0.012]} fontSize={0.02} color={THEME.screen} anchorX="center" anchorY="middle">PAINT</Text>
        {Array.from({ length: 72 }, (_, i) => <mesh key={i} position={[-0.237 + i * (0.48 / 72), 0.31, 0.012]}><planeGeometry args={[0.007, 0.05]} /><meshBasicMaterial color={new Color().setHSL(i / 72, 1, 0.5)} /></mesh>)}
        <mesh position={[-0.24 + hue / 360 * 0.48, 0.31, 0.02]}><ringGeometry args={[0.026, 0.034, 16]} /><meshBasicMaterial color={THEME.text} /></mesh>
        <Text position={[0, 0.262, 0.015]} fontSize={0.018} color={THEME.screen} anchorX="center" anchorY="middle">DARKER</Text>
        {Array.from({ length: 24 }, (_, i) => <mesh key={i} position={[-0.23 + i * 0.02, 0.215, 0.012]}><planeGeometry args={[0.021, 0.045]} /><meshBasicMaterial color={new Color().setHSL(hue / 360, 1, 1 - i / 23)} /></mesh>)}
        <mesh position={[-0.24 + darkness * 0.48, 0.215, 0.02]}><ringGeometry args={[0.024, 0.032, 16]} /><meshBasicMaterial color={THEME.text} /></mesh>
        <Text position={[0, 0.17, 0.015]} fontSize={0.018} color={neonUnlocked ? THEME.screen : '#6f8280'} anchorX="center" anchorY="middle">{neonUnlocked ? `GLOW ${Math.round(neonGlow * 100)}%` : 'GLOW: TOP OF IMPOSSIBLE'}</Text>
        {neonUnlocked && <>
          {Array.from({ length: 24 }, (_, i) => <mesh key={i} position={[-0.23 + i * 0.02, 0.125, 0.012]}><planeGeometry args={[0.018, 0.018 + i * 0.0012]} /><meshBasicMaterial color={i / 23 <= neonGlow ? color : THEME.screenDim} toneMapped={false} /></mesh>)}
          <mesh position={[-0.24 + neonGlow * 0.48, 0.125, 0.02]}><ringGeometry args={[0.024, 0.032, 16]} /><meshBasicMaterial color={THEME.text} /></mesh>
        </>}
      </group> : tab === 'cosmetics' && atMonsters ? <Suspense fallback={null}><BeastCards rank={rank} beast={beast} /></Suspense> : tab === 'shop' || tab === 'cosmetics' ? <group>
        {entries.map((entry, index) => {
          const cell = watchShopCell(index)
          const mine = entry.type === 'Cosmetic' && owned[entry.id]
          const wearing = mine && isWorn(entry.id, worn)
          const ink = wearing ? THEME.ink : THEME.text
          return <group key={entry.id} position={[cell.x, cell.y, 0.012]}>
            <mesh><planeGeometry args={[0.285, 0.058]} /><meshBasicMaterial color={failedAction === `buy-${entry.id}` ? THEME.warn : wearing ? THEME.screen : THEME.screenDim} /></mesh>
            <group position={[-0.105, entry.id === 'headphones' ? 0.006 : entry.type === 'Cosmetic' ? -0.022 : 0, 0.02]} rotation={[0.25, 0, 0]} scale={entry.type === 'Cosmetic' ? entry.id === 'plushie' ? 0.016 : 0.055 : 0.22}>
              {entry.id === 'monster' ? null : entry.id === 'face-paint' ? <group scale={0.13}><FaceDrawing speaking={0} radius={1} paint={paint} /></group>
                : entry.id === 'plushie' ? <MiniAvatar color="#ffffff" speaking={0} />
                : entry.type === 'Item' ? <group rotation={[0.9, 0, 0]}><KnifeModel item={entry.id} /></group>
                : entry.type === 'Gun' ? <group rotation={[0, Math.PI / 2, 0]} position={[0.1, -0.02, 0]} scale={0.42}><KnifeModel item={entry.id} /></group>
                : entry.id === 'random-knife' ? <group rotation={[0, 0, 0.6]}><group rotation={[0.3, Math.PI / 2, 0]} position={[0.13, 0, 0]} scale={0.7}><KnifeModel /></group></group>
                : isGear(entry.id) ? <group position={[0, 0.02, 0]} scale={0.85}><GearShow id={entry.id} /></group>
                : entry.id === 'rot' ? <group position={[0, -0.05, 0]} scale={0.75}><RotSample /></group>
                : isClothes(entry.id) || isBody(entry.id) ? <group position={[0, -0.05, 0]} scale={0.75}><BodyCosmetic item={entry.id} /></group>
                : <HeadCosmetic item={entry.id} />}
            </group>
            <Text position={[-0.06, 0.021, 0.004]} fontSize={0.0125} color={entry.type === 'Cosmetic' ? wearing ? '#0d3b45' : THEME.screen : entry.type === 'Item' ? THEME.screen : THEME.warn} anchorX="left" anchorY="middle">{entry.type.toUpperCase()}</Text>
            <Text position={[-0.06, 0.003, 0.004]} fontSize={Math.min(0.0175, 0.31 / entry.name.length)} color={ink} anchorX="left" anchorY="middle">{(entry.id === 'monster' ? BEASTS[beast].name : entry.name).toUpperCase()}</Text>
            {entry.id === 'monster' && <Suspense fallback={null}><WatchPortrait beast={beast} /></Suspense>}
            <Text position={[-0.06, -0.019, 0.004]} fontSize={0.014} color={ink} anchorX="left" anchorY="middle">{wearing ? 'TAKE OFF' : mine ? 'PUT ON' : entry.id === 'monster' ? 'EQUIPPED. PICK ANOTHER' : entry.id === 'face-paint' ? 'DRAW YOUR OWN' : WON_AT[entry.id] ?? `${entry.price} DNA`}</Text>
          </group>
        })}
        <Text position={[0, 0.127, 0.014]} fontSize={0.02} color={THEME.screen} anchorX="center" anchorY="middle">{coins === null ? 'LOADING' : `${dnaText(coins)} DNA`}</Text>
        {pages > 1 && [-1, 1].map(side => <group key={side} position={[side * 0.21, 0.121, 0.012]}>
          <mesh><planeGeometry args={[0.165, 0.04]} /><meshBasicMaterial color={THEME.screen} /></mesh>
          <Text raycast={() => {}} position={[0, 0, 0.004]} fontSize={0.017} color={THEME.ink} anchorX="center" anchorY="middle">{side < 0 ? '< BACK' : `MORE ${page + 1}/${pages} >`}</Text>
        </group>)}
      </group> : <group>
        <Text position={[0, 0.33, 0.014]} fontSize={0.034} color={THEME.screen} anchorX="center">{coins === null ? 'LOOKING FOR YOUR SAVE' : `${dnaText(coins)} DNA`}</Text>
        <Text position={[0, 0.278, 0.014]} fontSize={0.018} color={THEME.text} anchorX="center">{`LEVEL ${rank.level}`}</Text>
        <mesh position={[0, 0.19, 0.012]}><planeGeometry args={[0.47, 0.085]} /><meshBasicMaterial color={THEME.screen} /></mesh>
        <Text position={[0, 0.19, 0.016]} fontSize={0.027} color={THEME.ink} anchorX="center" anchorY="middle">SPEND IT</Text>
        <LevelKeys rank={rank} at={LEVEL_KEYS.coins} />
      </group>}
    </WatchHologram>}
  </group>
}
