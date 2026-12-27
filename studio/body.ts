import { both, mix, type Vec3, type Workshop } from './mesh.ts'
import type { Door, Layout } from './layout.ts'
import { rooftop, runningGear } from './equipment.ts'

export function body(b: Workshop, g: Layout, i: number) {
  if (g.id === 'ktnf' && i === 1)
    g = { ...g, high: false, base: 0.24, floor: 0.35, ledge: 0.3, sill: 1.24 }
  const u = g.starts[i] + (i === 0 ? g.depth : 0),
    v = g.ends[i] - (i === g.sections - 1 ? g.depth : 0)
  const mid = (u + v) / 2,
    L = v - u,
    w = g.w
  const fascia = g.lowRoof ? g.brow + 0.082 : g.height
  b.section('Section ' + (i + 1).toString().padStart(2, '0'), i === 0 ? mid : g.joints[i - 1])
  b.part('Chassis')
  b.box('rubber', mid, 0, g.base + 0.044, L, 2 * w - 0.141, 0.088)
  b.box('floor', mid, 0, g.floor - 0.056, L, 2 * w - 0.08, 0.112)
  b.box('slate', mid, 0, g.brow - 0.185, L, 2 * w - 0.125, 0.411)
  b.box('lining', mid, 0, g.top + 0.071, L, 2 * w - 0.084, 0.099)
  if (g.gotha) b.box(g.cap, mid, 0, fascia - 0.054, L, 2 * w - 0.22, 0.099)
  for (const s of both) {
    b.part(s < 0 ? 'Left flank' : 'Right flank')
    b.box(g.hue, mid, s * (w - 0.045), (g.top + g.brow) / 2, L, 0.09, g.brow - g.top)
    if (g.gt) b.box('porcelain', mid, s * (w - 0.045), g.brow - 0.109, L, 0.091, 0.22)
    b.box('rubber', mid, s * (w - 0.038), g.brow, L, 0.082, 0.018)
    b.box(g.cap, mid, s * (w - 0.072), g.brow + 0.027, L, 0.132, 0.044)
    // Radiused edge of the roof fairing. Low GT6s expose their roof cabinets.
    b.grid(
      g.cap,
      1,
      7,
      (a, t) => [mix(u, v, a), s * (w - 0.005 - 0.098 * t * t), mix(g.brow + 0.02, fascia, t)],
      s > 0,
    )
    b.box(g.cap, mid, s * (w - 0.139), fascia - 0.028, L, 0.084, 0.057, 0.015)
    b.box(g.cap, mid, s * (w - 0.156), (g.brow + fascia) / 2, L, 0.045, fascia - g.brow - 0.026)
    const panels = Math.ceil(L / 3.8)
    for (let j = 0; j <= panels; j++) {
      const x = mix(u + 0.005, v - 0.005, j / panels)
      b.grid(
        'frame',
        1,
        7,
        (a, t) => [
          x + 0.005 * (a - 0.5),
          s * (w - 0.003 - 0.098 * t * t),
          mix(g.brow + 0.02, fascia, t),
        ],
        s > 0,
      )
    }
    if (g.artic || g.gotha || g.gamma) {
      b.box(g.gotha ? 'nickel' : 'gunmetal', mid, s * (w - 0.001), g.brow + 0.038, L, 0.019, 0.016)
      if (g.artic) b.box('aluminium', mid, s * (w - 0.022), g.brow + 0.235, L, 0.012, 0.024)
    }
    if (g.gt || g.high) b.box('chrome', mid, (w + 0.002) * s, g.brow - 0.021, L, 0.013, 0.014)
    const doors = g.doorSet(s).filter((d) => d.x >= u && d.x <= v)
    let a = u
    for (let n = 0; n <= doors.length; n++) {
      const d = doors[n],
        end = d ? d.x - d.width / 2 : v
      b.part(s < 0 ? 'Left flank' : 'Right flank')
      if (end - a > 0.01) wall(b, g, s, a, end, i)
      if (d) {
        b.part((s < 0 ? 'L' : 'R') + ' · Door ' + (n + 1))
        door(b, g, d, s, i)
        a = d.x + d.width / 2
      }
    }
    for (const p of both) {
      if (p === 1 ? i !== 0 : i !== g.sections - 1) continue
      const x = p === 1 ? u : v
      b.part('Fleet lettering')
      if (g.flex || g.gt || g.urban) {
        // The narrow jamb beside the cab carries operator markings.
        const px = x + p * (g.urban ? 0.13 : g.gt ? 0.101 : 0.075)
        const y = s * (w + 0.006)
        b.print(b.label('BVG'), px, y, 0.91, 0.163, 0.063)
        b.print(b.label('Berlin', 'crest'), px, y, 1.051, 0.14, 0.146)
        b.print(b.label('VBB', 'fleet'), px, y, 0.736, 0.122, 0.043)
        b.rod('indicator', [px, s * w, 0.812], [px, s * (w + 0.013), 0.812], 0.033, 12)
        b.box('joint', x + p * 0.007, s * (w + 0.002), 0.716, 0.006, 0.008, 0.921)
        b.box('joint', x + p * 0.007, s * (w + 0.002), 2.73, 0.006, 0.008, 0.36)
      }
      if (g.urban || g.gamma || g.artic) {
        const px = x + p * (g.gamma ? 0.21 : 0.334)
        b.box('seal', px, s * (w + 0.012), g.top + 0.098, 0.122, 0.036, 0.049, 0.014)
        b.box('warm', px, s * (w + 0.033), g.top + 0.098, 0.091, 0.012, 0.024, 0.004)
      }
    }
  }
  for (const x of g.bogies) if (x >= u && x <= v) runningGear(b, g, x)
  inside(b, g, u, v)
  rooftop(b, g, u, v, i)
}

function wall(b: Workshop, g: Layout, s: number, a: number, v: number, index: number) {
  const len = v - a,
    mid = (v + a) / 2,
    w = g.w
  const box = (key: string, x: number, z: number, l: number, h: number, t = 0.082, offset = 0) => {
    b.box(key, x, s * (w - t / 2 + offset), z, l, t, h)
  }
  const lower = g.artic ? 'jade' : g.hue
  box(lower, mid, (g.base + g.sill) / 2, len, g.sill - g.base)
  box('lining', mid, (g.floor + g.sill) / 2, len, g.sill - g.floor, 0.025, -0.082)
  box('darkTrim', mid, g.sill, len, 0.022, 0.112, -0.014)
  box(g.skirt, mid, g.base + 0.026, len, 0.069, 0.089, 0.001)
  if (g.mgt || g.id === 'ktnf') box('jade', mid, g.base + 0.129, len, 0.257, 0.012, 0.002)
  if (g.gotha || g.gamma) box(g.gamma ? 'jade' : 'sea', mid, g.sill - 0.053, len, 0.074, 0.022, 0.005)
  if (g.artic) box('sun', mid, g.sill - 0.029, len, 0.042, 0.022, 0.005)
  if (g.high) {
    // Break the valance around each truck; leave the axleboxes exposed.
    let start = a
    for (const c of [...g.bogies.filter((x) => x > a && x < v), null]) {
      const gap = g.gotha ? 0.45 : g.pitch / 2 + 0.438
      const end = c === null ? v : c - gap
      if (end > start + 0.19) {
        const x = (end + start) / 2,
          l = end - start - 0.054
        b.box(g.gotha ? 'enamel' : 'slate', x, s * (w - 0.148), g.base - 0.154, l, 0.123, 0.285, 0.017)
        box('iron', x, g.base - 0.055, l - 0.035, 0.013, 0.018, -0.077)
        for (const d of both)
          box('nickel', x + d * (l / 2 - 0.043), g.base - 0.23, 0.019, 0.022, 0.021, -0.078)
      }
      start = c! + gap
    }
    if (len > 2 && g.tatra) {
      for (let col = -1; col <= 1; col++)
        for (let j = 0; j < 10; j++) {
          const x = a + 0.652 + col * 0.168,
            z = 0.876 + 0.032 * j
          box('iron', x, z, 0.149, 0.015, 0.013, 0.004)
          box(g.hue, x, z + 0.01, 0.149, 0.009, 0.015, 0.008)
        }
      box('joint', a + 1.246, 1.016, 0.098, 0.115, 0.008, 0.004)
      box(g.hue, a + 1.246, 1.016, 0.086, 0.099, 0.009, 0.008)
      box('gunmetal', a + 1.246, 1.029, 0.023, 0.014, 0.012, 0.012)
    }
  }
  if (len > 1.3) {
    const bottom = g.base + 0.083
    box('joint', mid, bottom, len - 0.021, 0.006, 0.008, 0.003)
    for (const p of both) {
      const x = mid + p * (len / 2 - 0.092)
      if (g.gamma && g.bogies.some((c) => Math.abs(c - x) < 1.57)) continue
      box('seal', x, bottom + 0.066, 0.102, 0.049, 0.015, 0.006)
      box(g.gotha ? 'red' : 'indicator', x, bottom + 0.066, 0.079, 0.031, 0.013, 0.012)
    }
    if (!g.high) {
      const count = Math.ceil(len / 2.5)
      for (let j = 1; j < count; j++) {
        const x = a + (len * j) / count
        if (!g.bogies.some((c) => Math.abs(x - c) < 1.53))
          box('grille', x, (g.sill + bottom) / 2, 0.005, g.sill - bottom - 0.02, 0.006, 0.003)
      }
      if (g.artic && (index === 0 || index === g.sections - 1)) {
        b.print(
          b.label(g.number, 'gold'),
          index === 0 ? a + 0.211 : v - 0.211,
          s * (w + 0.012),
          0.932,
          0.158,
          0.119,
        )
      }
      if (g.mgt) b.print(b.label('SRS', 'white'), mid, s * (w + 0.012), 0.403, 0.42, 0.121)
    }
  }
  if (len < 0.52) {
    box(g.hue, mid, (g.top + g.sill) / 2, len, g.top - g.sill)
    return
  }
  const n = Math.max(1, Math.round(len / (g.gt ? 1.69 : g.tatra ? 1.14 : g.gotha ? 1.39 : 1.79)))
  const inset = Math.min(0.181, len * 0.082),
    step = (len - inset * 2) / n
  const post = g.high || g.mgt ? 0.069 : 0.035
  const display = !g.gotha && (index === 0 || index === g.sections - 1) && len > 2.42
  for (const x of [a + inset / 2, v - inset / 2]) {
    const jamb = x === a + inset / 2 ? 1 : -1
    box(g.hue, x + (jamb * post) / 4, (g.top + g.sill) / 2, inset + post / 2, g.top - g.sill)
    box(
      'panel',
      x + (jamb * post) / 4,
      (g.top + g.sill) / 2,
      inset + post / 2,
      g.top - g.sill,
      0.027,
      -0.082,
    )
  }
  const left = a + inset,
    right = v - inset,
    winH = g.top - g.sill,
    centre = (g.top + g.sill) / 2
  for (let i = 0; i < n; i++) {
    const x = left + step * (i + 0.5),
      show = display && i === (index === 0 ? n - 1 : 0)
    if (i) {
      box(g.hue, x - step / 2, centre, post, winH)
      box('panel', x - step / 2, centre, post + 0.069, winH, 0.038, -0.082)
    }
    const border = g.high ? 0.028 : 0.048
    const key = g.high ? 'rubber' : 'carbon'
    const outer = step - post + 0.023
    const r = g.high ? 0.088 : 0.059
    // Fill the material outside the gasket at the four radiused corners.
    for (const dx of both)
      for (const dz of both)
        b.cap(
          g.hue,
          6,
          [x + (dx * outer) / 2, s * (w - 0.001), centre + dz * (winH / 2 + 0.006)],
          (u) => {
            const angle = Math.PI * u * 0.5
            return [
              x + dx * (outer / 2 - r + r * Math.cos(angle)),
              s * (w - 0.001),
              centre + dz * (winH / 2 + 0.006 - r + r * Math.sin(angle)),
            ]
          },
          s * dx * dz < 0,
        )
    b.rim(key, x, s * (w + 0.014), centre, step - post + 0.023, winH + 0.012, border, r, 0.057)
    b.rim(
      g.gotha ? 'aluminium' : g.high ? 'seal' : 'gunmetal',
      x,
      s * (w + 0.017),
      centre,
      outer - 0.023,
      winH - 0.011,
      0.006,
      r - 0.011,
      0.009,
    )
    b.pane('window', x, s * (w - 0.006), centre, step - post - 0.014, winH - 0.024)
    const vent = g.top - 0.308
    box(g.gotha ? 'aluminium' : 'carbon', x, vent, step - post, 0.041, 0.046, 0.006)
    box(g.gotha ? 'nickel' : 'gunmetal', x, vent + 0.014, step - post - 0.018, 0.008, 0.011, 0.011)
    if (g.gotha || g.tatra)
      box(
        g.gotha ? 'aluminium' : 'joint',
        x,
        (vent + g.top) / 2,
        0.025,
        g.top - vent - 0.034,
        0.03,
        0.006,
      )
    if (!show || g.gt)
      box('gunmetal', x, vent + 0.038, Math.min(0.168, step * 0.41), 0.033, 0.036, 0.009)
    if (show && !g.gt) {
      const sw = step - post - 0.08
      box('screen', x, g.top - 0.172, sw, 0.258, 0.019, 0.009)
      b.print(b.label(g.sign, 'display'), x, s * (w + 0.012), g.top - 0.166, sw - 0.038, 0.2)
    }
    if (g.gamma && i === (mid < 0 ? 0 : n - 1)) {
      b.print(b.label('MODERTRANS', 'maker'), x, s * (w + 0.004), g.sill + 0.202, 0.464, 0.263)
    }
    if (!g.high && step > 1) {
      box('grille', x, g.sill - 0.128, 0.084, 0.041, 0.012, 0.008)
      box('nickel', x, g.sill - 0.128, 0.059, 0.022, 0.012, 0.012)
      box('rubber', x, g.sill - 0.128, 0.032, 0.009, 0.012, 0.015)
      if (i > 0) b.box('joint', x - step / 2, s * (w + 0.01), g.sill + 0.94, 0.069, 0.029, 0.132, 0.011)
    }
  }
  if (display && g.gt) {
    const px = mid + (index === 0 ? 0.35 : -0.35)
    b.box('carbon', px, s * (w + 0.006), g.top + 0.155, 1.56, 0.039, 0.266, 0.019)
    b.print(b.label(g.sign, 'display'), px, s * (w + 0.028), g.top + 0.155, 1.472, 0.2)
  }
  if (g.gt && len > 1.2) {
    box('gunmetal', mid, g.base + 0.429, 0.012, 0.68, 0.01, 0.002)
    for (const s2 of both) box('slate', mid + s2 * 0.113, g.sill - 0.158, 0.046, 0.064, 0.016, 0.004)
    for (const off of both) {
      const x = mid + off * len * 0.324
      for (const [m, r, d] of [
        ['rubber', 0.042, 0.009],
        ['aluminium', 0.031, 0.016],
        ['iron', 0.016, 0.019],
      ] as const)
        b.rod(m, [x, s * w, 0.937], [x, s * (w + d), 0.937], r, 16)
    }
  } else if (!g.high && len > 1.8) {
    for (const x of [left + 0.035, right - 0.035]) {
      box('joint', x, 0.619, 0.027, 0.049, 0.015, 0.006)
      box('chrome', x, 0.62, 0.019, 0.025, 0.018, 0.009)
    }
  }
}

function door(b: Workshop, g: Layout, { x, width: l, single }: Door, s: number, index: number) {
  const w = g.w,
    top = g.top + 0.006,
    bottom = g.ledge,
    h = top - bottom,
    z = (top + bottom) / 2
  const leaf = single ? l : l / 2,
    body = g.high || g.mgt || (g.original && g.lowRoof) ? g.hue : g.artic ? 'sun' : 'carbon'
  b.box('rubber', x, (w - 0.069) * s, g.base + 0.043, l, 0.139, 0.102)
  b.box('aluminium', x, s * (w - 0.048), bottom - 0.008, l, 0.172, 0.037)
  b.box('iron', x, s * (w + 0.037), bottom - 0.022, l - 0.046, 0.018, 0.012)
  for (let j = 0; j < 3; j++)
    b.box('nickel', x, s * (w + 0.032 - j * 0.031), bottom + 0.012, l - 0.064, 0.008, 0.006)
  if (!single) b.box('seal', x, s * (w - 0.004), z, 0.039, 0.037, h - 0.02)
  b.rim('rubber', x, s * (w + 0.021), z, l + 0.018, h + 0.018, 0.031, 0.045, 0.089)
  for (const d of single ? [0] : both) {
    const cx = x + (d * leaf) / 2
    b.rim(body, cx, s * (w + 0.018), z, leaf - 0.011, h - 0.014, 0.055, 0.064, 0.034)
    const h1 = g.tatra ? 1.203 : g.mgt ? 0.622 : g.sill - 0.053
    const solid = g.high || g.mgt
    const glassBase = solid ? h1 - 0.039 : bottom + 0.032
    b.pane('window', cx, (w - 0.004) * s, (glassBase + top) / 2, leaf - 0.071, top - glassBase - 0.056)
    if (!solid) b.box(body, cx, s * (w - 0.004), 1.051, leaf - 0.055, 0.039, g.urban ? 0.094 : 0.063)
    if (solid) {
      b.box(
        body,
        cx,
        s * (w - 0.002),
        (bottom + h1 - 0.028) / 2,
        leaf - 0.04,
        0.041,
        h1 - bottom - 0.028,
      )
      b.box(body, cx, s * (w - 0.004), top - 0.051, leaf - 0.043, 0.039, 0.096)
      b.rim(
        'rubber',
        cx,
        s * (w + 0.026),
        (h1 + top - 0.054) / 2,
        leaf - 0.102,
        top - h1 + 0.034,
        0.034,
        0.064,
        0.043,
      )
      b.box('seal', cx, s * (w + 0.021), bottom + 0.042, leaf - 0.043, 0.014, 0.028)
      if (g.tatra) {
        const px = cx + d * 0.147
        b.box('rubber', px, s * (w + 0.014), 1.031, 0.057, 0.024, 0.174, 0.011)
        b.rod('nickel', [px, s * (w + 0.025), 1.062], [px, s * (w + 0.036), 1.062], 0.017, 12)
        b.box('rail', cx, s * (w + 0.007), 1.706, 0.101, 0.016, 0.124, 0.006)
        b.print(b.label('open', 'exit'), cx, s * (w + 0.017), 1.705, 0.081, 0.088)
      }
    } else {
      b.box('carbon', cx, s * (w + 0.015), bottom + 0.091, leaf - 0.073, 0.035, 0.099)
      for (const i of both)
        b.box('frame', cx + 0.199 * i, s * (w + 0.032), bottom + 0.117, 0.019, 0.019, 0.022)
    }
    const k = x + (d || 1) * 0.119
    if (g.high) {
      const m = g.gotha ? 'nickel' : 'carbon',
        p = x + d * 0.073
      b.box('gunmetal', p, s * (w + 0.023), 1.066, 0.046, 0.017, 0.127, 0.006)
      b.path(
        m,
        [
          [p, s * (w + 0.026), 1.114],
          [p, s * (w + 0.064), 1.107],
          [p, s * (w + 0.064), 1.02],
          [p, s * (w + 0.026), 1.012],
        ],
        0.011,
      )
      for (const h of [bottom + 0.18, top - 0.24])
        b.box(m, cx + d * (leaf * 0.5 - 0.036), s * (w + 0.029), h, 0.027, 0.028, 0.113, 0.008)
    } else if (g.mgt) {
      const jamb = x + (d || Math.sign(x)) * (l / 2 - 0.046)
      b.box('seal', jamb, s * (w + 0.026), 1.186, 0.071, 0.04, 0.206, 0.014)
      for (const dir of both) {
        const z = 1.186 + dir * 0.049
        b.rod('nickel', [jamb, s * (w + 0.044), z], [jamb, s * (w + 0.056), z], 0.034, 16)
        b.rod(
          dir > 0 ? 'red' : 'sea',
          [jamb, s * (w + 0.056), z],
          [jamb, s * (w + 0.066), z],
          0.028,
          16,
          0.023,
        )
      }
    } else {
      const cz = solid ? 1.042 : 1.168
      let prev = -0.005
      for (const [m, r, h] of [
        ['rubber', 0.066, 0.033],
        ['nickel', 0.057, 0.039],
        ['button', 0.05, 0.043],
        ['carbon', 0.039, 0.047],
      ] as const) {
        b.rod(m, [k, s * (w + prev), cz], [k, s * (w + h), cz], r, 24)
        prev = h
      }
      b.print(b.label('open', 'request'), k, s * (w + 0.049), cz, 0.069, 0.069)
    }
    if (d === -1 && !g.high && index === 1)
      b.print(b.label('seat', 'decal'), cx, s * (w + 0.022), 1.411, 0.392, 0.413)
    if (d === 1 && !g.high && index === 1)
      b.print(b.label('pram', 'decal'), cx, s * (w + 0.022), 1.411, 0.41, 0.359)
    if (!g.high && !g.mgt && (d === 1 || single)) {
      for (let j = 0; j < 4; j++)
        b.box('rail', k, s * (w + 0.012), 1.605 + j * 0.071, 0.036, 0.016, 0.05)
    }
    if (g.urban) b.box('button', cx, s * (w + 0.028), top - 0.073, leaf - 0.088, 0.018, 0.028)
    if (!g.high) {
      b.path(
        'rail',
        [
          [cx, s * (w - 0.02), 0.657],
          [cx, s * (w - 0.098), 0.683],
          [cx, s * (w - 0.098), 1.732],
          [cx, s * (w - 0.02), 1.758],
        ],
        0.015,
      )
      for (const level of [0.657, 1.758]) b.box('frame', cx, s * (w - 0.033), level, 0.04, 0.055, 0.046)
      if (!g.mgt && !(index === 1 && d !== 0)) {
        b.box('rail', cx, s * (w + 0.009), 1.735, 0.092, 0.008, 0.097, 0.003)
        b.print(b.label('open', 'exit'), cx, s * (w + 0.015), 1.735, 0.076, 0.08)
      }
    }
  }
  b.box('rubber', x, s * (w + 0.018), top - 0.012, l + 0.052, 0.067, 0.057)
  b.box('lining', x, s * (w - 0.186), top - 0.035, l + 0.09, 0.284, 0.136, 0.04)
  b.box('rail', x, s * (w - 0.144), g.floor + 0.002, l, 0.048, 0.009)
  for (const t of both) {
    const p = x + t * (l / 2 + 0.033)
    b.box('darkTrim', p, s * (w - 0.112), (top + g.floor) / 2, 0.081, 0.099, top - g.floor)
    b.rod('rail', [p, s * (w - 0.21), g.floor], [p, s * (w - 0.21), 2.556], 0.019)
    b.box('slate', p, s * (w - 0.218), 1.046, 0.075, 0.079, 0.161, 0.015)
    b.box('red', p, s * (w - 0.26), 1.075, 0.033, 0.011, 0.036)
    b.box('red', p, s * (w - 0.173), 2.182, 0.092, 0.03, 0.184, 0.01)
    b.box('chrome', p, s * (w - 0.192), 2.17, 0.066, 0.015, 0.018)
  }
}

function inside(b: Workshop, g: Layout, u: number, v: number) {
  b.part('Saloon · rails and lighting')
  const x = (u + v) / 2,
    l = v - u
  const railHeight = g.top - 0.166
  const powered = g.bogies.find((b) => b >= u && b <= v)
  const modern = g.flex || g.urban
  b.box('panel', x, 0, g.top + 0.001, l, 0.31, 0.053)
  b.box('light', x, 0, g.top - 0.012, l - 0.075, 0.264, 0.039)
  if (modern && powered === undefined) {
    const z = g.top - 0.174
    b.box('panel', x, 0, z, 0.089, 0.831, 0.347, 0.018)
    for (const s of both) {
      b.box('carbon', x + s * 0.045, 0, z, 0.014, 0.778, 0.297)
      b.grid(b.label(g.sign, 'display'), 1, 1, (a, t) => [
        x + s * 0.054,
        s * (a - 0.5) * 0.728,
        z + (t - 0.5) * 0.142,
      ])
    }
  }
  for (const s of both) {
    b.box('lining', x, s * (g.w - 0.178), g.top - 0.025, l, 0.377, 0.085, 0.025, [s * 0.325, 0, 0])
    for (const y of [0.431, 0.574]) b.box('joint', x, s * y, g.top + 0.019, l, 0.012, 0.008)
    b.rod('rail', [u + 0.165, s * 0.501, railHeight], [v - 0.165, s * 0.501, railHeight], 0.017)
    for (const a of [u + 0.165, v - 0.165, x]) {
      b.rod('aluminium', [a, s * 0.501, railHeight], [a, s * 0.501, g.top + 0.022], 0.015)
      b.rod('chrome', [a - 0.042, s * 0.501, railHeight], [a + 0.042, s * 0.501, railHeight], 0.019)
    }
    const dim = g.doorSet(s)
    const flexBay = g.flex && powered !== undefined
    const seatCount = flexBay ? 4 : Math.max(1, Math.floor(l / 0.814))
    for (let j = 0; j < seatCount; j++) {
      const a = flexBay ? powered + [-1.458, -0.57, 0.57, 1.458][j] : u + (l * (j + 0.5)) / seatCount
      if (dim.some((d) => Math.abs(a - d.x) < d.width / 2 + 0.307)) continue
      if (g.id === 'ktnf' && Math.abs(a) < 4.4 && Math.abs(a) > 3.15) continue
      const double =
        g.w > 1.13 && (flexBay || ((!g.gt || s === -1) && !dim.some((d) => Math.abs(d.x - a) < 1.932)))
      const p = flexBay ? (j % 2 ? -1 : 1) : j % 4 < 2 ? 1 : -1
      if (j % 2 === 0 && !double) {
        b.part('Saloon · rails and lighting')
        const q = a - 0.2 * p
        b.path(
          'rail',
          [
            [q, 0.727 * s, g.floor + 0.104],
            [q, 0.546 * s, g.floor + 0.104],
            [q, 0.501 * s, g.floor + 0.157],
            [q, 0.501 * s, railHeight],
          ],
          0.017,
        )
        b.rod('aluminium', [q, 0.501 * s, railHeight - 0.1], [q, 0.501 * s, railHeight + 0.012], 0.02)
        b.box('gunmetal', q, 0.501 * s, 1.2, 0.057, 0.055, 0.124, 0.016)
        b.rod('button', [q, 0.48 * s, 1.21], [q, 0.467 * s, 1.21], 0.021)
      }
      b.part('Saloon · seating')
      const baseWidth = double ? 0.833 : 0.439
      b.box('darkTrim', a, s * (g.w - 0.109 - baseWidth / 2), g.floor + 0.164, 0.46, baseWidth, 0.322)
      for (let k = 0; k < (double ? 2 : 1); k++) {
        const y = s * (g.w - 0.325 - 0.421 * k),
          z = g.floor + 0.416
        const color = g.artic ? 'claret' : modern || g.gt ? 'weave' : g.gotha ? 'copper' : 'cushion'
        b.box('panel', a, y, z - 0.063, 0.44, 0.402, 0.083)
        b.box(color, a, y, z, 0.438, 0.388, 0.082, 0.022)
        b.box('panel', a - 0.23 * p, y, z + 0.244, 0.078, 0.405, 0.57, 0.031, [0, -0.116 * p, 0])
        b.box(color, a - 0.179 * p, y, z + 0.26, 0.069, 0.389, 0.508, 0.032, [0, -0.117 * p, 0])
        if (g.artic)
          b.box(color, a - 0.262 * p, y, z + 0.559, 0.143, 0.403, 0.187, 0.036, [0, -0.116 * p, 0])
        if ((modern || g.gt) && k === Number(double)) {
          // Aisle armrest, with a metal mounting socket at the backrest.
          const aisle = y - s * 0.207
          b.box('gunmetal', a - 0.177 * p, aisle, z + 0.184, 0.062, 0.036, 0.088)
          b.box('joint', a - 0.044 * p, aisle, z + 0.218, 0.291, 0.041, 0.044, 0.013)
        }
        b.path(
          'carbon',
          [-1, 1].flatMap((t) => {
            const end: Vec3[] = [
              [a - 0.263 * p, y + t * 0.18, z + 0.474],
              [a - 0.27 * p, y + t * 0.164, z + 0.565],
              [a - 0.27 * p, y + t * 0.139, z + 0.585],
            ]
            return t === 1 ? end.reverse() : end
          }),
          0.014,
          6,
        )
      }
    }
  }
}
