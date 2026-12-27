// Bake diffuse sky visibility into the hardware. This runs only at export;
// all viewing directions then share the same soft shading in the GLB.
import type { Channel, Part } from './mesh.ts'

const samples = 32
const scale = 50 // shadow samples per metre
export function ambient(parts: Map<string, Part>, length: number) {
  const surfaces: { p: Channel; x: number; start: number; shade: boolean }[] = []
  let total = 0
  for (const { group, channels, name } of parts.values()) {
    for (const p of channels.values()) {
      if (p.mat.getAlphaMode() !== 'OPAQUE' || p.mat.getBaseColorTexture()) continue
      const shade =
        /Running gear|Roof|Collector|collector|coupler|lamp|seating|station|rails|wiper|Door|Rear saloon|mirrors/.test(
          name,
        )
      surfaces.push({ p, x: group.getTranslation()[0], start: total, shade })
      total += p.pos.length / 3
    }
  }
  const float = () => new Float32Array(total)
  const x = float(),
    y = float(),
    z = float(),
    u = float(),
    v = float(),
    d = float(),
    light = float(),
    weight = float()
  for (const { p, start, x: pivot } of surfaces) {
    for (let i = 0, k = start; i < p.pos.length; i += 3, k++) {
      x[k] = p.pos[i] + pivot
      y[k] = p.pos[i + 1] - 2.9
      z[k] = p.pos[i + 2]
    }
  }
  // Orient the long axis horizontally on every shadow map.
  const width = Math.ceil((length + 8) * scale),
    height = 8 * scale
  const depth = new Float32Array(width * height)
  for (let n = 0; n < samples; n++) {
    const azimuth = n * 2.39996323
    const dx = (2 * n + 1) / samples - 1,
      r = Math.sqrt(1 - dx * dx)
    const a = Math.sin(azimuth),
      b = Math.cos(azimuth)
    const dy = a * r,
      dz = b * r
    depth.fill(-Infinity)
    for (let k = 0; k < total; k++) {
      const across = y[k] * a + z[k] * b
      u[k] = width / 2 + scale * (x[k] * r - dx * across)
      v[k] = height / 2 + scale * (y[k] * b - z[k] * a)
      d[k] = x[k] * dx + r * across
    }
    for (const { p, start } of surfaces) {
      for (let j = 0; j < p.faces.length; j += 3) {
        const i = start + p.faces[j],
          k = start + p.faces[j + 1],
          l = start + p.faces[j + 2]
        const x0 = u[i],
          y0 = v[i],
          x1 = u[k],
          y1 = v[k],
          x2 = u[l],
          y2 = v[l]
        const ex = x1 - x0,
          ey = y1 - y0,
          fx = x2 - x0,
          fy = y2 - y0
        const det = ex * fy - ey * fx
        if (det < 0.001) continue
        const left = Math.ceil(Math.min(x0, x1, x2)),
          right = Math.max(x0, x1, x2)
        const bottom = Math.ceil(Math.min(y0, y1, y2)),
          top = Math.max(y0, y1, y2)
        const de = (d[k] - d[i]) / det,
          df = (d[l] - d[i]) / det
        for (let py = bottom; py <= top; py++) {
          let s = (left - x0) * fy - (py - y0) * fx,
            t = (py - y0) * ex - (left - x0) * ey
          for (let px = left, index = py * width + left; px <= right; px++, index++, s += fy, t -= ey) {
            if (s < 0 || t < 0 || s + t > det) continue
            const value = d[i] + de * s + df * t
            if (value > depth[index]) depth[index] = value
          }
        }
      }
    }
    for (const { p, start, shade } of surfaces) {
      if (!shade) continue
      for (let j = 0, k = start; j < p.norm.length; j += 3, k++) {
        const cos = dx * p.norm[j] + dy * p.norm[j + 1] + dz * p.norm[j + 2]
        if (cos < 0.075) continue
        weight[k] += cos
        const dist = depth[Math.round(v[k]) * width + Math.round(u[k])] - d[k]
        if (dist * cos < 0.015) light[k] += cos
      }
    }
  }
  // Blender reuses one attribute node for each imported material. Give
  // unshaded panels using that material a neutral multiplier as well.
  const shaded = new Set(surfaces.filter((s) => s.shade).map((s) => s.p.mat))
  for (const { p, start, shade } of surfaces) {
    if (!shaded.has(p.mat)) continue
    const colors = (p.colors = new Uint8Array(p.pos.length))
    if (!shade) {
      colors.fill(255)
      continue
    }
    for (let j = 0, k = start; j < p.pos.length; j += 3, k++) {
      const visibility = light[k] / weight[k]
      if (!Number.isFinite(visibility)) throw Error('Invalid normal in ambient shading')
      const c = Math.round(255 * (0.45 + 0.55 * visibility))
      colors[j] = colors[j + 1] = colors[j + 2] = c
    }
  }
}
