import {
  createIcons,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Info,
  ArrowUpRight,
  Download,
  Check,
} from 'lucide'
import { selection, history as snapshots, type Car } from './fleet.ts'
import type { Viewer } from './viewer.ts'
import { readLink, tramPath, updateMetadata } from './links.ts'
import { setupPicker } from './picker.ts'
import { routeFor } from './routes.ts'
import { fetchModel } from './model.ts'

const $ = <E extends Element = HTMLElement>(sel: string) => document.querySelector<E>(sel)!
const icon = (name: string) => `<i data-lucide="${name}"></i>`
const paint = () =>
  createIcons({
    icons: { ChevronDown, ChevronLeft, ChevronRight, Info, ArrowUpRight, Download, Check },
    attrs: { 'stroke-width': 1.85, 'aria-hidden': 'true' },
  })
const number = (n: number) => String(n).padStart(2, '0')
const title = (c: Car) => c.code + (c.variant ? ` · ${c.variant.slice(-2)}` : '')
const rail = $('#rail'),
  stage = $('.stage')
let filter: string, list: Car[], car: Car
let view: Viewer | undefined
let transfer: AbortController | undefined
let serial = 0

// Position once on open or resize. The panel scales from the actual badge.
function position(trigger: HTMLButtonElement) {
  const panel = trigger.popoverTargetElement as HTMLElement
  const above = trigger.id === 'filter'
  const rect = (above ? trigger : $('header')).getBoundingClientRect()
  const anchor = (trigger.querySelector('.plate') || trigger).getBoundingClientRect()
  const distance = (above ? innerHeight - rect.top : rect.bottom) + (above ? 10 : 6)
  panel.style[above ? 'bottom' : 'top'] = `${distance}px`
  let room = innerHeight - distance - 16
  if (panel.classList.contains('service')) {
    // Leave the chooser clear unless the viewport is too short to show a few stops.
    const toStrip = $('footer').getBoundingClientRect().top - distance - 12
    room = Math.min(room, Math.max(244, toStrip))
  }
  panel.style.maxHeight = `${room}px`
  panel.style.setProperty('--center', `${anchor.left + anchor.width / 2}px`)
}
function disclosure(trigger: HTMLButtonElement) {
  const panel = trigger.popoverTargetElement as HTMLElement
  trigger.setAttribute('aria-expanded', 'false')
  panel.addEventListener('beforetoggle', (event) => {
    const open = (event as ToggleEvent).newState === 'open'
    if (open) {
      view?.stop()
      position(trigger)
    }
    trigger.setAttribute('aria-expanded', String(open))
  })
  panel.addEventListener('toggle', (event) => {
    if ((event as ToggleEvent).newState === 'open') panel.scrollTop = 0
  })
}
disclosure($<HTMLButtonElement>('#heading'))
disclosure($<HTMLButtonElement>('#filter'))
window.addEventListener('resize', () => {
  const active = document.querySelector<HTMLButtonElement>('[popovertarget][aria-expanded=true]')
  if (active) position(active)
})
// Keyboard navigation and Escape are immediate, even midway through a press.
document.addEventListener('keydown', () => document.body.toggleAttribute('data-keyboard', true), true)
document.addEventListener('pointerdown', () => document.body.removeAttribute('data-keyboard'), true)
// The browser dismisses the previous popover before dispatching click.
// Switching lines in place should not replay the card entrance.
$('#routes').addEventListener('pointerdown', (event) => {
  const panel = (event.target as Element).closest<HTMLButtonElement>('.line')?.popoverTargetElement
  if (!panel) return
  const current = document.querySelector('#routes :popover-open')
  panel.toggleAttribute('data-switch', !!current && current !== panel)
})

function strip() {
  const byLine = filter.startsWith('line-')
  rail.innerHTML = list
    .map((c) => {
      const archive = byLine && c.group === 'Archive'
      return `
    <button data-car="${c.id}" aria-label="${c.name} ${title(c)} ${c.number}${archive ? ', archive' : ''}">
      <img alt="" src="./previews/${c.id}.webp" draggable="false">
      <span>${title(c)}${archive ? '<small>Archive</small>' : ''}</span>
    </button>`
    })
    .join('')
  updatePicker(filter)
}

function highlight() {
  const idx = list.indexOf(car)
  const capacity = Number(getComputedStyle(rail).getPropertyValue('--n'))
  $('#prev').hidden = $('#next').hidden = list.length <= capacity
  $('.count').innerHTML = `<strong>${number(idx + 1)}</strong> / ${number(list.length)}`
  const current = rail.children[idx] as HTMLElement
  for (const entry of rail.children) entry.setAttribute('aria-pressed', String(entry === current))
  const x = current.offsetLeft
  if (x < rail.scrollLeft || x + current.offsetWidth > rail.scrollLeft + rail.clientWidth)
    rail.scrollLeft = x + current.offsetWidth / 2 - rail.clientWidth / 2
}

const station = (stop: string) => `<span lang="de">${stop.replaceAll('/', '/<wbr>')}</span>`
type Era = (typeof snapshots)[number] | undefined
function addLine(routes: HTMLElement, c: Car, line: string, era: Era) {
  const { year, branches } = routeFor(c, line)
  const name = `${c.group === 'Archive' ? 'Former line' : 'Line'} ${line}`
  const showYear = year !== 2026 || (era && era[0] !== year)
  const start =
    branches.length === 1
      ? `<b>${station(branches[0][0])}</b>`
      : `<div class="branches" role="group" aria-label="Starting stop">
        ${branches.map(([stop]) => `<button lang="de">${stop}</button>`).join('')}
      </div>`
  routes.insertAdjacentHTML(
    'beforeend',
    `
    <button class="line" popovertarget="line-${line}" aria-label="${name}" data-line="${line}">
      <span>${line}</span>
    </button>
    <section class="service" id="line-${line}" popover aria-label="${name}, ${year} route">
      <div class="terminal">${start}</div>
      <div class="journey">
        <button class="stop-toggle" aria-expanded="false" aria-controls="stops-${line}">
          <span aria-live="polite"></span>${icon('chevron-down')}
          ${showYear ? `<small>${year} route</small>` : ''}
        </button>
        <ol class="stops" id="stops-${line}" role="list" tabindex="0" inert
          aria-label="Intermediate stops on ${line}"></ol>
      </div>
      <b class="terminal">${station(branches[0].at(-1)!)}</b>
    </section>`,
  )

  const panel = routes.lastElementChild as HTMLElement
  const options = panel.querySelectorAll<HTMLButtonElement>('.branches button')
  const toggle = panel.querySelector<HTMLButtonElement>('.stop-toggle')!
  let stops = panel.querySelector<HTMLElement>('.stops')!
  function chooseBranch(index: number) {
    options.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)))
    const intermediate = branches[index].slice(1, -1)
    toggle.querySelector('span')!.textContent = `${intermediate.length} intermediate stops`
    // A flick can still be scrolling when the user changes branches. Keep
    // that momentum on the old scroll container, away from the new stops.
    if (stops.hasChildNodes()) {
      const next = stops.cloneNode(false) as HTMLElement
      stops.replaceWith(next)
      stops = next
    }
    stops.innerHTML = intermediate.map((stop) => `<li>${station(stop)}</li>`).join('')
  }
  function expand(open: boolean) {
    if (open) stops.scrollTop = 0
    toggle.setAttribute('aria-expanded', String(open))
    stops.inert = !open
  }
  chooseBranch(0)
  options.forEach((button, i) => {
    button.onclick = () => {
      if (button.getAttribute('aria-pressed') === 'false') chooseBranch(i)
    }
  })
  toggle.onclick = () => expand(stops.inert)
  toggle.onkeydown = (event) => {
    if (event.key === 'ArrowDown' && !stops.inert) {
      event.preventDefault()
      stops.focus()
    }
  }
  panel.addEventListener('beforetoggle', (event) => {
    if ((event as ToggleEvent).newState === 'open') expand(false)
  })
  disclosure(panel.previousElementSibling as HTMLButtonElement)
}

function describe(c: Car) {
  const tag = c.name.endsWith(c.code) ? '' : title(c)
  const label = `${c.name}${tag ? ' ' + tag : ''}`
  document.title = `${label} · Berlin Tram Archive`
  $('#heading').setAttribute('aria-label', `${label} details`)
  $('#name').textContent = c.name
  $('#variant').hidden = !tag
  $('#variant').textContent = tag
  const era = snapshots.find(([year]) => year === Number(filter))
  const stats: [label: string, value: string | number][] = [
    ['Length', `${c.length} m`],
    ['Width', `${c.width.toFixed(2)} m`],
    ['Sections', c.sections],
    ['Direction', c.oneWay ? 'One-way' : 'Bidirectional'],
    ['Doors', `${c.doors} ${c.oneWay ? 'on the right' : 'per side'}`],
    ['Track gauge', `${Math.round(c.gauge * 1000)} mm`],
    ['Manufacturer', c.maker],
    ['Car number', c.number],
  ]
  $('#details').innerHTML = `
    <p class="story">${c.story}</p>
    <dl>${stats.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl>
    ${era ? `<h2>${era[0]} · ${era[1]}</h2><p>${era[2]}</p>` : ''}
    <p>${c.family === 'gt' ? 'Length over extended couplers: 28.27 m. ' : ''}${c.note || 'Reconstructed from published dimensions and photographs. Some surfaces, running gear and interior details are estimated.'}</p>
    <div class="links">
      <a href="${c.ref}" target="_blank" rel="noreferrer">Reference ${icon('arrow-up-right')}</a>
      <a href="./models/${c.id}.glb" download>${icon('download')} 3D model (.glb)</a>
    </div>`

  const routes = $('#routes')
  routes.classList.toggle('former', c.group === 'Archive')
  routes.replaceChildren()
  for (const line of c.lines) addLine(routes, c, line, era)
  highlight()
  paint()
}

async function select(c: Car, { reset = false, home = false } = {}) {
  const ticket = ++serial
  transfer?.abort()
  view?.stop()
  transfer = new AbortController()
  const { signal } = transfer
  const bytes = view?.cache.has(c.id) ? undefined : fetchModel(c.id, signal)
  car = c
  if (!home) history.replaceState(null, '', tramPath(c.id, filter))
  updateMetadata(home ? null : c)
  describe(c)
  // Keep the last rendered frame during swaps so the camera never cuts
  // from a close-up to a loading still and back.
  const proof = `./previews/${c.id}-${stage.clientHeight > stage.clientWidth ? 'portrait' : 'large'}.webp`
  if (!view?.current) $<HTMLImageElement>('#proof').src = proof
  stage.classList.add('loading')
  $('#notice').hidden = true
  try {
    const [data, module] = await Promise.all([bytes, view ? null : import('./viewer.ts')])
    if (ticket !== serial) return
    view ??= new module!.Viewer($<HTMLCanvasElement>('canvas'))
    if ((await view.show(c, { data, compare: !reset, signal })) && ticket === serial) {
      stage.classList.add('rendered')
      stage.classList.remove('loading')
    }
  } catch (e) {
    if (ticket !== serial) return
    console.error(e)
    $<HTMLImageElement>('#proof').src = proof
    stage.classList.remove('rendered')
    $('#notice').hidden = false
    $('#notice').textContent = 'Still preview · 3D could not load. Check WebGL or reload the page.'
  }
}

function switchBy(dir: number) {
  if (list.length === 1) return
  void select(list[(list.indexOf(car) + dir + list.length) % list.length])
}
const updatePicker = setupPicker($<HTMLButtonElement>('#filter'), (which) => {
  if (which === filter) return
  filter = which
  list = selection(filter)
  strip()
  void select(list.includes(car) ? car : list[0])
})
$('#prev').onclick = () => switchBy(-1)
$('#next').onclick = () => switchBy(1)
rail.addEventListener('click', (e) => {
  const target = (e.target as Element).closest<HTMLElement>('[data-car]')
  if (target) {
    const next = list.find((c) => c.id === target.dataset.car)!
    void select(next, { reset: car === next })
  }
})
rail.addEventListener(
  'wheel',
  (e) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.preventDefault()
      rail.scrollLeft += e.deltaY
    }
  },
  { passive: false },
)
document.addEventListener('keydown', (e) => {
  if (document.querySelector(':popover-open') || e.altKey || e.ctrlKey || e.metaKey) return
  const k = e.key.toLowerCase()
  if (e.shiftKey && e.target === $('canvas') && k.startsWith('arrow') && view) {
    e.preventDefault()
    view.stop()
    view.turn(
      k === 'arrowleft' ? -28 : k === 'arrowright' ? 28 : 0,
      k === 'arrowup' ? 28 : k === 'arrowdown' ? -28 : 0,
    )
    view.draw()
    return
  }
  if (k === 'arrowright' || k === 'arrowleft') {
    e.preventDefault()
    switchBy(k === 'arrowright' ? 1 : -1)
  }
  if (k === '+' || k === '=') view?.zoom(1.25)
  if (k === '-') view?.zoom(0.8)
  if (k === 'r') view?.preset()
  if (k === 'f' || (k === 'escape' && document.body.classList.contains('expanded'))) {
    if (!document.body.classList.toggle('expanded')) highlight()
  }
})
function openLink() {
  const link = readLink(new URL(location.href))
  document.querySelector<HTMLElement>(':popover-open')?.hidePopover()
  filter = link.filter
  list = selection(filter)
  strip()
  void select(link.car || list[0], { home: !link.car })
}
window.addEventListener('resize', highlight)
// Back and Forward can cross an upgraded legacy fragment with no hash left.
window.addEventListener('popstate', openLink)
openLink()
