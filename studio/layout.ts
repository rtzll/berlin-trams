// All stations are metres relative to the midpoint. Numbers with factory
// callouts are distinguished from fitted dimensions in REFERENCES.md.
import type { Car } from '../src/fleet.ts'

export interface Door {
  x: number
  width: number
  single: boolean
}
export interface Layout extends Car {
  w: number
  half: number
  base: number
  sill: number
  top: number
  brow: number
  height: number
  radius: number
  pitch: number
  floor: number
  mouth: number
  depth: number
  doorWidth: number
  hue: string
  skirt: string
  cap: string
  gap: number
  ledge: number
  gt: boolean
  urban: boolean
  flex: boolean
  gotha: boolean
  tatra: boolean
  gamma: boolean
  mgt: boolean
  artic: boolean
  high: boolean
  lowRoof: boolean
  joints: number[]
  bogies: number[]
  openings: number[]
  panto: number
  starts: number[]
  ends: number[]
  doorSet: (side: number) => Door[]
}

export function layout(car: Car): Layout {
  const { family: f, id, length: L, width, sections } = car
  const g: Layout = {
    ...car,
    w: width / 2,
    half: L / 2,
    base: 0.22,
    sill: 1.19,
    top: 2.55,
    brow: 2.97,
    height: 3.45,
    radius: 0.33,
    pitch: 1.8,
    floor: 0.355,
    mouth: 1.46,
    depth: 1.36,
    doorWidth: 1.46,
    hue: 'taxi',
    skirt: 'slate',
    cap: 'porcelain',
    gap: 0.7,
    ledge: 0.305,
    gt: f === 'gt',
    urban: f === 'urban',
    flex: f === 'flex',
    gotha: f === 'gotha',
    tatra: f === 'tatra',
    gamma: f === 'gamma',
    mgt: f === 'mgt',
    artic: f === 'artic',
    high: f === 'tatra' || f === 'gotha',
    lowRoof: f === 'gt' && !id.endsWith('99'),
    joints: [],
    bogies: [],
    openings: [],
    panto: 0,
    starts: [],
    ends: [],
    doorSet: () => [],
  }
  switch (f) {
    case 'flex':
      Object.assign(
        g,
        sections === 7
          ? {
              joints: [-12.825, -6.975, -2.225, 2.225, 6.975, 12.825],
              bogies: [-15.2, -4.6, 4.6, 15.2],
              openings: [-17.75, -9.9, 0.7, 9.9, 17.75],
              panto: 4.6,
            }
          : {
              joints: [-8.225, -2.375, 2.375, 8.225],
              bogies: [-10.6, 0, 10.6],
              openings: [-13.15, -5.3, 5.3, 13.15],
              panto: 0,
            },
      )
      break
    case 'urban':
      Object.assign(g, {
        joints: [-17.65, -12.35, -7.65, -2.35, 2.35, 7.65, 12.35, 17.65],
        bogies: [-20, -10, 0, 10, 20],
        pitch: 1.9,
        radius: 0.325,
        depth: 1.95,
        gap: 0.68,
        panto: 0,
        openings: [-22.48, -15.86, -4.2, 4.2, 15.86, 22.48],
        sill: 1.15,
        brow: 3.01,
        ledge: 0.275,
      })
      break
    case 'gt':
      Object.assign(g, {
        joints: [-4.3, 4.3],
        bogies: [-8.6, 0, 8.6],
        openings: [-11, -6.1, 2.5, 11],
        panto: -9.15,
        pitch: 1.85,
        radius: 0.331,
        gap: 0.55,
        floor: 0.35,
        sill: 1.25,
        top: 2.53,
        brow: 2.93,
        height: 3.29,
        depth: 1.47,
        doorWidth: 1.42,
      })
      break
    case 'gamma':
      Object.assign(g, {
        joints: [],
        bogies: [-3.23, 3.23],
        panto: 3.4,
        openings: [-5.22, 0, 5.22],
        depth: 1.77,
        hue: 'vanilla',
        cap: 'vanilla',
        height: 3.48,
        sill: 1.27,
        brow: 2.86,
        base: 0.29,
      })
      break
    case 'mgt':
      Object.assign(g, {
        joints: [-4.86, 4.86],
        bogies: [-10.1, -3.125, 3.125, 10.1],
        panto: -9.6,
        openings: [-12.43, -6.6, 0, 6.6, 12.43],
        depth: 1.48,
        cap: 'lime',
        skirt: 'jade',
        hue: 'straw',
        sill: 1.23,
        brow: 2.99,
        base: 0.24,
        height: 3.34,
      })
      break
    case 'artic':
      Object.assign(g, {
        joints: [-4.55, 4.55],
        bogies: [-8.94, -2.78, 2.78, 8.94],
        panto: -2.3,
        openings: [-11.35, -6.25, 0, 11.44],
        depth: 1.52,
        hue: 'sun',
        skirt: 'jade',
        cap: 'slate',
        height: 3.6,
      })
      break
    case 'tatra':
      Object.assign(g, {
        joints: sections === 2 ? [0] : [-4.33, 4.33],
        gap: 0.54,
        bogies: sections === 2 ? [-4.45, 4.45] : [-8.78, -2.3, 2.3, 8.78],
        panto: -L / 2 + 3.45,
        pitch: 1.9,
        openings: sections === 2 ? [-7.04, -1.47, 1.47, 7.04] : [-11.36, -5.91, 0, 5.91, 11.36],
        base: 0.585,
        ledge: 0.44,
        floor: 0.9,
        doorWidth: 1.28,
        depth: 1.26,
        sill: 1.54,
        top: 2.84,
        brow: 2.94,
        height: 3.14,
        ...(id === 'ktnf' ? { hue: 'straw', cap: 'jade', skirt: 'jade' } : {}),
      })
      break
    case 'gotha':
      Object.assign(g, {
        joints: [],
        bogies: [-1.6, 1.6],
        panto: 0,
        openings: [-3.74, 3.74],
        depth: 1.09,
        doorWidth: 1.06,
        base: 0.59,
        ledge: 0.47,
        floor: 0.85,
        hue: 'vanilla',
        cap: 'slate',
        sill: 1.47,
        top: 2.68,
        brow: 2.95,
        height: 3.27,
      })
  }
  g.starts = [-g.half, ...g.joints.map((x) => x + g.gap / 2)]
  g.ends = [...g.joints.map((x) => x - g.gap / 2), g.half]
  g.doorSet = (s) => {
    if (car.oneWay && s < 0) return []
    return g.openings
      .map((x) => {
        const single = (g.gamma && x !== 0) || (g.mgt && Math.abs(x) > 11)
        // The F8Z drawing shows the same offset on both sides of the aisle.
        return { x: s < 0 && !g.flex ? -x : x, width: single ? 0.83 : g.doorWidth, single }
      })
      .sort((a, b) => a.x - b.x)
  }
  return g
}
