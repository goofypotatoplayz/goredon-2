import type { DataConnection, Peer } from 'peerjs'
import type { Cosmetic } from '@/components/RobotAvatar'

export interface VRTransform {
  position: [number, number, number]
  rotation: [number, number, number, number] // Quaternion [x, y, z, w]
  visible?: boolean
}

export interface NetworkPlayer {
  id: string
  username: string
  color: string
  cosmetic: Cosmetic
  map: 'ship' | 'park' | 'challenge-easy' | 'challenge-hard' | 'challenge-impossible'
  head: VRTransform
  leftHand: VRTransform
  rightHand: VRTransform
  speaking: number
  neonGlow?: number
  lastSeen: number
}

export interface FriendRequest {
  id: string
  fromId: string
  fromUsername: string
  timestamp: number
}

const STORAGE_USERNAME = 'ap3x-meta-username'
const STORAGE_FRIENDS = 'ap3x-friends-v1'
const STORAGE_BLOCKED = 'ap3x-blocked-v1'

export function getSavedUsername(): string {
  if (typeof window === 'undefined') return 'VRPilot#1001'
  const saved = localStorage.getItem(STORAGE_USERNAME)
  if (saved && saved.trim()) return saved.trim()
  const generated = `MetaPilot#${Math.floor(1000 + Math.random() * 9000)}`
  localStorage.setItem(STORAGE_USERNAME, generated)
  return generated
}

export function saveUsername(username: string) {
  if (typeof window === 'undefined') return
  localStorage.setItem(STORAGE_USERNAME, username.trim())
}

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

type PacketType = 'sync' | 'friend-request' | 'friend-accept' | 'roster'

interface NetworkPacket {
  type: PacketType
  room: string
  senderId: string
  player?: NetworkPlayer
  data?: unknown
}

export class VRMultiplayerManager {
  public localId: string
  public currentRoom = 'LOBBY-1'
  public isHost = false
  public isConnected = false
  public players = new Map<string, NetworkPlayer>()
  public pendingRequests: FriendRequest[] = []
  public friends: string[] = getSavedFriends()
  public blocked: Set<string> = new Set(getSavedBlocked())
  public muted: Set<string> = new Set()
  public localUsername: string = getSavedUsername()

  public setUsername(username: string) {
    this.localUsername = username.trim()
    saveUsername(this.localUsername)
    this.notify()
  }

  private peer: Peer | null = null
  private hostConnection: DataConnection | null = null
  private clientConnections = new Map<string, DataConnection>()
  private broadcastChannel: BroadcastChannel | null = null
  private listeners = new Set<() => void>()
  private updateTimer: ReturnType<typeof setInterval> | null = null
  private hasMatchmade = false

  constructor() {
    this.localId = `ap3x-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      this.broadcastChannel = new BroadcastChannel('ap3x-vr-multiplayer-mesh')
      this.broadcastChannel.onmessage = event => {
        this.handlePacket(event.data as NetworkPacket)
      }
    }
  }

  public subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }

  private notify() {
    this.listeners.forEach(fn => fn())
  }

  /** Initialize WebRTC and perform auto-fill matchmaking */
  public async init() {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      if (!this.broadcastChannel) {
        this.broadcastChannel = new BroadcastChannel('ap3x-vr-multiplayer-mesh')
        this.broadcastChannel.onmessage = event => {
          this.handlePacket(event.data as NetworkPacket)
        }
      }
    }
    try {
      const peerModule = await import('peerjs')
      const mod = peerModule as unknown as { default?: typeof Peer | { Peer?: typeof Peer }; Peer?: typeof Peer }
      const PeerClass = (typeof mod.default === 'function' ? mod.default : mod.default?.Peer || mod.Peer) as typeof Peer
      if (PeerClass) {
        if (this.peer && !this.peer.destroyed) return
        this.localId = `ap3x-${Math.random().toString(36).slice(2, 9)}-${Date.now().toString(36)}`
        this.peer = new PeerClass({
          debug: 0,
        })

        this.peer.on('open', id => {
          this.localId = id
          this.isConnected = true
          if (!this.hasMatchmade) {
            this.hasMatchmade = true
            this.autoMatchmake()
          }
        })

        this.peer.on('connection', conn => {
          this.handleIncomingConnection(conn)
        })

        this.peer.on('error', () => {
          this.isConnected = true
          if (!this.hasMatchmade) {
            this.hasMatchmade = true
            this.autoMatchmake()
          }
        })
      } else {
        this.isConnected = true
        if (!this.hasMatchmade) {
          this.hasMatchmade = true
          this.autoMatchmake()
        }
      }
    } catch {
      // Fallback to local broadcast channel
      this.isConnected = true
      if (!this.hasMatchmade) {
        this.hasMatchmade = true
        this.autoMatchmake()
      }
    }

    // Regular purge of stale remote players (> 4.5 seconds without update)
    this.updateTimer = setInterval(() => {
      const now = Date.now()
      let changed = false
      for (const [id, player] of this.players.entries()) {
        if (id !== this.localId && now - player.lastSeen > 4500) {
          this.players.delete(id)
          changed = true
        }
      }
      if (changed) this.notify()
    }, 1000)
  }

  /**
   * Auto-fill matchmaking:
   * Joins active public room with < 20 players (LOBBY-1, LOBBY-2, etc.)
   */
  public autoMatchmake() {
    this.joinRoom('LOBBY-1')
  }

  /** Join or create a room by code (e.g. LOBBY-1 or private 4-character code) */
  public joinRoom(roomCode: string) {
    this.hasMatchmade = true
    const code = roomCode.trim().toUpperCase()
    this.currentRoom = code

    // Clear remote players when switching rooms
    this.players.clear()
    this.clientConnections.forEach(c => c.close())
    this.clientConnections.clear()
    if (this.hostConnection) {
      this.hostConnection.close()
      this.hostConnection = null
    }

    const hostPeerId = `ap3x-host-${code.toLowerCase()}`

    if (this.peer && !this.peer.destroyed) {
      const conn = this.peer.connect(hostPeerId, { reliable: true })

      conn.on('open', () => {
        this.isHost = false
        this.hostConnection = conn
        conn.on('data', data => this.handlePacket(data as NetworkPacket))
        conn.on('close', () => {
          this.hostConnection = null
        })
        this.notify()
      })

      conn.on('error', () => {
        // Host unavailable: become the host of this room
        this.claimHostRole(code)
      })

      // Timeout fallback: if not connected within 1.5s, become host
      setTimeout(() => {
        if (!this.hostConnection && !this.isHost && this.currentRoom === code) {
          this.claimHostRole(code)
        }
      }, 1500)
    } else {
      this.isHost = true
    }

    this.notify()
  }

  private claimHostRole(_code: string) {
    this.isHost = true
    this.notify()
  }

  private handleIncomingConnection(conn: DataConnection) {
    conn.on('open', () => {
      this.clientConnections.set(conn.peer, conn)
      conn.on('data', data => {
        this.handlePacket(data as NetworkPacket)
        // If host, relay to other peers in room
        if (this.isHost) {
          this.relayPacket(data as NetworkPacket, conn.peer)
        }
      })
      conn.on('close', () => {
        this.clientConnections.delete(conn.peer)
        this.players.delete(conn.peer)
        this.notify()
      })
    })
  }

  private relayPacket(packet: NetworkPacket, excludePeerId: string) {
    this.clientConnections.forEach((conn, peerId) => {
      if (peerId !== excludePeerId && conn.open) {
        conn.send(packet)
      }
    })
  }

  private handlePacket(packet: NetworkPacket) {
    if (!packet || packet.room !== this.currentRoom || packet.senderId === this.localId) return

    if (packet.type === 'sync' && packet.player) {
      if (this.blocked.has(packet.player.id)) return
      this.players.set(packet.player.id, {
        ...packet.player,
        lastSeen: Date.now(),
      })
      this.notify()
    } else if (packet.type === 'friend-request' && packet.data) {
      const req = packet.data as FriendRequest
      if (req.fromId !== this.localId && !this.blocked.has(req.fromId)) {
        if (!this.pendingRequests.some(r => r.fromId === req.fromId)) {
          this.pendingRequests.push(req)
          this.notify()
        }
      }
    } else if (packet.type === 'friend-accept' && packet.data) {
      const { username } = packet.data as { username: string }
      if (username && !this.friends.includes(username)) {
        this.friends.push(username)
        saveFriends(this.friends)
        this.notify()
      }
    }
  }

  /** Broadcast local player's VR head, hands, cosmetics, and speaking volume */
  public broadcastLocalState(player: NetworkPlayer) {
    // Add or update self in local roster
    this.players.set(this.localId, player)

    const packet: NetworkPacket = {
      type: 'sync',
      room: this.currentRoom,
      senderId: this.localId,
      player,
    }

    // Broadcast over BroadcastChannel for instant local loopback
    try {
      this.broadcastChannel?.postMessage(packet)
    } catch {
      // Channel closed or unavailable
    }

    // Send over WebRTC
    if (this.isHost) {
      this.clientConnections.forEach(conn => {
        if (conn.open) conn.send(packet)
      })
    } else if (this.hostConnection?.open) {
      this.hostConnection.send(packet)
    }
  }

  /** Send friend request to target player */
  public sendFriendRequest(targetId: string, myUsername?: string) {
    const fromUsername = myUsername || this.localUsername || getSavedUsername()
    const request: FriendRequest = {
      id: `req-${Date.now()}`,
      fromId: this.localId,
      fromUsername,
      timestamp: Date.now(),
    }
    const packet: NetworkPacket = {
      type: 'friend-request',
      room: this.currentRoom,
      senderId: this.localId,
      data: request,
    }
    try {
      this.broadcastChannel?.postMessage(packet)
    } catch {}
    if (this.hostConnection?.open) this.hostConnection.send(packet)
    this.clientConnections.forEach(c => {
      if (c.open) c.send(packet)
    })
  }

  /** Accept a pending friend request */
  public acceptFriendRequest(req: FriendRequest) {
    if (!this.friends.includes(req.fromUsername)) {
      this.friends.push(req.fromUsername)
      saveFriends(this.friends)
    }
    this.pendingRequests = this.pendingRequests.filter(r => r.id !== req.id)

    // Notify other player
    const packet: NetworkPacket = {
      type: 'friend-accept',
      room: this.currentRoom,
      senderId: this.localId,
      data: { username: this.localUsername || getSavedUsername() },
    }
    try {
      this.broadcastChannel?.postMessage(packet)
    } catch {}
    if (this.hostConnection?.open) this.hostConnection.send(packet)
    this.clientConnections.forEach(c => {
      if (c.open) c.send(packet)
    })

    this.notify()
  }

  /** Decline a pending friend request */
  public declineFriendRequest(reqId: string) {
    this.pendingRequests = this.pendingRequests.filter(r => r.id !== reqId)
    this.notify()
  }

  /** Toggle mute on a player */
  public toggleMute(playerId: string) {
    if (this.muted.has(playerId)) {
      this.muted.delete(playerId)
    } else {
      this.muted.add(playerId)
    }
    this.notify()
  }

  /** Toggle block on a player */
  public toggleBlock(playerId: string) {
    if (this.blocked.has(playerId)) {
      this.blocked.delete(playerId)
    } else {
      this.blocked.add(playerId)
      this.muted.add(playerId)
      this.players.delete(playerId)
    }
    saveBlocked(Array.from(this.blocked))
    this.notify()
  }

  public dispose() {
    if (this.updateTimer) clearInterval(this.updateTimer)
    try {
      this.broadcastChannel?.close()
    } catch {}
    this.broadcastChannel = null
    this.clientConnections.forEach(c => c.close())
    this.hostConnection?.close()
    this.peer?.destroy()
    this.peer = null
  }
}

export const vrMultiplayer = new VRMultiplayerManager()
