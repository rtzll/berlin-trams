import { both, mix, type Vec3, type Workshop } from './mesh.ts'
import type { Layout } from './layout.ts'

export function runningGear(b: Workshop, g: Layout, x: number) {
  b.part('Running gear ' + (g.bogies.indexOf(x) + 1))
  const single = g.gotha || ((g.mgt || g.id === 'ktnf') && Math.abs(x) < 4),
    r = g.radius
  const stations = single ? [x] : [x - g.pitch / 2, x + g.pitch / 2]
  ;(b.scene.getExtras().axles as number[]).push(...stations)
  b.box(
    'rubber',
    x,
    0,
    g.high ? 0.46 : 0.217,
    single ? 0.82 : 2.55,
    g.gauge + 0.12,
    g.high ? 0.28 : 0.156,
  )
  for (const a of stations) {
    if (g.high) b.rod('gunmetal', [a, -g.w + 0.21, r], [a, g.w - 0.21, r], 0.092, 12)
    for (const s of both) {
      const y = s * (g.gauge / 2 + 0.028)
      if (!g.high) {
        const inner = g.gauge / 2 - 0.078
        b.box('darkTrim', a, s * (inner + 0.157), g.floor + 0.16, 0.713, 0.314, 0.332, 0.036)
        b.rod('gunmetal', [a, y, r], [a, s * (g.w - 0.213), r], 0.092, 12)
      }
      const disk = (m: string, o: number, w: number, d: number, n = 24) =>
        b.rod(m, [a, y + s * o, r], [a, y + s * (o + w), r], d, n)
      disk('iron', -0.079, 0.113, r - 0.004, 40)
      disk('nickel', -0.062, 0.09, r, 40)
      disk('grille', 0.034, 0.022, r * 0.86)
      disk('slate', 0.056, 0.018, r * 0.68)
      disk('aluminium', 0.074, 0.042, r * 0.33)
      for (let j = 0; j < 8; j++) {
        const t = (Math.PI * j) / 4,
          u = a + 0.161 * Math.cos(t),
          z = r + 0.161 * Math.sin(t)
        b.rod('gunmetal', [u, y + 0.074 * s, z], [u, y + 0.082 * s, z], 0.024, 6)
      }
      if (g.high) {
        const q = s * (g.w - 0.213)
        const face = (m: string, o: number, len: number, r: number, n = 18) =>
          b.rod(m, [a, q + o * s, 0.33], [a, q + s * (o + len), 0.33], r, n)
        b.box('iron', a, q, 0.362, 0.274, 0.175, 0.237, 0.027)
        face('joint', 0.074, 0.042, 0.118)
        face('nickel', 0.116, 0.016, 0.093)
        face('gunmetal', 0.132, 0.025, 0.076)
        face('frame', 0.157, 0.006, 0.031, 6)
        for (let j = 0; j < 6; j++) {
          const angle = (j * Math.PI) / 3
          const p = a + 0.058 * Math.cos(angle),
            z = 0.33 + 0.058 * Math.sin(angle)
          b.rod('nickel', [p, q + s * 0.156, z], [p, q + s * 0.17, z], 0.011, 6)
        }
        for (const i of both) {
          const X = a + i * 0.18
          b.box('grille', X, q, 0.475, 0.071, 0.139, 0.223, 0.009)
          for (let j = 0; j < 5; j++) b.box('iron', X, q, 0.417 + 0.025 * j, 0.101, 0.155, 0.014)
        }
        if (g.gotha) {
          for (let h = 0; h < 4; h++)
            b.path(
              'gunmetal',
              [
                [a - 0.402, q, 0.49 + 0.018 * h],
                [a, q, 0.386 + 0.018 * h],
                [a + 0.402, q, 0.49 + 0.018 * h],
              ],
              0.017,
            )
        } else {
          if (a < x) {
            b.box('iron', x, q, 0.487, 1.94, 0.118, 0.139, 0.026)
            b.box('joint', x, q, 0.215, 0.894, 0.133, 0.123, 0.021)
            b.box('gunmetal', x, q, 0.141, 0.932, 0.143, 0.032)
          }
          const dir = Math.sign(a - x),
            X = x + dir * 0.315
          b.rod('grille', [X, q, 0.249], [X, q, 0.512], 0.077, 12)
          for (let j = 0; j < 6; j++) {
            const z = 0.279 + 0.032 * j
            b.rod('iron', [X, q, z], [X, q, z + 0.019], 0.099, 16)
          }
          b.rod('gunmetal', [a - dir * 0.152, q, 0.298], [X, q, 0.448], 0.034)
          b.rod('nickel', [a - dir * 0.152, q, 0.298], [a - dir * 0.346, q, 0.344], 0.037)
          if (g.id === 'ktnf' || g.id === 'kt4') {
            const point = (off: number, depth: number, z: number): Vec3 => [
              a - dir * off,
              q + s * depth,
              z,
            ]
            b.path(
              'rubber',
              [
                point(0.06, 0.07, 0.46),
                point(0.113, 0.121, 0.48),
                point(0.21, 0.124, 0.437),
                point(0.32, 0.121, 0.414),
                point(0.39, 0.089, 0.428),
                point(0.437, 0.067, 0.491),
              ],
              0.014,
            )
            for (const off of [0.061, 0.437])
              b.rod('nickel', point(off, 0.049, 0.487), point(off, 0.103, 0.487), 0.023, 8)
            b.box('gunmetal', X, q, 0.522, 0.246, 0.208, 0.032, 0.009)
            for (const i of both)
              b.rod(
                'nickel',
                [X + i * 0.097, q + s * 0.098, 0.522],
                [X + i * 0.097, q + s * 0.113, 0.522],
                0.012,
                6,
              )
          }
        }
      } else if (g.gamma) {
        // The LF 10 has a stepped black reveal around the bogie fairing.
        if (a > x) continue
        const path = [
          [-1.537, 0.254, 0.134],
          [-1.396, 0.447, 0.057],
          [-1.365, 0.465, 0.043],
          [-0.484, 0.465, 0],
          [-0.45, 0.451, 0],
          [-0.319, 0.359, 0],
          [-0.294, 0.354, 0],
          [0, 0.354, 0],
        ]
        for (const sign of both) {
          for (const [m, delta, profile] of [
            [
              'rubber',
              0,
              [
                [0, 0.012],
                [1, 0.012],
              ],
            ],
            [
              'vanilla',
              0.071,
              [
                [0, 0.031],
                [0.06, 0.052],
                [0.22, 0.058],
                [0.32, 0.074],
                [0.69, 0.074],
                [0.91, 0.054],
                [0.977, 0.041],
                [1, 0.015],
              ],
            ],
          ] as const) {
            b.grid(
              m,
              path.length - 1,
              profile.length - 1,
              (u, t) => {
                const [v, d] = profile[Math.round(t * (profile.length - 1))]
                const [off, h, slope] = path[Math.round(u * (path.length - 1))]
                return [
                  x + sign * (off + slope * (1 - v) + (slope && delta ? 0.061 : 0)),
                  s * (g.w + d),
                  mix(0.317, 0.317 + h - delta, v),
                ]
              },
              s * sign > 0,
            )
          }
        }
        b.box('vanilla', x, s * (g.w + 0.017), 0.318, 2.682, 0.032, 0.018)
        for (const i of [-1.115, -0.568, 0.568, 1.115]) {
          const at = (d: number): Vec3 => [x + i, s * (g.w + d), 0.534]
          b.rod('straw', at(0.071), at(0.081), 0.028, 16, 0.022)
          b.rod('nickel', at(0.081), at(0.084), 0.014, 6)
        }
      } else if (g.artic) {
        if (a > x) continue
        const panel = (key: string, z: number, width: number, height: number, offset: number) =>
          b.box(key, x, s * (g.w + offset), z, width, 0.012, height)
        panel('rubber', 0.514, 2.729, 0.401, 0.007)
        panel('jade', 0.497, 2.709, 0.357, 0.012)
        panel('gunmetal', 0.703, 2.697, 0.007, 0.016)
        for (const offset of [-1.25, -0.68, 0.68, 1.25]) {
          b.rod(
            'nickel',
            [x + offset, s * (g.w + 0.018), 0.603],
            [x + offset, s * (g.w + 0.026), 0.603],
            0.009,
            8,
          )
        }
      } else if (!g.gt && !g.mgt) {
        const d = g.w + 0.008
        const height = 0.474
        b.rim('rubber', a, s * d, 0.781 - height / 2, 1.12, height, 0.013, 0.105, 0.012)
        b.rim(g.hue, a, s * (d + 0.008), 0.781 - height / 2, 1.085, height - 0.03, 0.018, 0.091, 0.012)
        for (const i of both) {
          const p = a + i * 0.361
          b.box('gunmetal', p, (d + 0.009) * s, 0.782, 0.088, 0.018, 0.019)
          b.rod(
            'nickel',
            [p - 0.029, s * (d + 0.018), 0.783],
            [p + 0.029, s * (d + 0.018), 0.783],
            0.009,
            10,
          )
          b.box('seal', p, s * d, 0.384, 0.054, 0.011, 0.036)
          b.rod('nickel', [p, s * d, 0.384], [p, s * (d + 0.009), 0.384], 0.014, 6)
        }
      }
    }
  }
}

export function rooftop(b: Workshop, g: Layout, u: number, v: number, index: number) {
  b.part('Roof · services')
  const H = g.height,
    powered = g.bogies.some((x) => x > u && x < v),
    x = (u + v) / 2
  const base = g.lowRoof ? H - 0.275 : H - 0.23,
    top = g.lowRoof ? H - 0.06 : H - 0.018
  const deck = g.lowRoof ? g.brow + 0.025 : g.tatra ? g.brow + 0.082 : g.brow + 0.16
  const first = index === 0,
    last = index === g.sections - 1
  if (g.gotha) {
    b.box('joint', x, 0, H + 0.05, v - u - 0.36, 1.3, 0.14, 0.06)
    for (let i = -5; i <= 5; i++) b.box('enamel', x, i * 0.102, H + 0.131, v - u - 0.49, 0.094, 0.026)
    for (let i = -4; i <= 4; i++) b.box('iron', x + i * 0.824, 0, H + 0.148, 0.027, 1.16, 0.009)
    for (const s of both) b.box('frame', x, 0.58 * s, H + 0.16, v - u - 0.5, 0.034, 0.07)
    b.part('Diamond collector')
    for (const d of both) {
      b.rod('gunmetal', [d * 0.226, -0.392, H + 0.199], [d * 0.226, 0.392, H + 0.199], 0.042, 16)
      b.box('iron', d * 0.13, 0, H + 0.204, 0.084, 0.795, 0.047, 0.012)
    }
    for (const s of both) {
      b.box('gunmetal', 0, s * 0.392, H + 0.2, 1.64, 0.075, 0.075)
      for (const d of both) {
        const hinge: Vec3 = [d * 1.091, s * 0.435, H + 1.228]
        const p: Vec3 = [d * 0.681, s * 0.392, H + 0.11]
        b.rod('nickel', p, [p[0], p[1], H + 0.244], 0.052, 12)
        for (let j = 0; j < 3; j++)
          b.rod(
            'copper',
            [p[0], p[1], H + 0.15 + j * 0.026],
            [p[0], p[1], H + 0.165 + j * 0.026],
            0.077,
            12,
          )
        b.rod('nickel', hinge, [hinge[0], s * 0.479, hinge[2]], 0.063, 16)
        b.rod('iron', [hinge[0], s * 0.479, hinge[2]], [hinge[0], s * 0.502, hinge[2]], 0.03, 6)
        b.path(
          'gunmetal',
          [[d * 0.226, s * 0.392, H + 0.2], hinge, [d * 0.099, s * 0.583, H + 2.25]],
          0.03,
        )
        b.rod('joint', hinge, [d * 0.092, -s * 0.54, H + 2.229], 0.013)
        if (s < 0) b.rod('grille', hinge, [d * 1.091, -s * 0.435, H + 1.228], 0.025)
        b.path(
          'nickel',
          [
            [d * 0.101, s * 0.623, H + 2.235],
            [d * 0.105, s * 0.924, H + 2.235],
            [d * 0.069, s * 1.024, H + 2.144],
            [0, s * 1.085, H + 2.014],
          ],
          0.017,
        )
        b.rod('iron', [d * 0.226, s * 0.392, H + 0.199], [d * 0.226, s * 0.489, H + 0.199], 0.057, 12)
        const foot: Vec3 = [d * 0.13, s * 0.29, H + 0.224]
        const pin: Vec3 = [d * 0.601, s * 0.411, H + 0.646]
        b.rod('gunmetal', foot, pin, 0.022)
        b.rod('nickel', foot, foot.map((k, j) => mix(k, pin[j], 0.66)) as Vec3, 0.035)
        for (const [px, py, pz] of [foot, pin] as const) {
          b.rod('iron', [px, py - 0.046, pz], [px, py + 0.046, pz], 0.045, 12)
          b.rod('nickel', [px, py + s * 0.046, pz], [px, py + s * 0.058, pz], 0.022, 6)
        }
        b.box('enamel', d * 2.85, s * 0.359, H + 0.231, 0.538, 0.331, 0.174, 0.033)
        for (let j = -3; j <= 3; j++)
          b.box('iron', d * 2.85 + j * 0.057, s * 0.359, H + 0.32, 0.032, 0.265, 0.012)
      }
      b.box('gunmetal', s * 0.101, 0, H + 2.25, 0.075, 1.944, 0.042)
    }
    return
  }
  b.box('frame', x, 0, deck - 0.024, v - u, 2 * g.w - 0.25, 0.052)
  // Cable trays, bus feeds and clamps run along the deck clear of the fans.
  for (const s of both) {
    const y = s * (g.w - 0.28)
    b.box('slate', x, y, deck + 0.035, v - u - 0.14, 0.17, 0.073)
    b.rod('aluminium', [u + 0.03, y, deck + 0.085], [v - 0.03, y, deck + 0.085], 0.022)
    const trunk = s * (g.w - 0.35)
    for (let j = 0; j < 3; j++) {
      const by = trunk - s * j * 0.043
      b.rod(
        j === 1 ? 'iron' : 'joint',
        [u + 0.094, by, deck + 0.099],
        [v - 0.094, by, deck + 0.099],
        0.018,
      )
    }
    const count = Math.floor((v - u) / 0.719)
    for (let j = 0; j < count; j++) {
      const p = u + ((v - u) * (j + 0.5)) / count
      b.box('nickel', p, trunk - 0.014 * s, deck + 0.12, 0.046, 0.263, 0.015)
      b.box('grille', p, trunk - 0.014 * s, deck + 0.063, 0.047, 0.265, 0.042)
    }
    if (g.lowRoof) {
      if (first || last) {
        const p = first ? u + 0.397 : v - 0.397
        if (s < 0) b.box(g.cap, p, 0, g.brow + 0.175, 0.84, 2 * g.w - 0.024, 0.356, 0.051)
        for (let i = 0; i < 6; i++)
          b.box('joint', p + (i - 2.5) * 0.109, s * (g.w - 0.008), g.brow + 0.16, 0.047, 0.012, 0.16)
      }
    }
  }
  const room = v - u - 0.56
  const folded = g.gt && !g.oneWay && last
  const px = folded ? -g.panto : g.panto,
    panto = px > u && px < v
  const hvac = (powered && !panto) || room > 5.4
  const length = Math.min(g.gamma ? 2.77 : panto ? 1.52 : 2.84, room - 0.1)
  const mid = panto ? (g.gamma ? x - 2.2 : px < x ? v - length / 2 - 0.2 : u + length / 2 + 0.2) : x
  if (hvac) {
    const h = g.high || g.lowRoof ? 0.18 : 0.09
    const q = g.high || g.lowRoof ? deck + 0.14 : top - 0.033
    b.box('joint', mid, 0, (deck + q) / 2, length - 0.109, 1.234, q - deck)
    b.box('slate', mid, 0, q - 0.073, length + 0.07, 1.42, h, 0.027)
    b.box('trim', mid, 0, q, length, 1.36, h, 0.026)
    for (const s of both) {
      const m = mid + length * s * 0.236,
        z = q + h / 2
      b.box('grille', m, 0, z, length * 0.414, 1.24, 0.011)
      for (let j = 0; j < 16; j++)
        b.box('aluminium', m - 0.19 * length + j * length * 0.025, 0, z + 0.009, 0.016, 1.21, 0.012)
      if (length > 2) {
        for (const sign of both) {
          const y = sign * 0.315
          b.rod('gunmetal', [m, y, z + 0.016], [m, y, z + 0.039], 0.261, 36)
          for (let j = 0; j < 8; j++) {
            const a = (j * Math.PI) / 4
            b.box(
              'grille',
              m + 0.134 * Math.cos(a),
              y + 0.134 * Math.sin(a),
              z + 0.043,
              0.18,
              0.069,
              0.008,
              0,
              [0, 0, a + 0.39],
            )
          }
          for (const radius of [0.119, 0.188, 0.256])
            b.grid('aluminium', 32, 1, (u, v) => [
              m + (radius - v * 0.009) * Math.cos(2 * Math.PI * u),
              y + (radius - v * 0.009) * Math.sin(2 * Math.PI * u),
              z + 0.064,
            ])
          b.rod('frame', [m, y, z + 0.039], [m, y, z + 0.063], 0.057, 12)
          for (let t = 0; t < 6; t++)
            b.box('frame', m, y, z + 0.049, 0.51, 0.014, 0.013, 0, [0, 0, (t * Math.PI) / 6])
        }
      }
    }
  } else if (!panto) {
    b.box('aluminium', x, 0, base + 0.023, room - 0.09, 1.45, 0.086, 0.023)
    for (let i = -1; i <= 1; i++) b.box('grille', x + i * room * 0.3, 0, base + 0.072, 0.013, 1.4, 0.01)
  }
  // Service panels with return flanges and cable glands in the longer
  // spaces between the ventilators and the pantograph mounting frame.
  const cabinet = (a: number, c: number, height: number) => {
    const at = (a + c) * 0.5,
      len = c - a,
      z = deck + height
    b.box('gunmetal', at, 0, deck + height * 0.48, len, 1.21, height, 0.023)
    b.box('aluminium', at, 0, z, len + 0.025, 1.266, 0.034, 0.013)
    for (const sign of both) {
      const y = sign * 0.317
      b.box('frame', at, y, z + 0.016, len - 0.068, 0.581, 0.013)
      b.box('trim', at, y, z + 0.025, len - 0.085, 0.564, 0.011)
      for (const d of both) {
        const p = at + d * (len * 0.5 - 0.147)
        b.box('gunmetal', p, sign * 0.59, z + 0.032, 0.107, 0.041, 0.018)
        b.rod('nickel', [p - 0.038, sign * 0.591, z + 0.043], [p + 0.038, sign * 0.591, z + 0.043], 0.01)
      }
      for (let j = 0; j < 2; j++) {
        const p = at + (j - 0.5) * 0.099
        b.path(
          'joint',
          [
            [p, sign * 0.535, z - 0.048],
            [p, sign * 0.694, z - 0.048],
            [p + 0.096, sign * 0.788, deck + 0.098],
          ],
          0.019,
        )
      }
    }
  }
  if (g.gamma) {
    cabinet(-0.54, 1.805, 0.239)
    cabinet(u + 0.58, -3.84, 0.184)
    cabinet(4.79, v - 0.104, 0.165)
  } else if (g.gt && panto) {
    const a = folded ? mid + length * 0.5 + 0.121 : px + 1.393
    const c = folded ? px - 1.393 : mid - length * 0.5 - 0.121
    if (c - a > 0.66) cabinet(a, c, 0.105)
  } else if (panto && g.artic) {
    cabinet(px + 1.418, mid - length * 0.5 - 0.118, 0.206)
  }
  if (first || last) {
    const a = first ? u + 0.25 : v - 0.25
    b.rod('porcelain', [a, 0, H - 0.23], [a, 0, H + 0.078], 0.091, 12, 0.052)
    b.box('trim', a, 0.31, H - 0.016, 0.3, 0.085, 0.081, 0.013)
  }
  if (panto) pantograph(b, g, px, folded, deck)
}

function pantograph(b: Workshop, g: Layout, x: number, down: boolean, deck: number) {
  b.part(down ? 'Collector · folded' : 'Collector · raised')
  const z = g.height + 0.092,
    m = down ? -1 : 1,
    up = down ? 0.135 : 1.04
  const clevis = x + m * (down ? 1.4 : 1.026),
    base = x - m * 0.11,
    end = x - m * 0.37
  const bed = z - 0.119
  // The cover overlaps the plinth by 4 mm. Coplanar top faces shimmer
  // when the camera orbits above the roof.
  const plinth = bed - 0.024
  b.box('joint', x, 0, (plinth + deck) / 2, 2.38, 1.19, plinth - deck)
  b.box('grille', x, 0, bed - 0.014, 2.52, 1.25, 0.028, 0.009)
  for (let j = -2; j <= 2; j++) b.box('gunmetal', x + j * 0.451, 0, bed + 0.008, 0.048, 1.219, 0.026)
  const cx = x - m * 1.058
  b.box('iron', cx, 0, bed + 0.077, 0.227, 0.792, 0.14, 0.026)
  b.box('frame', cx, 0, bed + 0.147, 0.211, 0.76, 0.019)
  b.grid(b.label('caution', 'warning'), 1, 1, (u, v) => [
    cx + (u - 0.5) * 0.168,
    (v - 0.5) * 0.169,
    bed + 0.159,
  ])
  for (const s of both) {
    for (const i of both) {
      const p = x + i * 0.765,
        y = s * 0.414
      b.box('nickel', p, y, bed + 0.021, 0.223, 0.216, 0.043, 0.009)
      for (const d of both)
        b.rod('iron', [p + d * 0.092, y, bed + 0.039], [p + d * 0.092, y, bed + 0.055], 0.012, 6)
      b.rod('copper', [p, y, z - 0.32], [p, y, z], 0.062)
      for (let j = 0; j < 4; j++)
        b.rod('joint', [p, y, z - 0.17 + 0.04 * j], [p, y, z - 0.151 + 0.04 * j], 0.09)
    }
    b.box('gunmetal', x, s * 0.415, z, 1.914, 0.091, 0.068)
    const y = s * 0.239
    b.path(
      'copper',
      [
        [cx, y, bed + 0.14],
        [cx + m * 0.104, y, z + 0.092],
        [x - m * 0.762, y, z + 0.109],
        [x - m * 0.57, y, z + 0.044],
        [base, y, z + 0.051],
      ],
      0.017,
    )
    b.path(
      'rubber',
      [
        [cx, s * 0.339, bed + 0.093],
        [cx - m * 0.243, s * 0.521, bed + 0.057],
        [cx - m * 0.33, s * 0.736, deck + 0.126],
        [cx + m * 0.22, s * 0.796, deck + 0.109],
      ],
      0.025,
    )
    b.rod('nickel', [x - m * 0.641, y, z + 0.05], [x + m * 0.48, y, z + 0.055], 0.024)
    b.box('gunmetal', x + m * 0.458, y, z + 0.018, 0.082, 0.082, 0.124, 0.014)
    b.rod('nickel', [x + m * 0.458, y, z + 0.039], [x + m * 0.458, s * 0.441, z], 0.023, 12)
    b.rod('iron', [x - m * 0.597, y, z + 0.05], [x - m * 0.041, y, z + 0.05], 0.049, 12)
    for (let i = 0; i < 13; i++) {
      const p = x - m * (0.551 - 0.036 * i)
      b.rod('grille', [p, y, z + 0.05], [p + m * 0.017, y, z + 0.05], 0.054, 12)
    }
    b.rod('slate', [base + 0.31 * m, s * 0.387, z + 0.03], [clevis, s * 0.047, z + up], 0.022)
    b.rod('gunmetal', [clevis, s * 0.097, z + up], [end, s * 0.631, z + 2 * up], 0.031, 9)
    b.rod('joint', [clevis, s * 0.145, z + up + 0.058], [end, s * 0.71, z + 2 * up - 0.054], 0.012, 6)
    const brace: Vec3 = [mix(clevis, end, 0.4), s * mix(0.097, 0.631, 0.4), z + 1.4 * up]
    b.rod('gunmetal', brace, [end, s * -0.61, z + 2 * up], 0.013)
    b.rod('iron', brace, [brace[0], brace[1] + s * 0.042, brace[2]], 0.036, 12)
    b.box('rubber', end + s * 0.147, 0, z + 2 * up + 0.093, 0.053, 1.61, 0.045)
    b.box('nickel', end + s * 0.147, 0, z + 2 * up + 0.065, 0.049, 1.64, 0.017)
    for (const i of both) {
      b.rod(
        'gunmetal',
        [end, i * 0.556, z + 2 * up],
        [end + s * 0.147, i * 0.556, z + 2 * up + 0.064],
        0.019,
      )
      b.path(
        'gunmetal',
        [
          [end + s * 0.147, i * 0.58, z + 2 * up + 0.064],
          [end + s * 0.147, i * 0.823, z + 2 * up + 0.064],
          [end + s * 0.103, i * 0.954, z + 2 * up + 0.004],
          [end, i * 1.082, z + 2 * up - 0.13],
        ],
        0.018,
      )
    }
  }
  for (const [a, h, w] of [
    [base, 0.035, 0.48],
    [x + m * 0.805, 0, 0.48],
    [clevis, up, 0.174],
    [end, 2 * up, 0.737],
  ] as const) {
    b.rod('gunmetal', [a, -w, z + h], [a, w, z + h], 0.045, 12)
    for (const s of both) {
      b.rod('joint', [a, (w - 0.034) * s, z + h], [a, (w + 0.024) * s, z + h], 0.069, 16)
      b.rod('aluminium', [a, (w + 0.024) * s, z + h], [a, (w + 0.034) * s, z + h], 0.043, 16)
      b.rod('iron', [a, (w + 0.034) * s, z + h], [a, (w + 0.049) * s, z + h], 0.021, 6)
    }
  }
  b.rod('gunmetal', [base, 0, z + 0.028], [clevis, 0, z + up], 0.064, 12, 0.05)
  b.rod('slate', [base, 0, z + 0.114], [clevis, 0, z + up + 0.081], 0.021)
}

export function bellows(b: Workshop, g: Layout, x: number, i: number) {
  b.section('Joint ' + (i + 1), x)
  b.part('Convolutions')
  const count = g.gt ? 9 : 10
  const h = g.lowRoof ? g.brow + 0.103 : g.height - 0.008
  const l = x - g.gap / 2
  b.box('floor', x, 0, g.floor - 0.06, g.gap, g.w * 2 - 0.18, 0.12)
  b.box('panel', x, 0, g.floor, 0.022, g.w * 2 - 0.6, 0.006)
  // Continuous corrugation with narrow bright ridges and recessed folds.
  for (const s of both) {
    for (let j = 0; j < count; j++) {
      const X = (t: number) => l + (g.gap * (j + t)) / count
      for (const [a, c, y0, y1, color] of [
        [0, 0.37, 0.09, 0.028, 'joint'],
        [0.37, 0.59, 0.028, 0.028, 'frame'],
        [0.59, 1, 0.028, 0.09, 'joint'],
      ] as const) {
        b.grid(
          color,
          1,
          1,
          (u, v) => [X(mix(a, c, u)), s * (g.w - mix(y0, y1, u)), mix(g.base, h - 0.13, v)],
          s > 0,
        )
        b.grid(
          color,
          1,
          5,
          (u, v) => {
            const k = (Math.PI * v) / 2,
              r = 0.13 - mix(y0, y1, u)
            return [X(mix(a, c, u)), s * (g.w - 0.13 + r * Math.cos(k)), h - 0.13 + r * Math.sin(k)]
          },
          s > 0,
        )
      }
      b.box(
        'joint',
        X(0.5),
        s * (g.w - 0.19),
        (g.floor + h) / 2,
        (g.gap / count) * 0.86,
        0.155,
        h - g.floor - 0.12,
      )
    }
    const jamb = l + ((s + 1) * g.gap) / 2
    for (const t of both) {
      b.box('rubber', jamb, t * (g.w - 0.113), (g.base + h - 0.12) / 2, 0.048, 0.215, h - 0.12 - g.base)
      b.box('darkTrim', jamb, t * (g.w - 0.34), (g.floor + 2.55) / 2, 0.059, 0.41, 2.55 - g.floor)
      b.rod('aluminium', [jamb, t * (g.w - 0.552), g.floor], [jamb, t * (g.w - 0.552), 2.52], 0.018)
    }
    b.box('darkTrim', jamb, 0, (h + 2.502) / 2, 0.068, 2 * g.w - 0.28, h - 2.502)
    if (g.id === 'ktnf' && x * s < 0) {
      for (let j = 0; j < 2; j++) {
        b.box(
          'floor',
          jamb + s * (0.135 + 0.27 * j),
          0,
          0.537 - 0.092 * j,
          0.27,
          1.29,
          0.364 - 0.184 * j,
        )
        b.box('rail', jamb + s * (0.263 + 0.27 * j), 0, 0.72 - 0.184 * j, 0.02, 1.29, 0.014)
      }
    }
  }
  for (let j = 0; j < count; j++) {
    const a = l + ((j + 0.5) * g.gap) / count
    const w = g.w - 0.57
    for (const t of both) {
      const arc = Array.from({ length: 6 }, (_, k): Vec3 => {
        const angle = (k * Math.PI) / 10
        return [a, t * (w - 0.164 + 0.164 * Math.cos(angle)), 2.32 + 0.164 * Math.sin(angle)]
      })
      b.path('panel', [[a, t * w, g.floor + 0.025], ...arc, [a, 0, 2.484]], 0.021, 5)
    }
  }
  b.box('joint', x, 0, h - 0.11, g.gap, 2 * g.w - 0.26, 0.061)
  b.box('joint', x, 0, 2.565, g.gap, 2 * g.w - 0.29, 0.069)
  for (let i = 0; i < count; i++)
    b.box('slate', l + (g.gap * (i + 0.48)) / count, 0, h - 0.065, 0.031, 2 * g.w - 0.26, 0.074)
  b.box('rubber', x, 0, g.base + 0.06, g.gap, 1.86, 0.13)
}
