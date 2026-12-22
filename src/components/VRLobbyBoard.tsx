import { useEffect, useMemo, useState } from 'react'
import { Text } from '@react-three/drei'
import { Color } from 'three'
import { uiClick } from '@/lib/uiAudio'
import {
  vrMultiplayer,
  getSavedUsername,
  saveUsername,
  type NetworkPlayer,
  type FriendRequest,
} from '@/lib/multiplayer'
import { toast } from 'sonner'

type BoardTab = 'players' | 'room' | 'pending' | 'friends' | 'username'

export function VRLobbyBoard({
  position = [-5.6, 2.1, 1.2] as [number, number, number],
  rotation = [0, 0.42, 0] as [number, number, number],
}: {
  position?: [number, number, number]
  rotation?: [number, number, number]
}) {
  const [tab, setTab] = useState<BoardTab>('players')
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null)
  const [typedCode, setTypedCode] = useState('')
  const [typedUsername, setTypedUsername] = useState(getSavedUsername())
  const [showRoomKeyboard, setShowRoomKeyboard] = useState(false)
  const [, setRosterRevision] = useState(0)

  useEffect(() => {
    return vrMultiplayer.subscribe(() => {
      setRosterRevision(r => r + 1)
    })
  }, [])

  const playersList = useMemo(() => {
    return Array.from(vrMultiplayer.players.values())
  }, [vrMultiplayer.players])

  const pendingRequests = vrMultiplayer.pendingRequests
  const friendsList = vrMultiplayer.friends
  const currentRoom = vrMultiplayer.currentRoom

  const handleCreatePrivate = () => {
    uiClick()
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    let code = ''
    for (let i = 0; i < 4; i++) {
      code += chars[Math.floor(Math.random() * chars.length)]
    }
    vrMultiplayer.joinRoom(code)
    toast.success(`Created private VR room: ${code}`)
  }

  const handleJoinTypedRoom = () => {
    uiClick()
    if (!typedCode.trim()) {
      toast.info('Please type a room code first')
      return
    }
    const code = typedCode.trim().toUpperCase()
    vrMultiplayer.joinRoom(code)
    toast.success(`Joined room: ${code}`)
    setTypedCode('')
    setShowRoomKeyboard(false)
  }

  const handleKeyPress = (char: string) => {
    uiClick()
    if (char === 'CLR') {
      setTypedCode('')
    } else if (char === 'DEL') {
      setTypedCode(prev => prev.slice(0, -1))
    } else if (typedCode.length < 8) {
      setTypedCode(prev => prev + char)
    }
  }

  const handleUsernameKey = (char: string) => {
    uiClick()
    if (char === 'CLR') {
      setTypedUsername('')
    } else if (char === 'DEL') {
      setTypedUsername(prev => prev.slice(0, -1))
    } else if (typedUsername.length < 14) {
      setTypedUsername(prev => prev + char)
    }
  }

  const handleSaveUsername = () => {
    uiClick()
    if (!typedUsername.trim()) {
      toast.info('Username cannot be empty')
      return
    }
    vrMultiplayer.setUsername(typedUsername.trim())
    toast.success(`Meta username saved: ${typedUsername.trim()}`)
  }

  const selectedPlayer = playersList.find(p => p.id === selectedPlayerId)

  return (
    // Scaled down multiplayer board (scale 0.72) for a smaller, cleaner footprint in the ship
    <group position={position} rotation={rotation} scale={0.72}>
      {/* Board Outer Metal Enclosure & Neon Cyan Border */}
      <mesh position={[0, 0, -0.05]} castShadow receiveShadow>
        <boxGeometry args={[3.6, 2.5, 0.1]} />
        <meshStandardMaterial color="#0e171b" metalness={0.8} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0, 0]}>
        <boxGeometry args={[3.5, 2.4, 0.02]} />
        <meshStandardMaterial color="#061114" roughness={0.5} />
      </mesh>
      {/* Cyan Neon Edge Trim */}
      <mesh position={[0, 1.2, 0.01]}>
        <boxGeometry args={[3.54, 0.03, 0.02]} />
        <meshBasicMaterial color="#05cdff" />
      </mesh>
      <mesh position={[0, -1.2, 0.01]}>
        <boxGeometry args={[3.54, 0.03, 0.02]} />
        <meshBasicMaterial color="#05cdff" />
      </mesh>
      {[-1.76, 1.76].map(x => (
        <mesh key={x} position={[x, 0, 0.01]}>
          <boxGeometry args={[0.03, 2.42, 0.02]} />
          <meshBasicMaterial color="#05cdff" />
        </mesh>
      ))}

      {/* Header Banner - "AP3X // VR LOBBY SOCIAL HUB" Removed as requested */}
      <group position={[0, 0.98, 0.02]}>
        <Text position={[-1.5, 0.08, 0]} fontSize={0.095} color="#05cdff" anchorX="left">
          {`CURRENT ROOM: ${currentRoom}`}
        </Text>
        <Text position={[1.5, 0.08, 0]} fontSize={0.085} color="#c5ffd3" anchorX="right">
          {`${playersList.length}/20 PLAYERS ONLINE`}
        </Text>
        <mesh position={[0, -0.06, 0]}>
          <boxGeometry args={[3.3, 0.012, 0.01]} />
          <meshBasicMaterial color="#1a353c" />
        </mesh>
      </group>

      {/* Navigation Tabs (Large VR Touch Buttons with both onClick and onPointerDown) */}
      <group position={[0, 0.78, 0.02]}>
        {[
          { id: 'players' as const, label: `PLAYERS (${playersList.length}/20)` },
          { id: 'room' as const, label: 'ROOM KEYBOARD' },
          {
            id: 'pending' as const,
            label: pendingRequests.length > 0 ? `PENDING (${pendingRequests.length}!)` : 'PENDING',
          },
          { id: 'friends' as const, label: `FRIENDS (${friendsList.length})` },
          { id: 'username' as const, label: 'META USERNAME' },
        ].map((t, idx) => {
          const active = tab === t.id
          const btnX = (idx - 2) * 0.66
          const handleTabClick = (e: { stopPropagation: () => void }) => {
            e.stopPropagation()
            uiClick()
            setTab(t.id)
            if (t.id === 'room') setShowRoomKeyboard(true)
          }
          return (
            <group
              key={t.id}
              position={[btnX, 0, 0]}
              onClick={handleTabClick}
              onPointerDown={handleTabClick}
            >
              <mesh>
                <boxGeometry args={[0.62, 0.12, 0.02]} />
                <meshStandardMaterial
                  color={active ? '#05cdff' : t.id === 'pending' && pendingRequests.length > 0 ? '#ffaa22' : '#14252a'}
                  emissive={active ? '#027a99' : '#000000'}
                  emissiveIntensity={0.5}
                />
              </mesh>
              <Text
                position={[0, 0, 0.015]}
                fontSize={0.044}
                color={active ? '#050505' : '#c5ffd3'}
                anchorX="center"
                anchorY="middle"
              >
                {t.label}
              </Text>
            </group>
          )
        })}
      </group>

      {/* BIG DIGITAL KEYBOARD MODAL FOR ROOM CODE */}
      {showRoomKeyboard ? (
        <group position={[0, -0.05, 0.03]}>
          {/* Keyboard Backing Panel */}
          <mesh position={[0, -0.05, -0.01]}>
            <boxGeometry args={[3.36, 1.62, 0.02]} />
            <meshStandardMaterial color="#071317" roughness={0.4} />
          </mesh>
          <mesh position={[0, 0.74, 0]}>
            <boxGeometry args={[3.38, 0.02, 0.01]} />
            <meshBasicMaterial color="#05cdff" />
          </mesh>

          {/* Room Code Display Box */}
          <group position={[0, 0.58, 0]}>
            <mesh>
              <boxGeometry args={[3.0, 0.22, 0.02]} />
              <meshStandardMaterial color="#030b0e" roughness={0.2} metalness={0.8} />
            </mesh>
            <Text
              position={[-1.38, 0, 0.015]}
              fontSize={0.055}
              color="#79a2aa"
              anchorX="left"
              anchorY="middle"
            >
              ENTER ROOM CODE:
            </Text>
            <Text
              position={[0.2, 0, 0.015]}
              fontSize={0.095}
              color="#05cdff"
              anchorX="center"
              anchorY="middle"
            >
              {typedCode ? typedCode : '[ TYPE CODE HERE ]'}
            </Text>
          </group>

          {/* Digit Row: 1 2 3 4 5 6 7 8 9 0 */}
          {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((digit, idx) => {
            const btnX = (idx - 4.5) * 0.31
            const onDigit = (e: { stopPropagation: () => void }) => {
              e.stopPropagation()
              handleKeyPress(digit)
            }
            return (
              <group
                key={digit}
                position={[btnX, 0.32, 0]}
                onClick={onDigit}
                onPointerDown={onDigit}
              >
                <mesh>
                  <boxGeometry args={[0.28, 0.16, 0.02]} />
                  <meshStandardMaterial color="#112930" metalness={0.5} roughness={0.4} />
                </mesh>
                <Text position={[0, 0, 0.015]} fontSize={0.065} color="#c5ffd3" anchorX="center" anchorY="middle">
                  {digit}
                </Text>
              </group>
            )
          })}

          {/* Letter Row 1: Q W E R T Y U I O P */}
          {['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'].map((char, idx) => {
            const btnX = (idx - 4.5) * 0.31
            const onChar = (e: { stopPropagation: () => void }) => {
              e.stopPropagation()
              handleKeyPress(char)
            }
            return (
              <group
                key={char}
                position={[btnX, 0.12, 0]}
                onClick={onChar}
                onPointerDown={onChar}
              >
                <mesh>
                  <boxGeometry args={[0.28, 0.16, 0.02]} />
                  <meshStandardMaterial color="#10252a" metalness={0.6} roughness={0.4} />
                </mesh>
                <Text position={[0, 0, 0.015]} fontSize={0.06} color="#d8f4ed" anchorX="center" anchorY="middle">
                  {char}
                </Text>
              </group>
            )
          })}

          {/* Letter Row 2: A S D F G H J K L - */}
          {['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '-'].map((char, idx) => {
            const btnX = (idx - 4.5) * 0.31
            const onChar = (e: { stopPropagation: () => void }) => {
              e.stopPropagation()
              handleKeyPress(char)
            }
            return (
              <group
                key={char}
                position={[btnX, -0.08, 0]}
                onClick={onChar}
                onPointerDown={onChar}
              >
                <mesh>
                  <boxGeometry args={[0.28, 0.16, 0.02]} />
                  <meshStandardMaterial color="#10252a" metalness={0.6} roughness={0.4} />
                </mesh>
                <Text position={[0, 0, 0.015]} fontSize={0.06} color="#d8f4ed" anchorX="center" anchorY="middle">
                  {char}
                </Text>
              </group>
            )
          })}

          {/* Letter Row 3: Z X C V B N M  [DEL]  [CLR] */}
          {['Z', 'X', 'C', 'V', 'B', 'N', 'M'].map((char, idx) => {
            const btnX = (idx - 3.8) * 0.31
            const onChar = (e: { stopPropagation: () => void }) => {
              e.stopPropagation()
              handleKeyPress(char)
            }
            return (
              <group
                key={char}
                position={[btnX, -0.28, 0]}
                onClick={onChar}
                onPointerDown={onChar}
              >
                <mesh>
                  <boxGeometry args={[0.28, 0.16, 0.02]} />
                  <meshStandardMaterial color="#10252a" metalness={0.6} roughness={0.4} />
                </mesh>
                <Text position={[0, 0, 0.015]} fontSize={0.06} color="#d8f4ed" anchorX="center" anchorY="middle">
                  {char}
                </Text>
              </group>
            )
          })}

          {/* Delete Button */}
          <group
            position={[0.88, -0.28, 0]}
            onClick={e => {
              e.stopPropagation()
              handleKeyPress('DEL')
            }}
            onPointerDown={e => {
              e.stopPropagation()
              handleKeyPress('DEL')
            }}
          >
            <mesh>
              <boxGeometry args={[0.42, 0.16, 0.02]} />
              <meshStandardMaterial color="#421a22" />
            </mesh>
            <Text position={[0, 0, 0.015]} fontSize={0.05} color="#ff7788" anchorX="center" anchorY="middle">
              DEL ⌫
            </Text>
          </group>

          {/* Clear Button */}
          <group
            position={[1.36, -0.28, 0]}
            onClick={e => {
              e.stopPropagation()
              handleKeyPress('CLR')
            }}
            onPointerDown={e => {
              e.stopPropagation()
              handleKeyPress('CLR')
            }}
          >
            <mesh>
              <boxGeometry args={[0.42, 0.16, 0.02]} />
              <meshStandardMaterial color="#352814" />
            </mesh>
            <Text position={[0, 0, 0.015]} fontSize={0.05} color="#ffbb44" anchorX="center" anchorY="middle">
              CLR ✕
            </Text>
          </group>

          {/* Action Row: [CLOSE / CANCEL]  [JOIN ROOM CODE] */}
          <group position={[-0.85, -0.56, 0]}>
            <group
              onClick={e => {
                e.stopPropagation()
                uiClick()
                setShowRoomKeyboard(false)
              }}
              onPointerDown={e => {
                e.stopPropagation()
                uiClick()
                setShowRoomKeyboard(false)
              }}
            >
              <mesh>
                <boxGeometry args={[1.3, 0.22, 0.02]} />
                <meshStandardMaterial color="#1a2528" roughness={0.4} />
              </mesh>
              <Text position={[0, 0, 0.015]} fontSize={0.058} color="#cbcccc" anchorX="center" anchorY="middle">
                BACK TO LOBBY
              </Text>
            </group>
          </group>

          <group position={[0.65, -0.56, 0]}>
            <group
              onClick={e => {
                e.stopPropagation()
                handleJoinTypedRoom()
              }}
              onPointerDown={e => {
                e.stopPropagation()
                handleJoinTypedRoom()
              }}
            >
              <mesh>
                <boxGeometry args={[1.65, 0.22, 0.02]} />
                <meshStandardMaterial
                  color="#c5ffd3"
                  emissive="#05cdff"
                  emissiveIntensity={0.3}
                  roughness={0.2}
                />
              </mesh>
              <Text position={[0, 0, 0.015]} fontSize={0.065} color="#050505" anchorX="center" anchorY="middle">
                ✓ JOIN ROOM CODE
              </Text>
            </group>
          </group>
        </group>
      ) : (
        <>
          {/* 1. PLAYERS TAB (Up to 20 Slots with VR Actions) */}
          {tab === 'players' && (
            <group position={[0, 0.58, 0.02]}>
              {/* Quick Enter Room Code Button */}
              <group
                position={[1.1, 0.02, 0]}
                onClick={e => {
                  e.stopPropagation()
                  uiClick()
                  setShowRoomKeyboard(true)
                }}
                onPointerDown={e => {
                  e.stopPropagation()
                  uiClick()
                  setShowRoomKeyboard(true)
                }}
              >
                <mesh>
                  <boxGeometry args={[0.9, 0.1, 0.015]} />
                  <meshStandardMaterial color="#05cdff" emissive="#027a99" emissiveIntensity={0.4} />
                </mesh>
                <Text position={[0, 0, 0.012]} fontSize={0.038} color="#050505" anchorX="center" anchorY="middle">
                  ⌨ ENTER ROOM CODE
                </Text>
              </group>

              {/* Subheader */}
              <Text position={[-1.55, 0.02, 0]} fontSize={0.05} color="#8aadb4" anchorX="left">
                ACTIVE PLAYERS (TAP ROW TO MUTE / BLOCK / ADD)
              </Text>

              {/* 2-Column Player Grid (up to 20 players, 10 per column) */}
              {Array.from({ length: 20 }).map((_, i) => {
                const p = playersList[i]
                const col = i < 10 ? -0.8 : 0.8
                const row = (i % 10) * -0.11 - 0.08
                const isMe = p?.id === vrMultiplayer.localId
                const isSelected = p && p.id === selectedPlayerId
                const isMuted = p && vrMultiplayer.muted.has(p.id)
                const isBlocked = p && vrMultiplayer.blocked.has(p.id)

                const handleSelectPlayer = (e: { stopPropagation: () => void }) => {
                  e.stopPropagation()
                  if (p && !isMe) {
                    uiClick()
                    setSelectedPlayerId(selectedPlayerId === p.id ? null : p.id)
                  }
                }

                return (
                  <group
                    key={i}
                    position={[col, row, 0]}
                    onClick={handleSelectPlayer}
                    onPointerDown={handleSelectPlayer}
                  >
                    <mesh>
                      <boxGeometry args={[1.5, 0.09, 0.015]} />
                      <meshStandardMaterial
                        color={
                          isSelected
                            ? '#05cdff'
                            : isMe
                            ? '#14383a'
                            : p
                            ? '#0a1d22'
                            : '#061013'
                        }
                      />
                    </mesh>
                    {p ? (
                      <>
                        {/* Color Swatch Pill */}
                        <mesh position={[-0.66, 0, 0.01]}>
                          <circleGeometry args={[0.028, 12]} />
                          <meshBasicMaterial color={p.color} />
                        </mesh>
                        {/* Username */}
                        <Text
                          position={[-0.58, 0, 0.01]}
                          fontSize={0.048}
                          color={isSelected ? '#050505' : isMe ? '#05cdff' : '#d8f4ed'}
                          anchorX="left"
                          anchorY="middle"
                        >
                          {`${i + 1}. ${p.username} ${isMe ? '(YOU)' : ''} ${isMuted ? '[MUTED]' : ''} ${isBlocked ? '[BLOCKED]' : ''}`}
                        </Text>
                        {/* Map Location Badge */}
                        <Text
                          position={[0.66, 0, 0.01]}
                          fontSize={0.038}
                          color={isSelected ? '#050505' : '#739aa2'}
                          anchorX="right"
                          anchorY="middle"
                        >
                          {p.map === 'park' ? 'PARK' : 'SHIP'}
                        </Text>
                      </>
                    ) : (
                      <Text
                        position={[-0.66, 0, 0.01]}
                        fontSize={0.04}
                        color="#1c333a"
                        anchorX="left"
                        anchorY="middle"
                      >
                        {`${i + 1}. [EMPTY SLOT]`}
                      </Text>
                    )}
                  </group>
                )
              })}

              {/* Selected Player VR Action Bar */}
              {selectedPlayer && (
                <group position={[0, -1.22, 0.02]}>
                  <mesh>
                    <boxGeometry args={[3.2, 0.22, 0.02]} />
                    <meshStandardMaterial color="#092026" />
                  </mesh>
                  <Text position={[-1.4, 0.03, 0.015]} fontSize={0.05} color="#05cdff" anchorX="left">
                    {`ACTION FOR: ${selectedPlayer.username}`}
                  </Text>

                  {/* Mute Button */}
                  <group
                    position={[-0.35, -0.01, 0.015]}
                    onClick={e => {
                      e.stopPropagation()
                      uiClick()
                      vrMultiplayer.toggleMute(selectedPlayer.id)
                      toast.success(
                        vrMultiplayer.muted.has(selectedPlayer.id)
                          ? `Muted ${selectedPlayer.username}`
                          : `Unmuted ${selectedPlayer.username}`
                      )
                    }}
                    onPointerDown={e => {
                      e.stopPropagation()
                      uiClick()
                      vrMultiplayer.toggleMute(selectedPlayer.id)
                    }}
                  >
                    <mesh>
                      <boxGeometry args={[0.55, 0.12, 0.02]} />
                      <meshStandardMaterial
                        color={vrMultiplayer.muted.has(selectedPlayer.id) ? '#ffaa22' : '#14353d'}
                      />
                    </mesh>
                    <Text position={[0, 0, 0.015]} fontSize={0.045} color="#ffffff" anchorX="center" anchorY="middle">
                      {vrMultiplayer.muted.has(selectedPlayer.id) ? 'UNMUTE' : 'MUTE'}
                    </Text>
                  </group>

                  {/* Block Button */}
                  <group
                    position={[0.25, -0.01, 0.015]}
                    onClick={e => {
                      e.stopPropagation()
                      uiClick()
                      vrMultiplayer.toggleBlock(selectedPlayer.id)
                      toast.success(
                        vrMultiplayer.blocked.has(selectedPlayer.id)
                          ? `Blocked ${selectedPlayer.username}`
                          : `Unblocked ${selectedPlayer.username}`
                      )
                      setSelectedPlayerId(null)
                    }}
                    onPointerDown={e => {
                      e.stopPropagation()
                      uiClick()
                      vrMultiplayer.toggleBlock(selectedPlayer.id)
                      setSelectedPlayerId(null)
                    }}
                  >
                    <mesh>
                      <boxGeometry args={[0.55, 0.12, 0.02]} />
                      <meshStandardMaterial
                        color={vrMultiplayer.blocked.has(selectedPlayer.id) ? '#ff3344' : '#221115'}
                      />
                    </mesh>
                    <Text position={[0, 0, 0.015]} fontSize={0.045} color="#ff7788" anchorX="center" anchorY="middle">
                      {vrMultiplayer.blocked.has(selectedPlayer.id) ? 'UNBLOCK' : 'BLOCK'}
                    </Text>
                  </group>

                  {/* Add Friend Button */}
                  <group
                    position={[0.88, -0.01, 0.015]}
                    onClick={e => {
                      e.stopPropagation()
                      uiClick()
                      vrMultiplayer.sendFriendRequest(selectedPlayer.id, getSavedUsername())
                      toast.success(`Friend request sent to ${selectedPlayer.username}`)
                    }}
                    onPointerDown={e => {
                      e.stopPropagation()
                      uiClick()
                      vrMultiplayer.sendFriendRequest(selectedPlayer.id, getSavedUsername())
                    }}
                  >
                    <mesh>
                      <boxGeometry args={[0.62, 0.12, 0.02]} />
                      <meshStandardMaterial color="#05cdff" />
                    </mesh>
                    <Text position={[0, 0, 0.015]} fontSize={0.045} color="#050505" anchorX="center" anchorY="middle">
                      {vrMultiplayer.friends.includes(selectedPlayer.username) ? 'FRIEND ✓' : '+ ADD FRIEND'}
                    </Text>
                  </group>
                </group>
              )}
            </group>
          )}

          {/* 2. ROOM CODE & TOUCH KEYPAD TAB */}
          {tab === 'room' && (
            <group position={[0, 0.45, 0.02]}>
              {/* Quick Matchmaking & Private Room Actions */}
              <group position={[-0.85, 0, 0]}>
                <Text position={[0, 0.12, 0]} fontSize={0.065} color="#c5ffd3" anchorX="center">
                  {`CURRENT LOBBY: ${currentRoom}`}
                </Text>

                {/* Create Private Room */}
                <group
                  position={[0, -0.15, 0]}
                  onClick={e => {
                    e.stopPropagation()
                    handleCreatePrivate()
                  }}
                  onPointerDown={e => {
                    e.stopPropagation()
                    handleCreatePrivate()
                  }}
                >
                  <mesh>
                    <boxGeometry args={[1.4, 0.18, 0.02]} />
                    <meshStandardMaterial color="#05cdff" />
                  </mesh>
                  <Text position={[0, 0, 0.015]} fontSize={0.055} color="#050505" anchorX="center" anchorY="middle">
                    + CREATE PRIVATE ROOM
                  </Text>
                </group>

                {/* Auto-Fill Public Room */}
                <group
                  position={[0, -0.4, 0]}
                  onClick={e => {
                    e.stopPropagation()
                    uiClick()
                    vrMultiplayer.joinRoom('LOBBY-1')
                    toast.success('Joined public auto-fill LOBBY-1')
                  }}
                  onPointerDown={e => {
                    e.stopPropagation()
                    uiClick()
                    vrMultiplayer.joinRoom('LOBBY-1')
                  }}
                >
                  <mesh>
                    <boxGeometry args={[1.4, 0.18, 0.02]} />
                    <meshStandardMaterial color="#1a3d44" />
                  </mesh>
                  <Text position={[0, 0, 0.015]} fontSize={0.055} color="#c5ffd3" anchorX="center" anchorY="middle">
                    JOIN PUBLIC LOBBY-1
                  </Text>
                </group>

                {/* Open Big Keyboard Button */}
                <group
                  position={[0, -0.65, 0]}
                  onClick={e => {
                    e.stopPropagation()
                    uiClick()
                    setShowRoomKeyboard(true)
                  }}
                  onPointerDown={e => {
                    e.stopPropagation()
                    uiClick()
                    setShowRoomKeyboard(true)
                  }}
                >
                  <mesh>
                    <boxGeometry args={[1.4, 0.18, 0.02]} />
                    <meshStandardMaterial color="#0284c7" emissive="#0369a1" emissiveIntensity={0.5} />
                  </mesh>
                  <Text position={[0, 0, 0.015]} fontSize={0.05} color="#ffffff" anchorX="center" anchorY="middle">
                    ⌨ OPEN BIG KEYBOARD
                  </Text>
                </group>
              </group>

              {/* Direct Quick Keypad on right */}
              <group position={[0.85, 0.1, 0]}>
                {/* Input Display Box - clicking brings up big digital keyboard */}
                <group
                  position={[0, 0.15, 0]}
                  onClick={e => {
                    e.stopPropagation()
                    uiClick()
                    setShowRoomKeyboard(true)
                  }}
                  onPointerDown={e => {
                    e.stopPropagation()
                    uiClick()
                    setShowRoomKeyboard(true)
                  }}
                >
                  <mesh>
                    <boxGeometry args={[1.3, 0.18, 0.02]} />
                    <meshStandardMaterial color="#08181c" />
                  </mesh>
                  <Text position={[0, 0, 0.015]} fontSize={0.075} color="#05cdff" anchorX="center" anchorY="middle">
                    {typedCode ? typedCode : 'CLICK FOR KEYBOARD'}
                  </Text>
                </group>

                {/* 4x4 Touch Keypad Grid */}
                {[
                  ['1', '2', '3', '4'],
                  ['5', '6', '7', '8'],
                  ['9', '0', 'A', 'B'],
                  ['C', 'D', 'DEL', 'CLR'],
                ].map((row, rIdx) =>
                  row.map((key, cIdx) => {
                    const onKey = (e: { stopPropagation: () => void }) => {
                      e.stopPropagation()
                      handleKeyPress(key)
                    }
                    return (
                      <group
                        key={`${rIdx}-${cIdx}`}
                        position={[(cIdx - 1.5) * 0.32, -0.06 - rIdx * 0.18, 0]}
                        onClick={onKey}
                        onPointerDown={onKey}
                      >
                        <mesh>
                          <boxGeometry args={[0.28, 0.14, 0.02]} />
                          <meshStandardMaterial
                            color={key === 'DEL' ? '#3d1c22' : key === 'CLR' ? '#2e2815' : '#102a30'}
                          />
                        </mesh>
                        <Text position={[0, 0, 0.015]} fontSize={0.055} color="#d8f4ed" anchorX="center" anchorY="middle">
                          {key}
                        </Text>
                      </group>
                    )
                  })
                )}

                {/* Join Button */}
                <group
                  position={[0, -0.82, 0]}
                  onClick={e => {
                    e.stopPropagation()
                    handleJoinTypedRoom()
                  }}
                  onPointerDown={e => {
                    e.stopPropagation()
                    handleJoinTypedRoom()
                  }}
                >
                  <mesh>
                    <boxGeometry args={[1.3, 0.18, 0.02]} />
                    <meshStandardMaterial color="#c5ffd3" />
                  </mesh>
                  <Text position={[0, 0, 0.015]} fontSize={0.065} color="#050505" anchorX="center" anchorY="middle">
                    JOIN ROOM CODE
                  </Text>
                </group>
              </group>
            </group>
          )}

          {/* 3. PENDING FRIEND REQUESTS TAB */}
          {tab === 'pending' && (
            <group position={[0, 0.45, 0.02]}>
              <Text position={[0, 0.18, 0]} fontSize={0.06} color="#c5ffd3" anchorX="center">
                INCOMING VR FRIEND REQUESTS
              </Text>

              {pendingRequests.length === 0 ? (
                <Text position={[0, -0.3, 0]} fontSize={0.055} color="#5e828a" anchorX="center">
                  NO PENDING FRIEND REQUESTS AT THIS TIME
                </Text>
              ) : (
                pendingRequests.map((req, idx) => {
                  const onAccept = (e: { stopPropagation: () => void }) => {
                    e.stopPropagation()
                    uiClick()
                    vrMultiplayer.acceptFriendRequest(req)
                    toast.success(`Accepted friend request from ${req.fromUsername}!`)
                  }
                  const onDecline = (e: { stopPropagation: () => void }) => {
                    e.stopPropagation()
                    uiClick()
                    vrMultiplayer.declineFriendRequest(req.id)
                    toast.info(`Declined friend request`)
                  }
                  return (
                    <group key={req.id} position={[0, -0.15 - idx * 0.28, 0]}>
                      <mesh>
                        <boxGeometry args={[3.1, 0.22, 0.02]} />
                        <meshStandardMaterial color="#0c2329" />
                      </mesh>
                      <Text position={[-1.4, 0, 0.015]} fontSize={0.06} color="#d8f4ed" anchorX="left" anchorY="middle">
                        {`Friend request from: ${req.fromUsername}`}
                      </Text>

                      {/* Accept Button */}
                      <group
                        position={[0.65, 0, 0.015]}
                        onClick={onAccept}
                        onPointerDown={onAccept}
                      >
                        <mesh>
                          <boxGeometry args={[0.65, 0.14, 0.02]} />
                          <meshStandardMaterial color="#05cdff" />
                        </mesh>
                        <Text position={[0, 0, 0.015]} fontSize={0.048} color="#050505" anchorX="center" anchorY="middle">
                          ACCEPT
                        </Text>
                      </group>

                      {/* Decline Button */}
                      <group
                        position={[1.25, 0, 0.015]}
                        onClick={onDecline}
                        onPointerDown={onDecline}
                      >
                        <mesh>
                          <boxGeometry args={[0.45, 0.14, 0.02]} />
                          <meshStandardMaterial color="#3a181e" />
                        </mesh>
                        <Text position={[0, 0, 0.015]} fontSize={0.048} color="#ff7788" anchorX="center" anchorY="middle">
                          DECLINE
                        </Text>
                      </group>
                    </group>
                  )
                })
              )}
            </group>
          )}

          {/* 4. FRIENDS LIST TAB */}
          {tab === 'friends' && (
            <group position={[0, 0.45, 0.02]}>
              <Text position={[0, 0.18, 0]} fontSize={0.06} color="#c5ffd3" anchorX="center">
                SAVED VR FRIENDS LIST
              </Text>

              {friendsList.length === 0 ? (
                <Text position={[0, -0.3, 0]} fontSize={0.055} color="#5e828a" anchorX="center">
                  NO FRIENDS SAVED YET. TAP ANY PLAYER IN THE LOBBY TO ADD THEM!
                </Text>
              ) : (
                friendsList.map((friendName, idx) => {
                  const inRoom = playersList.some(p => p.username === friendName)
                  return (
                    <group key={idx} position={[0, -0.1 - idx * 0.18, 0]}>
                      <mesh>
                        <boxGeometry args={[2.8, 0.14, 0.02]} />
                        <meshStandardMaterial color="#0a1d22" />
                      </mesh>
                      <Text position={[-1.25, 0, 0.015]} fontSize={0.055} color="#d8f4ed" anchorX="left" anchorY="middle">
                        {friendName}
                      </Text>
                      <Text
                        position={[1.25, 0, 0.015]}
                        fontSize={0.045}
                        color={inRoom ? '#05cdff' : '#627d82'}
                        anchorX="right"
                        anchorY="middle"
                      >
                        {inRoom ? 'IN THIS LOBBY ✓' : 'OFFLINE'}
                      </Text>
                    </group>
                  )
                })
              )}
            </group>
          )}

          {/* 5. CHANGE META USERNAME TAB */}
          {tab === 'username' && (
            <group position={[0, 0.45, 0.02]}>
              <Text position={[0, 0.18, 0]} fontSize={0.06} color="#c5ffd3" anchorX="center">
                SET & SAVE YOUR META USERNAME
              </Text>

              {/* Current / Typed Username Display Box */}
              <mesh position={[0, -0.05, 0]}>
                <boxGeometry args={[1.8, 0.2, 0.02]} />
                <meshStandardMaterial color="#08181c" />
              </mesh>
              <Text position={[0, -0.05, 0.015]} fontSize={0.08} color="#05cdff" anchorX="center" anchorY="middle">
                {typedUsername || 'TYPE USERNAME...'}
              </Text>

              {/* Touch Keyboard Rows */}
              {[
                ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
                ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', '#'],
                ['Z', 'X', 'C', 'V', 'B', 'N', 'M', '1', '2', '3'],
                ['4', '5', '6', '7', '8', '9', '0', '_', 'DEL', 'CLR'],
              ].map((row, rIdx) =>
                row.map((char, cIdx) => {
                  const onChar = (e: { stopPropagation: () => void }) => {
                    e.stopPropagation()
                    handleUsernameKey(char)
                  }
                  return (
                    <group
                      key={`${rIdx}-${cIdx}`}
                      position={[(cIdx - 4.5) * 0.28, -0.28 - rIdx * 0.18, 0]}
                      onClick={onChar}
                      onPointerDown={onChar}
                    >
                      <mesh>
                        <boxGeometry args={[0.24, 0.14, 0.02]} />
                        <meshStandardMaterial
                          color={char === 'DEL' ? '#3d1c22' : char === 'CLR' ? '#2e2815' : '#102a30'}
                        />
                      </mesh>
                      <Text position={[0, 0, 0.015]} fontSize={0.05} color="#d8f4ed" anchorX="center" anchorY="middle">
                        {char}
                      </Text>
                    </group>
                  )
                })
              )}

              {/* Save Button */}
              <group
                position={[0, -1.08, 0]}
                onClick={e => {
                  e.stopPropagation()
                  handleSaveUsername()
                }}
                onPointerDown={e => {
                  e.stopPropagation()
                  handleSaveUsername()
                }}
              >
                <mesh>
                  <boxGeometry args={[1.6, 0.2, 0.02]} />
                  <meshStandardMaterial color="#05cdff" />
                </mesh>
                <Text position={[0, 0, 0.015]} fontSize={0.065} color="#050505" anchorX="center" anchorY="middle">
                  SAVE META USERNAME
                </Text>
              </group>
            </group>
          )}
        </>
      )}
    </group>
  )
}
