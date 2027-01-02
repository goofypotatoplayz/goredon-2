import { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { FONTS, Text } from './GameText'
import { Group, Vector3 } from 'three'
import { THEME } from '@/lib/theme'
import { uiClick } from '@/lib/uiAudio'
import { useMapTravel, type GameMap } from './MapTravel'
import { LOBBY_BOARD } from '@/lib/lobbyBoard'
import { MAX_PLAYERS, vrMultiplayer, type ConnectionStatus } from '@/lib/multiplayer'
import { MAX_NAME } from '@/lib/playerName'
import { toast } from 'sonner'
import { climb, CURSE_IDS, CURSES, payFor, timesFor, type Curse } from '@/lib/curses'
import type { ChallengeDifficulty } from '@/lib/dailyReset'
import { useClimb } from './Curses'

type BoardTab = 'players' | 'maps' | 'room' | 'pending' | 'friends' | 'username'
export type Touchable = { group: RefObject<Group | null>; width: number; height: number; press: () => void }

const LIT = THEME.screen
const BONE = THEME.text
const DARK = THEME.ink
const MAX_CODE = 8
/** How close a fingertip must be to a button's face to press it, in board units. */
const TOUCH_DEPTH = 0.09

const STATUS: Record<ConnectionStatus, { label: string; color: string }> = {
  connecting: { label: 'RAISING THE SHIP...', color: THEME.screen },
  online: { label: 'LINE OPEN', color: BONE },
  full: { label: 'NO BUNKS LEFT', color: THEME.warn },
  offline: { label: 'LINE DEAD. RETRYING', color: THEME.warn },
}

export const TouchContext = createContext<Set<Touchable>>(new Set())

/** One button for both worlds: a single pointer press on screen, a fingertip tap in a headset. */
export function BoardButton({ x = 0, y, width, height, label, fontSize = 0.062, color = THEME.screenDim, textColor = BONE, onPress, children }: {
  x?: number
  y: number
  width: number
  height: number
  label?: string
  fontSize?: number
  color?: string
  textColor?: string
  onPress: () => void
  children?: ReactNode
}) {
  const group = useRef<Group>(null)
  const touchables = useContext(TouchContext)
  const press = useRef(onPress)
  useEffect(() => { press.current = onPress })
  useEffect(() => {
    const touchable: Touchable = { group, width, height, press: () => { uiClick(); press.current() } }
    touchables.add(touchable)
    return () => { touchables.delete(touchable) }
  }, [touchables, width, height])

  return (
    <group
      ref={group}
      position={[x, y, 0.03]}
      onPointerDown={event => {
        event.stopPropagation()
        uiClick()
        onPress()
      }}
    >
      <mesh>
        <boxGeometry args={[width, height, 0.02]} />
        <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.35} roughness={0.5} />
      </mesh>
      {label && (
        <Text raycast={() => {}} position={[0, 0, 0.015]} fontSize={fontSize} color={textColor} anchorX="center" anchorY="middle">
          {label}
        </Text>
      )}
      {children}
    </group>
  )
}

function Label({ x = 0, y, size = 0.065, color = THEME.quiet, align = 'center', children }: { x?: number; y: number; size?: number; color?: string; align?: 'left' | 'center' | 'right'; children: string }) {
  return (
    <Text raycast={() => {}} position={[x, y, 0.045]} fontSize={size} color={color} anchorX={align} anchorY="middle">
      {children}
    </Text>
  )
}

function Keyboard({ value, placeholder, symbol, onChange, limit }: { value: string; placeholder: string; symbol: string; onChange: (update: (previous: string) => string) => void; limit: number }) {
  const rows = ['1234567890', 'QWERTYUIOP', `ASDFGHJKL${symbol}`, 'ZXCVBNM']
  return (
    <>
      <mesh position={[0, 0.5, 0.02]}>
        <boxGeometry args={[3.1, 0.24, 0.02]} />
        <meshStandardMaterial color="#0c0d0a" roughness={0.3} />
      </mesh>
      <Label y={0.5} size={0.13} color={value ? LIT : '#5b7576'}>{value || placeholder}</Label>
      {rows.map((row, rowIndex) =>
        row.split('').map((key, i) => (
          <BoardButton
            key={key}
            x={(i - 4.5) * 0.32}
            y={0.25 - rowIndex * 0.21}
            width={0.29}
            height={0.18}
            fontSize={0.09}
            color="#10272c"
            textColor="#e6dfcb"
            label={key}
            onPress={() => onChange(previous => (previous.length < limit ? previous + key : previous))}
          />
        ))
      )}
      <BoardButton x={0.98} y={-0.38} width={0.44} height={0.18} color={THEME.warnDim} textColor="#ffb3a6" label="DELETE" onPress={() => onChange(previous => previous.slice(0, -1))} />
      <BoardButton x={1.45} y={-0.38} width={0.44} height={0.18} color={THEME.screenDim} textColor={THEME.screen} label="CLEAR" onPress={() => onChange(() => '')} />
    </>
  )
}

/** Fires the button a fingertip lands on. The finger has to lift off before it can press again. */
export function useFingertips(controllers: Group[], fingerVisuals: RefObject<Array<Array<Group | null>>>, touchables: Set<Touchable>, /** Things worn on one wrist are only for the other hand */ only?: 'left' | 'right') {
  const resting = useRef([false, false])
  const tip = useMemo(() => new Vector3(), [])
  const local = useMemo(() => new Vector3(), [])
  useFrame(({ gl }) => {
    if (!gl.xr.isPresenting) return
    controllers.forEach((controller, hand) => {
      const finger = fingerVisuals.current[hand]?.[1]
      if (!controller.visible || !finger || only && (controller.userData.inputSource as XRInputSource | null)?.handedness !== only) { resting.current[hand] = false; return }
      finger.updateWorldMatrix(true, false)
      finger.localToWorld(tip.set(0, 0, -0.11))
      let hit: Touchable | null = null
      for (const touchable of touchables) {
        const group = touchable.group.current
        if (!group) continue
        group.updateWorldMatrix(true, false)
        group.worldToLocal(local.copy(tip))
        if (Math.abs(local.x) < touchable.width / 2 && Math.abs(local.y) < touchable.height / 2 && Math.abs(local.z) < TOUCH_DEPTH) { hit = touchable; break }
      }
      if (hit && !resting.current[hand]) hit.press()
      resting.current[hand] = !!hit
    })
  })
}

/** Everywhere there is to go, two across */
const PLACES: readonly { map: GameMap; name: string; note: string; tint?: string }[] = [
  { map: 'cargo', name: 'CARGO HOLD', note: 'THREE OF THEM LOOSE' }, { map: 'mall', name: 'BE THE MONSTER', note: 'BTM. BRING PEOPLE' }, { map: 'sandbox', name: 'SANDBOX', note: 'NO CLOCK, NO RULES' }, { map: 'colossal', name: 'COLOSSAL', note: 'BRICKS, GIANTS, AND YOU', tint: '#1f5f9c' }, { map: 'lastcall', name: 'LAST CALL', note: 'ONE OF THE CUPS IS POISONED', tint: '#4a1712' }, { map: 'clouds', name: 'CLOUDS', note: 'LEAVE YOUR ARMS AT THE TOP', tint: '#4f5b60' },
  { map: 'challenge-easy', name: 'LIFT SHAFT: EASY', note: 'IT IS NOT' }, { map: 'challenge-hard', name: 'LIFT SHAFT: HARD', note: 'IT IS' }, { map: 'challenge-impossible', name: 'LIFT SHAFT: IMPOSSIBLE', note: 'HORNS AT THE TOP' },
]
/** There is only so much room on a button */
const SHORT: Record<Curse, string> = { dark: 'PITCH BLACK', arm: 'ONE ARM', fast: 'HYPER MONSTERS', slip: 'SLIPPERY' }
export function VRLobbyBoard({ controllers, fingerVisuals }: { controllers: Group[]; fingerVisuals: RefObject<Array<Array<Group | null>>> }) {
  const { teleportToMap, busy } = useMapTravel()
  const [tab, setTab] = useState<BoardTab>('players'), { wanted } = useClimb()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [name, setName] = useState(vrMultiplayer.localUsername)
  const [notice, setNotice] = useState('')
  const [, setRevision] = useState(0)
  const [touchables] = useState(() => new Set<Touchable>())
  useFingertips(controllers, fingerVisuals, touchables)

  useEffect(() => vrMultiplayer.subscribe(() => setRevision(r => r + 1)), [])
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 4000)
    return () => clearTimeout(timer)
  }, [notice])

  // Page pop-ups are invisible inside a headset, so every message also shows on the board.
  const say = (message: string) => {
    setNotice(message.toUpperCase())
    toast(message)
  }

  const { currentRoom, status, pendingRequests, friends, muted, blocked, localId } = vrMultiplayer
  // Own row first, then everyone else in the order they arrived.
  const players = Array.from(vrMultiplayer.players.values()).sort((a, b) => Number(b.id === localId) - Number(a.id === localId))
  const selected = players.find(p => p.id === selectedId)

  const join = (room: string) => {
    const joined = vrMultiplayer.joinRoom(room)
    if (!joined) return say('Punch in a code first')
    setCode('')
    setSelectedId(null)
    setTab('players')
    say(`Heading for ${joined}`)
  }
  const createPrivate = () => {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    join(Array.from({ length: 5 }, () => letters[Math.floor(Math.random() * letters.length)]).join(''))
  }
  const saveName = () => {
    if (!name.trim()) return say('You need a name')
    vrMultiplayer.setUsername(name)
    say(`You\'re down as ${vrMultiplayer.localUsername}`)
  }

  const tabs: Array<{ id: BoardTab; label: string }> = [
    { id: 'players', label: 'CREW' },
    { id: 'maps', label: 'MAPS' },
    { id: 'room', label: 'ROOM CODE' },
    { id: 'pending', label: pendingRequests.length ? `REQUESTS (${pendingRequests.length})` : 'REQUESTS' },
    { id: 'friends', label: 'FRIENDS' },
    { id: 'username', label: 'NAME' },
  ]
  const hints: Record<BoardTab, string> = {
    players: 'TAP A NAME TO MUTE, BLOCK OR ADD THEM',
    maps: 'GOING ALONE. EVERYBODY ELSE STAYS WHERE THEY ARE',
    room: 'SAME CODE, SAME SHIP. PASS IT ROUND',
    pending: pendingRequests.length ? 'THEY WANT TO CREW WITH YOU' : 'NOBODY\'S ASKED',
    friends: friends.length ? 'PEOPLE YOU\'D OPEN A DOOR FOR' : 'NOBODY YET. TAP A NAME UNDER CREW',
    username: 'WHAT GOES ON YOUR NAME TAG',
  }

  return (
    <TouchContext.Provider value={touchables}>
      <group name="lobby-board" position={[LOBBY_BOARD.x, LOBBY_BOARD.y, LOBBY_BOARD.z]} rotation={[0, LOBBY_BOARD.yaw, 0]} scale={LOBBY_BOARD.scale}>
        {/* Panel, painted trim and two short feet down to the deck */}
        <mesh position={[0, 0, -0.05]} castShadow receiveShadow>
          <boxGeometry args={[3.6, 2.5, 0.1]} />
          <meshStandardMaterial color="#2b2a23" metalness={0.5} roughness={0.7} />
        </mesh>
        <mesh>
          <boxGeometry args={[3.5, 2.4, 0.02]} />
          <meshStandardMaterial color={THEME.glass} roughness={0.5} />
        </mesh>
        {[-1.2, 1.2].map(y => (
          <mesh key={y} position={[0, y, 0.01]}><boxGeometry args={[3.54, 0.03, 0.02]} /><meshBasicMaterial color={LIT} /></mesh>
        ))}
        {[-1.76, 1.76].map(x => (
          <mesh key={x} position={[x, 0, 0.01]}><boxGeometry args={[0.03, 2.42, 0.02]} /><meshBasicMaterial color={LIT} /></mesh>
        ))}
        {[-1.3, 1.3].map(x => (
          <mesh key={x} position={[x, -1.36, -0.05]} castShadow><boxGeometry args={[0.3, 0.24, 0.4]} /><meshStandardMaterial color="#2b2a23" metalness={0.5} roughness={0.7} /></mesh>
        ))}

        {/* Somebody keeps a tally on the frame */}
        <Text raycast={() => {}} font={FONTS.marker} position={[-1.05, -1.36, 0.02]} rotation={[0, 0, 0.03]} fontSize={0.15} color="#e6dfcb" anchorX="left" anchorY="middle">lights out means lights OUT</Text>
        <Label x={-1.65} y={1.07} size={0.1} color={LIT} align="left">{`SHIP: ${currentRoom}`}</Label>
        <Label x={0.35} y={1.07} size={0.07} color={STATUS[status].color}>{STATUS[status].label}</Label>
        <Label x={1.65} y={1.07} size={0.085} color={BONE} align="right">{`${players.length}/${MAX_PLAYERS} ABOARD`}</Label>

        {tabs.map((item, i) => (
          <BoardButton
            key={item.id}
            x={(i - 2.5) * 0.575}
            y={0.87}
            width={0.55}
            fontSize={0.052}
            height={0.18}
            label={item.label}
            color={tab === item.id ? LIT : item.id === 'pending' && pendingRequests.length ? '#8a2c1e' : '#10272c'}
            textColor={tab === item.id ? DARK : BONE}
            onPress={() => { setName(vrMultiplayer.localUsername); setTab(item.id) }}
          />
        ))}
        <Label y={0.7} size={0.055} color={notice ? LIT : THEME.quiet}>{notice || hints[tab]}</Label>

        {tab === 'maps' && PLACES.map((place, i) => (
          <BoardButton key={place.map} x={i % 2 ? 0.85 : -0.85} y={0.44 - Math.floor(i / 2) * 0.3} width={1.64} height={0.27} color={place.tint ?? THEME.screenDim} onPress={() => { if (!busy) teleportToMap(place.map) }}>
            <Text raycast={() => {}} font={FONTS.stencil} position={[0, 0.045, 0.015]} fontSize={0.115} color={BONE} anchorX="center" anchorY="middle">{place.name}</Text>
            <Text raycast={() => {}} position={[0, -0.085, 0.015]} fontSize={0.055} color={THEME.quiet} anchorX="center" anchorY="middle">{(many => place.map === 'lastcall' && many ? `${many} SAT DOWN ALREADY` : place.map.startsWith('challenge-') && wanted.length ? `CURSED. PAYS ${payFor(place.map.slice(10) as ChallengeDifficulty, timesFor(wanted))} DNA, ONCE A DAY` : place.note)(players.filter(p => p.map === place.map).length)}</Text>
          </BoardButton>
        ))}

        {/* What makes the last three of those harder, and what it comes to */}
        {tab === 'maps' && CURSE_IDS.map((id, i) => { const lit = wanted.includes(id); return (
          <BoardButton key={id} x={(i - 1.5) * 0.845} y={-0.97} width={0.81} height={0.2} color={lit ? '#8a2c1e' : '#1c1512'} onPress={() => climb.toggle(id)}>
            <Text raycast={() => {}} position={[0, 0.032, 0.015]} fontSize={0.05} color={lit ? '#ffd9d2' : BONE} anchorX="center" anchorY="middle">{SHORT[id]}</Text>
            <Text raycast={() => {}} position={[0, -0.042, 0.015]} fontSize={0.042} color={lit ? '#ffb3a6' : THEME.quiet} anchorX="center" anchorY="middle">{`${lit ? 'ON' : 'CURSE'}, +${CURSES[id].bonus * 100}% DNA`}</Text>
          </BoardButton>
        ) })}

        {tab === 'players' && (
          <>
            {Array.from({ length: MAX_PLAYERS }, (_, i) => {
              const p = players[i]
              const x = i < 10 ? -0.85 : 0.85
              const y = 0.57 - (i % 10) * 0.145
              if (!p) {
                return (
                  <group key={i}>
                    <mesh position={[x, y, 0.02]}><boxGeometry args={[1.64, 0.125, 0.01]} /><meshStandardMaterial color="#0d191b" /></mesh>
                    <Label x={x - 0.76} y={y} size={0.055} color="#4d6566" align="left">{`${i + 1}. EMPTY BUNK`}</Label>
                  </group>
                )
              }
              const isMe = p.id === localId
              const isSelected = p.id === selectedId
              const tag = isMe ? ' (YOU)' : blocked.has(p.id) ? ' [BLOCKED]' : muted.has(p.id) ? ' [MUTED]' : ''
              return (
                <BoardButton key={i} x={x} y={y} width={1.64} height={0.125} color={isSelected ? LIT : isMe ? '#174049' : '#0f2227'} onPress={() => { if (!isMe) setSelectedId(isSelected ? null : p.id) }}>
                  <mesh position={[-0.75, 0, 0.012]} raycast={() => {}}><circleGeometry args={[0.035, 16]} /><meshBasicMaterial color={p.color} /></mesh>
                  <Text raycast={() => {}} position={[-0.68, 0, 0.015]} fontSize={0.062} color={isSelected ? DARK : isMe ? LIT : '#e6dfcb'} anchorX="left" anchorY="middle">{`${p.username}${tag}`}</Text>
                  <Text raycast={() => {}} position={[0.77, 0, 0.015]} fontSize={0.05} color={isSelected ? DARK : THEME.quiet} anchorX="right" anchorY="middle">{p.map === 'ship' ? 'SHIP' : p.map === 'cargo' ? 'CARGO' : p.map === 'mall' ? 'BTM' : p.map === 'sandbox' ? 'SANDBOX' : p.map === 'colossal' ? 'COLOSSAL' : p.map === 'lastcall' ? 'LAST CALL' : p.map === 'clouds' ? 'CLOUDS' : p.map.replace('challenge-', '').toUpperCase()}</Text>
                </BoardButton>
              )
            })}
            {selected && (
              <>
                <Label x={-1.62} y={-1.02} size={0.075} color={LIT} align="left">{selected.username}</Label>
                <BoardButton x={-0.02} y={-1.02} width={0.6} height={0.2} color={muted.has(selected.id) ? '#8a2c1e' : THEME.screenDim} label={muted.has(selected.id) ? 'UNMUTE' : 'MUTE'} onPress={() => vrMultiplayer.toggleMute(selected.id)} />
                <BoardButton x={0.61} y={-1.02} width={0.6} height={0.2} color={THEME.warnDim} textColor="#ffb3a6" label={blocked.has(selected.id) ? 'UNBLOCK' : 'BLOCK'} onPress={() => vrMultiplayer.toggleBlock(selected.id)} />
                <BoardButton
                  x={1.31}
                  y={-1.02}
                  width={0.74}
                  height={0.2}
                  color={LIT}
                  textColor={DARK}
                  label={friends.includes(selected.username) ? 'FRIENDS' : '+ ADD FRIEND'}
                  onPress={() => {
                    if (friends.includes(selected.username)) return
                    vrMultiplayer.sendFriendRequest(selected.id)
                    say(`Asked ${selected.username}`)
                  }}
                />
              </>
            )}
          </>
        )}

        {tab === 'room' && (
          <>
            <Keyboard value={code} placeholder="ROOM CODE" symbol="-" limit={MAX_CODE} onChange={setCode} />
            <BoardButton y={-0.67} width={3.1} height={0.24} color={BONE} textColor={DARK} fontSize={0.095} label="JOIN THIS CODE" onPress={() => join(code)} />
            <BoardButton x={-0.79} y={-0.97} width={1.52} height={0.22} color={LIT} textColor={DARK} fontSize={0.075} label="START A PRIVATE SHIP" onPress={createPrivate} />
            <BoardButton x={0.79} y={-0.97} width={1.52} height={0.22} color={THEME.screenDim} fontSize={0.075} label="PUBLIC LOBBY" onPress={() => join('LOBBY-1')} />
          </>
        )}

        {tab === 'pending' && pendingRequests.slice(0, 6).map((request, i) => (
          <group key={request.id}>
            <Label x={-1.6} y={0.46 - i * 0.27} size={0.085} color="#e6dfcb" align="left">{request.fromUsername}</Label>
            <BoardButton x={0.6} y={0.46 - i * 0.27} width={0.7} height={0.21} color={LIT} textColor={DARK} label="ACCEPT" onPress={() => { vrMultiplayer.acceptFriendRequest(request); say(`${request.fromUsername} is with you`) }} />
            <BoardButton x={1.33} y={0.46 - i * 0.27} width={0.66} height={0.21} color={THEME.warnDim} textColor="#ffb3a6" label="DECLINE" onPress={() => vrMultiplayer.declineFriendRequest(request.id)} />
          </group>
        ))}

        {tab === 'friends' && friends.slice(-11).map((friend, i) => {
          const here = players.some(p => p.username === friend)
          return (
            <group key={friend}>
              <Label x={-1.6} y={0.54 - i * 0.155} size={0.08} color="#e6dfcb" align="left">{friend}</Label>
              <Label x={1.6} y={0.54 - i * 0.155} size={0.06} color={here ? LIT : '#6f8988'} align="right">{here ? 'IN THIS ROOM' : 'NOT IN THIS ROOM'}</Label>
            </group>
          )
        })}

        {tab === 'username' && (
          <>
            <Keyboard value={name} placeholder="YOUR NAME" symbol="_" limit={MAX_NAME} onChange={setName} />
            <BoardButton y={-0.75} width={3.1} height={0.26} color={LIT} textColor={DARK} fontSize={0.095} label="SAVE NAME" onPress={saveName} />
          </>
        )}
      </group>
    </TouchContext.Provider>
  )
}
