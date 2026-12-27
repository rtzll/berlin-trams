// The editable GLBs have hundreds of primitives per car. For the viewer,
// combine opaque parts in 12 m bays so off-camera bays can still be culled.
// Glass retains its own bounds for Three's back-to-front transparency sort.
import { NodeIO, VertexLayout, type Primitive, type TypedArray } from '@gltf-transform/core'
import { mkdir, stat, writeFile, rename } from 'node:fs/promises'
import { gzip } from 'node:zlib'
import { promisify } from 'node:util'
import { filterGeometry } from '../src/model.ts'
import { cars } from '../src/fleet.ts'

const compress = promisify(gzip)
const io = new NodeIO().setVertexLayout(VertexLayout.SEPARATE)

async function batch(path: string) {
  const doc = await io.read(path)
  const root = doc.getRoot()
  const scene = root.listScenes()[0]
  const buffer = root.listBuffers()[0]
  const groups = new Map<Primitive | string, { part: Primitive; x: number }[]>()
  const accessors = root.listAccessors()
  const materials = root.listMaterials()
  for (const node of root.listNodes()) {
    const mesh = node.getMesh()
    if (!mesh) continue
    // Workshop sections use a single longitudinal pivot, in metres.
    const matrix = node.getWorldMatrix()
    const x = matrix[12]
    matrix[12] = 0
    if (matrix.some((n, i) => n !== (i % 5 === 0 ? 1 : 0))) throw Error('Unexpected mesh transform')
    for (const part of mesh.listPrimitives()) {
      const mat = part.getMaterial()!
      const key =
        mat.getAlphaMode() === 'BLEND' ? part : `${materials.indexOf(mat)}/${Math.round(x / 12)}`
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push({ part, x })
    }
  }
  for (const node of root.listNodes()) node.dispose()
  for (const mesh of root.listMeshes()) mesh.dispose()
  const out = doc.createMesh('Exterior and interior')
  for (const parts of groups.values()) {
    const first = parts[0].part
    const target = doc.createPrimitive().setMaterial(first.getMaterial())
    const count = parts.reduce((n, { part }) => n + part.getAttribute('POSITION')!.getCount(), 0)
    const length = parts.reduce((n, { part }) => n + part.getIndices()!.getCount(), 0)
    const indices = count < 65535 ? new Uint16Array(length) : new Uint32Array(length)
    let base = 0,
      offset = 0
    for (const { part } of parts) {
      for (const index of part.getIndices()!.getArray()!) indices[offset++] = base + index
      base += part.getAttribute('POSITION')!.getCount()
    }
    target.setIndices(doc.createAccessor().setBuffer(buffer).setType('SCALAR').setArray(indices))
    for (const name of first.listSemantics()) {
      const src = first.getAttribute(name)!
      const Values = src.getArray()!.constructor as new (length: number) => TypedArray
      const values = new Values(count * src.getElementSize())
      let start = 0
      for (const { part, x } of parts) {
        const attr = part.getAttribute(name)!.getArray()!
        values.set(attr, start)
        if (name === 'POSITION') for (let i = 0; i < attr.length; i += 3) values[start + i] += x
        start += attr.length
      }
      target.setAttribute(name, src.clone().setArray(values))
    }
    out.addPrimitive(target)
  }
  for (const attr of accessors) attr.dispose()
  scene.addChild(doc.createNode().setMesh(out))
  const bytes = await io.writeBinary(doc)
  const packed = filterGeometry(bytes, false)
  if (Buffer.compare(bytes, filterGeometry(packed, true)) !== 0) throw Error(`Stream mismatch: ${path}`)
  return compress(packed)
}

// Generate once per source revision. A .bin suffix keeps static hosts from
// applying Content-Encoding to the gzip payload that the viewer decodes.
export async function packFleet(fleet = cars) {
  await mkdir('public/streams', { recursive: true })
  const revision = Math.max(
    (await stat('studio/stream.ts')).mtimeMs,
    (await stat('src/model.ts')).mtimeMs,
  )
  for (const { id } of fleet) {
    const src = `public/models/${id}.glb`
    const dst = `public/streams/${id}.bin`
    const saved = await stat(dst).catch(() => null)
    if (saved && saved.mtimeMs >= Math.max(revision, (await stat(src)).mtimeMs)) continue
    const temp = `${dst}.${process.pid}.tmp`
    await writeFile(temp, await batch(src))
    await rename(temp, dst)
  }
}
