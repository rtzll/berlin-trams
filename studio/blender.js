import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { cars } from '../src/fleet.js'
import { layout } from './layout.js'
import { prepareFleet } from './build.js'

const [session, output = 'blender/Berlin Tram Archive.blend', ...ids] = process.argv.slice(2)
if (!session) throw Error('Specify an empty Baku session name.')
const root = resolve('.')
const save = resolve(output)
if (existsSync(save)) throw Error(`Choose a new path; ${output} already exists.`)
mkdirSync('.study', { recursive: true })
const proof = resolve('.study/depot.png')
const fleet = cars.filter((c) => !ids.length || ids.includes(c.id))
await prepareFleet(fleet)
const manifest = fleet.map((c) => ({
  id: c.id,
  name: c.name,
  code: c.code,
  number: c.number,
  sections: c.sections,
  ref: c.ref,
  variant: c.variant,
  gauge: c.gauge,
  width: c.width,
  length: c.length,
  oneWay: c.oneWay,
  panto: layout(c).panto,
}))
const result = spawnSync(
  'ba',
  [
    '--session',
    session,
    'script',
    'studio/depot.js',
    '--root',
    root,
    '--timeout_ms',
    '480000',
    '--params',
    JSON.stringify({ root, manifest, save, proof }),
  ],
  { stdio: 'inherit' },
)
if (result.error) throw result.error
process.exitCode = result.status ?? 1
