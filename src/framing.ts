import { Vector3, Triangle, Line3, type PerspectiveCamera, type Ray } from 'three'
import type { Layout } from '../studio/layout.ts'

// A projected box around the entire vehicle leaves empty space above the
// roof and beyond the far cab. Instead, pan over a tapered body and follow
// the collector arms separately. This needs no per-frame mesh raycasts.
type Point = [number, number, number]
type Section = [Vector3, Vector3, Vector3, Vector3]

export function framing(g: Layout, axles: number[]) {
  const points: { world: Vector3; projected: Vector3 }[] = []
  const faces: Triangle[] = []
  const lines: Line3[] = []
  const anchors: Line3[] = []
  function point(x: number, y: number, z: number) {
    const projected = new Vector3()
    points.push({ world: new Vector3(x, y, z), projected })
    return projected
  }
  function quad(a: Vector3, b: Vector3, c: Vector3, d: Vector3) {
    faces.push(new Triangle(a, b, c), new Triangle(a, c, d))
  }
  function arm(a: Point, b: Point) {
    anchors.push(new Line3(new Vector3(...a), new Vector3(...b)))
    lines.push(new Line3(point(...a), point(...b)))
  }
  function join(a: Section, b: Section) {
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      quad(a[i], a[j], b[j], b[i])
    }
  }
  function section(x: number, w: number, top: number, rake = 0): Section {
    return [
      point(x, g.base + 0.06, -w),
      point(x, g.base + 0.06, w),
      point(x - rake, top, w),
      point(x - rake, top, -w),
    ]
  }
  const sides = [-1, 1]
  const body = sides.map((s) => section(s * (g.half - g.depth), g.w - 0.06, g.height - 0.13))
  join(body[0], body[1])
  const rake = g.urban || g.gamma ? 0.66 : 0.23
  for (const [i, s] of sides.entries()) {
    const end = section(s * (g.half - 0.05), g.w * 0.53, g.brow, s * rake)
    join(body[i], end)
    quad(...end)
    if (g.high) lines.push(new Line3(point(s * g.half, 0.36, 0), point(s * (g.half + 0.42), 0.36, 0)))
    for (const x of axles) {
      const z = s * (g.gauge / 2 + 0.08)
      lines.push(new Line3(point(x, 0.07, z), point(x, g.radius * 2, z)))
    }
  }
  const tip = g.panto - (g.gotha ? 0 : 0.37)
  const height = g.height + 2.25
  arm([tip, height, -0.98], [tip, height, 0.98])
  for (const s of sides) {
    const elbow: Point = [
      g.panto + (g.gotha ? s * 1.09 : 1.026),
      g.height + 1.16,
      g.gotha ? s * 0.435 : 0,
    ]
    arm([g.panto, g.height, 0], elbow)
    arm(elbow, [tip, height, s * 0.64])
  }
  anchors.push(new Line3(new Vector3(-g.half, 1.785, 0), new Vector3(g.half, 1.785, 0)))

  const origin = new Vector3()
  const near = new Vector3()
  const best = new Vector3()
  // A tap can miss a narrow collector by a few pixels. Also keep a usable
  // depth for orbits and swaps when the centre falls between the struts.
  function anchor(ray: Ray, tolerance: number) {
    let distance = Infinity
    for (const { start, end } of anchors) {
      const d = ray.distanceSqToSegment(start, end, near)
      if (d < distance) {
        distance = d
        best.copy(near)
      }
    }
    return distance <= (tolerance * best.distanceTo(ray.origin)) ** 2 ? best.clone() : null
  }
  // Shared scratch for limitPan, which runs on every zoomed frame.
  let distance = 0
  let reach = 0
  function consider() {
    const d = near.lengthSq()
    if (d < distance) {
      distance = d
      best.copy(near)
    }
    return d <= reach
  }
  function limitPan(
    camera: PerspectiveCamera,
    state: { dx: number; dy: number },
    midX: number,
    midY: number,
  ) {
    const { aspect, zoom } = camera
    // The camera still has its unzoomed projection here. Measure distances
    // in screen heights so diagonal swipes can slide along the body.
    for (const { world, projected: p } of points) {
      p.copy(world).project(camera)
      p.set(
        ((p.x * 0.5 - midX) * zoom + state.dx) * aspect,
        (-p.y * 0.5 - midY) * zoom + state.dy - 0.012,
        0,
      )
    }
    const margin = 0.2 * Math.min(aspect, 1)
    reach = margin * margin
    distance = Infinity
    for (const face of faces) {
      face.closestPointToPoint(origin, near)
      if (consider()) return
    }
    for (const line of lines) {
      line.closestPointToPoint(origin, true, near)
      if (consider()) return
    }
    const correction = 1 - margin / Math.sqrt(distance)
    state.dx -= (best.x * correction) / aspect
    state.dy -= best.y * correction
  }
  return { limitPan, anchor }
}
