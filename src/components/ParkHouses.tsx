import { useEffect, useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import { Color, RepeatWrapping, SRGBColorSpace, type MeshStandardMaterial } from 'three'
import stoneBrickUrl from '@/assets/stone-brick.png'
import woodTextureUrl from '@/assets/stand-wood.png'
import { houses } from '@/lib/parkWorld'
import type { ParkHouse } from '@/lib/parkWorld'

interface ParkHousesProps {
  nightFactor: number
  windowMaterial: MeshStandardMaterial
  lanternMaterial: MeshStandardMaterial
}

export function ParkHouses({ nightFactor, windowMaterial, lanternMaterial }: ParkHousesProps) {
  const stoneSource = useTexture(stoneBrickUrl)
  const woodSource = useTexture(woodTextureUrl)

  const stoneTexture = useMemo(() => {
    const t = stoneSource.clone()
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(5, 1.5)
    t.colorSpace = SRGBColorSpace
    return t
  }, [stoneSource])

  const woodTexture = useMemo(() => {
    const t = woodSource.clone()
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(3, 3)
    t.colorSpace = SRGBColorSpace
    return t
  }, [woodSource])

  const roofTexture = useMemo(() => {
    const t = woodSource.clone()
    t.wrapS = t.wrapT = RepeatWrapping
    t.repeat.set(4, 5)
    t.colorSpace = SRGBColorSpace
    return t
  }, [woodSource])

  useEffect(() => {
    return () => {
      stoneTexture.dispose()
      woodTexture.dispose()
      roofTexture.dispose()
    }
  }, [stoneTexture, woodTexture, roofTexture])

  return (
    <group name="park-houses">
      {houses.map((house, idx) => (
        <SingleCabin
          key={idx}
          house={house}
          nightFactor={nightFactor}
          windowMaterial={windowMaterial}
          lanternMaterial={lanternMaterial}
          stoneTexture={stoneTexture}
          woodTexture={woodTexture}
          roofTexture={roofTexture}
        />
      ))}
    </group>
  )
}

function SingleCabin({
  house: h,
  nightFactor,
  windowMaterial,
  lanternMaterial,
  stoneTexture,
  woodTexture,
  roofTexture,
}: {
  house: ParkHouse
  nightFactor: number
  windowMaterial: MeshStandardMaterial
  lanternMaterial: MeshStandardMaterial
  stoneTexture: any
  woodTexture: any
  roofTexture: any
}) {
  const hw = h.w / 2
  const hd = h.d / 2
  const wallH = 3.0
  const doorW = 1.6
  const doorH = 2.25
  const wallSideW = (h.w - doorW) / 2
  const roofPitch = 0.62 // Steep rustic A-frame pitch matching the cabin photo
  const roofOverhang = 0.65
  const roofSlopeLen = Math.sqrt(hw * hw + 2.5 * 2.5) + roofOverhang

  const lightIntensity = useMemo(() => Math.max(0, nightFactor) * 2.2, [nightFactor])

  return (
    <group position={[h.x, 0, h.z]}>
      {/* Stone Foundation Plinth using brick image texture */}
      <mesh position={[0, 0.12, 0]} receiveShadow>
        <boxGeometry args={[h.w + 0.4, 0.24, h.d + 0.4]} />
        <meshStandardMaterial
          map={stoneTexture}
          color="#ffffff"
          roughness={0.92}
        />
      </mesh>

      {/* Interior Wooden Floorboards */}
      <mesh position={[0, 0.25, 0]} receiveShadow>
        <boxGeometry args={[h.w - 0.1, 0.04, h.d - 0.1]} />
        <meshStandardMaterial map={woodTexture} color="#8a5a32" roughness={0.8} />
      </mesh>

      {/* Interior Woven Floor Rug */}
      <mesh position={[0, 0.272, 0.2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[2.4, 1.8]} />
        <meshStandardMaterial color="#7a2e24" roughness={0.9} polygonOffset polygonOffsetFactor={-1} />
      </mesh>

      {/* Interior Bookshelf with Books */}
      <group position={[hw - 0.8, 0.25, -hd + 0.5]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh position={[0, 1.1, 0]} castShadow>
          <boxGeometry args={[1.5, 2.1, 0.35]} />
          <meshStandardMaterial map={woodTexture} color="#452a16" roughness={0.85} />
        </mesh>
        {[-0.45, 0.1, 0.65].map((y, idx) => (
          <group key={idx} position={[0, y, 0.04]}>
            {[-0.45, -0.22, 0, 0.22, 0.45].map((bx, bIdx) => (
              <mesh key={bIdx} position={[bx, 0.16, 0]}>
                <boxGeometry args={[0.11, 0.28, 0.22]} />
                <meshStandardMaterial
                  color={
                    (bIdx + idx) % 4 === 0
                      ? '#2b4d82'
                      : (bIdx + idx) % 4 === 1
                      ? '#8a3328'
                      : (bIdx + idx) % 4 === 2
                      ? '#386e38'
                      : '#a8802a'
                  }
                  roughness={0.7}
                />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Interior Furniture: Table, Stool, and Fruit Bowl */}
      <group position={[-hw + 1.6, 0.25, -hd + 1.6]}>
        <mesh position={[0, 0.8, 0]} castShadow>
          <boxGeometry args={[1.3, 0.08, 1.0]} />
          <meshStandardMaterial map={woodTexture} color="#5e391e" roughness={0.8} />
        </mesh>
        {[-0.5, 0.5].map(x =>
          [-0.35, 0.35].map(z => (
            <mesh key={`${x}-${z}`} position={[x, 0.4, z]} castShadow>
              <boxGeometry args={[0.08, 0.8, 0.08]} />
              <meshStandardMaterial color="#422612" />
            </mesh>
          ))
        )}
        <mesh position={[0, 0.88, 0]} castShadow>
          <cylinderGeometry args={[0.24, 0.16, 0.09, 12]} />
          <meshStandardMaterial color="#6a3e1d" roughness={0.6} />
        </mesh>
        <mesh position={[0, 0.45, 0.75]} castShadow>
          <boxGeometry args={[0.55, 0.06, 0.55]} />
          <meshStandardMaterial map={woodTexture} color="#5e391e" />
        </mesh>
        <mesh position={[0, 0.22, 0.75]} castShadow>
          <boxGeometry args={[0.1, 0.44, 0.1]} />
          <meshStandardMaterial color="#422612" />
        </mesh>
      </group>

      {/* Interior Stone Fireplace with Brick Texture */}
      <group position={[h.chimneyX, 0.25, -hd + 0.6]}>
        <mesh position={[0, 0.1, 0]} receiveShadow>
          <boxGeometry args={[1.4, 0.2, 0.9]} />
          <meshStandardMaterial map={stoneTexture} color="#706d67" roughness={0.9} />
        </mesh>
        <mesh position={[0, 1.2, 0]} castShadow>
          <boxGeometry args={[1.3, 2.0, 0.65]} />
          <meshStandardMaterial map={stoneTexture} color="#706d67" roughness={0.9} />
        </mesh>
        <mesh position={[0, 0.6, 0.22]}>
          <boxGeometry args={[0.75, 0.75, 0.35]} />
          <meshStandardMaterial color="#1a1816" roughness={1} />
        </mesh>
        <mesh position={[0, 0.35, 0.2]}>
          <boxGeometry args={[0.45, 0.12, 0.22]} />
          <meshStandardMaterial
            color="#ff4411"
            emissive="#ff3300"
            emissiveIntensity={0.6 + nightFactor * 1.4}
            roughness={0.9}
          />
        </mesh>
      </group>

      {/* Exterior Walls: Dark Rustic Timber Logs (matching image-497281e7) */}
      <mesh position={[-hw, wallH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.26, wallH, h.d]} />
        <meshStandardMaterial map={woodTexture} color="#452a17" roughness={0.88} />
      </mesh>
      <mesh position={[hw, wallH / 2, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.26, wallH, h.d]} />
        <meshStandardMaterial map={woodTexture} color="#452a17" roughness={0.88} />
      </mesh>
      <mesh position={[0, wallH / 2, -hd]} castShadow receiveShadow>
        <boxGeometry args={[h.w, wallH, 0.26]} />
        <meshStandardMaterial map={woodTexture} color="#452a17" roughness={0.88} />
      </mesh>

      {/* Front Wall Sections */}
      <mesh position={[-hw + wallSideW / 2, wallH / 2, hd]} castShadow receiveShadow>
        <boxGeometry args={[wallSideW, wallH, 0.26]} />
        <meshStandardMaterial map={woodTexture} color="#452a17" roughness={0.88} />
      </mesh>
      <mesh position={[hw - wallSideW / 2, wallH / 2, hd]} castShadow receiveShadow>
        <boxGeometry args={[wallSideW, wallH, 0.26]} />
        <meshStandardMaterial map={woodTexture} color="#452a17" roughness={0.88} />
      </mesh>
      <mesh position={[0, doorH + (wallH - doorH) / 2, hd]} castShadow receiveShadow>
        <boxGeometry args={[doorW, wallH - doorH, 0.26]} />
        <meshStandardMaterial map={woodTexture} color="#452a17" roughness={0.88} />
      </mesh>

      {/* Horizontal Log Facade Molding Beams on front wall */}
      {Array.from({ length: 9 }).map((_, i) => (
        <mesh key={`log-${i}`} position={[0, 0.2 + i * 0.32, hd + 0.11]} castShadow>
          <boxGeometry args={[h.w + 0.1, 0.12, 0.08]} />
          <meshStandardMaterial map={woodTexture} color="#3d2413" roughness={0.9} />
        </mesh>
      ))}

      {/* Thick Round Overlapping Log Corner Posts */}
      {[-hw, hw].flatMap(cx =>
        [-hd, hd].map(cz => (
          <mesh key={`corner-${cx}-${cz}`} position={[cx, wallH / 2, cz]} castShadow>
            <cylinderGeometry args={[0.18, 0.2, wallH + 0.1, 8]} />
            <meshStandardMaterial map={woodTexture} color="#3b2211" roughness={0.9} />
          </mesh>
        ))
      )}

      {/* Left Wing Attached Woodshed / Lean-to (exact match to image-497281e7) */}
      <group position={[-hw - 1.25, 0, -0.2]}>
        {/* Shed floor plinth */}
        <mesh position={[0, 0.1, 0]} receiveShadow>
          <boxGeometry args={[2.5, 0.2, h.d - 0.8]} />
          <meshStandardMaterial map={stoneTexture} color="#75716a" roughness={0.9} />
        </mesh>
        {/* Shed back wall */}
        <mesh position={[0, 1.1, -(h.d - 0.8) / 2]} castShadow>
          <boxGeometry args={[2.5, 2.2, 0.18]} />
          <meshStandardMaterial map={woodTexture} color="#3c2212" roughness={0.9} />
        </mesh>
        {/* Shed outer side wall */}
        <mesh position={[-1.15, 1.0, 0]} castShadow>
          <boxGeometry args={[0.18, 2.0, h.d - 0.8]} />
          <meshStandardMaterial map={woodTexture} color="#3c2212" roughness={0.9} />
        </mesh>
        {/* Shed front log wall */}
        <mesh position={[0, 1.0, (h.d - 0.8) / 2]} castShadow>
          <boxGeometry args={[2.5, 2.0, 0.18]} />
          <meshStandardMaterial map={woodTexture} color="#3c2212" roughness={0.9} />
        </mesh>
        {/* Sloped shed roof */}
        <mesh position={[0.05, 2.15, 0]} rotation={[0, 0, -0.32]} castShadow>
          <boxGeometry args={[2.8, 0.12, h.d - 0.4]} />
          <meshStandardMaterial map={roofTexture} color="#321e10" roughness={0.9} />
        </mesh>
        {/* Stacked firewood logs inside shed */}
        <group position={[0.1, 0.35, 0.2]}>
          {[-0.6, 0, 0.6].map(lx => (
            <mesh key={lx} position={[lx, 0, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.12, 0.14, 0.8, 6]} />
              <meshStandardMaterial color="#4a301a" roughness={0.9} />
            </mesh>
          ))}
        </group>
      </group>

      {/* Rustic Front Door with Upper Glass Window Light & Brass Handle */}
      <group position={[0, 0, hd + 0.1]}>
        <mesh position={[0, doorH / 2, 0]} castShadow>
          <boxGeometry args={[doorW - 0.15, doorH - 0.1, 0.08]} />
          <meshStandardMaterial map={woodTexture} color="#4c2e19" roughness={0.8} />
        </mesh>
        {/* Door upper glass pane */}
        <mesh position={[0, doorH * 0.72, 0.045]} material={windowMaterial}>
          <planeGeometry args={[doorW * 0.55, 0.5]} />
        </mesh>
        {/* Door cross-batten trim */}
        <mesh position={[0, doorH * 0.32, 0.045]}>
          <boxGeometry args={[doorW - 0.2, 0.08, 0.02]} />
          <meshStandardMaterial color="#351f11" />
        </mesh>
        {/* Brass door knob */}
        <mesh position={[doorW / 2 - 0.24, 1.0, 0.06]}>
          <sphereGeometry args={[0.04, 10, 8]} />
          <meshStandardMaterial color="#e5ba3e" metalness={0.85} roughness={0.2} />
        </mesh>
      </group>

      {/* Downstairs Front Multi-Pane Windows (Left & Right of Door) */}
      {[-hw + wallSideW / 2, hw - wallSideW / 2].map((wx, idx) => (
        <group key={idx} position={[wx, 1.7, hd + 0.14]}>
          {/* Main Glass Pane */}
          <mesh material={windowMaterial}>
            <planeGeometry args={[1.25, 1.15]} />
          </mesh>
          {/* Heavy Dark Wooden Window Frame */}
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[1.35, 0.08, 0.05]} />
            <meshStandardMaterial color="#22150c" roughness={0.8} />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.08, 1.25, 0.05]} />
            <meshStandardMaterial color="#22150c" roughness={0.8} />
          </mesh>
          {/* Multi-pane Grid Mullions (2x3 panes) */}
          <mesh position={[-0.32, 0, 0.015]}>
            <boxGeometry args={[0.04, 1.15, 0.03]} />
            <meshStandardMaterial color="#22150c" />
          </mesh>
          <mesh position={[0.32, 0, 0.015]}>
            <boxGeometry args={[0.04, 1.15, 0.03]} />
            <meshStandardMaterial color="#22150c" />
          </mesh>
          <mesh position={[0, -0.28, 0.015]}>
            <boxGeometry args={[1.25, 0.04, 0.03]} />
            <meshStandardMaterial color="#22150c" />
          </mesh>
          <mesh position={[0, 0.28, 0.015]}>
            <boxGeometry args={[1.25, 0.04, 0.03]} />
            <meshStandardMaterial color="#22150c" />
          </mesh>
        </group>
      ))}

      {/* Front Porch with Heavy Log Railings (exact match to image-497281e7) */}
      <group position={[0, 0, hd + 1.2]}>
        {/* Porch Plank Deck */}
        <mesh position={[0, 0.16, 0]} receiveShadow>
          <boxGeometry args={[h.w + 0.2, 0.18, 2.4]} />
          <meshStandardMaterial map={woodTexture} color="#55341d" roughness={0.85} />
        </mesh>
        {/* Stone Entrance Step */}
        <mesh position={[0, 0.07, 1.3]} receiveShadow>
          <boxGeometry args={[2.2, 0.14, 0.45]} />
          <meshStandardMaterial map={stoneTexture} color="#75716a" roughness={0.9} />
        </mesh>

        {/* Thick Round Log Porch Support Posts */}
        {[-hw - 0.05, hw + 0.05].map(x => (
          <mesh key={x} position={[x, 1.45, 1.05]} castShadow>
            <cylinderGeometry args={[0.14, 0.15, 2.7, 8]} />
            <meshStandardMaterial map={woodTexture} color="#3b2211" roughness={0.9} />
          </mesh>
        ))}

        {/* Thick Round Horizontal Log Railings */}
        {[-hw - 0.05, hw + 0.05].map(x => (
          <group key={`porch-rail-${x}`}>
            {/* Top log rail */}
            <mesh position={[x, 0.95, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.08, 0.08, 2.2, 8]} />
              <meshStandardMaterial map={woodTexture} color="#452a17" roughness={0.9} />
            </mesh>
            {/* Mid log rail */}
            <mesh position={[x, 0.48, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
              <cylinderGeometry args={[0.07, 0.07, 2.2, 8]} />
              <meshStandardMaterial map={woodTexture} color="#452a17" roughness={0.9} />
            </mesh>
          </group>
        ))}

        {/* Front log railings beside entrance step */}
        {[-hw / 2 - 0.4, hw / 2 + 0.4].map(x => (
          <group key={`front-rail-${x}`} position={[x, 0, 1.05]}>
            <mesh position={[0, 0.95, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.07, 0.07, 1.2, 8]} />
              <meshStandardMaterial map={woodTexture} color="#452a17" />
            </mesh>
            <mesh position={[0, 0.48, 0]} rotation={[0, 0, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.06, 0.06, 1.2, 8]} />
              <meshStandardMaterial map={woodTexture} color="#452a17" />
            </mesh>
            <mesh position={[x > 0 ? -0.55 : 0.55, 0.55, 0]} castShadow>
              <cylinderGeometry args={[0.1, 0.1, 1.1, 8]} />
              <meshStandardMaterial map={woodTexture} color="#3b2211" />
            </mesh>
          </group>
        ))}

        {/* Porch Roof Eaves Overhang */}
        <mesh position={[0, 2.85, 0.1]} rotation={[0.24, 0, 0]} castShadow>
          <boxGeometry args={[h.w + 0.6, 0.14, 2.5]} />
          <meshStandardMaterial map={roofTexture} color="#331e10" roughness={0.9} />
        </mesh>
      </group>

      {/* Porch Hanging Lantern */}
      <group position={[doorW / 2 + 0.28, 2.15, hd + 0.16]}>
        <mesh castShadow>
          <boxGeometry args={[0.05, 0.22, 0.2]} />
          <meshStandardMaterial color="#222" metalness={0.7} />
        </mesh>
        <mesh position={[0, -0.12, 0.12]} material={lanternMaterial}>
          <boxGeometry args={[0.18, 0.26, 0.18]} />
        </mesh>
        <pointLight
          position={[0, -0.12, 0.15]}
          intensity={lightIntensity}
          distance={8}
          color="#ffa834"
          decay={2}
        />
      </group>

      {/* Steep Rustic A-Frame Gabled Roof & Triangular Gable Ends */}
      <group position={[0, wallH, 0]}>
        {/* Left Roof Slope with Weathered Wood Shingle Texture */}
        <mesh
          position={[-hw / 2 - 0.12, 1.35, 0]}
          rotation={[0, 0, -roofPitch]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[roofSlopeLen, 0.22, h.d + 1.4]} />
          <meshStandardMaterial map={roofTexture} color="#382112" roughness={0.92} />
        </mesh>

        {/* Right Roof Slope with Weathered Wood Shingle Texture */}
        <mesh
          position={[hw / 2 + 0.12, 1.35, 0]}
          rotation={[0, 0, roofPitch]}
          castShadow
          receiveShadow
        >
          <boxGeometry args={[roofSlopeLen, 0.22, h.d + 1.4]} />
          <meshStandardMaterial map={roofTexture} color="#382112" roughness={0.92} />
        </mesh>

        {/* Ridge Beam Cap Log */}
        <mesh position={[0, 2.7, 0]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <cylinderGeometry args={[0.14, 0.14, h.d + 1.45, 8]} />
          <meshStandardMaterial map={woodTexture} color="#2d1a0e" roughness={0.9} />
        </mesh>

        {/* Carved Wooden Bargeboard Trim on Front Eaves (exact match to image-497281e7) */}
        <mesh position={[-hw / 2 - 0.12, 1.35, hd + 0.72]} rotation={[0, 0, -roofPitch]} castShadow>
          <boxGeometry args={[roofSlopeLen, 0.28, 0.08]} />
          <meshStandardMaterial color="#2d1a0e" roughness={0.9} />
        </mesh>
        <mesh position={[hw / 2 + 0.12, 1.35, hd + 0.72]} rotation={[0, 0, roofPitch]} castShadow>
          <boxGeometry args={[roofSlopeLen, 0.28, 0.08]} />
          <meshStandardMaterial color="#2d1a0e" roughness={0.9} />
        </mesh>

        {/* Triangular Gable End Timber Walls */}
        {[-hd, hd].map(z => (
          <mesh key={`gable-${z}`} position={[0, 1.25, z]}>
            <coneGeometry args={[hw, 2.5, 4]} />
            <meshStandardMaterial map={woodTexture} color="#3d2413" roughness={0.9} />
          </mesh>
        ))}

        {/* Distinct Square Gable Peak Attic Window (exact match to image-497281e7) */}
        <group position={[0, 1.15, hd + 0.14]}>
          <mesh material={windowMaterial}>
            <planeGeometry args={[0.9, 0.85]} />
          </mesh>
          {/* Attic window dark casing frame */}
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[1.0, 0.06, 0.04]} />
            <meshStandardMaterial color="#1a110a" />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.06, 0.95, 0.04]} />
            <meshStandardMaterial color="#1a110a" />
          </mesh>
          <mesh position={[0, 0, 0.02]}>
            <boxGeometry args={[0.92, 0.04, 0.03]} />
            <meshStandardMaterial color="#1a110a" />
          </mesh>
        </group>
      </group>

      {/* Stone Chimney on Roof using Brick/Stone Texture */}
      <group position={[h.chimneyX, wallH + 1.8, h.chimneyZ]}>
        <mesh castShadow>
          <boxGeometry args={[0.85, 2.6, 0.85]} />
          <meshStandardMaterial map={stoneTexture} color="#ffffff" roughness={0.92} />
        </mesh>
        <mesh position={[0, 1.35, 0]} castShadow>
          <boxGeometry args={[1.05, 0.14, 1.05]} />
          <meshStandardMaterial map={stoneTexture} color="#dedbd5" roughness={0.9} />
        </mesh>
      </group>
    </group>
  )
}
