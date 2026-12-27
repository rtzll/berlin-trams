// Reversible prefilter for our non-interleaved GLBs. Store consecutive
// differences in one plane per byte of a vertex (or index). This exposes
// repeated patterns to gzip even when the vertex positions differ. Keep
// the JSON, padding and embedded images intact. No quantization.
const glb = 0x46546c67
const tram = 0x314d5254 // TRM1
interface Accessor {
  bufferView: number
  byteOffset?: number
  componentType: 5121 | 5123 | 5125 | 5126
  count: number
  type: 'SCALAR' | 'VEC2' | 'VEC3'
}
export function filterGeometry(bytes: Uint8Array, decode: boolean): Uint8Array<ArrayBuffer> {
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (header.getUint32(0, true) !== (decode ? tram : glb) || header.getUint32(8, true) !== bytes.length)
    throw Error('Unexpected model stream')
  const end = 20 + header.getUint32(12, true)
  const { accessors, bufferViews } = JSON.parse(new TextDecoder().decode(bytes.subarray(20, end))) as {
    accessors: Accessor[]
    bufferViews: { byteOffset?: number; byteStride?: number }[]
  }
  const out = new Uint8Array(bytes)
  new DataView(out.buffer).setUint32(0, decode ? glb : tram, true)
  for (const a of accessors) {
    const view = bufferViews[a.bufferView]
    // Leave the padded RGB vertex colours intact.
    if (a.componentType === 5121) continue
    const stride =
      { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type] * { 5123: 2, 5125: 4, 5126: 4 }[a.componentType]
    const start = end + 8 + (view.byteOffset || 0) + (a.byteOffset || 0)
    const limit = start + stride * a.count
    if (!stride || (view.byteStride && view.byteStride !== stride) || limit > bytes.length)
      throw Error('Unsupported attribute layout')
    let k = start
    for (let i = 0; i < stride; i++) {
      let prev = 0
      if (decode) {
        for (let j = start + i; j < limit; j += stride) out[j] = prev += bytes[k++]
      } else {
        for (let j = start + i; j < limit; j += stride) {
          out[k++] = bytes[j] - prev
          prev = bytes[j]
        }
      }
    }
  }
  return out
}

// Start the first transfer alongside the renderer import. A cancelled
// selection must never start a second request for the full-size download.
export async function fetchModel(id: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  if (typeof DecompressionStream !== 'undefined') {
    try {
      const response = await fetch(`./streams/${id}.bin`, { signal })
      if (response.ok) {
        const bytes = response.body!.pipeThrough(new DecompressionStream('gzip'))
        const data = await new Response(bytes).arrayBuffer()
        return filterGeometry(new Uint8Array(data), true).buffer
      }
    } catch (error) {
      if (signal?.aborted) throw error
    }
  }
  const raw = await fetch(`./models/${id}.glb`, { signal })
  if (!raw.ok) throw Error(`Unable to load ${id}: ${raw.status}`)
  return raw.arrayBuffer()
}
