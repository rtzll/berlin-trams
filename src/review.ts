import { cars, type Rating } from './fleet.ts'
import { readLink, reviewPath, tramPath, updateMetadata } from './links.ts'
import data from './ratings.json'

const ratings = data as unknown as Record<string, Rating>
const views: Record<string, string> = {
  cab: 'Cab',
  end: 'Other end',
  side: 'Doors',
  roof: 'Roof',
  nose: 'Nose',
}
const nav = document.querySelector('nav')!
const select = document.querySelector('select')!
const angles = document.querySelector('#views')!
const comparison = document.querySelector('section')!
const ids = Object.keys(ratings)
const vehicles = new Map(cars.map((car) => [car.id, car]))
const score = (value: number) => value.toFixed(1)

for (const id of ids) {
  const { code, number, variant } = vehicles.get(id)!
  const short =
    ({ gamma: 'Gamma', gotha: 'Gotha', ubl: 'Urbanliner' } as Record<string, string>)[id] || code
  const label = variant ? `${short} · ${variant.slice(-2)}` : short
  const [before, , after] = ratings[id]
  const row = document.createElement('a')
  row.dataset.id = id
  row.onclick = (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    navigate(row.href)
  }
  row.innerHTML = `<span>${label} <small>${number}</small></span><span>${score(before)}</span><strong>${score(after)}</strong>`
  nav.append(row)
  select.add(new Option(`${label} ${number}  ·  ${score(before)} → ${score(after)}`, id))
}
for (const [key, name] of Object.entries(views)) {
  const button = document.createElement('button')
  button.textContent = name
  button.dataset.angle = key
  button.onclick = () => navigate(reviewPath(select.value, key))
  angles.append(button)
}
select.onchange = () =>
  navigate(nav.querySelector<HTMLAnchorElement>(`[data-id="${select.value}"]`)!.href)

function navigate(url: string) {
  if (new URL(url, location.href).href === location.href) return
  history.pushState(null, '', url)
  show()
}

function show() {
  const { car, angle } = readLink(new URL(location.href), true)
  const id = car?.id || ids[0]
  const view = angle && Object.hasOwn(views, angle) ? angle : 'cab'
  if (car && location.hash) history.replaceState(null, '', reviewPath(id, view))
  updateMetadata(car, true)
  comparison.dataset.view = view
  const { code, number, name, variant } = vehicles.get(id)!
  const [before, critique, after, changes, remaining] = ratings[id]
  select.value = id
  for (const row of nav.children as HTMLCollectionOf<HTMLAnchorElement>) {
    row.href = reviewPath(row.dataset.id!, view)
    row.setAttribute('aria-current', String(row.dataset.id === id))
  }
  for (const button of angles.children as HTMLCollectionOf<HTMLElement>)
    button.setAttribute('aria-pressed', String(button.dataset.angle === view))
  const title = [name, ...(name.includes(code) ? [] : [code]), variant].filter(Boolean).join(' · ')
  document.title = `${code} ${number} · ${views[view]} · Berlin Tram Archive`
  document.querySelector('h1')!.innerHTML = `${title} <mark>${number}</mark>`
  document.querySelector<HTMLAnchorElement>('#open')!.href = tramPath(id)
  document.querySelector('#remaining span')!.textContent = remaining
  document.querySelectorAll('figure').forEach((figure, i) => {
    const url = `/review/${i ? 'after' : 'before'}/${id}-${view}.webp`
    const img = figure.querySelector('img')!
    img.src = url
    img.alt = `${code} ${number}, ${views[view].toLowerCase()}, ${i ? 'after' : 'before'} revision`
    figure.querySelector('a')!.href = url
    figure.querySelector('span')!.textContent = `${score(i ? after : before)} / 5`
    figure.querySelector('p')!.textContent = i ? changes : critique
  })
}
window.addEventListener('popstate', show)
show()
