import assert from 'node:assert/strict'
import { CapsuleGeometry, Frustum, Matrix4, Mesh, PerspectiveCamera, Plane, PlaneGeometry, Scene, SphereGeometry, Vector3 } from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { sliceConvex } from '../src/lib/sliceGeometry'

const source = new CapsuleGeometry(0.164, 0.26, 8, 20)
for (const direction of [new Vector3(0, 1, 0), new Vector3(1, 0, 0), new Vector3(1, 2, 3).normalize()]) {
  const plane = new Plane().setFromNormalAndCoplanarPoint(direction, new Vector3(0, 0.04, 0))
  for (const positive of [true, false]) {
    const half = sliceConvex(source, plane, positive)
    assert.ok(half, 'an intersecting arbitrary plane must create a half')
    assert.equal(half.groups.length, 2, 'skin plus blue cut-cap material groups')
    assert.ok(half.groups[1].count > 0)
    const attr = half.getAttribute('position')
    for (let i = 0; i < attr.count; i++) {
      const point = new Vector3().fromBufferAttribute(attr, i)
      assert.ok(Number.isFinite(point.x + point.y + point.z))
      assert.ok(plane.distanceToPoint(point) * (positive ? 1 : -1) > -1e-6, 'half must obey actual slash plane')
    }
    half.dispose()
  }
}
assert.equal(sliceConvex(source, new Plane(new Vector3(0, 1, 0), -20), true), null)
source.dispose()

// Exercise the installed Three Reflector implementation, not an assumed legacy virtualCamera API.
const reflector = new Reflector(new PlaneGeometry(3.2, 3.6), { multisample: 0 })
reflector.position.set(4.8, 2, -17.73); reflector.updateMatrixWorld()
const scene = new Scene()
const body = new Mesh(new CapsuleGeometry(0.17, 0.3)), head = new Mesh(new SphereGeometry(0.21))
body.position.set(4.8, 0.4, -14); head.position.set(4.8, 0.85, -14)
body.layers.set(10); head.layers.set(10); scene.add(body, head); scene.updateMatrixWorld()
for (const eye of [-0.032, 0, 0.032]) {
  const camera = new PerspectiveCamera(75, 1.5, 0.05, 160)
  camera.position.set(4.8 + eye, 0.85, -14); camera.updateMatrixWorld()
  const reflection = reflector.getReflectionCamera(camera)
  reflection.layers.set(0); reflection.layers.enable(10)
  let rendered = false
  const renderer = {
    xr: { enabled: true }, shadowMap: { autoUpdate: true }, autoClear: true,
    getRenderTarget: () => null, setRenderTarget: () => {},
    state: { buffers: { depth: { setMask: () => {} } }, viewport: () => {} },
    render: (_scene: Scene, virtual: PerspectiveCamera) => {
      rendered = true
      assert.equal(virtual, reflection, 'configured camera must be the camera Reflector actually renders')
      const frustum = new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(virtual.projectionMatrix, virtual.matrixWorldInverse))
      for (const mesh of [body, head]) {
        assert.ok(mesh.layers.test(virtual.layers), 'mirror camera must include layer 10')
        assert.ok(!mesh.layers.test(camera.layers), 'avatar must remain hidden in first person')
        assert.ok(frustum.intersectsObject(mesh), 'body and head must survive reflection frustum clipping')
      }
    },
  }
  // The test double supplies exactly the renderer methods this installed implementation calls.
  reflector.onBeforeRender(renderer as never, scene, camera, reflector.geometry, reflector.material, null as never)
  assert.ok(rendered)
  assert.equal(reflector.getReflectionCamera(camera), reflection, 'reflection camera cache is per eye')
}
reflector.dispose(); reflector.geometry.dispose(); body.geometry.dispose(); head.geometry.dispose()
console.log('PASS: arbitrary slash planes, capped halves, miss bounds, and installed Reflector body/head layer-10 rendering for desktop + separate eye cameras')
