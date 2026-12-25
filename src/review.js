import { cars } from './fleet.js'
import ratings from './ratings.json'

const views = { cab: 'Cab', end: 'Other end', side: 'Doors', roof: 'Roof', nose: 'Nose' }
const nav = document.querySelector('nav')
const select = document.querySelector('select')
const angles = document.querySelector('#views')
const comparison = document.querySelector('section')
const ids = Object.keys(ratings)
const vehicles = new Map(cars.map((car) => [car.id, car]))
const score = (value) => value.toFixed(1)

for (const id of ids) {
  const { code, number, variant } = vehicles.get(id)
  const short = { gamma: 'Gamma', gotha: 'Gotha', ubl: 'Urbanliner' }[id] || code
  const label = variant ? `${short} · ${variant.slice(-2)}` : short
  const [before, , after] = ratings[id]
  const row = document.createElement('a')
  row.dataset.id = id
  row.innerHTML = `<span>${label} <small>${number}</small></span><span>${score(before)}</span><strong>${score(after)}</strong>`
  nav.append(row)
  select.add(new Option(`${label} ${number}  ·  ${score(before)} → ${score(after)}`, id))
}
for (const [key, name] of Object.entries(views)) {
  const button = document.createElement('button')
  button.textContent = name
  button.dataset.angle = key
  button.onclick = () => {
    location.hash = `${select.value}/${key}`
  }
  angles.append(button)
}
select.onchange = () => {
  location.hash = nav.querySelector(`[data-id="${select.value}"]`).hash
}

function show() {
  const [car, angle] = location.hash.slice(1).split('/')
  const id = ids.includes(car) ? car : ids[0]
  const view = Object.hasOwn(views, angle) ? angle : 'cab'
  comparison.dataset.view = view
  const { code, number, name, variant } = vehicles.get(id)
  const [before, critique, after, changes, remaining] = ratings[id]
  select.value = id
  for (const row of nav.children) {
    row.href = `#${row.dataset.id}/${view}`
    row.setAttribute('aria-current', String(row.dataset.id === id))
  }
  for (const button of angles.children)
    button.setAttribute('aria-pressed', String(button.dataset.angle === view))
  const title = [name, ...(name.includes(code) ? [] : [code]), variant].filter(Boolean).join(' · ')
  document.title = `${code} ${number} · ${views[view]} · Berlin Tram Archive`
  document.querySelector('h1').innerHTML = `${title} <mark>${number}</mark>`
  document.querySelector('#open').href = `./#${id}`
  document.querySelector('#remaining span').textContent = remaining
  document.querySelectorAll('figure').forEach((figure, i) => {
    const url = `./review/${i ? 'after' : 'before'}/${id}-${view}.webp`
    const img = figure.querySelector('img')
    img.src = url
    img.alt = `${code} ${number}, ${views[view].toLowerCase()}, ${i ? 'after' : 'before'} revision`
    figure.querySelector('a').href = url
    figure.querySelector('span').textContent = `${score(i ? after : before)} / 5`
    figure.querySelector('p').textContent = i ? changes : critique
  })
}
window.addEventListener('hashchange', show)
show()
