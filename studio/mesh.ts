// Construction coordinates throughout the workshop are Blender XYZ metres:
// X runs from cab A to cab B, Z=0 is the rail head. Convert once, at export.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import {
  Document,
  NodeIO,
  VertexLayout,
  type Accessor,
  type Buffer as Binary,
  type Material,
  type Node,
  type Scene,
  type TypedArray,
} from '@gltf-transform/core'
import { createCanvas, GlobalFonts, Path2D } from '@napi-rs/canvas'
import type { Car } from '../src/fleet.ts'
import { fileURLToPath } from 'node:url'
import { ambient } from './ambient.ts'

// Keep destination signs legible on build machines without desktop fonts.
const inter = fileURLToPath(
  import.meta.resolve('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
)
for (const family of ['Arial', 'Helvetica', 'Georgia']) {
  if (!GlobalFonts.has(family)) GlobalFonts.registerFromPath(inter, family)
}

export type Vec3 = [x: number, y: number, z: number]
// A surface from two parameters in 0..1.
export type Patch = (u: number, v: number) => Vec3
export interface Channel {
  pos: number[]
  norm: number[]
  faces: number[]
  uv: number[]
  mat: Material
  colors?: Uint8Array<ArrayBuffer>
}
export interface Part {
  name: string
  group: Node
  channels: Map<string, Channel>
}

// sRGB, roughness, metallic, opacity, emission
const paint: Record<string, [color: number, r?: number, m?: number, a?: number, e?: number]> = {
  taxi: [0xffc500, 0.235, 0.045],
  sun: [0xffcb22, 0.25, 0.05],
  porcelain: [0xf8f9fa, 0.32, 0.045],
  straw: [0xf4ce76, 0.31],
  vanilla: [0xf4d584, 0.26],
  jade: [0x056942, 0.245, 0.055],
  lime: [0x47a47b, 0.37],
  sea: [0x267ca2, 0.3],
  enamel: [0x374245, 0.31, 0.3],
  nickel: [0x888986, 0.27, 0.79],
  iron: [0x242426, 0.57, 0.51],
  seal: [0x1c1d20, 0.55],
  optic: [0x92aec1, 0.12, 0.76],
  reflector: [0xe8ecf1, 0.22, 0.67],
  warm: [0xffe9ad, 0.17, 0.24, 1, 0.66],
  enamelRed: [0x8c1410, 0.17, 0.31],
  slate: [0x414653, 0.49, 0.25],
  joint: [0x393c42, 0.68],
  rubber: [0x101115, 0.74],
  carbon: [0x0c1015, 0.34, 0.15],
  screen: [0x080c10, 0.48],
  piano: [0x0b0c0e, 0.17, 0.22],
  window: [0x051216, 0.105, 0.12, 0.815],
  windshield: [0x081519, 0.085, 0.14, 0.77],
  clear: [0x354956, 0.18, 0, 0.32],
  cushion: [0x303443, 0.86],
  frame: [0x707980, 0.58, 0.21],
  aluminium: [0x9ca5aa, 0.43, 0.65],
  chrome: [0xd9e1eb, 0.18, 0.81],
  gunmetal: [0x343b43, 0.35, 0.64],
  grille: [0x4a4b4d, 0.5, 0.5],
  floor: [0x747a81, 0.83],
  trim: [0x9b9d9c, 0.58],
  red: [0xa61615, 0.22, 0.35, 1, 0.28],
  lining: [0xc8cacb, 0.51],
  panel: [0x969da4, 0.58],
  darkTrim: [0x616877, 0.53],
  signal: [0xff3d1a, 0.27, 0.15, 1, 0.7],
  indicator: [0xff8800, 0.2, 0.1, 1, 0.45],
  lit: [0xfff5dc, 0.16, 0.3, 1, 1.3],
  off: [0x83979f, 0.16, 0.48],
  light: [0xfff7db, 0.39, 0, 1, 0.4],
  button: [0x72d970, 0.25, 0, 1, 0.31],
  darkseat: [0x242737, 0.76],
  claret: [0x882836, 0.86],
  rail: [0xffb821, 0.37, 0.09],
  copper: [0x965839, 0.38, 0.55],
}
const V = (p: Vec3) => new T.Vector3(...p)
const vecs = (a: number[]) => new Float32Array(a)
export const both = [-1, 1]
const cube = new T.BoxGeometry()
const cyl = new Map<number, T.BufferGeometry>()
const rounds = new Map<string, T.BufferGeometry>()
const mix = (a: number, b: number, t: number) => a + (b - a) * t
const bear = new Path2D(
  'M106 78L88 73L88 63L116 64Q127 40 136 64L150 61L143 83Q140 104 163 145L162 173L175 218H139L147 202L129 172L104 206L105 224H70L75 210L108 154L121 124L99 133L71 121L73 111L99 115L119 94L92 103L69 89L73 81L96 89L115 83Z',
)
export class Workshop {
  car: Car
  doc: Document
  data: Binary
  scene: Scene
  palette = new Map<string, Material>()
  triangles = 0
  parts = new Map<string, Part>()
  root: Node
  group: Node
  pivot = 0
  // Set by part(), which section() calls before anything is emitted.
  channels!: Map<string, Channel>
  constructor(car: Car) {
    this.car = car
    this.doc = new Document()
    this.doc.getRoot().getAsset().copyright =
      'Berlin Tram Archive © 2026 Christian Rotzoll · Original model: CC BY 4.0 https://creativecommons.org/licenses/by/4.0/ · https://tram.christianrotzoll.com/NOTICE.txt'
    this.data = this.doc.createBuffer()
    this.scene = this.doc.createScene(car.name)
    this.root = this.doc
      .createNode(car.code + ' · ' + car.number)
      .setExtras({ body: car.length, sections: car.sections, width: car.width })
    this.scene.addChild(this.root)
    this.group = this.root
  }
  section(name: string, pivot: number) {
    this.group = this.doc.createNode(name).setTranslation([pivot, 0, 0])
    this.pivot = pivot
    this.root.addChild(this.group)
    this.part('Shell')
  }
  part(name: string) {
    const key = this.group.getName() + '/' + name
    if (!this.parts.has(key)) this.parts.set(key, { name, group: this.group, channels: new Map() })
    this.channels = this.parts.get(key)!.channels
  }
  material(key: string) {
    if (key === 'weave' && !this.palette.has(key)) {
      const c = createCanvas(256, 256),
        ctx = c.getContext('2d')
      let seed = 3814
      const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      ctx.fillStyle = '#37394a'
      ctx.fillRect(0, 0, 256, 256)
      for (let j = -1; j < 17; j++)
        for (let i = -1; i < 17; i++) {
          ctx.save()
          ctx.translate(i * 16 + Math.cos((j * Math.PI) / 2) * 6, j * 16)
          ctx.rotate(Math.sin(((i + j) * Math.PI) / 4) * 0.87)
          ctx.fillStyle = ['#707786', '#1d2131', '#101423', '#83858a'][(j + i * 3 + 12) % 4]
          ctx.beginPath()
          ctx.moveTo(-8, -9)
          ctx.lineTo(7, -6)
          ctx.lineTo(6, 7)
          ctx.lineTo(-4, 9)
          ctx.fill()
          ctx.restore()
        }
      for (let i = 0; i < 5000; i++) {
        ctx.fillStyle = noise() < 0.12 ? '#ffc33399' : '#d0d5f451'
        ctx.fillRect(256 * noise(), 256 * noise(), 1.1, 1.3)
      }
      const tex = this.doc
        .createTexture('Seat fabric')
        .setImage(new Uint8Array(c.toBuffer('image/png')))
        .setMimeType('image/png')
      this.palette.set(
        key,
        this.doc
          .createMaterial(key)
          .setBaseColorTexture(tex)
          .setMetallicFactor(0)
          .setRoughnessFactor(0.87),
      )
    }
    if (!this.palette.has(key)) {
      if (!paint[key]) throw Error(`Missing ${key}`)
      const [color, r = 0.4, m = 0, a = 1, e = 0] = paint[key],
        rgb = new T.Color(color).toArray() as Vec3
      const mat = this.doc
        .createMaterial(key)
        .setBaseColorFactor([rgb[0], rgb[1], rgb[2], a])
        .setMetallicFactor(m)
        .setRoughnessFactor(r)
      if (a < 1) mat.setAlphaMode('BLEND').setDoubleSided(true)
      if (e) mat.setEmissiveFactor(rgb.map((v) => Math.min(1, v * e)) as Vec3)
      this.palette.set(key, mat)
    }
    return this.palette.get(key)!
  }
  label(text: string, kind = 'fleet') {
    const id = kind + ' ' + text
    if (this.palette.has(id)) return id
    const display = kind === 'display',
      square = ['crest', 'exit', 'request', 'warning'].includes(kind),
      w = display
        ? text.length <= 3
          ? 256
          : 1024
        : square
          ? 256
          : kind === 'decal'
            ? 128
            : kind === 'route' || kind === 'gold' || (kind === 'fleet' && text.length < 3)
              ? 256
              : 512,
      h = square ? 256 : 128
    const canvas = createCanvas(w, h),
      ctx = canvas.getContext('2d')
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    if (display) {
      ctx.fillStyle = '#101417'
      ctx.fillRect(0, 0, w, h)
      const ink = this.car.amber
        ? '#ffad25'
        : this.car.family === 'tatra' || this.car.family === 'mgt'
          ? '#d9f781'
          : '#fff4d8'
      const mask = createCanvas(w, h).getContext('2d')
      mask.font = 'bold 92px Arial'
      mask.textBaseline = 'middle'
      mask.textAlign = 'center'
      mask.fillText(text, w / 2, h * 0.536, w * 0.94)
      const pixels = mask.getImageData(0, 0, w, h).data
      // Sample an actual array of LED apertures rather than stretching text.
      for (let y = 3; y < h; y += 6)
        for (let x = 3; x < w; x += 6) {
          const on = pixels[4 * (y * w + x) + 3] > 80
          ctx.fillStyle = on ? ink : '#1a1e21'
          ctx.beginPath()
          ctx.arc(x, y, on ? 2.67 : 1.75, 0, Math.PI * 2)
          ctx.fill()
        }
    } else if (kind === 'instruments') {
      // Illustrative speed dial and status keys, seen through the cab partition.
      ctx.fillStyle = '#101b23'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#324756'
      ctx.fillRect(8, 6, w - 16, 15)
      for (let j = 0; j < 9; j++) {
        ctx.fillStyle = j === 1 ? '#56a580' : '#354652'
        ctx.fillRect(10 + j * 55, 101, 51, 21)
      }
      if (text === 'speed') {
        for (let j = 0; j <= 32; j++) {
          const a = Math.PI * (1 + j / 32)
          ctx.fillStyle = j > 27 ? '#ed7958' : '#c1e0e9'
          ctx.fillRect(175 + Math.cos(a) * 104, 91 + Math.sin(a) * 61, 3, j % 4 ? 3 : 7)
        }
        ctx.font = 'bold 43px Arial'
        ctx.fillText('0', 177, 70)
      }
      for (let j = 0; j < 4; j++) {
        ctx.fillStyle = j === 2 ? '#6bc5ae' : '#83a2ae'
        ctx.fillRect(328, 32 + j * 17, 13, 9)
        ctx.fillRect(353, 34 + j * 17, 103 - j * 13, 5)
        if (text !== 'speed') ctx.fillRect(25, 33 + j * 17, 217 - j * 21, 6)
      }
    } else if (kind === 'operator') {
      ctx.fillStyle = '#f6f7ed'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#056043'
      ctx.font = 'italic bold 93px Arial'
      ctx.fillText('SRS', 235, 69, 342)
      ctx.fillRect(48, 110, 347, 5)
      ctx.beginPath()
      ctx.moveTo(412, 25)
      ctx.lineTo(485, 55)
      ctx.lineTo(412, 110)
      ctx.lineTo(449, 58)
      ctx.fill()
    } else if (kind === 'campaign') {
      ctx.fillStyle = '#bd1b25'
      ctx.font = 'italic bold 109px Georgia'
      ctx.fillText('be', 67, 63, 117)
      ctx.fillRect(132, 46, 148, 8)
      ctx.fillRect(138, 62, 142, 6)
      for (let j = 0; j < 6; j++) ctx.fillRect(147 + j * 20, 72, 7, 42)
      ctx.fillRect(184, 28, 38, 13)
      ctx.fillRect(263, 21, 244, 77)
      ctx.font = 'italic bold 64px Georgia'
      ctx.fillStyle = '#ffcb13'
      ctx.fillText(text, 385, 63, 219)
    } else if (kind === 'maker') {
      ctx.fillStyle = ctx.strokeStyle = 'white'
      ctx.lineWidth = 5
      for (const x of [234, 278]) {
        ctx.beginPath()
        ctx.ellipse(x, 32, 38, 29, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      ctx.font = 'italic bold 55px Arial'
      ctx.fillText(text, 256, 96, 473)
      ctx.fillRect(19, 122, 474, 3)
    } else if (kind === 'blind' || kind === 'route') {
      ctx.fillStyle = kind === 'route' ? '#f0e5c4' : '#22282a'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = kind === 'route' ? '#1a1b1b' : '#f0e5c4'
      ctx.font = 'bold 105px Helvetica'
      ctx.fillText(text, w / 2, h * 0.55, w * 0.87)
    } else if (kind === 'request' || kind === 'exit') {
      ctx.strokeStyle = kind === 'request' ? '#f4f4eb' : '#181819'
      ctx.lineWidth = 15
      ctx.lineJoin = 'round'
      for (const s of both) {
        ctx.beginPath()
        ctx.moveTo(128 + s * 85, 50)
        ctx.lineTo(128 + s * 85, 206)
        ctx.moveTo(128 + s * 19, 87)
        ctx.lineTo(128 + s * 61, 128)
        ctx.lineTo(128 + s * 19, 169)
        ctx.stroke()
      }
    } else if (kind === 'warning') {
      ctx.fillStyle = '#fff5cf'
      ctx.beginPath()
      ctx.moveTo(128, 12)
      ctx.lineTo(245, 225)
      ctx.lineTo(11, 225)
      ctx.closePath()
      ctx.fill()
      ctx.lineWidth = 12
      ctx.strokeStyle = '#151616'
      ctx.stroke()
      ctx.fillStyle = '#121415'
      ctx.font = 'bold 154px Helvetica'
      ctx.fillText('!', 128, 149)
    } else if (kind === 'crest') {
      ctx.fillStyle = '#fbfbf4'
      ctx.fillRect(34, 0, 188, 256)
      ctx.fillStyle = '#9f8c64'
      for (let i = 0; i < 5; i++) ctx.fillRect(61 + i * 29, 12, 19, 24)
      ctx.fillRect(61, 32, 135, 12)
      ctx.fillStyle = '#141718'
      ctx.fill(bear)
    } else {
      ctx.fillStyle = kind === 'fleet' ? '#10131b' : kind === 'badge' ? '#bd2026' : 'white'
      if (kind === 'gold') ctx.fillStyle = '#ffcd2a'
      if (kind === 'badge') {
        ctx.fillStyle = 'white'
        ctx.fillRect(0, 0, w, h)
        ctx.fillStyle = '#b5202b'
        ctx.fillRect(w * 0.78, 0, 6, h)
      }
      if (kind === 'decal') {
        ctx.scale(0.8, 1)
        ctx.lineWidth = 7
        ctx.strokeStyle = 'white'
        ctx.lineCap = 'round'
        if (text === 'seat') {
          ctx.beginPath()
          ctx.arc(63, 17, 12, 0, 7)
          ctx.fill()
          ctx.beginPath()
          ctx.arc(69, 81, 35, 0.12, 4.35)
          ctx.stroke()
          ctx.beginPath()
          ctx.moveTo(63, 37)
          ctx.lineTo(68, 70)
          ctx.lineTo(104, 70)
          ctx.lineTo(120, 103)
          ctx.lineTo(133, 99)
          ctx.stroke()
          ctx.fillRect(65, 44, 29, 6)
        } else {
          for (const x of [51, 110]) {
            ctx.beginPath()
            ctx.arc(x, 106, 10, 0, 7)
            ctx.stroke()
          }
          ctx.beginPath()
          ctx.moveTo(26, 41)
          ctx.lineTo(47, 41)
          ctx.lineTo(63, 91)
          ctx.lineTo(110, 91)
          ctx.lineTo(133, 55)
          ctx.lineTo(51, 55)
          ctx.stroke()
          ctx.beginPath()
          ctx.moveTo(82, 45)
          ctx.lineTo(108, 11)
          ctx.lineTo(134, 45)
          ctx.closePath()
          ctx.fill()
        }
      } else {
        ctx.font = 'bold 116px Arial'
        if (kind === 'badge') {
          ctx.fillText(text, w * 0.39, h * 0.55, w * 0.7)
          ctx.translate(377, -16)
          ctx.scale(0.65, 0.58)
          ctx.fill(bear)
        } else ctx.fillText(text, w / 2, h * 0.54, w * 0.98)
      }
    }
    const tex = this.doc
      .createTexture(id)
      .setImage(new Uint8Array(canvas.toBuffer('image/png')))
      .setMimeType('image/png')
    const mat = this.doc
      .createMaterial(id)
      .setBaseColorTexture(tex)
      .setMetallicFactor(0)
      .setRoughnessFactor(0.53)
    if (display || kind === 'instruments')
      mat.setEmissiveFactor([0.82, 0.82, 0.82]).setEmissiveTexture(tex)
    else mat.setAlphaMode('MASK').setAlphaCutoff(0.35)
    this.palette.set(id, mat)
    return id
  }
  // Batch primitives per material within each independently editable assembly.
  emit(key: string, g: T.BufferGeometry) {
    const map = this.channels
    if (!map.has(key)) map.set(key, { pos: [], norm: [], faces: [], uv: [], mat: this.material(key) })
    const { pos, norm, faces, uv, mat } = map.get(key)!,
      base = pos.length / 3
    const p = g.attributes.position.array,
      n = g.attributes.normal.array
    for (let i = 0; i < p.length; i += 3) {
      pos.push(p[i] - this.pivot, p[i + 2], -p[i + 1])
      norm.push(n[i], n[i + 2], -n[i + 1])
    }
    if (key === 'weave') {
      // Stagger the fabric cuts without adding another texture or draw call.
      const u = (Math.abs(Math.round(p[0] * 100)) % 16) / 16
      const v = (Math.abs(Math.round(p[1] * 100)) % 16) / 16
      const coords = g.attributes.uv.array
      for (let i = 0; i < coords.length; i += 2) uv.push(coords[i] + u, coords[i + 1] + v)
    } else if (mat.getBaseColorTexture()) for (const val of g.attributes.uv.array) uv.push(val)
    if (g.index) for (const v of g.index.array) faces.push(v + base)
    else for (let i = 0; i < p.length / 3; i++) faces.push(i + base)
  }
  box(
    key: string,
    x: number,
    y: number,
    z: number,
    l: number,
    w: number,
    h: number,
    r = 0,
    angles: Vec3 | null = null,
  ) {
    if (Math.min(l, w, h) < 0.00001) return
    let g
    if (r) {
      const id = [l, w, h, r].join(',')
      if (!rounds.has(id)) {
        const shape = new RoundedBoxGeometry(l, w, h, 1, Math.min(r, 0.485 * Math.min(l, w, h)))
        rounds.set(id, mergeVertices(shape, 1e-6))
      }
      g = rounds.get(id)!.clone()
    } else g = cube.clone().scale(l, w, h)
    if (angles) g.applyQuaternion(new T.Quaternion().setFromEuler(new T.Euler(...angles)))
    this.emit(key, g.translate(x, y, z))
  }
  rod(key: string, a: Vec3, b: Vec3, r = 0.018, steps = 8, tip = r) {
    const dir = V(b).sub(V(a)),
      length = dir.length()
    if (length < 0.00001) return
    if (!cyl.has(steps)) cyl.set(steps, mergeVertices(new T.CylinderGeometry(1, 1, 1, steps)))
    const g =
      r === tip
        ? cyl.get(steps)!.clone().scale(r, length, r)
        : new T.CylinderGeometry(tip, r, length, steps)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize()))
    this.emit(key, g.translate(...V(a).lerp(V(b), 0.5).toArray()))
  }
  path(key: string, pts: Vec3[], r = 0.017, steps = 7) {
    // Transport each tube section along the curve. Neighbouring lengths
    // share a mitred ring, avoiding a pair of overlapping caps at every bend.
    const points = pts.map(V),
      last = points.length - 1
    const dirs = points.slice(1).map((p, i) => p.clone().sub(points[i]).normalize())
    const axis = new T.Vector3(0, 0, 1)
    if (Math.abs(dirs[0].z) > 0.9) axis.set(1, 0, 0)
    let tangent = dirs[0]
    const side = axis.cross(tangent).normalize()
    const rows = points.map((p, j) => {
      const next = dirs[Math.min(j, last - 1)]
      const mid = tangent.clone().add(next).normalize()
      const across = side.clone().applyQuaternion(new T.Quaternion().setFromUnitVectors(tangent, mid))
      const up = mid.clone().cross(across)
      const bend = next
        .clone()
        .sub(mid.clone().multiplyScalar(mid.dot(next)))
        .normalize()
      const stretch = 1 / Math.max(0.5, mid.dot(next)) - 1
      side.applyQuaternion(new T.Quaternion().setFromUnitVectors(tangent, next))
      tangent = next
      return (u: number): Vec3 => {
        const a = u * Math.PI * 2
        const v = across
          .clone()
          .multiplyScalar(r * Math.cos(a))
          .addScaledVector(up, r * Math.sin(a))
        return v
          .addScaledVector(bend, bend.dot(v) * stretch)
          .add(p)
          .toArray()
      }
    })
    this.grid(key, steps, last, (u, v) => rows[Math.round(last * v)](u))
    this.cap(key, steps, pts[0], rows[0], true)
    this.cap(key, steps, pts[last], rows[last], false)
  }
  // Parametric patch with UVs; flip only the winding, never the printed text.
  grid(key: string, nu: number, nv: number, point: Patch, flip = false) {
    const pos: number[] = [],
      uv: number[] = [],
      faces: number[] = []
    for (let j = 0; j <= nv; j++)
      for (let i = 0; i <= nu; i++) {
        const u = i / nu,
          v = j / nv
        pos.push(...point(u, v))
        uv.push(u, 1 - v)
        if (j && i) {
          const k = j * (nu + 1) + i,
            a = k - nu - 2,
            b = a + 1,
            c = k - 1
          if (flip) faces.push(a, c, b, b, c, k)
          else faces.push(a, b, c, b, k, c)
        }
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(vecs(pos), 3))
    g.setAttribute('uv', new T.BufferAttribute(vecs(uv), 2))
    g.setIndex(faces)
    g.computeVertexNormals()
    this.emit(key, g)
  }
  cap(key: string, count: number, centre: Vec3, at: (u: number) => Vec3, flip: boolean) {
    const pos: number[] = [...centre],
      idx: number[] = []
    for (let i = 0; i <= count; i++) {
      pos.push(...at(i / count))
      if (i) idx.push(0, flip ? i + 1 : i, flip ? i : i + 1)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.BufferAttribute(vecs(pos), 3))
    g.setIndex(idx)
    g.computeVertexNormals()
    this.emit(key, g)
  }
  print(key: string, x: number, y: number, z: number, l: number, h: number) {
    const s = Math.sign(y)
    this.grid(key, 1, 1, (u, v) => [x - s * (u - 0.5) * l, y, z + (v - 0.5) * h])
  }
  face(key: string, x: number, y: number, z: number, w: number, h: number) {
    this.grid(key, 1, 1, (u, v) => [x, y + Math.sign(x) * (u - 0.5) * w, z + (v - 0.5) * h])
  }
  // One sheet per pane. A solid alpha box would tint each window twice.
  pane(key: string, x: number, y: number, z: number, w: number, h: number) {
    this.grid(key, 1, 1, (u, v) => [x - Math.sign(y) * (u - 0.5) * w, y, z + (v - 0.5) * h])
  }
  // Hollow extruded rounded rectangle on a flank.
  rim(
    key: string,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    band = 0.03,
    r = 0.04,
    d = 0.02,
  ) {
    const s = Math.sign(y),
      n = 5
    function ring(i: number, o: number, depth: number): Vec3 {
      const corner = Math.floor(i / (n + 1)) % 4,
        a = (corner * Math.PI) / 2 + ((i % (n + 1)) * Math.PI) / (n * 2)
      return [
        x + ([0, 3].includes(corner) ? 1 : -1) * (w / 2 - r) + Math.cos(a) * (r - o),
        y + s * depth,
        z + (corner < 2 ? 1 : -1) * (h / 2 - r) + Math.sin(a) * (r - o),
      ]
    }
    const N = 4 * (n + 1)
    this.grid(key, N, 1, (u, v) => ring(Math.round(u * N), v * band, 0), s > 0)
    this.grid(key, N, 1, (u, v) => ring(Math.round(u * N), 0, -d + v * d), s < 0)
    this.grid(key, N, 1, (u, v) => ring(Math.round(u * N), band, -d + v * d), s > 0)
  }
  async save(path: string) {
    ambient(this.parts, this.car.length)
    // Repeated doors, seats and running gear share index and normal data.
    // Reuse only byte-identical attributes; each assembly stays editable.
    const attributes = new Map<string, Accessor>()
    const attr = (type: 'SCALAR' | 'VEC2' | 'VEC3', array: TypedArray) => {
      const key = `${type}/${array.constructor.name}/${Buffer.from(array.buffer, array.byteOffset, array.byteLength).toString('base64')}`
      if (!attributes.has(key))
        attributes.set(key, this.doc.createAccessor().setType(type).setBuffer(this.data).setArray(array))
      return attributes.get(key)!
    }
    for (const { group, name, channels } of this.parts.values()) {
      if (!channels.size) continue
      const mesh = this.doc.createMesh(name)
      for (const { pos, norm, faces, uv, mat, colors } of channels.values()) {
        if (!pos.every(Number.isFinite) || !norm.every(Number.isFinite))
          throw Error(`Bad coordinates: ${name}`)
        const p = this.doc.createPrimitive().setMaterial(mat)
        p.setAttribute('POSITION', attr('VEC3', vecs(pos))).setAttribute(
          'NORMAL',
          attr('VEC3', vecs(norm)),
        )
        if (uv.length) p.setAttribute('TEXCOORD_0', attr('VEC2', vecs(uv)))
        if (colors) p.setAttribute('COLOR_0', attr('VEC3', colors).setNormalized(true))
        p.setIndices(
          attr('SCALAR', pos.length / 3 < 65535 ? new Uint16Array(faces) : new Uint32Array(faces)),
        )
        mesh.addPrimitive(p)
        this.triangles += faces.length / 3
      }
      group.addChild(this.doc.createNode(name).setMesh(mesh))
    }
    await new NodeIO().setVertexLayout(VertexLayout.SEPARATE).write(path, this.doc)
    console.log(path, this.parts.size, 'parts ·', this.triangles, 'triangles')
  }
}
export { mix }
