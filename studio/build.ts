import { cars, type Car } from '../src/fleet.ts'
import { layout } from './layout.ts'
import { Workshop } from './mesh.ts'
import { body } from './body.ts'
import { cab } from './cab.ts'
import { bellows } from './equipment.ts'
import { mkdir, stat } from 'node:fs/promises'
import { packFleet } from './stream.ts'

async function build(car: Car, path: string) {
  const g = layout(car),
    b = new Workshop(car)
  b.scene.setExtras({ axles: [] })
  for (let i = 0; i < car.sections; i++) {
    body(b, g, i)
    if (i === 0) cab(b, g, -1)
    if (i === car.sections - 1) cab(b, g, 1)
    if (i < g.joints.length) bellows(b, g, g.joints[i], i)
  }
  await b.save(path)
}

// Keep the procedural source in Git. Both the editable download and the
// smaller viewer stream are derived locally, including on a fresh checkout.
export async function prepareFleet(fleet = cars, force = false) {
  await mkdir('public/models', { recursive: true })
  const sources = ['build', 'layout', 'mesh', 'body', 'cab', 'equipment', 'fittings', 'ambient']
  const files = ['src/fleet.ts', 'package-lock.json', ...sources.map((name) => `studio/${name}.ts`)]
  const revision = Math.max(
    ...(await Promise.all(files.map((file) => stat(file)))).map((s) => s.mtimeMs),
  )
  for (const car of fleet) {
    const path = `public/models/${car.id}.glb`
    const saved = await stat(path, { throwIfNoEntry: false })
    if (force || !saved || saved.mtimeMs < revision) await build(car, path)
  }
  await packFleet(fleet)
}

if (import.meta.main) {
  const wanted = process.argv.slice(2)
  for (const id of wanted) if (!cars.some((car) => car.id === id)) throw Error(`Unknown tram: ${id}`)
  await prepareFleet(
    cars.filter((car) => !wanted.length || wanted.includes(car.id)),
    true,
  )
}
