import type { DataConnection, Peer } from 'peerjs'
import { GEAR_IDS, HEADWEAR, OUTFITS, underGlass, type Cosmetic, type GearId, type Outfit } from './cosmetics'
import { readHunt, readMatch, readMaul, readTornOff, type HuntState, type Match, type Maul, type TornOff } from './btm'
import { isVenue, type Venue } from './mall'
import { readBeast, type Beast } from './beasts'
import { readBuddy, type BuddyNow } from './buddy'
import { readTrick, type Trick } from './busToys'
import { readRide, type Ride } from './cartMath'
import { shrink } from './shrinkWatch'
import { colossal, sizedVoice, TOOLS, type Tool } from './colossal'
import { readSupper, type Supper } from './lastCall'
import { readNight, type NightState } from './nutCrewAI'
import { table } from './lastCallTable'
import { mallRun, voiceKind } from './mallRun'
import { readPlay, type Play } from './playNews'
import { scaled } from './roomMetres'
import { readBurst, readRuin, readWound, type Burst, type Ruin, type Wound } from './duel'
import { FaceBook } from './faceBook'
import { isFaceId, myFace, readLook } from './facePaint'
import { readGoose, type GooseState } from './goose'
import { isGun, type GunItem } from './guns'
import { aboutThem, packMove, readMove, steady, WHOLE_EVERY } from './moving'
import { MONSTER_KINDS, readMonsters, type MonsterKind, type MonsterState } from './monster'
import type { Hold } from './monsterGrip'
import { MOST_SCRATCHES } from './cargoRun'
import { readLimbs, type LimbNews } from './limbs'
import { cleanName, getSavedName, NO_NAME, saveName } from './playerName'
import { VoiceChat } from './voice'
import { readVoice } from './voiceCodec'

export interface VRTransform {
  position: [number, number, number]
  rotation: [number, number, number, number] // Quaternion [x, y, z, w]
  visible?: boolean
}

export interface Tipple { bottle?: 'left' | 'right'; cup?: 'left' | 'right'; full: number; pours?: boolean; /** On its way to their mouth */ sips?: boolean }
const side = (v: unknown) => v === 'left' || v === 'right' ? v : undefined
const readTipple = (v: Tipple | undefined): Tipple | undefined => v && typeof v === 'object' ? { bottle: side(v.bottle), cup: side(v.cup), full: Math.min(8, Math.max(0, Math.round(Number(v.full)) || 0)), pours: v.pours === true || undefined, sips: v.sips === true || undefined } : undefined

export interface NetworkPlayer {
  id: string
  username: string
  color: string
  cosmetic: Cosmetic
  /** Clothes, which go with any headwear */
  outfit?: Outfit
  /** In Colossal: a tenth of the size. Everything else they say about where they are is ten times what it would be. */
  tiny?: boolean
  /** Anywhere else, a watch has made them a tenth of the size. This time everything about where they are is where they are. */
  small?: boolean
  /** Cloud, all up their arms: 1 to 12 */
  cloud?: number
  /** Painting their face. They are not in there: they cannot hear or be heard, and there is nothing in their eyes. */
  painting?: boolean
  /** A moderator nobody is to see */
  unseen?: boolean
  /** Three lift shafts in a row (lib/curses.ts) */
  aura?: boolean
  /** And inside of whom, if somebody has eaten them */
  gut?: string
  /** Not down the throat. In through the front. */
  chest?: boolean
  /** And, if they are small, what is in each of their hands */
  arms?: (Tool | null)[]
  /** Which cart they are in, and where */
  cart?: Ride
  map: 'ship' | 'cargo' | 'mall' | 'sandbox' | 'colossal' | 'lastcall' | 'clouds' | 'challenge-easy' | 'challenge-hard' | 'challenge-impossible'
  head: VRTransform
  leftHand: VRTransform
  rightHand: VRTransform
  speaking: number
  neonGlow?: number
  /** Wears the shoulder doll, which goes with any headwear */
  plushie?: boolean
  /** Inside a locker on the cargo ship */
  hidden?: boolean
  /** Being killed by a monster, and not back on their feet yet */
  down?: boolean
  /** Where a monster has hold of them, and which way it stands */
  hold?: Hold
  /** The gun in their hand, and which hand that is */
  gun?: GunItem
  gunLeft?: boolean
  /** Claw marks from everything they have got away from */
  scratches?: number
  /** Parts another player has shot to pieces */
  ruin?: Ruin
  /** The bass, the bubble gun and everything else that goes on an arm or a back, if they have it on */
  gear?: GearId[]
  /** The hand the bass is in. Otherwise it is on their back. */
  playing?: 'left' | 'right'
  /** Goes up by one with every note, and round again after 255 */
  notes?: number
  /** The bubble gun's trigger is down */
  blowing?: boolean
  /** How hot their Molten glove is: a trigger is down, or it is not */
  glowing?: boolean
  /** The hand the anchor fidget is in. Otherwise it hangs off their arm. */
  fidget?: 'left' | 'right'
  /** The hand their Toy Monster is in. Otherwise it is on their arm. */
  pocket?: 'left' | 'right'
  /** Where a Toy Monster of theirs has flown off to */
  toy?: [number, number, number]
  /** Which of their arms are still theirs, what is on there instead, and where their head has got to */
  limbs?: LimbNews
  /** A bottle and a cup off Jerry: which hands they are in, how full the cup is in eighths, and whether any of it is coming out */
  tipple?: Tipple
  /** A toy bus or a ticket puncher, while it is in a hand, and how often it has gone off */
  trick?: Trick
  /** What Baby Apex is up to, while he is off their shoulder */
  buddy?: BuddyNow
  /** Which face they painted for themselves, if they are wearing it */
  face?: string
  /** Whose eyes and whose mouth that face has, in two letters (lib/facePaint.ts) */
  look?: string
  /** On the Mimic, whose painted face it has on */
  faceOf?: string | null
  /** What has become of them in BTM */
  hunt?: HuntState
  /** Which Monster they turn into if they are drawn */
  beast?: Beast
  /** Where this player can be called for voice chat */
  voice?: string
  /** Players whose microphone reaches this one, so they know they are being heard */
  hears?: string[]
  lastSeen: number
}

export interface FriendRequest {
  id: string
  fromId: string
  fromUsername: string
  timestamp: number
}

const STORAGE_FRIENDS = 'ap3x-friends-v1'
const STORAGE_BLOCKED = 'ap3x-blocked-v1'

export function getSavedFriends(): string[] {
  if (typeof window === 'undefined') return []
  try {
    return JSON.parse(localStorage.getItem(STORAGE_FRIENDS) ?? '[]')
  } catch {
    return []
  }
}

export function saveFriends(friends: string[]) {
  if (typeof window === 'undefined') return
  localStorage.setItem(STORAGE_FRIENDS, JSON.stringify(friends))
}

export function getSavedBlocked(): string[] {
  if (typeof window === 'undefined') return []
  try {
    return JSON.parse(localStorage.getItem(STORAGE_BLOCKED) ?? '[]')
  } catch {
    return []
  }
}

export function saveBlocked(blocked: string[]) {
  if (typeof window === 'undefined') return
  localStorage.setItem(STORAGE_BLOCKED, JSON.stringify(blocked))
}

type PacketType = 'sync' | 'move' | 'ping' | 'leave' | 'full' | 'friend-request' | 'friend-accept' | 'goose' | 'goose-news' | 'monster' | 'monster-news' | 'shot' | 'voice' | 'wound' | 'burst' | 'face' | 'face-please' | 'match' | 'match-start' | 'maul' | 'torn' | 'play' | 'supper' | 'night'

interface NetworkPacket {
  type: PacketType
  room: string
  senderId: string
  /** When set, only this player acts on the packet. */
  targetId?: string
  player?: NetworkPlayer
  data?: unknown
}

export type ConnectionStatus = 'connecting' | 'online' | 'full' | 'offline'

export const MAX_PLAYERS = 20
const STALE_AFTER_MS = 4500
/** Out of sight for this long, a player is taken off the deck. Coming back puts them on it again. */
export const AWAY_AFTER_MS = 20000
const JOIN_TIMEOUT_MS = 8000
/** The host is heard from at least once a second, so this much silence means it is gone. */
const HOST_SILENT_AFTER_MS = 6000
const PUBLIC_LOBBY = /^LOBBY-(\d+)$/
const MAPS: readonly NetworkPlayer['map'][] = ['ship', 'cargo', 'mall', 'sandbox', 'colossal', 'lastcall', 'clouds', 'challenge-easy', 'challenge-hard', 'challenge-impossible']

/** Uppercase letters, digits and inner dashes: what the board can type and a peer address can hold. */
export function cleanRoomCode(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9-]/g, '').replace(/^-+|-+$/g, '').slice(0, 12)
}

const isTuple = (value: unknown, length: number) =>
  Array.isArray(value) && value.length === length && value.every(n => typeof n === 'number' && Number.isFinite(n))

const isTransform = (value: unknown): value is VRTransform => {
  const t = value as VRTransform | null | undefined
  return !!t && isTuple(t.position, 3) && isTuple(t.rotation, 4)
}

/** Other browsers send this, so nothing in it reaches the scene unchecked. */
function readPlayer(value: unknown): NetworkPlayer | null {
  const p = value as NetworkPlayer | null | undefined
  if (!p || typeof p.id !== 'string' || typeof p.username !== 'string') return null
  if (!isTransform(p.head) || !isTransform(p.leftHand) || !isTransform(p.rightHand)) return null
  return {
    id: p.id.slice(0, 64),
    username: p.username.trim().slice(0, 24) || NO_NAME,
    color: /^#[0-9a-f]{6}$/i.test(p.color) ? p.color : '#05cdff',
    cosmetic: HEADWEAR.includes(p.cosmetic) ? p.cosmetic : 'none',
    outfit: p.outfit && OUTFITS.includes(p.outfit) ? p.outfit : 'none',
    map: MAPS.includes(p.map) ? p.map : 'ship',
    head: p.head,
    leftHand: p.leftHand,
    rightHand: p.rightHand,
    speaking: Math.min(1, Math.max(0, Number(p.speaking) || 0)),
    neonGlow: Math.min(1, Math.max(0, Number(p.neonGlow) || 0)),
    plushie: p.plushie === true,
    hidden: p.hidden === true,
    down: p.down === true,
    hold: p.hold && isTuple([p.hold.x, p.hold.z, p.hold.yaw], 3) ? { x: p.hold.x, z: p.hold.z, yaw: p.hold.yaw } : undefined,
    gun: isGun(p.gun) ? p.gun : undefined,
    gunLeft: p.gunLeft === true,
    scratches: Math.min(MOST_SCRATCHES, Math.max(0, Math.floor(Number(p.scratches)) || 0)),
    ruin: readRuin(p.ruin),
    gear: Array.isArray(p.gear) ? GEAR_IDS.filter(id => p.gear!.includes(id)) : [],
    playing: p.playing === 'left' || p.playing === 'right' ? p.playing : undefined,
    notes: typeof p.notes === 'number' && Number.isInteger(p.notes) ? p.notes & 255 : 0,
    blowing: p.blowing === true,
    glowing: p.glowing === true,
    fidget: p.fidget === 'left' || p.fidget === 'right' ? p.fidget : undefined,
    pocket: p.pocket === 'left' || p.pocket === 'right' ? p.pocket : undefined,
    toy: Array.isArray(p.toy) && p.toy.length === 3 && p.toy.every(n => typeof n === 'number' && Math.abs(n) < 5000) ? p.toy : undefined,
    tipple: readTipple(p.tipple),
    trick: readTrick(p.trick),
    limbs: readLimbs(p.limbs),
    buddy: readBuddy(p.buddy),
    tiny: p.tiny === true || undefined,
    small: p.small === true || undefined, painting: p.painting === true || undefined, cloud: Number.isInteger(p.cloud) && p.cloud! > 0 && p.cloud! <= 12 ? p.cloud : undefined,
    unseen: p.unseen === true || undefined,
    aura: p.aura === true || undefined,
    gut: typeof p.gut === 'string' && p.tiny === true ? p.gut.slice(0, 64) : undefined,
    chest: p.chest === true && typeof p.gut === 'string' && p.tiny === true || undefined,
    arms: p.tiny === true && Array.isArray(p.arms) && p.arms.length === 2 ? p.arms.map(a => TOOLS.find(t => t === a) ?? null) : undefined,
    cart: readRide(p.cart),
    face: isFaceId(p.face) ? p.face : undefined, look: readLook(p.look) ? p.look : undefined,
    hunt: readHunt(p.hunt),
    beast: readBeast(p.beast),
    voice: typeof p.voice === 'string' && /^[\w-]{1,64}$/.test(p.voice) ? p.voice : undefined,
    hears: Array.isArray(p.hears) ? p.hears.filter(id => typeof id === 'string').slice(0, MAX_PLAYERS).map(id => id.slice(0, 64)) : [],
    lastSeen: Date.now(),
  }
}

/** Something a player's own game saw happen that the shared goose should react to */
export type GooseNews = { cookie: true } | { treat: true } | { corpse: { x: number; z: number } }

function readGooseNews(value: unknown): GooseNews | null {
  const v = value as { cookie?: unknown; treat?: unknown; corpse?: { x: unknown; z: unknown } } | null | undefined
  if (v?.cookie === true) return { cookie: true }
  if (v?.treat === true) return { treat: true }
  if (v?.corpse && isTuple([v.corpse.x, v.corpse.z], 2)) return { corpse: { x: v.corpse.x as number, z: v.corpse.z as number } }
  return null
}

/** What a player's own game tells the one running the monsters: bullets that hit one, gunfire they may hear, or how being caught ended */
export type MonsterNews = { kind: MonsterKind; hits: number; x: number; z: number; /** It has gone cold */ cold?: boolean; /** Metres it goes backwards */ shove?: number } | { noise: { x: number; z: number; /** Metres it can be heard from */ carries?: number } } | { kind: MonsterKind; ended: 'died' | 'freed' }
export function readMonsterNews(value: unknown): MonsterNews | null {
  const v = value as { kind?: unknown; hits?: unknown; x?: unknown; z?: unknown; noise?: { x: unknown; z: unknown; carries?: unknown }; ended?: unknown } | null | undefined
  if (v?.noise) return isTuple([v.noise.x, v.noise.z], 2) ? { noise: { x: v.noise.x as number, z: v.noise.z as number, ...(typeof v.noise.carries === 'number' && v.noise.carries >= 0 && v.noise.carries <= 150 && { carries: v.noise.carries }) } } : null
  const kind = MONSTER_KINDS.find(k => k === v?.kind)
  if (!v || !kind) return null
  if (v.ended === 'died' || v.ended === 'freed') return { kind, ended: v.ended }
  if (isTuple([v.hits, v.x, v.z], 3)) return { kind, hits: Math.min(14, Math.max(0, v.hits as number)), x: v.x as number, z: v.z as number, ...((v as { cold?: unknown }).cold === true && { cold: true }), ...(typeof (v as { shove?: unknown }).shove === 'number' && { shove: Math.min(1.5, Math.max(0, (v as { shove: number }).shove)) }) }
  return null
}
/** One bullet, so everyone sees and hears it */
export interface Shot { from: [number, number, number]; to: [number, number, number]; gun: GunItem; /** Everywhere else it went: the other pellets, or on from there */ also?: [number, number, number][] }
export function readShot(value: unknown): Shot | null {
  const v = value as Shot | null | undefined
  return v && isTuple(v.from, 3) && isTuple(v.to, 3) ? { from: v.from, to: v.to, gun: isGun(v.gun) ? v.gun : 'gun-carbine', ...(Array.isArray(v.also) && { also: v.also.slice(0, 12).filter(p => isTuple(p, 3)) }) } : null
}

/** A connection that is behind should catch up on where people are before it gets more talking. */
const congested = (conn: DataConnection) => (conn.dataChannel?.bufferedAmount ?? 0) > 48000

/**
 * Rooms are a star: one player holds the room's address and relays for everyone else.
 * Whoever claims the address first is the host. If the host leaves, the others race to claim it
 * and the room carries on, so nobody has to press anything.
 */
export class VRMultiplayerManager {
  /** Stays the same for the whole visit, whatever happens to the connection. */
  public readonly localId = `ap3x-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
  public currentRoom = 'LOBBY-1'
  public status: ConnectionStatus = 'connecting'
  public isHost = false
  public players = new Map<string, NetworkPlayer>()
  public pendingRequests: FriendRequest[] = []
  public friends: string[] = getSavedFriends()
  public blocked: Set<string> = new Set(getSavedBlocked())
  public muted: Set<string> = new Set()
  /** Empty until the player has chosen a name */
  public localUsername: string = getSavedName()

  /** The goose is run by one player's game; the rest follow what it last sent. */
  public sharedGoose: { from: string; state: GooseState; heard: number } | null = null
  public onGooseNews: ((from: string, news: GooseNews) => void) | null = null
  /** The cargo ship's monsters, shared the same way */
  public sharedMonsters: { from: string; states: MonsterState[]; heard: number } | null = null
  public onMonsterNews: ((from: string, news: MonsterNews) => void) | null = null
  public onShot: ((from: string, shot: Shot) => void) | null = null
  /** Somebody says they shot this player; and somebody says a piece of them has come off */
  public onWound: ((from: string, wound: Wound) => void) | null = null
  public onBurst: ((from: string, burst: Burst) => void) | null = null
  /** The BTM match going on in this room, as whoever is running it last told it */
  public sharedMatch: { from: string; match: Match; heard: number } | null = null
  /** And how dinner is going */
  public sharedSupper: { from: string; heard: number } | null = null
  /** How it is going upstairs, from whoever is running the ship's monsters */
  public sharedNight: { from: string; heard: number; state: NightState } | null = null
  /** Somebody pressed START; the Monster has done something to this player; something has come off somebody */
  public onMatchStart: ((who: string, venue: Venue) => void) | null = null
  public onMaul: ((from: string, maul: Maul) => void) | null = null
  public onTorn: ((from: string, torn: TornOff) => void) | null = null
  /** Something somebody on this player's map has done to whatever is lying about, or to this player */
  public readonly onPlay = new Set<(from: string, play: Play, me: boolean) => void>()
  /** How somebody should sound to this player */
  public voiceKind = (id: string) => { const who = this.players.get(id); if (who?.map === 'colossal' && this.players.get(this.localId)?.map === 'colossal') return who.id === colossal.gut?.who ? 'belly' : sizedVoice(colossal.tiny, !!who.tiny); if (who?.map !== 'colossal' && !!who?.small !== shrink.small) return sizedVoice(shrink.small, !!who?.small); return voiceKind(mallRun.match, this.localId, id, who && { hat: who.cosmetic, btm: who.map === 'mall' || who.map === 'sandbox', as: who.hunt?.as, suited: who.outfit === 'astronaut' && underGlass(who.cosmetic) }, mallRun.shape) }
  /** Dead at the dinner table, or only watching it. Nothing they say goes anywhere, and nobody would hear it if it did. */
  public silent = (id: string) => this.players.get(id)?.map === 'lastcall' && table.silent(id)
  /** Faces people painted for themselves */
  public readonly faces = new FaceBook(this.localId, id => this.players.get(id)?.face, id => this.players.get(id)?.look)
  /** Whoever is inside the goose right now, so their avatar is not also standing beside it */
  public swallowed: string | null = null
  /** Players the cargo ship's monsters have just finished off, whose avatars have been replaced by what is left of them */
  public slain = new Set<string>()

  private voice = new VoiceChat(packet => this.send({ type: 'voice', room: this.currentRoom, senderId: this.localId, data: packet }))
  /** Where others can call this player. Kept while the matchmaking service is away: calls already running do not need it. */
  private voiceAddress: string | undefined
  private PeerClass: typeof Peer | null = null
  private peer: Peer | null = null
  private hostConnection: DataConnection | null = null
  /** Host only: each open connection and the player who speaks through it. */
  private guests = new Map<DataConnection, string | null>()
  private broadcastChannel: BroadcastChannel | null = null
  private listeners = new Set<() => void>()
  private updateTimer: ReturnType<typeof setInterval> | null = null
  private retryTimer: ReturnType<typeof setTimeout> | null = null
  /** Bumped whenever a connection attempt is replaced, so late events from the old one are ignored. */
  private attempt = 0
  private failures = 0
  private running = false
  private lastBroadcast = 0
  private lastHeardHost = 0
  /** Who holds the room, so they can be taken off the deck the moment the line to them goes dead */
  private hostId: string | null = null
  /** Players who said goodbye a moment ago. Their last words may still be on the way by a slower road. */
  private departed = new Map<string, number>()
  /** This player has closed the game, or left it out of sight for long enough that they may as well have */
  private away = false
  private unseenSince = 0
  /** Whether a headset is showing the game right now, or null when there is none. The page behind one can call itself hidden all along. */
  public headsetOn: () => boolean | null = () => null

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify() {
    this.voice.update(this)
    this.listeners.forEach(fn => fn())
  }

  public setUsername(username: string) {
    this.localUsername = cleanName(username)
    saveName(this.localUsername)
    const me = this.players.get(this.localId)
    if (me) me.username = this.localUsername || NO_NAME
    this.notify()
  }

  /** Go online and join the current room. */
  public async init() {
    if (typeof window === 'undefined' || this.running) return
    this.running = true
    if ('BroadcastChannel' in window) {
      this.broadcastChannel = new BroadcastChannel('ap3x-vr-multiplayer-mesh')
      this.broadcastChannel.onmessage = event => this.handlePacket(event.data as NetworkPacket)
    }
    window.addEventListener('pagehide', this.closing)
    document.addEventListener('visibilitychange', this.outOfSight)
    window.addEventListener('pageshow', this.returnToRoom)
    window.addEventListener('online', this.reconnectNow)

    this.updateTimer = setInterval(() => {
      this.outOfSight()
      if (this.away) return
      const now = Date.now()
      let changed = false
      for (const [id, player] of this.players) {
        if (id !== this.localId && now - player.lastSeen > STALE_AFTER_MS) {
          this.players.delete(id); this.faces.forget(id)
          changed = true
        }
      }
      if (changed) this.notify()
      else this.voice.update(this)
      // A hidden tab stops drawing frames; keep telling the room this player is still here.
      const me = this.players.get(this.localId)
      if (me && now - this.lastBroadcast > 900) this.broadcastLocalState(me)
      if (this.isHost) this.send({ type: 'ping', room: this.currentRoom, senderId: this.localId })
      // A headset that sleeps or loses Wi-Fi never says goodbye, and the browser takes about half a minute to notice.
      else if (this.hostConnection && now - this.lastHeardHost > HOST_SILENT_AFTER_MS) this.retry()
    }, 1000)

    try {
      const mod = await import('peerjs')
      this.PeerClass = mod.Peer
    } catch {
      this.setStatus('offline')
      return
    }
    if (this.running) this.connect()
  }

  /** Join or create a room by code. Returns the code used, or null when it has no usable characters. */
  public joinRoom(roomCode: string): string | null {
    const code = cleanRoomCode(roomCode)
    if (!code) return null
    if (code === this.currentRoom && this.status !== 'full' && this.status !== 'offline') return code
    this.leaveRoom()
    this.currentRoom = code
    this.failures = 0
    this.status = 'connecting'
    for (const id of this.players.keys()) if (id !== this.localId) this.players.delete(id)
    this.sharedGoose = null; this.sharedMonsters = null; this.sharedMatch = null; this.sharedSupper = null; this.sharedNight = null; table.leave(); table.recentre++
    this.arriveAtGoose(); this.arriveAtMonster(); this.arriveAtMall(); this.arriveAtSupper()
    this.connect()
    return code
  }

  private setStatus(status: ConnectionStatus) {
    if (this.status === status) return
    this.status = status
    this.notify()
  }

  private hostAddress() {
    return `ap3x-host-${this.currentRoom.toLowerCase()}`
  }

  /** Drop every connection. Closing the peer frees the room address for the next host. */
  private closeConnections() {
    this.attempt++
    if (this.retryTimer) clearTimeout(this.retryTimer)
    this.retryTimer = null
    this.guests.clear()
    this.hostConnection = null
    this.isHost = false
    this.voice.detach()
    this.voiceAddress = undefined
    this.peer?.destroy()
    this.peer = null
  }

  private leaveRoom = () => {
    this.send({ type: 'leave', room: this.currentRoom, senderId: this.localId })
    this.closeConnections()
  }

  /** The page is going. Their character goes with it, now, rather than standing about until the connection times out. */
  private closing = () => {
    if (this.away) return
    this.away = true
    this.leaveRoom()
  }
  private comeBack = () => {
    if (!this.away || !this.running) return
    this.away = false
    for (const id of this.players.keys()) if (id !== this.localId) this.players.delete(id)
    this.arriveAtGoose(); this.arriveAtMonster(); this.arriveAtMall(); this.arriveAtSupper()
    this.connect()
  }
  /**
   * Phones and headsets close a browser without telling the page; all it ever hears is that it went out of sight.
   * Looking at another tab for a moment looks just the same, so that gets a little while.
   */
  private outOfSight = () => {
    const unseen = !(this.headsetOn() ?? !document.hidden), now = Date.now()
    if (!unseen) { this.unseenSince = 0; this.comeBack(); return }
    this.unseenSince ||= now
    if (now - this.unseenSince >= AWAY_AFTER_MS) this.closing()
  }

  private returnToRoom = (event: PageTransitionEvent) => {
    if (event.persisted) this.comeBack()
  }

  private reconnectNow = () => {
    if (this.status === 'offline') this.connect()
  }

  private retry(status: ConnectionStatus = 'connecting') {
    this.closeConnections()
    if (!this.running || this.away) return
    // Whoever held the room is the reason it went quiet
    if (this.hostId && this.players.delete(this.hostId)) this.notify()
    this.hostId = null
    this.failures++
    this.setStatus(this.failures > 3 ? 'offline' : status)
    // Random spread stops everyone who lost the same host from colliding again and again.
    const delay = Math.min(15000, 300 * 2 ** Math.min(6, this.failures)) * (0.5 + Math.random())
    this.retryTimer = setTimeout(() => this.connect(), delay)
  }

  /** Try to claim the room's address; if someone already holds it, join them instead. */
  private connect() {
    this.closeConnections()
    if (!this.running || !this.PeerClass || this.away) return
    if (this.status !== 'offline') this.setStatus('connecting')
    const attempt = this.attempt
    const current = () => attempt === this.attempt
    const peer = new this.PeerClass(this.hostAddress(), { debug: 0 })
    this.peer = peer
    this.voice.attach(peer)

    peer.on('open', () => {
      if (!current()) return
      this.voiceAddress = peer.id
      this.isHost = true
      this.failures = 0
      this.setStatus('online')
      this.notify()
    })
    peer.on('connection', conn => {
      if (current()) this.acceptGuest(conn, current)
    })
    peer.on('disconnected', () => {
      // Lost the matchmaking service, not the players: guests stay connected while it comes back.
      setTimeout(() => {
        if (current() && this.isHost && !peer.destroyed) peer.reconnect()
      }, 2000)
    })
    peer.on('error', error => {
      if (!current()) return
      if (error.type === 'unavailable-id') this.connectAsGuest()
      else if (!this.isHost || peer.destroyed) this.retry()
    })
  }

  private connectAsGuest() {
    this.closeConnections()
    if (!this.PeerClass) return
    const attempt = this.attempt
    const current = () => attempt === this.attempt
    const peer = new this.PeerClass({ debug: 0 })
    this.peer = peer
    this.voice.attach(peer)
    const timeout = setTimeout(() => {
      if (current() && !this.hostConnection) this.retry()
    }, JOIN_TIMEOUT_MS)

    peer.on('open', () => {
      if (!current()) return
      this.voiceAddress = peer.id
      if (this.hostConnection) return
      const conn = peer.connect(this.hostAddress(), { reliable: true })
      conn.on('open', () => {
        if (!current()) return
        clearTimeout(timeout)
        this.hostConnection = conn
        this.lastHeardHost = Date.now()
        this.failures = 0
        this.setStatus('online')
        const me = this.players.get(this.localId)
        if (me) this.broadcastLocalState(me)
      })
      conn.on('data', data => {
        if (!current()) return
        this.lastHeardHost = Date.now()
        const packet = data as NetworkPacket
        if (packet?.type === 'full') this.roomFull()
        else this.handlePacket(packet)
      })
      conn.on('close', () => { if (current()) this.retry() })
      conn.on('error', () => { if (current()) this.retry() })
    })
    peer.on('disconnected', () => {
      // The host still hears us, but new voice calls need the matchmaking service.
      setTimeout(() => {
        if (current() && this.hostConnection?.open && !peer.destroyed) peer.reconnect()
      }, 2000)
    })
    peer.on('error', () => {
      // Once joined, trouble with the matchmaking service does not matter.
      if (current() && !this.hostConnection?.open) this.retry()
    })
  }

  private roomFull() {
    const lobby = PUBLIC_LOBBY.exec(this.currentRoom)
    if (lobby) {
      this.joinRoom(`LOBBY-${Number(lobby[1]) + 1}`)
      return
    }
    this.closeConnections()
    this.setStatus('full')
  }

  private acceptGuest(conn: DataConnection, current: () => boolean) {
    conn.on('open', () => {
      if (!current()) return conn.close()
      if (this.guests.size >= MAX_PLAYERS - 1) {
        conn.send({ type: 'full', room: this.currentRoom, senderId: this.localId } satisfies NetworkPacket)
        setTimeout(() => conn.close(), 500)
        return
      }
      this.guests.set(conn, null)
    })
    conn.on('data', data => {
      if (!current() || !this.guests.has(conn)) return
      const packet = data as NetworkPacket
      if (!packet || packet.room !== this.currentRoom || typeof packet.senderId !== 'string') return
      // A connection speaks for one player only.
      const speaker = this.guests.get(conn)
      if (!speaker) this.guests.set(conn, packet.senderId)
      else if (speaker !== packet.senderId) return
      this.handlePacket(packet)
      this.passOn(packet, conn)
    })
    const gone = () => {
      if (!current()) return
      const speaker = this.guests.get(conn)
      this.guests.delete(conn)
      if (!speaker) return
      const packet: NetworkPacket = { type: 'leave', room: this.currentRoom, senderId: speaker }
      this.handlePacket(packet)
      this.guests.forEach((_, other) => { if (other.open) other.send(packet) })
    }
    conn.on('close', gone)
    conn.on('error', gone)
  }

  /** Host only: send a packet to the guests it is meant for. */
  private passOn(packet: NetworkPacket, from?: DataConnection) {
    const voice = packet.type === 'voice' ? readVoice(packet.data) : null
    if (packet.type === 'voice' && !voice) return
    this.guests.forEach((id, conn) => {
      if (conn === from || !conn.open) return
      if (packet.targetId && packet.targetId !== id) return
      if (voice && (!id || !voice.to.includes(id) || congested(conn)) || packet.type === 'move' && congested(conn)) return
      conn.send(packet)
    })
  }

  private handlePacket(packet: NetworkPacket) {
    if (!packet || packet.room !== this.currentRoom || packet.senderId === this.localId) return
    if (packet.targetId && packet.targetId !== this.localId) return

    if (packet.type === 'ping') this.hostId = packet.senderId
    else if (packet.type === 'sync') {
      const player = readPlayer(packet.player)
      if (!player || player.id !== packet.senderId || Date.now() - (this.departed.get(player.id) ?? 0) < 1500) return
      this.departed.delete(player.id)
      const before = this.players.get(player.id)
      this.players.set(player.id, player)
      if (this.faces.wants(player.id, player.face, Date.now())) this.send({ type: 'face-please', room: this.currentRoom, senderId: this.localId, targetId: player.id })
      if (!before || before.face !== player.face || before.look !== player.look) this.faces.notify()
      // Movement is read straight from `players` every frame; only redraw for things menus show.
      if (!before || before.username !== player.username || before.map !== player.map || before.color !== player.color || before.cloud !== player.cloud || before.painting !== player.painting || before.cosmetic !== player.cosmetic || before.outfit !== player.outfit || before.neonGlow !== player.neonGlow || before.plushie !== player.plushie || before.gun !== player.gun || before.scratches !== player.scratches || String(before.arms) !== String(player.arms) || before.small !== player.small || before.unseen !== player.unseen || before.ruin !== player.ruin || before.hunt?.torn !== player.hunt?.torn || before.hunt?.dead !== player.hunt?.dead || before.hunt?.as !== player.hunt?.as || before.beast !== player.beast || Math.ceil(before.hunt?.health ?? 0) !== Math.ceil(player.hunt?.health ?? 0) || before.playing !== player.playing || before.fidget !== player.fidget || before.pocket !== player.pocket || before.gear?.join() !== player.gear?.join() || before.voice !== player.voice || before.hears?.includes(this.localId) !== player.hears?.includes(this.localId)) this.notify()
    } else if (packet.type === 'move') {
      // Only where they are now. Whoever they are has already been said, or is about to be.
      const who = this.players.get(packet.senderId); if (who && readMove(who, packet.data)) who.lastSeen = Date.now()
    } else if (packet.type === 'voice') {
      const voice = readVoice(packet.data)
      if (voice?.to.includes(this.localId)) this.voice.receive(packet.senderId, voice)
    } else if (packet.type === 'goose') {
      const state = readGoose(packet.data)
      // Two games can briefly both think they run him: the older player wins.
      const rival = this.sharedGoose && this.sharedGoose.from < packet.senderId && Date.now() - this.sharedGoose.heard < 1500
      if (state && !rival) this.sharedGoose = { from: packet.senderId, state, heard: Date.now() }
    } else if (packet.type === 'goose-news') {
      const news = readGooseNews(packet.data)
      if (news) this.onGooseNews?.(packet.senderId, news)
    } else if (packet.type === 'match') {
      const match = readMatch(packet.data), rival = this.sharedMatch && this.sharedMatch.from < packet.senderId && Date.now() - this.sharedMatch.heard < 1500
      if (match && !rival && this.players.get(packet.senderId)?.map === 'mall') this.sharedMatch = { from: packet.senderId, match, heard: Date.now() }
    } else if (packet.type === 'night') {
      const state = readNight(packet.data), rival = this.sharedNight && this.sharedNight.from < packet.senderId && Date.now() - this.sharedNight.heard < 1500
      if (state && !rival && this.players.get(packet.senderId)?.map === 'cargo') this.sharedNight = { from: packet.senderId, heard: Date.now(), state }
    } else if (packet.type === 'supper') {
      const supper = readSupper(packet.data), rival = this.sharedSupper && this.sharedSupper.from < packet.senderId && Date.now() - this.sharedSupper.heard < 1500
      if (supper && !rival && this.players.get(packet.senderId)?.map === 'lastcall') { this.sharedSupper = { from: packet.senderId, heard: Date.now() }; table.hear(supper) }
    } else if (packet.type === 'match-start') {
      if (this.players.get(packet.senderId)?.map === 'mall' && !this.blocked.has(packet.senderId)) this.onMatchStart?.(packet.senderId, isVenue(packet.data) ? packet.data : 'mall')
    } else if (packet.type === 'maul') {
      const maul = readMaul(packet.data)
      if (maul && packet.targetId) this.onMaul?.(packet.senderId, maul)
    } else if (packet.type === 'torn') {
      const torn = readTornOff(packet.data)
      if (torn) this.onTorn?.(packet.senderId, torn)
    } else if (packet.type === 'play') {
      const said = readPlay(packet.data), play = said && scaled(said, colossal.K), who = this.players.get(packet.senderId), me = this.players.get(this.localId)
      if (play && who && who.map === me?.map && !this.blocked.has(packet.senderId)) for (const hear of this.onPlay) hear(packet.senderId, play, !!packet.targetId)
    } else if (packet.type === 'monster') {
      const states = readMonsters(packet.data)
      const rival = this.sharedMonsters && this.sharedMonsters.from < packet.senderId && Date.now() - this.sharedMonsters.heard < 1500
      if (states && !rival) this.sharedMonsters = { from: packet.senderId, states, heard: Date.now() }
    } else if (packet.type === 'monster-news') {
      const news = readMonsterNews(packet.data)
      if (news) this.onMonsterNews?.(packet.senderId, news)
    } else if (packet.type === 'shot') {
      const shot = readShot(packet.data)
      if (shot) this.onShot?.(packet.senderId, shot)
    } else if (packet.type === 'wound') {
      const wound = readWound(packet.data)
      if (wound && packet.targetId) this.onWound?.(packet.senderId, wound)
    } else if (packet.type === 'burst') {
      const burst = readBurst(packet.data)
      if (burst) this.onBurst?.(packet.senderId, burst)
    } else if (packet.type === 'face') {
      this.faces.receive(packet.senderId, packet.data)
    } else if (packet.type === 'face-please') {
      const { frames } = myFace.worn()
      if (frames && packet.targetId) this.send({ type: 'face', room: this.currentRoom, senderId: this.localId, targetId: packet.senderId, data: { id: myFace.get().id, frames } })
    } else if (packet.type === 'leave') {
      if (this.sharedMonsters?.from === packet.senderId) this.sharedMonsters.heard = 0
      if (this.sharedMatch?.from === packet.senderId) this.sharedMatch.heard = 0
      if (this.sharedGoose?.from === packet.senderId) this.sharedGoose.heard = 0
      if (this.sharedSupper?.from === packet.senderId) this.sharedSupper.heard = 0
      if (this.sharedNight?.from === packet.senderId) this.sharedNight.heard = 0
      this.departed.set(packet.senderId, Date.now()); this.faces.forget(packet.senderId)
      if (this.players.delete(packet.senderId)) this.notify()
    } else if (packet.type === 'friend-request') {
      const fromUsername = this.players.get(packet.senderId)?.username
      if (!fromUsername || this.blocked.has(packet.senderId) || this.friends.includes(fromUsername)) return
      if (this.pendingRequests.some(r => r.fromId === packet.senderId)) return
      this.pendingRequests = [...this.pendingRequests, { id: `req-${packet.senderId}`, fromId: packet.senderId, fromUsername, timestamp: Date.now() }]
      this.notify()
    } else if (packet.type === 'friend-accept') {
      this.addFriend(this.players.get(packet.senderId)?.username)
    }
  }

  private addFriend(username?: string) {
    if (!username || this.friends.includes(username)) return
    this.friends = [...this.friends, username]
    saveFriends(this.friends)
    this.notify()
  }

  private send(packet: NetworkPacket) {
    try {
      this.broadcastChannel?.postMessage(packet) // Other tabs in this browser, even without internet.
    } catch {
      // Channel closed or unavailable
    }
    if (this.isHost) this.passOn(packet)
    // Where somebody was a moment ago is no use to anybody by the time a slow line gets round to it
    else if (this.hostConnection?.open && !((packet.type === 'voice' || packet.type === 'move') && congested(this.hostConnection))) this.hostConnection.send(packet)
  }

  /** Share the local player's head, hands, cosmetics and speaking volume with the room. */
  public broadcastLocalState(player: NetworkPlayer) {
    const isNew = !this.players.has(this.localId)
    player.voice = this.voiceAddress
    player.hears = this.voice.hears()
    this.players.set(this.localId, player)
    this.lastBroadcast = Date.now()
    if (isNew) this.notify()
    if (this.away) return
    const about = aboutThem(player), now = this.lastBroadcast
    if (about !== this.lastAbout || now - this.lastWhole > WHOLE_EVERY) { this.lastAbout = about; this.lastWhole = now; this.send({ type: 'sync', room: this.currentRoom, senderId: this.localId, player: steady(player) }) }
    else this.send({ type: 'move', room: this.currentRoom, senderId: this.localId, data: packMove(player) })
  }
  /** What was last said about this player, besides where they are, and when */
  private lastAbout = ''
  private lastWhole = 0

  /** Send this microphone to everyone in the room, or stop with null. */
  public setMic(stream: MediaStream | null) { this.mic = stream; this.listen() }
  private mic: MediaStream | null = null
  private hushed = false
  /** Nobody hears a word of it until they come back, whatever their radio says */
  public hush(on: boolean) { if (on !== this.hushed) { this.hushed = on; this.listen() } }
  private listen() { this.voice.setMic(this.hushed ? null : this.mic); this.voice.update(this) }

  /** How many of the other players this microphone is reaching. */
  public voiceReach(): { heard: number; others: number } {
    const others = [...this.players.values()].filter(p => p.id !== this.localId && !this.blocked.has(p.id))
    return { heard: others.filter(p => p.hears?.includes(this.localId)).length, others: others.length }
  }

  /** Alone, or in a room somebody had to be given the code to. The Mimic keeps its mouth shut anywhere else. */
  public get inPrivate() { return !PUBLIC_LOBBY.test(this.currentRoom) || ![...this.players.values()].some(p => p.id !== this.localId && !this.blocked.has(p.id)) }
  /** Something this player heard somebody say earlier, for the Mimic to say again */
  public recallVoice(id: string | null) { return this.inPrivate && id && !this.muted.has(id) && !this.blocked.has(id) ? this.voice.memory.recall(id) : null }

  /** How far away someone is, so their voice can be louder up close. */
  public setVoiceDistance(playerId: string, metres: number) { this.voice.setDistance(playerId, metres) }

  /** Which player's game runs a creature everybody shares: the one who has been on its map longest. */
  private keeper(map: NetworkPlayer['map'], heard: { from: string; heard: number } | null, waitingSince: number, now: number): string {
    const candidates = [...this.players.values()].filter(p => p.map === map && p.id !== this.localId && p.id < this.localId).map(p => p.id).sort()
    // Someone whose game is asleep in a background tab stays listed but goes quiet, so take over from them.
    if (heard && candidates.includes(heard.from) && now - heard.heard < 1500) return heard.from
    if (!candidates.length || now - waitingSince > 2000) return this.localId
    return candidates[0]
  }
  public gooseKeeper(now = Date.now()) { return this.keeper('ship', this.sharedGoose, this.gooseWaitingSince, now) }
  public monsterKeeper(now = Date.now()) { return this.keeper('cargo', this.sharedMonsters, this.monsterWaitingSince, now) }
  /** Whose game is keeping time for BTM */
  public matchKeeper(now = Date.now()) { return this.keeper('mall', this.sharedMatch, this.mallWaitingSince, now) }
  private mallWaitingSince = Date.now()
  /** Whose game is waiting at table */
  public supperKeeper(now = Date.now()) { return this.keeper('lastcall', this.sharedSupper, this.supperWaitingSince, now) }
  private supperWaitingSince = Date.now()
  public arriveAtSupper() { this.supperWaitingSince = Date.now() }
  public shareNight(state: NightState) { this.send({ type: 'night', room: this.currentRoom, senderId: this.localId, data: state }) }
  public shareSupper(supper: Supper) { this.send({ type: 'supper', room: this.currentRoom, senderId: this.localId, data: supper }) }
  public arriveAtMall() { this.mallWaitingSince = Date.now() }
  public shareMatch(match: Match) { this.send({ type: 'match', room: this.currentRoom, senderId: this.localId, data: match }) }
  /** One vote for where to go next. Whoever is keeping the match counts them. */
  public askToGo(venue: Venue) { this.send({ type: 'match-start', room: this.currentRoom, senderId: this.localId, data: venue }) }
  /** What the Monster is doing to somebody. Only they hear it, and their game decides what comes of it. */
  public tellMaul(targetId: string, maul: Maul) { this.send({ type: 'maul', room: this.currentRoom, senderId: this.localId, targetId, data: maul }) }
  public shareTorn(torn: TornOff) { this.send({ type: 'torn', room: this.currentRoom, senderId: this.localId, data: torn }) }
  /** To everybody, or to one player */
  public play(play: Play, targetId?: string) { this.send({ type: 'play', room: this.currentRoom, senderId: this.localId, ...(targetId && { targetId }), data: scaled(play, 1 / colossal.K) }) }
  /** Whoever has been on a map with other people the longest, as near as anybody can tell: the one that answers for all of them */
  public eldest(map: NetworkPlayer['map'], /** Not counting whoever is asking */ but?: string) { return [...this.players.values()].filter(p => p.map === map && p.id !== but).map(p => p.id).sort()[0] ?? this.localId }
  /** The Monster has changed, so everybody sounds different */
  public retune() { this.voice.update(this) }
  private monsterWaitingSince = Date.now()
  public arriveAtMonster() { this.monsterWaitingSince = Date.now() }
  public shareMonsters(states: MonsterState[]) { this.send({ type: 'monster', room: this.currentRoom, senderId: this.localId, data: states }) }
  public tellMonster(news: MonsterNews) { this.send({ type: 'monster-news', room: this.currentRoom, senderId: this.localId, data: news }) }
  /** "I shot you": only the player it hit hears it, and their game decides what it did */
  public tellWound(targetId: string, wound: Wound) { this.send({ type: 'wound', room: this.currentRoom, senderId: this.localId, targetId, data: wound }) }
  /** Shows what a burst did to somebody straight away, rather than when their next packet gets here */
  public tear(id: string, ruin: Ruin) { const player = this.players.get(id); if (player && player.ruin !== ruin) { player.ruin = ruin; this.notify() } }
  public shareBurst(burst: Burst) { this.send({ type: 'burst', room: this.currentRoom, senderId: this.localId, data: burst }) }
  public shareShot(shot: Shot) { this.send({ type: 'shot', room: this.currentRoom, senderId: this.localId, data: shot }) }
  private gooseWaitingSince = Date.now()
  /** Call on arriving at the ship: whoever is already there gets a moment to be heard first. */
  public arriveAtGoose() { this.gooseWaitingSince = Date.now() }

  public shareGoose(state: GooseState) {
    this.send({ type: 'goose', room: this.currentRoom, senderId: this.localId, data: state })
  }

  public tellGoose(news: GooseNews) {
    this.send({ type: 'goose-news', room: this.currentRoom, senderId: this.localId, data: news })
  }

  /** Ask one player to be friends */
  public sendFriendRequest(targetId: string) {
    this.send({ type: 'friend-request', room: this.currentRoom, senderId: this.localId, targetId })
  }

  /** Accept a pending friend request */
  public acceptFriendRequest(req: FriendRequest) {
    this.pendingRequests = this.pendingRequests.filter(r => r.id !== req.id)
    this.addFriend(req.fromUsername)
    this.send({ type: 'friend-accept', room: this.currentRoom, senderId: this.localId, targetId: req.fromId })
    this.notify()
  }

  /** Decline a pending friend request */
  public declineFriendRequest(reqId: string) {
    this.pendingRequests = this.pendingRequests.filter(r => r.id !== reqId)
    this.notify()
  }

  /** Toggle mute on a player */
  public toggleMute(playerId: string) {
    if (!this.muted.delete(playerId)) this.muted.add(playerId)
    this.notify()
  }

  /** Toggle block on a player. They stay on the board, so they can be unblocked, but vanish from the world. */
  public toggleBlock(playerId: string) {
    if (!this.blocked.delete(playerId)) this.blocked.add(playerId)
    saveBlocked(Array.from(this.blocked))
    this.notify()
  }

  public dispose() {
    if (!this.running) return
    this.leaveRoom()
    this.running = false
    this.status = 'connecting'
    if (this.updateTimer) clearInterval(this.updateTimer)
    window.removeEventListener('pagehide', this.closing)
    document.removeEventListener('visibilitychange', this.outOfSight)
    this.away = false; this.unseenSince = 0
    window.removeEventListener('pageshow', this.returnToRoom)
    window.removeEventListener('online', this.reconnectNow)
    this.broadcastChannel?.close()
    this.broadcastChannel = null
    this.players.clear()
  }
}

export const vrMultiplayer = new VRMultiplayerManager()
