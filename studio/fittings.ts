import { both, mix, type Vec3, type Workshop } from './mesh.ts'
import type { Layout } from './layout.ts'
import type { Lens, Profile, Skin } from './cab.ts'

// End hardware. Offsets measured outwards from the local panel, in metres.
export function headlamp(
  b: Workshop,
  s: number,
  x: number,
  y: number,
  z: number,
  colour: string,
  alloy: boolean,
  tail = false,
) {
  const width = tail ? 0.242 : 0.276,
    height = tail ? 0.108 : 0.17
  const block = (key: string, d: number, w: number, h: number, depth: number, r: number) =>
    b.box(key, x + s * d, y, z, depth, w, h, r)
  block('seal', 0.009, width + 0.025, height + 0.026, 0.038, 0.018)
  block(alloy ? 'aluminium' : 'taxi', 0.026, width + 0.014, height + 0.014, 0.049, 0.024)
  block('iron', 0.041, width - 0.031, height - 0.026, 0.037, 0.018)
  block('chrome', 0.053, width - 0.048, height - 0.043, 0.026, 0.012)
  block(colour === 'red' ? 'enamelRed' : 'warm', 0.061, width - 0.066, height - 0.054, 0.021, 0.01)
  for (let j = -5; j <= 5; j++) {
    const dy = ((width - 0.086) * j) / 10
    b.box(colour === 'red' ? 'red' : 'reflector', x + s * 0.073, y + dy, z, 0.007, 0.006, height - 0.073)
  }
  if (!tail) {
    b.box(colour, x + s * 0.075, y, z, 0.014, 0.077, 0.043, 0.006)
    for (const i of both)
      b.rod('nickel', [x + s * 0.046, y + i * 0.126, z], [x + s * 0.054, y + i * 0.126, z], 0.007, 8)
  } else for (const i of both) b.box('seal', x + s * 0.077, y + i * 0.033, z, 0.009, 0.009, 0.074)
}

export function coupling(b: Workshop, g: Layout, s: number) {
  b.part(`End ${s < 0 ? 'A' : 'B'} · coupler`)
  const z = g.gotha ? 0.384 : 0.348
  const at = (d: number, y = 0, h = 0): Vec3 => [s * (g.half + d), y, z + h]
  const plate = (m: string, d: number, y: number, h: number, l: number, w: number, t: number, r = 0) =>
    b.box(m, ...at(d, y, h), l, w, t, r)
  const shaft = (m: string, d: number, a: number, y: number, r: number, tip = r, n = 24, h = 0) =>
    b.rod(m, at(d, y, h), at(a, y, h), r, n, tip)
  plate('iron', -0.257, 0, 0.038, 0.596, 0.542, 0.28, 0.036)
  plate('gunmetal', 0.097, 0, 0, 0.481, 0.153, 0.127, 0.013)
  shaft('iron', 0.126, 0.21, 0, 0.113)
  for (const d of [0.144, 0.168, 0.192]) shaft('nickel', d, d + 0.009, 0, 0.115)
  if (g.gotha) {
    plate('iron', 0.285, 0, 0, 0.191, 0.236, 0.149, 0.034)
    for (const i of both) plate('nickel', 0.379, 0, i * 0.063, 0.165, 0.213, 0.035, 0.012)
    b.rod('iron', at(0.416, 0, -0.116), at(0.416, 0, 0.12), 0.027, 16)
    b.rod('nickel', at(0.416, 0, 0.106), at(0.416, 0, 0.13), 0.047, 12)
    for (const i of both) {
      b.path(
        'iron',
        [
          at(-0.13, i * 0.383, 0.217),
          at(0.082, i * 0.408, 0.083),
          at(0.088, i * 0.37, -0.082),
          at(0.149, i * 0.298, -0.119),
        ],
        0.021,
        10,
      )
      shaft('nickel', 0.117, 0.18, i * 0.298, 0.033, 0.033, 12, -0.119)
    }
    return
  }
  plate('iron', 0.318, 0, 0, 0.158, 0.454, 0.211, 0.024)
  plate('nickel', 0.397, 0, 0, 0.027, 0.422, 0.191, 0.013)
  for (const i of both) {
    const y = i * 0.097
    shaft('iron', 0.409, 0.42, y, 0.089)
    shaft('nickel', 0.42, 0.432, y, 0.082)
    if (i === s) {
      shaft('iron', 0.432, 0.526, y, 0.073, 0.035)
      shaft('nickel', 0.526, 0.541, y, 0.035, 0.022)
    } else {
      shaft('rubber', 0.432, 0.435, y, 0.073)
      plate('gunmetal', 0.441, y, -0.021, 0.014, 0.129, 0.019)
    }
    for (const d of both) shaft('gunmetal', 0.407, 0.419, i * 0.19, 0.01, 0.01, 6, d * 0.072)
    b.path(
      'rubber',
      [
        at(-0.074, i * 0.383, 0.123),
        at(0.167, i * 0.29, -0.093),
        at(0.254, i * 0.217, -0.125),
        at(0.33, i * 0.204, -0.072),
      ],
      0.018,
    )
  }
  plate('slate', 0.306, 0, 0.132, 0.224, 0.426, 0.056, 0.014)
  plate('frame', 0.362, 0, 0.177, 0.114, 0.366, 0.058, 0.012)
  b.face(b.label('caution', 'warning'), at(0.421)[0], 0, z + 0.161, 0.084, 0.076)
}

export function wiper(b: Workshop, g: Layout, s: number, pt: Profile, bottom: number, driving: boolean) {
  b.part(`End ${s < 0 ? 'A' : 'B'} · windscreen wiper`)
  const short = g.gotha || g.mgt
  const side = s * (g.mgt ? -1 : 1)
  const a = short ? 0.022 : 0.052
  const base = bottom + (g.gt || g.tatra || g.mgt ? -0.035 : 0.031)
  const H = g.gotha ? 0.73 : g.tatra ? 0.79 : g.mgt ? 0.52 : 1.04
  const z = base + H * 0.584,
    t = side * (g.mgt ? 0.189 : 0.256)
  const blade = (u: number, d: number) =>
    pt(t + side * (u - 0.5) * (g.mgt ? 0.472 : g.gotha ? 0.287 : 0.165), z + (u - 0.5) * H * 0.73, d)
  const path = (key: string, p: (u: number) => Vec3, r: number, n = 10) =>
    b.path(
      key,
      Array.from({ length: n + 1 }, (_, j) => p(j / n)),
      r,
      8,
    )
  path('rubber', (u) => blade(u, 0.032), 0.012)
  path('iron', (u) => blade(0.073 + 0.854 * u, 0.045), 0.009)
  for (const dir of both) {
    b.rod('seal', blade(0.5 + dir * 0.27, 0.045), blade(0.5, 0.071), 0.009)
    b.rod('gunmetal', blade(0.5 + dir * 0.24, 0.046), blade(0.5 + dir * 0.383, 0.03), 0.007)
  }
  for (const offset of driving && !g.gotha ? [0, 0.024] : [0]) {
    const p = side * (a + offset)
    b.rod('iron', pt(p, base, 0.004), pt(p, base, 0.087), 0.029, 16)
    b.rod('nickel', pt(p, base, 0.085), pt(p, base, 0.098), 0.015, 6)
    path(
      'carbon',
      (u) => pt(mix(p, t + side * offset, u), mix(base, z, u), 0.082),
      offset ? 0.009 : 0.015,
    )
  }
  if (driving && !g.gotha) {
    const tip = pt(t + side * 0.024, z, 0.082)
    b.rod('iron', blade(0.5, 0.082), tip, 0.014, 10)
    b.rod('gunmetal', pt(t + side * 0.024, z, 0.068), pt(t + side * 0.024, z, 0.096), 0.018, 12)
  }
  b.rod('iron', blade(0.5, 0.041), blade(0.5, 0.098), 0.027, 14)
  b.rod('nickel', blade(0.5, 0.098), blade(0.5, 0.103), 0.012, 6)
  if (g.mgt) b.box('straw', ...pt(0, base, 0.051), 0.134, 0.326, 0.095, 0.023)
}

export function bonnet(b: Workshop, g: Layout, s: number, pt: Profile, skin: Skin, lens: Lens) {
  const H = g.height,
    z = g.brow,
    x = s * (g.half - g.depth)
  if (g.gotha) {
    const p = pt(0, H)[0] - 0.135 * s
    b.box('enamel', p, 0, H + 0.101, 0.372, 0.398, 0.281, 0.038)
    b.box('nickel', p + 0.174 * s, 0, H + 0.102, 0.043, 0.354, 0.232, 0.017)
    b.face(b.label('87', 'route'), p + 0.199 * s, 0, H + 0.102, 0.314, 0.204)
    b.rod('nickel', [p, 0, H + 0.217], [p, 0, H + 0.274], 0.045, 16)
    skin('nickel', -1, 1, z - 0.012, z + 0.018, 0.013)
    for (const i of both) {
      const a = pt(i * 0.892, 2.38, 0.023)
      b.box('enamel', ...a, 0.057, 0.049, 0.102, 0.012)
      const p: Vec3 = [a[0] + s * 0.212, i * (g.w + 0.215), 2.235]
      b.path('nickel', [a, [a[0], p[1], a[2]], p], 0.015)
      b.box('enamel', ...p, 0.047, 0.142, 0.239, 0.023)
      b.box('optic', p[0] - 0.027 * s, p[1], p[2], 0.013, 0.124, 0.216, 0.006)
    }
  } else if (g.gamma) {
    skin('piano', -0.403, 0.403, z - 0.068, H - 0.016, 0.011, 0.011, false, 56, 12)
    // The proud shroud casts a short shadow on the destination box below.
    for (const [mat, width, low, high, d] of [
      ['seal', 0.322, 0.12, 0.038, 0.058],
      ['slate', 0.309, 0.145, 0.05, 0.071],
      ['rubber', 0.29, 0.17, 0.066, 0.079],
      ['gunmetal', 0.278, 0.187, 0.079, 0.084],
    ] as const) {
      b.grid(
        mat,
        40,
        18,
        (u, v) => {
          const k = Math.max(0, Math.abs(2 * v - 1) - 0.68) / 0.32
          return pt(
            (2 * u - 1) * (width - 0.047 * (1 - Math.sqrt(Math.max(0, 1 - k * k)))),
            mix(z + low, H - high, v),
            mix(d, d * 0.4, v),
          )
        },
        s < 0,
      )
    }
    skin('carbon', -0.293, 0.293, z + 0.104, z + 0.142, 0.015, 0.081, false, 42, 3)
    lens(0, z + 0.053, 0.04, 0.034, 'off')
  } else if (g.tatra || g.mgt || g.lowRoof) {
    const q = x + s * 0.047,
      colour = g.lowRoof ? g.cap : g.id === 'ktnf' ? 'jade' : g.mgt ? 'grille' : 'darkTrim'
    const height = g.tatra ? 0.332 : g.mgt ? 0.282 : 0.079
    b.box('joint', q, 0, H + 0.008, 0.95, 1.336, 0.044, 0.019)
    const taper = g.mgt || g.tatra
    if (taper) {
      for (const i of both) {
        b.grid(
          colour,
          1,
          1,
          (u, v) => [
            q + i * (0.463 - 0.133 * v),
            mix(-0.646, 0.646, u) * (1 - 0.18 * v),
            H + v * height,
          ],
          i < 0,
        )
        b.grid(
          colour,
          1,
          1,
          (u, v) => [q + (u - 0.5) * (0.926 - 0.266 * v), i * 0.646 * (1 - 0.18 * v), H + v * height],
          i > 0,
        )
      }
      b.box(colour, q, 0, H + height, 0.668, 1.075, 0.021, 0.009)
      for (let j = -4; j <= 4; j++) b.box('iron', q, j * 0.111, H + height + 0.013, 0.53, 0.034, 0.008)
      for (let j = -5; j <= 5; j++)
        b.grid(
          'joint',
          1,
          1,
          (u, v) => {
            const f = 0.24 + 0.51 * v
            return [q + s * (0.465 - 0.133 * f), j * 0.081 + (u - 0.5) * 0.032, H + height * f]
          },
          s < 0,
        )
    } else b.box(colour, q, 0, H + height / 2, 0.926, 1.292, height, 0.031)
    for (const i of both) {
      for (let j = -3; j <= 3; j++)
        b.box(
          'seal',
          q + j * 0.094,
          i * (taper ? 0.593 : 0.648),
          H + height * 0.48,
          0.044,
          0.012,
          height * 0.565,
          0,
          taper ? [i * Math.atan(0.116 / height), 0, 0] : null,
        )
      b.box(
        'nickel',
        q,
        i * (taper ? 0.494 : 0.599),
        H + height + (taper ? 0.014 : 0.004),
        taper ? 0.615 : 0.752,
        0.012,
        0.012,
      )
    }
    if (g.tatra) {
      b.rod('gunmetal', [q, 0, H + height], [q, 0, H + height + 0.144], 0.063, 16)
      skin(g.hue, -0.556, 0.556, z - 0.061, z - 0.045, 0.018, 0.052)
      skin(g.hue, -0.556, 0.556, z - 0.045, z + 0.003, 0.052)
      skin(g.hue, -0.556, 0.556, z + 0.003, z + 0.016, 0.052, 0)
      if (g.id === 'ktnf') {
        b.box('seal', ...pt(0, z - 0.009, 0.057), 0.039, 0.198, 0.079, 0.014)
        b.box('warm', ...pt(0, z - 0.009, 0.077), 0.012, 0.167, 0.054, 0.005)
      }
    } else if (g.mgt) {
      skin('piano', -0.498, 0.498, z + 0.016, H - 0.005, 0.009, 0.009, false, 48, 9)
      skin('gunmetal', -0.47, 0.47, z + 0.037, H - 0.027, 0.013, 0.013, false, 48, 9)
      skin('straw', -0.503, 0.503, z - 0.093, z + 0.066, 0.018, 0.018, false, 48, 6)
      b.box('straw', ...pt(0, z + 0.086, 0.024), 0.089, 0.168, 0.113, 0.019)
      b.box('seal', ...pt(0, z + 0.018, 0.062), 0.06, 0.163, 0.061, 0.012)
      b.box('warm', ...pt(0, z + 0.018, 0.094), 0.009, 0.122, 0.039, 0.004)
    } else lens(0, z + 0.082, 0.048, 0.036, 'off')
  } else if (g.artic) {
    skin('gunmetal', -1, 1, z + 0.021, z + 0.183, 0.006, 0.007, false, 96, 6)
    skin('aluminium', -1, 1, z + 0.222, z + 0.237, 0.006, 0.006, false, 96, 2)
    skin('seal', -0.526, 0.526, z - 0.015, z + 0.062, 0.01, 0.018, false, 56, 4)
    lens(0, z + 0.113, 0.039, 0.023, 'off')
  } else {
    lens(0, z + 0.101, 0.045, 0.049, 'off')
    if (g.flex) skin('frame', -0.062, 0.062, z + 0.024, z + 0.033, 0.018)
  }
  for (const i of both)
    skin('frame', i * 0.99, i * 0.994, z + 0.016, H - 0.005, 0.004, 0.004, false, 2, 12)
}
