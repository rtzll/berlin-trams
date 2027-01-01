import assert from 'node:assert/strict'
import { checkProperty, gen } from '@anomaly/tear/pbt'
import { cars, history, lines, selection, type Car } from '../src/fleet.ts'
import { readLink, tramPath } from '../src/links.ts'

const filter = gen.constantFrom(
  'all',
  ...lines.map((line) => `line-${line}`),
  ...history.map(([year]) => String(year)),
  ...new Set(cars.flatMap((car) => [car.group, `model-${car.family}`])),
)

// Check the linked vehicle against the catalogue independently of the picker's selection().
function matches(car: Car, key: string) {
  const era = history.find(([year]) => String(year) === key)
  return (
    key === 'all' ||
    key === car.group ||
    key === `model-${car.family}` ||
    car.lines.some((line) => key === `line-${line}`) ||
    era?.[3].split(' ').includes(car.id)
  )
}

const action = gen.oneOf(
  gen.record({ kind: gen.constant('filter'), key: filter }),
  gen.record({ kind: gen.constant('move'), step: gen.constantFrom(-1, 1) }),
  gen.record({ kind: gen.constant('legacy'), id: gen.constantFrom(...cars.map((c) => c.id)) }),
  gen.record({ kind: gen.constant('restore') }),
)

const report = checkProperty(
  { name: 'tram navigation', seed: 42, maxRuns: 250, testCommand: 'npm run simulate' },
  gen.array(action, { minLength: 1, maxLength: 60 }),
  (actions) => {
    let car = cars[0]
    let key = 'all'
    const saved = [{ car, key, path: tramPath(car.id, key) }]
    for (const action of actions) {
      let path: string
      if (action.kind === 'restore') {
        const previous = saved.pop()
        if (!previous) continue
        car = previous.car
        key = previous.key
        path = previous.path
      } else {
        saved.push({ car, key, path: tramPath(car.id, key) })
        if (action.kind === 'move') {
          const strip = selection(key)
          car = strip[(strip.indexOf(car) + action.step + strip.length) % strip.length]
        } else if (action.kind === 'filter') {
          key = action.key
        } else {
          car = cars.find((c) => c.id === action.id)!
        }
        path = action.kind === 'legacy' ? `/#${car.id}/${key}` : tramPath(car.id, key)
      }
      // An incompatible filter in a shared link must never replace the requested tram.
      const link = readLink(new URL(path, 'https://archive.invalid'))
      assert.equal(link.car, car)
      assert.equal(link.filter, matches(car, key) ? key : 'all')
      key = link.filter
      assert.ok(selection(key).includes(car))
      const canonical = tramPath(car.id, key)
      assert.deepEqual(readLink(new URL(canonical, 'https://archive.invalid')), link)
    }
  },
)
console.log(`Tram navigation: ${report.runs} sequences, seed ${report.seed}`)
