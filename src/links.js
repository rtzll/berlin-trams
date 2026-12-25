import { cars, history, lines, selection } from './fleet.js'

// Keep public addresses independent of the model filenames and picker labels.
const slugs = {
  ubl: 'urbanliner',
  gt98: 'gt6zo-98',
  gt99: 'gt6zo-99',
  gtz98: 'gt6z-98',
  gtz99: 'gt6z-99',
  gtn: 'gt6n',
  mgt: 'mgt6d',
  ktnf: 'ktnf6',
  kt4: 'kt4dmod',
}
const models = { flex: 'flexity', gt: 'gt6n', urban: 'urbanliner', mgt: 'mgt6d', artic: 'forcity-smart' }
const families = new Set(cars.map((c) => c.family))
const fleets = new Set(cars.map((c) => c.group))
const filters = [
  ...lines.map((line) => [`line-${line}`, 'line', line]),
  ...history.map(([year]) => [String(year), 'year', String(year)]),
  ...Array.from(families, (id) => [`model-${id}`, 'model', models[id] || id]),
  ...Array.from(fleets, (name) => [name, 'fleet', name.toLowerCase()]),
]

export function tramPath(id, filter = 'all') {
  const path = `/${slugs[id] || id}`
  const entry = filters.find(([key]) => key === filter)
  return entry ? `${path}?${entry[1]}=${entry[2]}` : path
}

export function reviewPath(id, view = 'cab') {
  return `/review${tramPath(id)}` + (view === 'cab' ? '' : `?view=${view}`)
}

export function readLink(url, review = false) {
  // Links published before each tram had its own HTML page used #id/filter.
  const [legacy, option] = url.hash.slice(1).split('/')
  const old = cars.find((c) => c.id === legacy)
  const path = url.pathname.replace(/(?:\.html|\/)$/, '')
  const car = old || cars.find((c) => (review ? reviewPath(c.id) : tramPath(c.id)) === path)
  if (review) return { car, angle: old ? option : url.searchParams.get('view') }
  const filter = old
    ? option
    : filters.find(([, key, value]) => url.searchParams.get(key) === value)?.[0]
  // An obsolete or incompatible filter must never change the linked tram.
  return { car, filter: filter && selection(filter).includes(car) ? filter : 'all' }
}

export function metadata(car, review = false) {
  const { id, name, code, number, variant, story } = car
  const model = car.family === 'gt' ? code : car.family === 'flex' ? `${name} ${code}` : name
  const label = `${model} ${number}` + (variant ? ` (${variant})` : '')
  const title = `${label} · ${review ? 'Model review · ' : ''}Berlin Tram Archive`
  const description = review
    ? `Compare two revisions of ${label} from five angles, then open the current model in 3D.`
    : story
  const site = 'https://tram.christianrotzoll.com'
  const image = `${site}/og${tramPath(id)}.png`
  const alt = `3D model of ${label} displaying ${car.sign.replace(/\s+/g, ' ')}`
  return {
    description,
    'og:url': site + (review ? reviewPath(id) : tramPath(id)),
    'og:title': title,
    'og:description': description,
    'og:image': image,
    'og:image:alt': alt,
    'twitter:title': title,
    'twitter:description': description,
    'twitter:image': image,
    'twitter:image:alt': alt,
  }
}

// Keep share sheets that read the open tab in sync, including Back to /review.
let initial
export function updateMetadata(car, review = false) {
  const tags = car ? metadata(car, review) : initial
  if (!tags) return
  const previous = {}
  document.querySelector('link[rel=canonical]').href = tags['og:url']
  for (const meta of document.head.querySelectorAll('meta')) {
    const key = meta.name || meta.getAttribute('property')
    if (Object.hasOwn(tags, key)) {
      previous[key] = meta.content
      meta.content = tags[key]
    }
  }
  initial ??= previous
}
