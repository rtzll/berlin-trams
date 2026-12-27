import { history, lines, selection } from './fleet.ts'

const families: Record<string, string> = {
  mgt: 'Duewag MGT6D',
  flex: 'Flexity Berlin',
  artic: 'ForCity Smart',
  gotha: 'Gothawagen',
  gt: 'GT6N',
  gamma: 'Moderus Gamma',
  tatra: 'Tatra',
  urban: 'Urbanliner',
}
const pages: Record<string, [id: string, label: string][]> = {
  line: lines.map((line): [string, string] => [`line-${line}`, line]),
  model: Object.entries(families).map(([id, name]) => [`model-${id}`, name]),
  year: history.map(([year, title]) => [String(year), title]),
  fleet: [
    ['BVG', 'BVG fleet'],
    ['Regional', 'Regional'],
    ['Archive', 'Archive'],
  ],
}
const prefix: Record<string, string> = { year: 'Year ', line: 'Line ' }

function option(page: string, [id, label]: [string, string]) {
  const check = '<i data-lucide="check"></i>'
  if (page === 'line') return `<button data-filter="${id}" aria-label="Line ${label}">${label}</button>`
  if (page === 'year') return `<button data-filter="${id}"><b>${id}</b>${label}${check}</button>`
  const count = selection(id).length
  return `<button data-filter="${id}" aria-label="${label}, ${count} ${count === 1 ? 'tram' : 'trams'}">${label}${check}<small>${count}</small></button>`
}

export function setupPicker(trigger: HTMLButtonElement, choose: (filter: string) => void) {
  const panel = trigger.popoverTargetElement as HTMLElement
  panel.innerHTML = `
    <div data-page="main">
      <button data-filter="all">All trams<i data-lucide="check"></i></button>
      ${Object.keys(pages)
        .map(
          (page) => `
        <button data-open="${page}">By ${page}<small></small><i data-lucide="chevron-right"></i></button>`,
        )
        .join('')}
    </div>
    ${Object.entries(pages)
      .map(
        ([page, entries]) => `
      <div data-page="${page}" hidden>
        <button data-back aria-label="By ${page}, back to filters"><i data-lucide="chevron-left"></i>By ${page}</button>
        <div class="options" role="group" aria-label="By ${page}">
          ${entries.map((entry) => option(page, entry)).join('')}
        </div>
      </div>`,
      )
      .join('')}`

  function show(page: string) {
    for (const section of panel.children as HTMLCollectionOf<HTMLElement>)
      section.hidden = section.dataset.page !== page
    panel.scrollTop = 0
  }
  panel.addEventListener('beforetoggle', (event) => {
    if (event.newState === 'open') show('main')
  })
  panel.addEventListener('click', (event) => {
    const button = (event.target as Element).closest('button')
    if (!button) return
    const { open, filter } = button.dataset
    if (filter) {
      panel.hidePopover()
      choose(filter)
    } else if (open) {
      show(open)
      panel.querySelector<HTMLElement>(`[data-page="${open}"] [data-back]`)!.focus()
    } else {
      const page = button.parentElement!.dataset.page!
      show('main')
      panel.querySelector<HTMLElement>(`[data-open="${page}"]`)!.focus()
    }
  })

  return function update(filter: string) {
    let title = 'All trams'
    for (const button of panel.querySelectorAll<HTMLElement>('[data-filter]'))
      button.setAttribute('aria-pressed', String(button.dataset.filter === filter))
    for (const [page, entries] of Object.entries(pages)) {
      const active = entries.find(([id]) => id === filter)
      const value = active && (page === 'year' ? filter : active[1])
      panel.querySelector(`[data-open="${page}"] small`)!.textContent = value || ''
      if (value) title = (prefix[page] || '') + value
    }
    trigger.querySelector('span')!.textContent = title
    trigger.setAttribute('aria-label', `Filter trams: ${title}`)
  }
}
