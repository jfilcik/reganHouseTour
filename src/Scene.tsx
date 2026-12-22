import { Suspense, useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { canMove, wallParts, wallPoint } from './plan'
import type { Fixture, Floor, Room, Wall } from './plan'

export type Mode = 'dollhouse' | 'overhead' | 'walk'

function Box({ position, size, color, transparent = false }: { position: [number, number, number]; size: [number, number, number]; color: string; transparent?: boolean }) {
  return <mesh position={position} castShadow receiveShadow>
    <boxGeometry args={size} />
    <meshStandardMaterial color={color} transparent={transparent} opacity={transparent ? 0.4 : 1} />
  </mesh>
}

function WallMesh({ wall, elevation }: { wall: Wall; elevation: number }) {
  const angle = -Math.atan2(wall.end[1] - wall.start[1], wall.end[0] - wall.start[0])
  return <>
    {wallParts(wall).map((part, index) => {
      const [x, z] = wallPoint(wall, (part.start + part.end) / 2)
      return <group key={index} position={[x, elevation + (part.bottom + part.top) / 2, z]} rotation={[0, angle, 0]}>
        <Box position={[0, 0, 0]} size={[part.end - part.start, part.top - part.bottom, wall.thickness]} color="#eeeae1" />
      </group>
    })}
    {wall.openings.filter(opening => opening.type === 'window').map(opening => {
      const [x, z] = wallPoint(wall, opening.offset + opening.width / 2)
      return <group key={opening.id} position={[x, elevation + opening.sill + opening.height / 2, z]} rotation={[0, angle, 0]}>
        <Box position={[0, 0, 0]} size={[opening.width, opening.height, 0.025]} color="#91bfc9" transparent />
      </group>
    })}
  </>
}

function Model({ url }: { url: string }) {
  const gltf = useGLTF(url)
  return <primitive object={gltf.scene.clone()} />
}

function FixtureMesh({ fixture, elevation, color }: { fixture: Fixture; elevation: number; color: string }) {
  if (fixture.model) return <group position={[fixture.x, elevation, fixture.z]}><Suspense fallback={null}><Model url={fixture.model} /></Suspense></group>
  return <Box position={[fixture.x + fixture.width / 2, elevation + fixture.height / 2, fixture.z + fixture.depth / 2]} size={[fixture.width, fixture.height, fixture.depth]} color={color} />
}

function Controls({ mode, floor, room, height, jump, movement }: { mode: Mode; floor: Floor; room: Room; height: number; jump: number; movement: React.RefObject<Set<string>> }) {
  const { camera, gl } = useThree()
  const look = useRef({ yaw: 0, pitch: 0 })
  const drag = useRef<{ x: number; y: number } | null>(null)

  useEffect(() => {
    if (mode !== 'walk') return
    camera.position.set(room.x + room.width / 2, floor.elevation, room.z + room.depth / 2)
    look.current = { yaw: 0, pitch: 0 }
  }, [camera, floor, room, mode, jump])

  useEffect(() => {
    if (mode !== 'walk') return
    gl.domElement.setAttribute('tabindex', '0')
    gl.domElement.setAttribute('aria-label', 'Walkthrough view')
    gl.domElement.focus({ preventScroll: true })
    const down = (event: PointerEvent) => { drag.current = { x: event.clientX, y: event.clientY }; gl.domElement.setPointerCapture(event.pointerId) }
    const move = (event: PointerEvent) => {
      if (!drag.current) return
      look.current.yaw -= (event.clientX - drag.current.x) * 0.004
      look.current.pitch = THREE.MathUtils.clamp(look.current.pitch - (event.clientY - drag.current.y) * 0.004, -1.35, 1.35)
      drag.current = { x: event.clientX, y: event.clientY }
    }
    const up = () => { drag.current = null }
    gl.domElement.addEventListener('pointerdown', down)
    gl.domElement.addEventListener('pointermove', move)
    gl.domElement.addEventListener('pointerup', up)
    gl.domElement.addEventListener('pointercancel', up)
    return () => {
      gl.domElement.removeEventListener('pointerdown', down)
      gl.domElement.removeEventListener('pointermove', move)
      gl.domElement.removeEventListener('pointerup', up)
      gl.domElement.removeEventListener('pointercancel', up)
    }
  }, [gl, mode])

  useFrame(({ camera: frameCamera }, delta) => {
    if (mode !== 'walk') return
    frameCamera.rotation.order = 'YXZ'
    frameCamera.rotation.set(look.current.pitch, look.current.yaw, 0)
    frameCamera.position.y = floor.elevation + height
    const keys = movement.current
    const forward = Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown'))
    const right = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'))
    const vector = new THREE.Vector2(right, forward)
    if (vector.lengthSq() === 0) return
    vector.normalize().multiplyScalar(Math.min(delta, 0.05) * 2)
    const dx = vector.x * Math.cos(look.current.yaw) - vector.y * Math.sin(look.current.yaw)
    const dz = -vector.x * Math.sin(look.current.yaw) - vector.y * Math.cos(look.current.yaw)
    if (canMove(frameCamera.position.x + dx, frameCamera.position.z, floor.walls)) frameCamera.position.x += dx
    if (canMove(frameCamera.position.x, frameCamera.position.z + dz, floor.walls)) frameCamera.position.z += dz
  })
  if (mode === 'walk') return null
  const center: [number, number, number] = [room.x + room.width / 2, floor.elevation, room.z + room.depth / 2]
  return <OrbitControls key={`${mode}-${floor.id}`} makeDefault target={center} />
}

export function Scene({ floors, visible, floor, room, mode, height, jump, ceilings, furniture, colors, movement }: {
  floors: Floor[]; visible: string[]; floor: Floor; room: Room; mode: Mode; height: number; jump: number
  ceilings: boolean; furniture: boolean; colors: Record<string, string>; movement: React.RefObject<Set<string>>
}) {
  const cx = room.x + room.width / 2, cz = room.z + room.depth / 2
  return <Canvas key={mode === 'walk' ? 'walk' : mode} shadows camera={{ position: mode === 'overhead' ? [cx, floor.elevation + 20, cz + 0.01] : [cx + 13, floor.elevation + 13, cz + 13], fov: 50, near: 0.05, far: 500 }} style={{ touchAction: 'none' }}>
    <color attach="background" args={['#dce4e2']} />
    <ambientLight intensity={1.2} />
    <directionalLight position={[8, 18, 5]} intensity={2} castShadow />
    {floors.filter(item => visible.includes(item.id)).map(item => <group key={item.id}>
      {item.rooms.map(area => <group key={area.id}>
        <Box position={[area.x + area.width / 2, item.elevation - 0.07, area.z + area.depth / 2]} size={[area.width, 0.14, area.depth]} color="#d7ccbc" />
        {ceilings && <Box position={[area.x + area.width / 2, item.elevation + item.ceilingHeight + 0.04, area.z + area.depth / 2]} size={[area.width, 0.08, area.depth]} color="#f4f1e9" />}
      </group>)}
      {item.walls.map(wall => <WallMesh key={wall.id} wall={wall} elevation={item.elevation} />)}
      {item.fixtures.filter(fixture => furniture || fixture.kind === 'cabinet').map(fixture => <FixtureMesh key={fixture.id} fixture={fixture} elevation={item.elevation} color={colors[fixture.id] || fixture.color} />)}
    </group>)}
    <Controls mode={mode} floor={floor} room={room} height={height} jump={jump} movement={movement} />
  </Canvas>
}
