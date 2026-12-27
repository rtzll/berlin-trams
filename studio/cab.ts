import { both, mix, type Patch, type Vec3, type Workshop } from './mesh.ts'
import type { Layout } from './layout.ts'
import { coupling, headlamp, wiper, bonnet } from './fittings.ts'

// Each end is a loft of horizontal arcs. Station t=0 is the windscreen
// centre, ±1 the tangent points where the cab joins the side walls.
// A point on the loft, by station, height and distance from the surface.
export type Profile = (t: number, z: number, offset?: number) => Vec3
export type Skin = (
  material: string,
  from: number,
  to: number,
  low: number,
  high: number,
  offset?: number,
  topOffset?: number,
  slant?: boolean,
  count?: number,
  steps?: number,
) => void
export type Lens = (t: number, z: number, r: number, off: number, colour: string) => void

function profile(g: Layout, s: number): Profile {
  const { half, w, depth } = g
  const square = g.mgt || g.tatra || g.gotha
  return (t, z, offset = 0) => {
    const a = Math.abs(t),
      angle = (Math.PI * a) / 2
    let sideways, forward
    if (square) {
      const corner = g.mgt ? 0.704 : g.gotha ? 0.586 : 0.713
      const shape = [
        [0, 0, 1],
        [0.5, corner * 0.97, 1],
        [0.54, corner, 0.992],
        [0.86, 0.97, 0.55],
        [0.9, 1, 0.493],
        [1, 1, 0],
      ]
      const j = shape.findIndex((k) => k[0] >= a)
      const [x0, y0, f0] = shape[Math.max(0, j - 1)],
        [x1, y1, f1] = shape[j]
      const r = j ? (a - x0) / (x1 - x0) : 0
      sideways = mix(y0, y1, r)
      forward = mix(f0, f1, r)
    } else {
      const power = g.gt ? 0.615 : g.urban ? 0.78 : g.gamma ? 0.67 : g.artic ? 0.89 : 0.848
      // Reparameterise near the axes. Direct powers would stretch a single
      // letter across the middle of the sign on the squarer GT6 nose.
      const theta = Math.atan2(
        Math.sin(angle) ** (1 / power),
        Math.max(0, Math.cos(angle)) ** (1 / power),
      )
      sideways = Math.sin(theta) ** power
      forward = Math.cos(theta) ** power
    }
    const k = Math.max(0, Math.min(1, (z - 1.08) / (g.brow - 1.08)))
    const slope = g.urban
      ? 0.527
      : g.gamma
        ? 0.624
        : g.tatra
          ? 0.215
          : g.mgt
            ? 0
            : g.gt
              ? 0.118
              : g.gotha
                ? 0.034
                : 0.157
    const roof = Math.max(0, (z - g.brow) / (g.height - g.brow))
    const trim = 0.096 * roof * roof
    const step = g.tatra ? Math.max(0, Math.min(1, (1.53 - z) / 0.315)) * 0.093 : 0
    const hood = g.flex ? 0.34 : g.urban ? 0.292 : g.gamma ? 0.45 : g.artic ? 0.266 : 0.108
    const chin = g.artic ? 0.088 * Math.max(0, Math.min(1, (0.97 - z) / 0.248)) : 0
    const l = depth - k * slope - roof ** 1.45 * hood - step + chin
    const y = Math.sign(t) * sideways * (w - trim + offset)
    return [s * (half - depth + (l + offset) * forward), y, z]
  }
}

export function cab(b: Workshop, g: Layout, s: number) {
  const { w, half, depth, base, hue, brow, height: H } = g
  const rear = s > 0,
    driving = !rear || !g.oneWay
  const pt = profile(g, s),
    edge = (half - depth) * s
  const flat = g.mgt || g.gotha || g.tatra
  const n = flat ? 100 : 96
  const sweep = (t: number) => (g.urban ? 0.275 * Math.abs(t) ** 2 : g.gamma ? 0.143 * t * t : 0)
  function skin(
    m: string,
    a: number,
    c: number,
    lo: number,
    hi: number,
    o = 0,
    p = o,
    slant = false,
    count = Math.max(2, Math.ceil((Math.abs(c - a) * n) / 2)),
    steps = 1,
  ) {
    b.grid(
      m,
      count,
      steps,
      (u, v) => {
        const t = mix(a, c, u)
        return pt(t, mix(lo, hi, v) + (slant ? sweep(t) : 0), mix(o, p, v))
      },
      c < a !== s < 0,
    )
  }
  const band = (m: string, lo: number, hi: number, o = 0, p = o, slant = false) =>
    skin(m, -1, 1, lo, hi, o, p, slant)
  const label = (m: string, a: number, c: number, lo: number, hi: number, o: number) => {
    const start = pt(a, lo, o)[1],
      end = pt(c, lo, o)[1]
    b.grid(m, 48, 1, (u, v) => {
      const y = mix(start, end, s < 0 ? 1 - u : u)
      let l = a,
        r = c
      for (let j = 0; j < 18; j++) {
        const t = (l + r) / 2
        if (pt(t, lo, o)[1] < y) l = t
        else r = t
      }
      return pt((l + r) / 2, mix(lo, hi, v), o)
    })
  }
  const edgeLine = (m: string, t0: number, t1: number, z: number, h: number, o: number, r: number) => {
    const pts = Array.from({ length: 15 }, (_, j) => pt(mix(t0, t1, j / 14), mix(z, h, j / 14), o))
    b.path(m, pts, r)
  }
  b.part(rear ? 'End B · apron' : 'End A · apron')
  const waist = g.artic ? 'jade' : hue,
    lum = g.gt ? 0.989 : g.gotha ? 1.39 : g.tatra ? 0.825 : g.mgt ? 0.892 : g.gamma ? 0.973 : 1.074
  const mount = g.flex ? 1.008 : g.urban ? 0.92 : g.artic ? 0.97 : lum - 0.136
  const bottom = g.gt ? 1.253 : g.gotha ? 1.47 : g.tatra ? 1.53 : g.mgt ? 1.237 : g.artic ? 1.172 : 1.154
  const bottomEdge = g.gt ? 0.372 : base
  band('rubber', base - 0.022, base + 0.015, -0.077, 0)
  if (g.tatra) {
    band(waist, base + 0.015, 1.215)
    band(waist, 1.215, bottom)
  } else if (!g.gamma && !g.urban && !g.artic) {
    // Break the loft at the start of the windscreen rake. Otherwise a single
    // chord across the apron can leave the lamp bezels floating above it.
    band(waist, base + 0.015, 1.08)
    band(waist, 1.08, bottom)
  }
  b.cap('rubber', n, [edge, 0, base], (u) => pt(u * 2 - 1, base, -0.032), s > 0)
  if (g.flex) {
    // Removable, projecting nose and wraparound light strip.
    for (const [mat, path] of [
      [
        hue,
        [
          [0.217, 0.23],
          [0.228, 0.244],
          [0.255, 0.252],
          [0.48, 0.27],
          [0.561, 0.272],
          [0.579, 0.271],
          [0.586, 0.267],
        ],
      ],
      [
        'seal',
        [
          [0.586, 0.267],
          [0.6, 0.267],
        ],
      ],
      [
        hue,
        [
          [0.6, 0.267],
          [0.612, 0.274],
          [0.632, 0.275],
          [0.718, 0.274],
          [0.743, 0.271],
          [0.76, 0.264],
          [0.781, 0.25],
          [0.847, 0.187],
          [0.86, 0.169],
          [0.869, 0.145],
          [0.875, 0.111],
        ],
      ],
    ] as const) {
      const count = path.length - 1
      const point = (t: number, o: number, v: number) => {
        const [z, d] = path[Math.round(v * count)]
        return pt(t, z, mix(-0.003, d, o))
      }
      b.grid(mat, 60, count, (u, v) => point(mix(-0.565, 0.565, u), 1, v), s < 0)
      for (const i of both)
        b.grid(
          mat,
          10,
          count,
          (u, v) => point((0.636 - 0.071 * u * u) * i, Math.sin((u * Math.PI) / 2), v),
          s * i > 0,
        )
    }
    skin(hue, -0.565, 0.565, 0.875, 0.884, 0.111, 0.001)
    band('joint', 0.884, 0.891, 0.004)
    band(hue, 0.891, mount, 0.007, 0.004)
    band('seal', mount - 0.007, mount, 0.009)
    skin('rubber', -0.565, 0.565, 0.21, 0.217, 0.002, 0.23)
    for (const i of both) {
      for (const [z, depth, offset] of [
        [0.217, 0.23, 0.002],
        [0.875, 0.111, 0.001],
      ] as const)
        b.grid(
          hue,
          10,
          1,
          (u, v) =>
            pt(
              (0.636 - 0.071 * u * u) * i,
              z + (z < 0.4 ? -0.007 : 0.009) * v,
              mix(-0.003, mix(depth, offset, v), Math.sin((u * Math.PI) / 2)),
            ),
          z < 0.4 ? s * i < 0 : s * i > 0,
        )
      skin('seal', 0.252 * i, 0.358 * i, 0.515, 0.561, 0.275)
      skin('enamelRed', 0.268 * i, 0.354 * i, 0.521, 0.555, 0.278)
      for (let j = 0; j < 12; j++) {
        const t = 0.272 + j * 0.0066
        skin('red', t * i, (t + 0.0045) * i, 0.526, 0.551, 0.28)
      }
      edgeLine('joint', i * 0.637, i * 0.637, 0.221, 0.884, 0.005, 0.005)
      edgeLine('joint', i * 0.306, i * 0.306, 0.89, mount, 0.009, 0.003)
      // Narrow access panel next to the operator marks.
      for (const z of [0.907, 0.983]) skin('joint', i * 0.756, i * 0.902, z, z + 0.004, 0.009)
      for (const t of [0.756, 0.902]) skin('joint', i * t, i * (t + 0.002), 0.907, 0.987, 0.009)
      b.rod('nickel', pt(i * 0.876, 0.945, 0.007), pt(i * 0.876, 0.945, 0.014), 0.008, 8)
    }
  } else if (g.urban || g.gamma || g.artic) {
    const line = g.urban ? 0.596 : 0.559
    band(waist, base - 0.009, base + 0.076, -0.049, -0.004)
    band(waist, base + 0.076, line, -0.004, 0.003)
    if (g.gamma) {
      band(waist, line, line + 0.009, 0.003)
      for (const i of both) skin('seal', i * 0.555, i, line, line + 0.008, 0.008)
    } else band('seal', line, line + 0.009, 0.003)
    b.grid(
      waist,
      n,
      5,
      (u, v) => {
        const t = 2 * u - 1
        const upper = g.gamma ? bottom + 0.042 : mount + 0.014
        return pt(t, mix(line + 0.009, upper + sweep(t), v), mix(0.003, 0.005, v))
      },
      s < 0,
    )
    if (g.artic) {
      // Moulded impact strip, with rounded ends and a narrow bottom lip.
      for (const [lo, hi, d0, d1, m] of [
        [0.452, 0.467, 0.004, 0.045, 'rubber'],
        [0.467, 0.49, 0.045, 0.059, 'seal'],
        [0.49, 0.657, 0.059, 0.059, 'seal'],
        [0.657, 0.685, 0.059, 0.05, 'seal'],
        [0.685, 0.706, 0.05, 0.004, 'rubber'],
      ] as const) {
        b.grid(
          m,
          88,
          1,
          (u, v) => {
            const t = (2 * u - 1) * 0.612
            const f = Math.min(1, (0.612 - Math.abs(t)) / 0.054)
            return pt(t, mix(lo, hi, v), mix(0.003, mix(d0, d1, v), Math.sqrt(1 - (1 - f) ** 2)))
          },
          s < 0,
        )
      }
      skin('rubber', -0.699, 0.699, base - 0.009, base + 0.062, 0.014, 0.022)
      skin('gunmetal', -0.699, 0.699, base + 0.062, base + 0.078, 0.022, 0.001)
      for (const i of both) {
        edgeLine('joint', i * 0.66, i * 0.69, 0.306, 0.905, 0.007, 0.004)
        skin('joint', i * 0.844, i * 0.916, 0.351, 0.405, 0.016)
        skin('indicator', i * 0.852, i * 0.908, 0.362, 0.394, 0.021)
      }
      band('sun', 0.917, 0.961, 0.011)
    }
    if (g.gamma) {
      skin('carbon', -0.61, 0.61, 0.675, 0.795, 0.026, 0.023)
      // Recessed honeycomb. Fit staggered rows to the tapered opening,
      // leaving a black margin between the outer cells and the apron.
      const intake = (u: number, v: number, d: number) =>
        pt((2 * u - 1) * (0.352 - 0.081 * v), mix(0.311, 0.684, v), d)
      b.grid('rubber', 52, 5, (u, v) => intake(u, v, 0.011), s < 0)
      for (let col = 0; col < 12; col++) {
        for (let row = 0; row < 8; row++) {
          const point = (u: number, r: number, d: number) => {
            const a = u * Math.PI * 2
            const x = (1 + col * 1.5 + r * Math.cos(a)) / 18.5
            const y = (0.5 + row + 0.5 * (col % 2) + (r * Math.sin(a)) / Math.sqrt(3)) / 8.5
            return intake(mix(0.02, 0.98, x), mix(0.04, 0.97, y), d)
          }
          b.grid('iron', 6, 1, (u, v) => point(u, mix(1, 0.89, v), 0.028), s < 0)
          b.grid('gunmetal', 6, 1, (u, v) => point(u, mix(0.89, 0.85, v), mix(0.028, 0.011, v)), s < 0)
        }
      }
      for (const i of both) {
        // A tapered return links the black bumper and the recessed lower lamp.
        for (const [mat, inset, d] of [
          ['joint', 0, 0.013],
          ['straw', 0.005, 0.018],
        ] as const) {
          b.grid(
            mat,
            19,
            3,
            (u, v) =>
              pt(
                i * mix(0.347 - 0.058 * v + inset, 0.492 + 0.119 * v - inset, u),
                mix(0.396 + inset, 0.682, v),
                d,
              ),
            s * i < 0,
          )
        }
        skin('joint', i * 0.38, i * 0.49, 0.426, 0.44, 0.024)
        skin('vanilla', i * 0.377, i * 0.495, 0.44, 0.456, 0.025, 0.02)
        edgeLine('joint', i * 0.618, i * 0.573, 0.794, 1.094, 0.008, 0.004)
        b.grid(
          'jade',
          36,
          2,
          (u, v) => pt(i * mix(0.607, 1, u), 1.18 + v * mix(0.004, 0.074, u), 0.031),
          s * i < 0,
        )
        skin('joint', i * 0.714, i * 0.78, 0.454, 0.504, 0.011)
        skin('indicator', i * 0.72, i * 0.774, 0.461, 0.497, 0.015)
        skin('chrome', i * 0.575, i * 0.594, 0.676, 0.794, 0.031)
      }
    }
    for (const i of both) {
      const marker = g.artic ? 0.354 : g.gamma ? 0.371 : 0.454
      const t = g.gamma ? 0.246 : 0.392
      const depth = g.gamma ? 0.035 : 0.026
      skin('seal', t * i, (t + 0.069) * i, marker - 0.022, marker + 0.022, depth)
      skin('red', (t + 0.006) * i, (t + 0.063) * i, marker - 0.016, marker + 0.016, depth + 0.004)
      if (g.urban) {
        edgeLine('joint', i * 0.623, i * 0.67, line, 0.418, 0.009, 0.005)
        edgeLine('joint', i * 0.67, i * 0.705, 0.418, 0.299, 0.008, 0.005)
        edgeLine('joint', i * 0.705, i, 0.299, 0.299, 0.006, 0.005)
      }
    }
  } else if (g.gt) {
    band('slate', 0.17, 0.226, -0.041, 0.025)
    band('slate', 0.226, bottomEdge, 0.025, 0.072)
    band('rubber', bottomEdge, bottomEdge + 0.022, 0.074)
    const bumper = g.original ? 'frame' : hue
    band(bumper, bottomEdge + 0.022, 0.417, 0.074, 0.081)
    band(bumper, 0.417, 0.712, 0.081, 0.081)
    band(bumper, 0.712, 0.74, 0.081, 0.071)
    band(bumper, 0.74, 0.792, 0.071, 0.002)
    band('joint', 0.792, 0.8, 0.008)
    skin('seal', -0.369, 0.369, 0.403, 0.604, 0.085)
    skin(bumper, -0.364, 0.364, 0.413, 0.595, 0.089)
    for (const i of both) {
      edgeLine('rubber', i * 0.208, i * 0.208, 0.793, 1.112, 0.011, 0.006)
      skin('rubber', 0.208 * i, 0.56 * i, 1.106, 1.117, 0.009)
      edgeLine('seal', i * 0.56, i * 0.56, 0.792, 1.11, 0.009, 0.005)
      for (let j = 0; j < 7; j++)
        skin('joint', i * (0.679 + j * 0.015), i * (0.683 + j * 0.015), 0.389, 0.71, 0.084)
      b.path(
        'joint',
        [
          pt(i * 0.199, 0.598, 0.085),
          pt(i * 0.199, 0.712, 0.085),
          pt(i * 0.199, 0.741, 0.075),
          pt(i * 0.208, 0.796, 0.009),
        ],
        0.004,
      )
      b.rod('gunmetal', pt(i * 0.331, 0.486, 0.086), pt(i * 0.331, 0.486, 0.099), 0.013, 8)
      b.box('seal', edge + s * 0.006, i * (w + 0.027), 0.49, 0.012, 0.104, 0.583)
    }
  } else if (g.mgt) {
    band('jade', base, 0.273, 0.017, 0.052)
    band('jade', 0.273, 0.448, 0.052, 0.052)
    band('jade', 0.448, 0.472, 0.052, 0.044)
    band('jade', 0.472, 0.56, 0.044)
    band('joint', 0.559, 0.577, 0.046, 0.006)
    for (const i of both) {
      b.box('jade', edge + s * 0.012, i * (w + 0.019), 0.402, 0.024, 0.054, 0.316)
      edgeLine('joint', i * 0.526, i * 0.526, 0.247, 0.557, 0.055, 0.005)
      b.rim('joint', edge + s * 0.254, i * (w + 0.006), 0.762, 0.197, 0.282, 0.005, 0.016, 0.009)
      b.rod('nickel', pt(i * 0.958, 0.651, 0.003), pt(i * 0.958, 0.651, 0.018), 0.012, 6)
      const y = i * 0.556
      b.rod('seal', [s * (half + 0.042), y, 0.511], [s * (half + 0.05), y, 0.511], 0.019, 16)
      b.rod('gunmetal', [s * (half + 0.05), y, 0.511], [s * (half + 0.054), y, 0.511], 0.009, 6)
      b.box('seal', s * (half + 0.053), y, 0.384, 0.016, 0.129, 0.087, 0.007)
      b.box('red', s * (half + 0.063), y, 0.384, 0.011, 0.115, 0.073, 0.005)
    }
    b.box('rubber', s * (half + 0.019), 0, 0.729, 0.056, 0.664, 0.165, 0.022)
    for (let i = 0; i < 5; i++)
      b.box('grille', s * (half + 0.052), 0, 0.671 + i * 0.029, 0.024, 0.63, 0.01)
  } else {
    band(g.gotha ? 'enamel' : g.skirt, base - 0.091, base + 0.035, 0.014, 0.024)
    band(g.gotha ? 'enamel' : g.skirt, base + 0.035, base + 0.049, 0.024, 0)
    if (g.gotha) {
      band('sea', 1.38, 1.454, 0.007)
      b.grid('sea', 1, 1, (u, v) => pt((u - 0.5) * (0.002 + v * 0.241), 1.275 + 0.11 * v, 0.009), s < 0)
      for (const i of both) skin('seal', i * 0.48, i * 0.493, 0.638, 1.381, 0.007)
    } else if (g.id === 'ktnf') {
      for (const i of both) {
        skin('jade', i * 0.901, i, 0.633, 0.842, 0.011)
        b.print(b.label('SRS', 'operator'), edge + s * 0.266, i * (w + 0.015), 0.734, 0.324, 0.117)
      }
    }
    for (const i of both) {
      const z = base + 0.032
      for (const t of [0.21, 0.459, 0.806])
        b.rod('nickel', pt(i * t, z - 0.059, 0.018), pt(i * t, z - 0.059, 0.03), 0.009, 8)
      if (g.tatra) {
        if (g.id === 'ktnf') {
          skin('rubber', i * 0.145, i * 0.497, 0.695, 0.964, 0.011)
          skin('iron', i * 0.151, i * 0.491, 0.707, 0.956, 0.015)
          skin('joint', i * 0.144, i * 0.501, 0.963, 0.975, 0.017)
          for (const t of [0.178, 0.463])
            b.rod('nickel', pt(i * t, 0.934, 0.015), pt(i * t, 0.934, 0.021), 0.006, 6)
        }
        edgeLine('joint', i * 0.901, i * 0.901, z + 0.025, 1.21, 0.002, 0.003)
        for (const t of [0.243, 0.482])
          b.rod('gunmetal', pt(i * t, 0.667, 0.003), pt(i * t, 0.667, 0.012), 0.009, 8)
        skin('rubber', i * 0.51, i * 0.515, 0.648, 1.091, 0.011)
      }
    }
    coupling(b, g, s)
  }

  b.part(rear ? 'End B · lamps' : 'End A · lamps')
  const lens: Lens = (t, z, r, off, color) => {
    const a = pt(t, z, off),
      p = pt(t + 0.001, z, off)
    const norm = newDirection(a, p, s)
    const at = (k: number): Vec3 => [a[0] + k * norm[0], a[1] + k * norm[1], z]
    const n = r > 0.055 ? 40 : 24
    const bright = color === 'lit'
    b.rod('rubber', at(-off - 0.013), at(0.002), r * 1.24, n)
    b.rod('nickel', at(0.002), at(0.006), r * 1.17, n)
    b.rod('chrome', at(0.006), at(0.013), r * 1.11, n, r * 1.04)
    b.rod(bright ? 'reflector' : 'iron', at(0.013), at(0.016), r, n)
    b.rod(bright ? 'warm' : color, at(0.016), at(0.022), r * 0.946, n, r * 0.8)
    b.rod(bright ? 'lit' : color === 'off' ? 'optic' : color, at(0.022), at(0.027), r * 0.8, n, r * 0.53)
    b.rod(bright ? 'lit' : color === 'off' ? 'gunmetal' : 'enamelRed', at(0.027), at(0.029), r * 0.42, n)
  }
  if (g.urban || g.flex || g.artic) {
    skin('piano', -1, 1, mount, bottom + 0.068, 0.009, 0.01, true, n, 10)
    if (g.urban) skin('aluminium', -1, 1, mount + 0.042, bottom - 0.044, 0.014, 0.014, true, n, 8)
  }
  for (const i of both) {
    const main = rear ? 'red' : 'lit'
    if (g.flex || g.urban || g.artic) {
      const line = g.urban ? 1.039 : g.artic ? 1.072 : 1.102
      const strip = (key: string, a: number, c: number, h: number, o: number, dy = 0) =>
        skin(
          key,
          i * a,
          i * c,
          line + dy - h / 2,
          line + dy + h / 2,
          o,
          o,
          true,
          Math.max(2, Math.ceil((c - a) * 56)),
          g.urban ? 8 : 3,
        )
      strip('carbon', 0.178, 0.585, 0.133, 0.018)
      strip(g.flex ? 'gunmetal' : 'reflector', 0.186, 0.578, 0.114, 0.021)
      strip('optic', 0.19, 0.57, 0.086, 0.023)
      if (g.flex) {
        strip('chrome', 0.192, 0.565, 0.006, 0.025, 0.045)
        strip('nickel', 0.192, 0.565, 0.008, 0.025, -0.045)
        for (const t of [0.267, 0.356, 0.458, 0.548]) strip('gunmetal', t, t + 0.003, 0.087, 0.025)
        for (const [t, col] of [
          [0.228, 'off'],
          [0.306, main],
          [0.41, main],
          [0.51, rear ? 'signal' : 'off'],
        ] as const)
          lens(i * t, line, 0.037, 0.026, col)
      } else {
        strip('chrome', 0.194, 0.557, 0.02, 0.025, 0.023)
        strip(rear ? 'red' : 'warm', 0.199, 0.553, 0.012, 0.028, -0.031)
        for (let j = 0; j < 13; j++) {
          const a = 0.227 + 0.024 * j
          strip(j < 6 ? main : 'reflector', a, a + 0.018, 0.035, 0.027)
        }
        lens(0.22 * i, line + sweep(0.22), 0.032, 0.026, main)
        if (g.artic)
          skin(
            b.label('SRS', 'operator'),
            s * i < 0 ? i * 0.889 : i * 0.747,
            s * i < 0 ? i * 0.747 : i * 0.889,
            0.988,
            1.114,
            0.024,
          )
      }
      strip('carbon', 0.624, 0.719, 0.067, 0.019)
      strip(g.flex ? 'reflector' : 'indicator', 0.633, 0.71, 0.041, 0.023)
      for (let j = 0; j < 9; j++)
        strip(g.flex ? 'off' : 'warm', 0.637 + j * 0.008, 0.639 + j * 0.008, 0.035, 0.024)
    } else if (g.gt) {
      for (const [m, inset, o] of [
        ['rubber', 0, 0.014],
        ['gunmetal', 0.007, 0.016],
        ['piano', 0.014, 0.018],
      ] as const)
        b.grid(
          m,
          18,
          14,
          (u, v) => {
            const k = Math.max(0, Math.abs(2 * v - 1) - 0.63) / 0.37
            return pt(
              i *
                (0.38 +
                  (u - 0.5) * (0.276 - 2 * inset - 0.046 * (1 - Math.sqrt(Math.max(0, 1 - k * k))))),
              mix(0.834 + inset, 1.062 - inset, v),
              o,
            )
          },
          s * i < 0,
        )
      for (const [t, r, col] of [
        [0.295, 0.038, rear ? 'signal' : 'off'],
        [0.38, 0.062, main],
        [0.467, 0.03, 'indicator'],
      ] as const)
        lens(t * i, 0.947, r, 0.029, col)
    } else if (g.gamma) {
      // The LF 10 has a thin chrome brow over a body-coloured lamp well.
      const well = (u: number, v: number, offset: number) =>
        pt(
          i * mix(0.248 + 0.037 * (1 - v), 0.547 + 0.044 * v, u),
          mix(0.819, 0.985, v) + u * 0.089,
          offset,
        )
      b.grid('straw', 24, 4, (u, v) => well(u, v, 0.008), s * i < 0)
      b.grid('vanilla', 24, 2, (u, v) => well(u, v * 0.14, mix(0.023, 0.008, v)), s * i < 0)
      b.grid('gunmetal', 24, 2, (u, v) => well(u, 0.88 + v * 0.12, mix(0.008, 0.037, v)), s * i < 0)
      b.grid('chrome', 24, 2, (u, v) => well(u, 0.982 + v * 0.067, mix(0.038, 0.003, v)), s * i < 0)
      for (const t of [0, 1])
        b.grid(
          'vanilla',
          2,
          5,
          (u, v) => well(mix(t, 0.5, u * 0.116), v, mix(0.023 + 0.014 * v, 0.008, u)),
          s * i * (1 - 2 * t) < 0,
        )
      lens(0.365 * i, 0.929, 0.055, 0.023, main)
      lens(0.46 * i, 0.966, 0.04, 0.023, 'off')
      lens(0.42 * i, 0.554, 0.041, 0.027, rear ? 'red' : 'lit')
    } else if (g.mgt || g.tatra) {
      const offset = g.mgt ? 0.52 : 0.504
      headlamp(b, s, pt(0, 0.827)[0], i * offset, 0.827, main, g.mgt)
      if (g.mgt) headlamp(b, s, pt(0, 1.042)[0], i * offset, 1.042, 'red', true, true)
      if (g.tatra) {
        skin('joint', i * 0.526, i * 0.587, 0.66, 1.074, 0.03)
        skin('indicator', i * 0.534, i * 0.579, 0.876, 1.053, 0.038)
        skin('off', i * 0.534, i * 0.579, 0.675, 0.849, 0.038)
        skin('chrome', i * 0.534, i * 0.579, 0.85, 0.869, 0.039)
      } else lens(i * 0.64, 0.804, 0.025, 0.013, 'indicator')
    } else lens(i * 0.38, 0.923, 0.054, 0.021, 'red')
  }
  if (g.gotha) lens(0, 0.96, 0.113, 0.092, rear ? 'red' : 'lit')
  if (g.mgt) label(b.label(g.number), -0.119, 0.119, 0.956, 1.125, 0.015)
  else if (g.gotha)
    label(b.label(g.number), rear ? -0.41 : 0.09, rear ? -0.09 : 0.41, 1.098, 1.307, 0.016)
  else if (g.artic) lens(0, 0.992, 0.061, 0.039, 'off')
  else if (g.gamma) {
    // The car number belongs on the side. Two interlocking hoops sit
    // between the light units on the front and back of the LF 10.
    for (const d of both) {
      b.grid(
        'chrome',
        40,
        8,
        (u, v) => {
          const a = 2 * Math.PI * u,
            angle = 2 * Math.PI * v
          const r = 0.045 + 0.005 * Math.cos(angle)
          return pt(
            0.011 * d + r * 0.5 * Math.cos(a),
            0.955 + r * Math.sin(a),
            0.016 + d * 0.004 + 0.005 * Math.sin(angle),
          )
        },
        s < 0,
      )
    }
  } else if (g.flex) {
    label(b.label('BOMBARDIER', 'white'), -0.073, 0.073, 1.069, 1.122, 0.022)
    label(b.label('BERLIN', 'badge'), -0.068, 0.068, 0.918, 0.981, 0.015)
  } else if (g.id === 'kt4') {
    label(b.label('Berlin', 'campaign'), -0.183, 0.183, 0.751, 0.899, 0.018)
  } else if (g.urban || g.gt || g.tatra)
    label(
      g.id === 'ktnf' ? b.label(g.number) : b.label('BERLIN', 'badge'),
      -0.073,
      0.073,
      g.gt ? 0.908 : g.tatra ? 0.739 : 0.993,
      g.gt ? 0.991 : g.tatra ? 0.819 : 1.075,
      0.027,
    )
  for (const i of both) {
    if (g.gotha || g.mgt || g.artic) continue
    const a =
      i *
      (g.gt
        ? 0.79
        : g.id === 'ktnf'
          ? 0.948
          : g.tatra
            ? 0.912
            : g.urban
              ? 0.78
              : g.gamma
                ? 0.856
                : 0.706)
    const c = i * (g.tatra ? 0.994 : 0.961)
    const low = g.id === 'ktnf' ? 0.904 : g.tatra ? 0.704 : g.gt ? 0.474 : g.gamma ? 0.858 : 0.36
    const end = rear ? 'B' : 'A'
    const text =
      g.group === 'Regional' || g.id === 'kt4'
        ? g.number
        : i === s
          ? `${g.number}-${end}`
          : `${end}-${g.number}`
    const key = b.label(text)
    const o = g.gt ? 0.087 : 0.013
    const start = s * i < 0 ? c : a,
      finish = s * i < 0 ? a : c
    skin(key, start, finish, low, low + (g.tatra ? 0.12 : 0.132), o, o, false, 18)
    if (g.tatra && g.id === 'kt4') {
      skin(
        b.label('Berlin', 'crest'),
        mix(start, finish, 0.22),
        mix(start, finish, 0.78),
        1.226,
        1.402,
        0.022,
      )
      skin(b.label('BVG'), mix(start, finish, 0.19), mix(start, finish, 0.81), 1.058, 1.124, 0.017)
    }
  }

  b.part(rear ? 'End B · glazing' : 'End A · glazing')
  const pane = flat ? 0.502 : g.gt ? 0.495 : g.urban ? 0.502 : 0.531
  const lip = g.gotha ? 2.611 : brow - 0.037
  const board = lip - (g.gotha ? -0.163 : 0.196)
  const sign = driving ? g.sign : g.sign.split(' ')[0]
  const span = g.gotha ? 0.372 : !driving ? 0.116 : flat ? 0.451 : g.gt ? 0.409 : 0.397
  // Black seals and the white cab crown, with separate side lights and corner pillars.
  if (flat) {
    skin('rubber', -0.53, 0.53, bottom, bottom + 0.079, 0.012)
    for (const i of both) skin(hue, i * 0.529, i, bottom, bottom + 0.073, 0.018, 0.018, false, 28, 2)
  } else band('piano', bottom, bottom + (g.gt ? 0.043 : 0.079), 0.012, 0.012, true)
  band(g.gotha ? hue : 'carbon', lip - (g.gotha ? 0.031 : 0.061), brow, 0.016, 0.009)
  if (g.gotha) {
    skin(hue, -0.524, 0.524, lip, brow, 0.018)
    skin('rubber', -0.495, 0.495, lip - 0.075, lip - 0.027, 0.02)
  }
  const startGlass = bottom + (g.gt ? 0.028 : 0.062)
  if (g.urban || g.gamma)
    skin('piano', -pane, pane, bottom - 0.013, startGlass + 0.024, 0.012, 0.013, false, n, 4)
  skin('windshield', -pane, pane, startGlass, lip - 0.048, 0.006, 0.006, false, 72, 5)
  // Rounded bonded windscreen surround with a deeper lower radius on GT6.
  const radius = g.gt ? 0.208 : flat ? 0.075 : 0.097
  for (const [key, pad, width, offset] of [
    [g.gt || g.gotha ? 'frame' : 'seal', 0, 0.023, 0.024],
    ['rubber', 0.019, 0.021, 0.027],
  ] as const) {
    const top = lip - 0.016 - pad,
      lo = startGlass + pad,
      side = pane - 0.51 * pad,
      k = radius * 0.51
    for (const i of both) {
      skin(
        key,
        i * side,
        i * (side - width * 0.51),
        lo + radius,
        top - radius,
        offset,
        offset,
        false,
        3,
        6,
      )
      const z = i < 0 ? lo : top
      skin(key, -side + k, side - k, Math.min(z, z - i * width), Math.max(z, z - i * width), offset)
      for (const d of both) {
        const corner: Patch = (u, v) =>
          pt(
            d * (side - k + Math.cos((u * Math.PI) / 2) * (k - 0.51 * v)),
            z + i * (-radius + Math.sin((u * Math.PI) / 2) * (radius - v)),
            offset,
          )
        b.grid(key, 12, 1, (u, v) => corner(u, v * width), s * i * d < 0)
        if (!pad)
          b.cap(
            'piano',
            12,
            pt(d * (side + 0.012), z + i * 0.014, offset - 0.002),
            (u) =>
              pt(
                d * (side - k + Math.cos((u * Math.PI) / 2) * k),
                z + i * (-radius + Math.sin((u * Math.PI) / 2) * radius),
                offset - 0.002,
              ),
            s * i * d > 0,
          )
      }
    }
  }
  for (const i of both) {
    skin('piano', i * (pane - 0.023), i * (pane + 0.03), bottom, brow, 0.02, 0.02, false, 4, 4)
    skin(
      'window',
      i * (pane + 0.028),
      i * (flat ? 0.984 : 0.976),
      bottom + (g.gt ? 0.029 : 0.056),
      g.gotha ? lip : lip - 0.049,
      0.009,
      0.009,
      false,
      21,
      5,
    )
    skin(
      flat ? hue : 'piano',
      i * (flat ? 0.982 : 0.974),
      i,
      bottom + sweep(1),
      lip,
      0.011,
      0.011,
      false,
      3,
      3,
    )
    if (g.urban || g.gamma)
      skin('piano', i * (pane + 0.02), i, bottom + 0.02, bottom + 0.121, 0.022, 0.022, true)
    if (g.gt || g.tatra || g.gotha || g.mgt) {
      skin(hue, i * (pane + 0.023), i * (pane + 0.061), bottom, brow, 0.024, 0.024, false, 4, 4)
      skin(
        g.gt ? 'porcelain' : hue,
        i * (pane + 0.019),
        i,
        lip - (g.tatra ? 0.045 : g.gotha ? 0.032 : 0.173),
        brow,
        0.022,
        0.022,
        false,
        23,
        3,
      )
      if (g.gt) {
        skin('carbon', i * (pane + 0.038), i * 0.976, 2.117, 2.151, 0.019)
        skin('porcelain', i * (pane + 0.019), i, brow - 0.002, brow + 0.01, 0.022, 0.001)
      }
      if (flat) {
        skin(hue, i * 0.878, i * 0.914, bottom, lip, 0.021, 0.021, false, 5, 4)
        skin(hue, i * 0.862, i * 0.88, bottom, lip, 0.02, 0.02, false, 4, 4)
        // The small cab windows have separate rubber channels. Follow each
        // flat panel so the frame doesn't bridge the corner of the cab.
        const hi = lip - (g.gotha ? 0.034 : g.mgt ? 0.176 : 0.048)
        for (const [a, c, r] of [
          [0.558, 0.865, 0.029],
          [0.912, 0.983, 0.009],
        ] as const) {
          if (!g.gotha) {
            const cut = g.mgt ? 2.166 : 2.218
            skin('carbon', i * a, i * c, cut, cut + 0.031, 0.021)
            if (a < 0.9) skin('seal', i * 0.688, i * 0.703, bottom + 0.073, cut, 0.02, 0.02, false, 2, 4)
          }
          const lo = bottom + 0.066,
            h = 0.062
          for (const d of both) {
            const x = d < 0 ? a : c
            skin('rubber', i * x, i * (x - d * r * 0.36), lo + h, hi - h, 0.028)
            // Return the inside edge to the glass. At oblique angles a
            // flat gasket lets a strip of the painted pillar show through.
            b.grid(
              'rubber',
              1,
              5,
              (u, v) => pt(i * (x - d * r * 0.36), mix(lo + h, hi - h, v), mix(0.028, 0.007, u)),
              s * i * d > 0,
            )
            const z = d < 0 ? lo : hi
            skin(
              'rubber',
              i * (a + r),
              i * (c - r),
              Math.min(z, z - d * 0.024),
              Math.max(z, z - d * 0.024),
              0.028,
              0.028,
              false,
              12,
            )
            b.grid(
              'rubber',
              12,
              1,
              (u, v) => pt(i * mix(a + r, c - r, u), z - d * 0.024, mix(0.028, 0.007, v)),
              s * i * d > 0,
            )
            for (const sign of both) {
              const center = sign < 0 ? a + r : c - r
              const arc = (u: number, v: number, depth = 0.028) =>
                pt(
                  i * (center + sign * r * (1 - v * 0.36) * Math.cos((u * Math.PI) / 2)),
                  z +
                    d *
                      (h * (Math.sin((u * Math.PI) / 2) - 1) - v * 0.024 * Math.sin((u * Math.PI) / 2)),
                  depth,
                )
              b.grid('rubber', 8, 1, arc, sign * d * s * i < 0)
              b.grid('rubber', 8, 1, (u, v) => arc(u, 1, mix(0.028, 0.007, v)), sign * d * s * i < 0)
              b.cap(
                hue,
                8,
                pt(i * (center + sign * r * 1.05), z + 0.003 * d, 0.026),
                (u) => arc(u, 0),
                sign * d * s * i > 0,
              )
            }
          }
        }
      }
    }
    if (!flat) skin('carbon', i * (pane + 0.027), i * 0.976, 1.406, 1.438, 0.021)
    if (g.gamma) {
      skin('piano', i * 0.555, i, 1.178, 1.428, 0.025, 0.025, false, 36, 5)
      // The cream arch runs from the swept lamp up to the roof, then
      // across the top of the triangular side window to the first door.
      skin(hue, i * 0.526, i * 0.579, 1.11, brow + 0.003, 0.036, 0.032, false, 6, 12)
      skin('seal', i * 0.578, i * 0.59, 1.207, 2.497, 0.029, 0.027, false, 3, 10)
      for (const [mat, low, high, off] of [
        ['seal', 2.421, 2.48, 0.027],
        [hue, 2.455, brow + 0.002, 0.03],
      ] as const) {
        b.grid(
          mat,
          36,
          5,
          (u, v) =>
            pt(
              i * mix(0.564, 1, u),
              mix(low + 0.097 * u, high + (mat === 'seal' ? 0.097 * u : 0), v),
              off,
            ),
          s * i < 0,
        )
      }
      skin(hue, i * 0.979, i, 1.242, 2.562, 0.029, 0.029, false, 4, 8)
      b.box('seal', edge, i * (w + 0.013), 2.052, 0.008, 0.035, 1.596)
    }
    if (!flat && !g.gt) {
      b.box('slate', edge - s * 0.178, i * (w - 0.087), 1.236, 0.115, 0.047, 0.093, 0.017)
    }
  }
  if (!g.gotha) {
    skin('piano', -pane, pane, board - 0.179, lip - 0.024, 0.018, 0.018)
    skin('seal', -pane + 0.03, pane - 0.03, board - 0.184, board - 0.166, 0.022)
    label(b.label(sign, 'display'), -span, span, board - 0.119, board + 0.115, 0.031)
    if (driving) {
      skin('joint', -pane + 0.041, pane - 0.041, board - 0.244, board - 0.183, -0.016)
      skin('frame', -pane + 0.041, pane - 0.041, board - 0.251, board - 0.242, -0.013)
    }
  } else {
    const p = pt(0, board)[0]
    b.box('nickel', p, 0, board, 0.055, 1.072, 0.246, 0.027)
    b.box('rubber', p + 0.03 * s, 0, board, 0.018, 1.014, 0.209, 0.008)
    b.face(b.label(sign.split('  ')[1], 'blind'), p + 0.041 * s, 0, board, 0.954, 0.173)
  }
  wiper(b, g, s, pt, bottom, driving)
  b.part(`End ${rear ? 'B' : 'A'} · mirrors and cameras`)
  if (driving && !g.gotha)
    for (const i of both) {
      const z = g.brow - 0.18
      const a = pt(i * 0.827, z, 0.015)
      if (g.tatra || g.mgt) {
        // The Tatra bracket pivots below the driver's side window. The
        // Duewag has a painted tubular arm suspended from the upper pillar.
        const bracket = g.mgt ? hue : 'iron'
        const mount = pt(i * 0.889, g.mgt ? 2.695 : 1.496, 0.022)
        const elbow: Vec3 = [mount[0] + s * 0.054, i * (w + 0.317), g.mgt ? 2.65 : 2.049]
        const hub: Vec3 = [elbow[0] + s * 0.074, elbow[1], g.mgt ? 2.392 : 2.086]
        b.box(bracket, ...mount, 0.087, 0.092, 0.122, 0.016)
        b.path(
          bracket,
          [mount, [mount[0], i * (w + 0.074), mount[2]], elbow, hub],
          g.mgt ? 0.013 : 0.016,
          10,
        )
        if (g.tatra) b.rod('iron', pt(i * 0.89, 2.246, 0.023), elbow, 0.012)
        b.rod(
          'nickel',
          [hub[0], hub[1] - i * 0.04, hub[2]],
          [hub[0], hub[1] + i * 0.038, hub[2]],
          0.031,
          12,
        )
        const y = hub[1] - i * 0.107
        const angles: Vec3 = [0, -s * 0.142, i * s * 0.219]
        b.box('carbon', hub[0], y, hub[2], 0.109, 0.164, 0.371, 0.038, angles)
        b.box(
          'optic',
          hub[0] - s * 0.056,
          y - i * 0.012,
          hub[2] - 0.008,
          0.015,
          0.143,
          0.342,
          0.007,
          angles,
        )
      } else if (g.urban || g.gamma || g.artic) {
        const x = edge - 0.114 * s,
          y = i * (w + 0.088)
        b.box('seal', x, i * w, z - 0.039, 0.152, 0.036, 0.114, 0.016)
        b.box(g.gamma ? 'gunmetal' : hue, x, y, z - 0.036, 0.223, 0.171, 0.099, 0.037)
        b.box('carbon', x - 0.107 * s, y, z - 0.047, 0.029, 0.114, 0.062, 0.012)
        b.rod('optic', [x - 0.119 * s, y, z - 0.047], [x - 0.129 * s, y, z - 0.047], 0.022, 16)
        b.rod('piano', [x - 0.13 * s, y, z - 0.047], [x - 0.136 * s, y, z - 0.047], 0.014, 16)
      } else wingMirror(b, s, i, a, w)
    }
  b.part(rear ? 'End B · roof' : 'End A · roof')
  // Add rows for the curved roof and close the top.
  skin(g.cap, -1, 1, brow, H, 0.001, 0.001, false, n, 9)
  b.cap(g.cap, n, [edge, 0, H], (u) => pt(2 * u - 1, H, 0.001), s < 0)
  b.grid('panel', 1, 1, (u, v) => [edge, mix(-w + 0.096, w - 0.096, u), mix(brow, H, v)], s > 0)
  bonnet(b, g, s, pt, skin, lens)
  b.part(driving ? `Driver’s station${g.sections === 1 ? (rear ? ' B' : ' A') : ''}` : 'Rear saloon')
  const x = edge + s * 0.483
  const ceiling = g.gotha ? lip - 0.022 : board - 0.165
  b.cap('lining', n, [edge, 0, ceiling], (u) => pt(2 * u - 1, ceiling, -0.027), s > 0)
  b.box(
    'darkTrim',
    edge,
    0,
    (g.top + ceiling) / 2,
    0.089,
    2 * w - 0.139,
    Math.abs(g.top - ceiling) + 0.088,
  )
  b.cap('floor', n, [edge, 0, g.floor], (u) => pt(2 * u - 1, g.floor, -0.035), s < 0)
  skin('darkTrim', -1, 1, bottom - 0.053, g.floor, -0.025, -0.025, false, n, 4)
  if (driving) {
    const rise = g.tatra ? 0.274 : g.gotha ? 0.213 : 0
    const desk = (g.flex || g.urban ? 1.305 : 1.255) + rise
    const consoleX = g.gotha ? edge + s * 0.348 : x
    const span = g.high ? 0.616 : w * 0.708
    b.box('slate', consoleX, 0, (g.floor + desk) / 2, 0.391, span * 1.86, desk - g.floor, 0.039)
    b.box('carbon', consoleX, 0, desk, 0.493, span * 2, 0.079, 0.034)
    b.box('joint', consoleX - 0.235 * s, 0, desk + 0.018, 0.046, span * 1.93, 0.079, 0.017)
    if (!g.high) {
      // Recessed defroster slots follow the inner curve at the foot of the screen.
      skin('joint', -0.496, 0.496, startGlass + 0.026, startGlass + 0.045, -0.032, -0.19)
      skin('rubber', -0.496, 0.496, startGlass + 0.045, startGlass - 0.057, -0.19, -0.19)
      for (let j = -12; j <= 12; j++) {
        const t = j * 0.033
        skin('carbon', t - 0.011, t + 0.011, startGlass + 0.036, startGlass + 0.04, -0.095, -0.122)
      }
      b.box('joint', consoleX + s * 0.048, 0, desk + 0.077, 0.28, 0.41, 0.113, 0.035)
      b.box('screen', consoleX + s * 0.155, 0, desk + 0.119, 0.039, 0.38, 0.115, 0.016, [0, s * 0.42, 0])
      for (let j = -5; j <= 5; j++)
        b.box('seal', consoleX + s * 0.185, j * 0.029, desk + 0.137, 0.007, 0.014, 0.052, 0, [
          0,
          s * 0.42,
          0,
        ])
    }
    for (const i of both) {
      const y = i * span * 0.512
      if (g.high) {
        b.rod('nickel', [consoleX, y, desk], [consoleX, y, desk + 0.138], 0.084, 24)
        b.rod('iron', [consoleX, y, desk + 0.137], [consoleX, y, desk + 0.157], 0.079, 24)
        b.rod('nickel', [consoleX, y, desk + 0.156], [consoleX, y, desk + 0.211], 0.019, 12)
        b.rod('gunmetal', [consoleX, y, desk + 0.21], [consoleX - 0.104 * s, y, desk + 0.21], 0.022)
      } else {
        instrument(b, s, consoleX, y, desk, i === s)
        const outer = i * (span - 0.101)
        b.box('gunmetal', consoleX, outer, desk + 0.043, 0.294, 0.127, 0.027, 0.012)
        b.rod('rubber', [consoleX, outer, desk + 0.054], [consoleX, outer, desk + 0.079], 0.045, 16)
        if (i === s) {
          b.rod(
            'nickel',
            [consoleX, outer, desk + 0.079],
            [consoleX - s * 0.033, outer, desk + 0.161],
            0.013,
            10,
          )
          b.box('carbon', consoleX - s * 0.033, outer, desk + 0.17, 0.069, 0.107, 0.041, 0.019)
        } else b.rod('red', [consoleX, outer, desk + 0.079], [consoleX, outer, desk + 0.103], 0.036, 16)
      }
      for (let j = 0; j < 5; j++)
        b.box(
          j ? 'frame' : 'red',
          consoleX - 0.143 * s,
          i * (0.243 + j * 0.068),
          desk + 0.053,
          0.043,
          0.039,
          0.026,
        )
      b.box('joint', edge + 0.087 * s, i * 0.248, 1.074 + rise, 0.291, 0.058, 0.061, 0.025)
    }
    b.rod('gunmetal', [edge + s * 0.104, 0, g.floor], [edge + s * 0.104, 0, 0.802 + rise], 0.096, 12)
    b.box('cushion', edge + s * 0.097, 0, 0.814 + rise, 0.351, 0.461, 0.11, 0.041)
    b.box('darkseat', edge - s * 0.053, 0, 1.157 + rise, 0.143, 0.499, 0.855, 0.057)
    if (!g.gotha) {
      for (const i of both) {
        const post = edge - s * 0.066
        b.rod('nickel', [post, i * 0.094, 1.56 + rise], [post, i * 0.094, 1.717 + rise], 0.011, 10)
        b.box('cushion', edge - s * 0.018, i * 0.209, 1.344 + rise, 0.15, 0.097, 0.389, 0.046, [
          0,
          -s * 0.149,
          0,
        ])
      }
      b.box(g.artic ? 'claret' : 'cushion', edge - s * 0.067, 0, 1.754 + rise, 0.12, 0.324, 0.213, 0.043)
    }
    const door = edge - s * 0.203
    b.box('darkTrim', door, 0, (g.floor + 1.13) / 2, 0.077, 1.61, 1.13 - g.floor)
    b.grid('window', 1, 1, (u, v) => [door, (u - 0.5) * 1.61, 1.13 + v * 1.368])
    b.box('joint', door, 0, 2.554, 0.086, 1.67, 0.124)
    for (const i of both) {
      b.box('slate', door, i * 0.881, 1.495, 0.087, 0.164, 2.25)
      b.box('carbon', door, i * 0.339, 1.44, 0.093, 0.052, 2.12)
      b.box('red', door - 0.055 * s, i * 0.879, 2.011, 0.023, 0.081, 0.176)
    }
    b.box('chrome', door - 0.05 * s, 0.273, 1.31, 0.044, 0.143, 0.032)
  } else {
    const fabric = g.artic ? 'claret' : g.tatra ? 'cushion' : 'weave'
    for (const i of both) {
      b.box('panel', x - s * 0.212, i * 0.39, g.floor + 0.183, 0.47, 0.664, 0.36, 0.034)
      b.box(fabric, x - s * 0.212, i * 0.39, g.floor + 0.407, 0.472, 0.654, 0.092, 0.032)
      b.box(fabric, x, i * 0.39, g.floor + 0.68, 0.106, 0.654, 0.534, 0.041)
      b.rod(
        'rail',
        [x + s * 0.094, i * 0.714, g.floor + 0.121],
        [x + s * 0.094, i * 0.714, ceiling],
        0.016,
      )
      b.rod(
        'rail',
        [x + s * 0.094, 0, g.floor + 1.014],
        [x + s * 0.094, i * 0.714, g.floor + 1.014],
        0.014,
      )
    }
  }
}

function wingMirror(b: Workshop, s: number, i: number, a: Vec3, w: number) {
  const [x, y, z] = a
  const pivot: Vec3 = [x + s * 0.044, i * (w + 0.086), z + 0.006]
  const arm: Vec3 = [x + s * 0.177, i * (w + 0.267), z - 0.019]
  const pin: Vec3 = [arm[0] + s * 0.059, arm[1], z - 0.148]
  b.box('rubber', x, y, z, 0.16, 0.13, 0.179, 0.023)
  b.box('gunmetal', x, y + i * 0.062, z, 0.13, 0.035, 0.149, 0.017)
  for (const d of both)
    b.rod(
      'nickel',
      [x - s * 0.039, y + i * 0.074, z + d * 0.047],
      [x - s * 0.039, y + i * 0.082, z + d * 0.047],
      0.009,
      6,
    )
  b.path('carbon', [a, pivot, [arm[0] - s * 0.046, arm[1] - i * 0.017, z + 0.004], arm, pin], 0.023, 12)
  for (const [u, v, h] of [pivot, pin] as const) {
    b.rod('seal', [u, v, h - 0.039], [u, v, h + 0.034], 0.037, 16)
    b.rod('gunmetal', [u, v, h + 0.034], [u, v, h + 0.04], 0.029, 16)
    b.rod('nickel', [u, v, h + 0.04], [u, v, h + 0.045], 0.012, 6)
  }
  // All layers use the same local axes so the back glass seats in its gasket.
  const tilt = -s * 0.184,
    yaw = i * s * 0.285
  const layer = (
    mat: string,
    d: number,
    h: number,
    depth: number,
    width: number,
    height: number,
    r: number,
  ) => {
    const along = -s * d * Math.cos(yaw)
    b.box(
      mat,
      pin[0] + s * 0.026 + along * Math.cos(tilt) + h * Math.sin(tilt),
      pin[1] - s * d * Math.sin(yaw),
      pin[2] - 0.192 + h * Math.cos(tilt) - along * Math.sin(tilt),
      depth,
      width,
      height,
      r,
      [0, tilt, yaw],
    )
  }
  layer('carbon', 0, 0, 0.148, 0.174, 0.39, 0.055)
  layer('seal', 0.052, 0, 0.053, 0.177, 0.382, 0.026)
  layer('rubber', 0.074, 0, 0.023, 0.161, 0.362, 0.011)
  layer('optic', 0.084, 0.047, 0.011, 0.146, 0.247, 0.005)
  layer('optic', 0.084, -0.129, 0.011, 0.146, 0.085, 0.005)
  layer('gunmetal', -0.074, 0.104, 0.006, 0.059, 0.012, 0.002)
}

function instrument(b: Workshop, s: number, x: number, y: number, desk: number, speed: boolean) {
  const tilt = 0.36 * s,
    c = Math.cos(tilt),
    t = Math.sin(tilt)
  const at = (d: number, w: number, h: number): Vec3 => [
    x + s * d * c + h * t,
    y + w,
    desk + 0.154 + h * c - s * d * t,
  ]
  const block = (
    mat: string,
    d: number,
    w: number,
    h: number,
    l: number,
    width: number,
    height: number,
    r = 0,
  ) => b.box(mat, ...at(d, w, h), l, width, height, r, [0, tilt, 0])
  block('gunmetal', 0, 0, 0, 0.092, 0.357, 0.244, 0.019)
  block('carbon', -0.047, 0, 0, 0.021, 0.346, 0.225, 0.009)
  b.grid(b.label(speed ? 'speed' : 'status', 'instruments'), 1, 1, (u, v) =>
    at(-0.059, -s * (u - 0.5) * 0.313, (v - 0.5) * 0.176),
  )
  block('seal', 0.045, 0, 0, 0.011, 0.331, 0.215, 0.005)
  for (let j = -5; j <= 5; j++) block('screen', 0.051, j * 0.023, 0.046, 0.004, 0.01, 0.064)
  for (const side of both) {
    for (const end of both)
      b.rod(
        'nickel',
        at(0.05, side * 0.145, end * 0.079),
        at(0.053, side * 0.145, end * 0.079),
        0.005,
        6,
      )
    b.path(
      'rubber',
      [
        at(0.05, side * 0.042, -0.024),
        at(0.093, side * 0.042, -0.034),
        at(0.113, side * 0.048, -0.055),
        at(0.115, side * 0.048, -0.105),
      ],
      0.008,
    )
  }
  block('frame', 0.051, 0, -0.012, 0.003, 0.042, 0.016)
}

function newDirection(a: Vec3, p: Vec3, s: number) {
  const x = p[1] - a[1],
    y = a[0] - p[0],
    r = Math.hypot(x, y)
  return [(s * x) / r, (s * y) / r]
}
