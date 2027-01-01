import assert from 'node:assert/strict'
import { readFile, stat } from 'node:fs/promises'
import { gunzipSync, zstdDecompressSync } from 'node:zlib'
import { chromium, type Browser, type Page } from 'playwright'
import { validateBytes } from 'gltf-validator'
import { build, createServer } from 'vite'
import { selection, cars, history, lines, type Rating } from '../src/fleet.ts'
import { readLink, tramPath, reviewPath } from '../src/links.ts'
import { routeFor } from '../src/routes.ts'
import { layout } from './layout.ts'
import { prepareFleet } from './build.ts'
import { filterGeometry } from '../src/model.ts'
import data from '../src/ratings.json' with { type: 'json' }

const ratings = data as unknown as Record<string, Rating>

// The parts of the glTF JSON chunk that the checks read.
interface Primitive {
  material: number
  attributes: { POSITION: number; COLOR_0?: number }
}
interface Gltf {
  asset: { copyright: string }
  materials: { name: string; alphaMode?: string; doubleSided?: boolean }[]
  scenes: { extras: { axles: number[] } }[]
  nodes: { name: string }[]
  meshes: { name: string; primitives: Primitive[] }[]
  accessors: { count: number; normalized?: boolean; min: number[] }[]
  buffers: unknown[]
  images: { bufferView?: number; uri?: string }[]
}

assert.equal(cars.length, 18)
assert.deepEqual(new Set(Object.keys(ratings)), new Set(cars.map((car) => car.id)))
assert.equal(new Set(selection()).size, cars.length)
assert.deepEqual(new Set(selection(2026)), new Set(cars.filter((c) => c.group !== 'Archive')))
assert.equal(lines.length, 23)
for (const line of lines) {
  const matches = selection(`line-${line}`)
  assert.deepEqual(new Set(matches), new Set(cars.filter((c) => c.lines.includes(line))))
  const firstArchive = matches.findIndex((c) => c.group === 'Archive')
  if (firstArchive !== -1) assert.ok(matches.slice(firstArchive).every((c) => c.group === 'Archive'))
}
for (const family of new Set(cars.map((c) => c.family)))
  assert.deepEqual(
    new Set(selection(`model-${family}`)),
    new Set(cars.filter((c) => c.family === family)),
  )
for (const [year] of history) {
  const era = selection(year)
  assert.equal(era.length, new Set(era).size)
  assert.ok(era.every(Boolean))
  assert.equal(
    era.some((c) => c.id === 'kt4'),
    year < 2021,
  )
  assert.equal(
    era.some((c) => c.id === 'ubl'),
    year === 2026,
  )
  assert.equal(
    era.some((c) => c.id === 'f6e'),
    year === 2011,
  )
}
async function checkBlender() {
  const data = zstdDecompressSync(await readFile('blender/Berlin Tram Archive.blend'))
  assert.equal(data.toString('ascii', 0, 7), 'BLENDER')
  for (const path of ['/Users/', '/home/', '/private/var/', '/tmp/', '.baku/', '.study/', '\\Users\\'])
    assert.equal(data.includes(path), false, `Local path in Blender file: ${path}`)
}
await checkBlender()
const notice = await readFile('public/NOTICE.txt', 'utf8')
for (const library of ['three', 'lucide', '@fontsource-variable/inter']) {
  const license = await readFile(`node_modules/${library}/LICENSE`, 'utf8')
  assert.ok(notice.includes(license.trim()), `Update ${library} in NOTICE.txt`)
}
function checkImage(card: Buffer) {
  assert.deepEqual([card.readUInt32BE(16), card.readUInt32BE(20)], [1280, 640])
  assert.ok(card.length < 1_000_000)
}
checkImage(await readFile('public/og.png'))

async function checkLinks() {
  const site = 'https://tram.christianrotzoll.com'
  assert.equal(tramPath('ubl', 'line-M4'), '/urbanliner?line=M4')
  assert.equal(tramPath('gt6o', 'line-M4'), '/gt6o?line=M4')
  assert.equal(tramPath('f8z', 'model-flex'), '/f8z?model=flexity')
  assert.equal(tramPath('gotha', 'Archive'), '/gotha?fleet=archive')
  assert.equal(tramPath('f6e', '2011'), '/f6e?year=2011')
  assert.equal(readLink(new URL('/urbanliner?year=1997', site)).filter, 'all')
  // Inspect the built HTML before any viewer JavaScript can run.
  const result = await build({ logLevel: 'silent', build: { write: false } })
  if (!('output' in result)) throw Error('Expected a single build output')
  const { output } = result
  const files = new Map(
    output.flatMap((file) => (file.type === 'asset' ? [['/' + file.fileName, file.source]] : [])),
  )
  function checkPreview(page: string, description: string) {
    const html = String(files.get(`${page}.html`))
    const tag = (key: string) => html.match(new RegExp(`"${key}"\\s+content="([^"]+)"`))?.[1]
    const title = tag('og:title')
    assert.ok(title && title.length <= 28, page)
    assert.equal(tag('twitter:title'), title)
    for (const key of ['description', 'og:description', 'twitter:description'])
      assert.equal(tag(key), description, page)
    assert.doesNotMatch(`${title} ${description} ${tag('og:image:alt')}`, /\b3D\b/i)
    return title
  }
  checkPreview('/index', `${cars.length} trams · ${lines.length} lines`)
  checkPreview('/review', `${cars.length} trams · 5 angles`)
  assert.equal(checkPreview('/gt6o', '26.8 m · 3 sections'), 'GT6O 1201')
  assert.equal(checkPreview('/gotha', '10.9 m · 1 section'), 'Gothawagen 31')
  const cards: Buffer[] = []
  for (const car of cars) {
    const path = tramPath(car.id)
    const image = `/og${path}.png`
    const card = Buffer.from(files.get(image)!)
    checkImage(card)
    assert.ok(!cards.some((other) => card.equals(other)), `Duplicate preview: ${image}`)
    cards.push(card)
    for (const page of [path, reviewPath(car.id)]) {
      const html = String(files.get(`${page}.html`))
      const unit = car.sections === 1 ? 'section' : 'sections'
      checkPreview(page, `${car.length} m · ${car.sections} ${unit}`)
      assert.ok(html.includes(`rel="canonical" href="${site}${page}"`))
      assert.ok(html.includes(`property="og:url" content="${site}${page}"`))
      for (const tag of ['property="og:image"', 'name="twitter:image"'])
        assert.ok(html.includes(`${tag} content="${site}${image}"`), page)
      for (const tag of ['og:title', 'twitter:title', 'og:image:alt', 'twitter:image:alt'])
        assert.match(html, new RegExp(`"${tag}"\\s+content="[^"]*${car.number}`), page)
    }
    const filters = [
      'all',
      car.group,
      `model-${car.family}`,
      ...car.lines.map((line) => `line-${line}`),
      ...history.filter(([year]) => selection(year).includes(car)).map(([year]) => String(year)),
    ]
    for (const filter of filters) {
      const link = new URL(tramPath(car.id, filter), site)
      assert.equal(link.pathname, path)
      assert.deepEqual(readLink(link), { car, filter })
      assert.deepEqual(readLink(new URL(`/#${car.id}/${filter}`, site)), { car, filter })
    }
  }
  console.log(`Checked ${cards.length} distinct social images, static metadata and filter URLs.`)
}
await prepareFleet()
await checkLinks()
let totalWeb = 0,
  totalEditable = 0
for (const car of cars) {
  const [before, critique, after, changes, remaining] = ratings[car.id]
  for (const rating of [before, after])
    assert.ok(Number.isFinite(rating) && rating >= 1 && rating <= 5, `${car.id}: invalid rating`)
  for (const note of [critique, changes, remaining])
    assert.ok(typeof note === 'string' && note.trim(), `${car.id}: missing review`)
  const glb = await readFile(`public/models/${car.id}.glb`)
  const report = await validateBytes(glb)
  assert.equal(
    report.issues.numErrors + report.issues.numWarnings,
    0,
    `${car.id}: ${JSON.stringify(report.issues.messages.slice(0, 3))}`,
  )
  const scene = JSON.parse(glb.toString('utf8', 20, 20 + glb.readUInt32LE(12))) as Gltf
  assert.match(scene.asset.copyright, /CC BY 4\.0/)
  const packed = await readFile(`public/streams/${car.id}.bin`)
  const web = filterGeometry(gunzipSync(packed), true)
  const check = await validateBytes(web)
  const decoded = JSON.parse(
    new TextDecoder().decode(web.subarray(20, 20 + new DataView(web.buffer).getUint32(12, true))),
  ) as Gltf
  totalWeb += packed.length
  totalEditable += glb.length
  assert.equal(check.issues.numErrors + check.issues.numWarnings, 0, `${car.id}: invalid viewer GLB`)
  assert.equal(check.info.totalTriangleCount, report.info.totalTriangleCount)
  assert.equal(decoded.asset.copyright, scene.asset.copyright)
  assert.deepEqual(decoded.materials, scene.materials)
  assert.deepEqual(decoded.scenes[0].extras.axles, scene.scenes[0].extras.axles)
  assert.ok(scene.scenes[0].extras.axles.length >= 2)
  assert.ok(packed.length < 1_500_000, `${car.id}: model transfer budget`)
  assert.ok(check.info.drawCallCount < 200, `${car.id}: excessive draw calls`)
  assert.equal(
    decoded.meshes[0].primitives.filter((p) => decoded.materials[p.material].alphaMode === 'BLEND')
      .length,
    scene.meshes
      .flatMap((m) => m.primitives)
      .filter((p) => scene.materials[p.material].alphaMode === 'BLEND').length,
    `${car.id}: preserve transparency sorting`,
  )
  const count = (pattern: RegExp) => scene.nodes.filter((n) => pattern.test(n.name)).length
  assert.equal(count(/^Section /), car.sections)
  assert.equal(count(/^Joint /), car.sections - 1)
  assert.equal(count(/^R · Door/), car.doors)
  assert.equal(count(/^L · Door/), car.oneWay ? 0 : car.doors)
  assert.equal(count(/^Driver/), car.oneWay ? 1 : 2)
  assert.ok(count(/^Saloon · seating/) > 0)
  assert.equal(count(/windscreen wiper$/), 2)
  assert.equal(count(/· coupler$/), ['tatra', 'gotha'].includes(car.family) ? 2 : 0)
  assert.equal(count(/Collector · folded/), car.family === 'gt' && !car.oneWay ? 1 : 0)
  assert.equal(count(/Diamond collector/), car.family === 'gotha' ? 1 : 0)
  assert.equal(
    scene.materials.some((m) => m.name.startsWith('blind ')),
    car.family === 'gotha',
  )
  const glass = scene.materials.filter((m) => m.alphaMode === 'BLEND')
  assert.ok(glass.length >= 2 && glass.every((m) => m.doubleSided))
  const parts = scene.meshes.flatMap((m) => m.primitives)
  const shaded = new Set(parts.filter((p) => p.attributes.COLOR_0 !== undefined).map((p) => p.material))
  assert.ok(shaded.size, `${car.id}: missing baked shading`)
  for (const { attributes, material } of parts) {
    if (!shaded.has(material)) continue
    const colors = scene.accessors[attributes.COLOR_0!]
    assert.ok(
      colors?.normalized && colors.count === scene.accessors[attributes.POSITION].count,
      `${car.id}: missing vertex colours on shared material ${scene.materials[material].name}`,
    )
  }
  const lowest = (primitives: Primitive[]) =>
    Math.min(...primitives.map((p) => scene.accessors[p.attributes.POSITION].min[1]))
  assert.ok(Math.abs(lowest(parts)) < 1e-5, `${car.id}: rail contact`)
  for (const m of scene.meshes.filter((m) => m.name.startsWith('Running gear')))
    assert.ok(Math.abs(lowest(m.primitives)) < 1e-5, `${car.id}: ${m.name} floats`)
  assert.equal(scene.buffers.length, 1)
  assert.ok(scene.images.every((img) => img.bufferView !== undefined && !img.uri))
  const g = layout(car)
  for (const s of [-1, 1])
    for (const door of g.doorSet(s)) {
      assert.ok(Math.abs(door.x) + door.width / 2 <= car.length / 2 - g.depth)
      assert.ok(g.joints.every((j) => Math.abs(j - door.x) >= door.width / 2 + g.gap / 2))
    }
  for (const suffix of ['', '-large', '-portrait'])
    assert.ok((await stat(`public/previews/${car.id}${suffix}.webp`)).size > 500)
  assert.equal(car.gauge, car.lines.includes('88') ? 1 : 1.435)
  assert.ok(car.lines.length && new Set(car.lines).size === car.lines.length)
  for (const line of car.lines) {
    const { year, branches } = routeFor(car, line)
    assert.equal(year < 2026, car.group === 'Archive')
    assert.equal(branches.length, ['M1', 'M4'].includes(line) ? 2 : 1)
    assert.equal(new Set(branches.map(([first]) => first)).size, branches.length)
    for (const stops of branches) {
      assert.equal(stops.at(-1), branches[0].at(-1))
      assert.ok(stops.length > 2 && stops.every((stop) => stop.trim()))
      assert.equal(stops.length, new Set(stops).size, `${car.id} ${line}: repeated stop`)
    }
  }
}
assert.ok(totalWeb < 17_000_000 && totalEditable < 95_000_000)
console.log(`Fleet: ${totalWeb} bytes for the viewer, ${totalEditable} editable.`)
assert.equal(cars.flatMap((c) => c.lines).length, 47)
const stopsFor = (id: string, line: string) => {
  const car = cars.find((c) => c.id === id)!
  return routeFor(car, line).branches[0]
}
assert.equal(stopsFor('f8z', 'M5').at(-1), 'S+U Hauptbahnhof')
assert.equal(stopsFor('f6e', 'M5').at(-1), 'S Hackescher Markt')
assert.equal(stopsFor('kt4', 'M6')[0], 'S Marzahn')
assert.equal(stopsFor('gtz98', 'M10')[0], 'Eberswalder Straße')
assert.equal(stopsFor('gamma', '87').length, 10)
assert.equal(stopsFor('mgt', '88').length, 20)
console.log(
  `Validated ${cars.length} GLBs, doors, sections, seating, previews and ${history.length} year selections.`,
)

const server = await createServer({ server: { port: 5194, host: '127.0.0.1' }, logLevel: 'error' })
await server.listen()
let browser
try {
  browser = await chromium.launch({
    channel: 'chrome',
    args: ['--mute-audio', ...(process.env.CI ? ['--enable-unsafe-swiftshader'] : [])],
  })
  const p = await browser.newPage({ viewport: { width: 1366, height: 810 }, reducedMotion: 'reduce' })
  // frame() reads the canvas after it has been composited.
  await p.addInitScript(() => {
    type GetContext = (
      this: HTMLCanvasElement,
      type: string,
      options?: object,
    ) => RenderingContext | null
    // oxlint-disable-next-line typescript/unbound-method -- .call below supplies the canvas.
    const getContext = HTMLCanvasElement.prototype.getContext as GetContext
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      options?: object,
    ) {
      return getContext.call(this, type, { ...options, preserveDrawingBuffer: true })
    } as typeof HTMLCanvasElement.prototype.getContext
  })
  const failures: string[] = []
  p.on('pageerror', (err) => failures.push(err.message))
  p.on('console', (m) => {
    // SwiftShader reports this driver warning even on the first frame in CI.
    // Keep application warnings, other driver messages and all console errors.
    if (
      process.env.CI &&
      m.type() === 'warning' &&
      m.args().length === 0 &&
      /^\[\.WebGL-0x[\da-f]+\]GL Driver Message .*: GPU stall due to ReadPixels\b/.test(m.text())
    )
      return
    if (['warning', 'error'].includes(m.type())) failures.push(m.text())
  })
  p.on('response', (r) => {
    if (r.status() >= 400) failures.push(`${r.status()} ${r.url()}`)
  })
  p.setDefaultTimeout(12000)
  const click = (selector: string) => p.locator(selector).click()
  const checkCard = async (id: string | null = null, review = false) => {
    const url = (await p.getAttribute('link[rel=canonical]', 'href'))!
    assert.equal(await p.getAttribute('meta[property="og:url"]', 'content'), url)
    assert.equal(new URL(url).protocol, 'https:')
    const path = id ? tramPath(id) : ''
    assert.equal(new URL(url).pathname, review ? `/review${path}` : path || '/')
    const image = new URL(`/og${path}.png`, url).href
    for (const tag of ['property="og:image"', 'name="twitter:image"'])
      assert.equal(await p.getAttribute(`meta[${tag}]`, 'content'), image)
  }
  const ready = async (id: string) => {
    await p.waitForSelector(`.stage:not(.loading)`)
    assert.equal(await p.locator('#rail [aria-pressed=true]').getAttribute('data-car'), id)
    assert.equal(await p.locator('#notice').isVisible(), false)
    assert.equal(await p.locator('i[data-lucide]').count(), 0)
  }
  const frame = () =>
    p
      .locator('canvas')
      .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL('image/webp', 0.3).slice(-2000))
  const checkHeader = async () => {
    const aligned = await p.locator('header').evaluate(async (header) => {
      await document.fonts.ready
      const name = header.querySelector('#name')!.getBoundingClientRect()
      const stacked = getComputedStyle(header).flexDirection === 'column'
      return [...header.querySelectorAll('.plate, .line span')].every((badge) => {
        const rect = badge.getBoundingClientRect()
        return (
          Math.abs(rect.height - name.height) < 0.1 &&
          (Math.abs(rect.top - name.top) < 0.1 || (stacked && badge.closest('.line'))) &&
          rect.right <= innerWidth &&
          badge.closest('button')!.getBoundingClientRect().height >= 44
        )
      })
    })
    assert.ok(aligned, `Header misaligned at ${p.viewportSize()!.width}px`)
  }
  await p.goto(server.resolvedUrls!.local[0])
  await ready('f8z')
  await checkCard()
  await checkHeader()
  assert.deepEqual(
    await p.evaluate(() =>
      performance
        .getEntriesByType('resource')
        .filter((r) => /\/(streams|models)\//.test(r.name))
        .map((r) => new URL(r.name).pathname),
    ),
    ['/streams/f8z.bin'],
  )
  assert.equal(await p.locator('nav, .toolbar, [data-view], [data-walk], #hint').count(), 0)
  assert.equal(await p.locator(':popover-open').count(), 0)
  assert.equal(await p.locator('#heading .lucide-chevron-down, header a:visible').count(), 0)
  assert.equal(await p.locator('#heading .lucide-info').count(), 1)
  assert.equal(await p.locator('text=Where to see it').count(), 0)
  await p.goto(server.resolvedUrls!.local[0] + '#ubl/line-M4')
  await p.waitForURL('**/urbanliner?line=M4')
  await ready('ubl')
  await checkCard('ubl')
  await p.goBack()
  await ready('f8z')
  await checkCard()
  await p.locator('#heading').focus()
  await p.keyboard.press('Enter')
  assert.equal(await p.locator('#details:popover-open').count(), 1)
  assert.equal(await p.locator('#details').evaluate((el) => el.getAnimations().length), 0)
  await p.keyboard.press('Escape')
  assert.equal(await p.locator(':popover-open').count(), 0)
  const initial = await frame()
  const bounds = (await p.locator('canvas').boundingBox())!
  await p.mouse.move(bounds.width / 2, bounds.y + bounds.height / 2)
  await p.mouse.down()
  await p.mouse.move(bounds.width / 2 + 120, bounds.y + bounds.height / 2 + 40, { steps: 4 })
  await p.mouse.up()
  const rotated = await frame()
  assert.notEqual(rotated, initial)
  await p.locator('canvas').dblclick()
  assert.notEqual(await frame(), rotated)
  await p.keyboard.press('r')
  assert.equal(await frame(), initial)
  await p.keyboard.press('f')
  assert.equal(await p.locator('footer').isVisible(), false)
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('footer').isVisible(), true)

  // Follow the line with the keyboard, then change branch without closing it.
  await p.locator('[data-line=M4]').focus()
  await p.keyboard.press('Enter')
  const m4 = p.locator('#line-M4')
  const toggle = m4.locator('.stop-toggle')
  const stops = m4.locator('.stops')
  assert.equal(await toggle.innerText(), '23 intermediate stops')
  await toggle.focus()
  await p.keyboard.press('Enter')
  assert.equal(await stops.evaluate((el) => el.getAnimations().length), 0)
  await p.keyboard.press('ArrowDown')
  assert.equal(await stops.evaluate((el) => document.activeElement === el), true)
  const ends = () =>
    m4.locator('.terminal').evaluateAll((els: HTMLElement[]) => els.map((el) => el.offsetTop))
  const beforeScroll = await ends()
  // Wait for the expanded list to paint before sending native scroll input.
  const firstStops = await stops.screenshot()
  await stops.press('End')
  await p.waitForFunction(() => {
    const list = document.querySelector('#stops-M4')!
    return list.scrollTop > 0 && list.scrollTop + list.clientHeight >= list.scrollHeight - 1
  })
  assert.ok(!firstStops.equals(await stops.screenshot()), 'End did not change the visible stops')
  assert.deepEqual(await ends(), beforeScroll)
  await m4.getByRole('button', { name: 'Zingster Straße' }).click()
  assert.equal(await toggle.innerText(), '22 intermediate stops')
  assert.equal(await stops.locator('li').first().textContent(), 'Zingster Straße/Ribnitzer Straße')
  assert.equal(await stops.evaluate((el) => el.scrollTop), 0)
  await m4.getByRole('button', { name: 'Falkenberg' }).click()
  const box = (await stops.boundingBox())!
  await p.mouse.move(box.x + 80, box.y + 50)
  await p.mouse.wheel(0, 250)
  await p.waitForFunction(() => document.querySelector('#stops-M4')!.scrollTop > 0)
  assert.deepEqual(await ends(), beforeScroll)
  await p.keyboard.press('Escape')
  assert.equal(await frame(), initial)
  for (const car of selection()) {
    await ready(car.id)
    assert.equal(await p.textContent('#name'), car.name)
    assert.equal(await p.locator(':popover-open').count(), 0)
    assert.deepEqual(await p.locator('#routes .line').allInnerTexts(), car.lines)
    assert.equal(await p.locator('#routes .line:visible').count(), car.lines.length)
    assert.equal(await p.locator('#routes .terminal:visible').count(), 0)
    assert.equal(await p.locator('#routes .sighting, #routes a').count(), 0)
    assert.doesNotMatch((await p.locator('#routes').textContent())!, /spotted|photo|fleet roster/i)
    assert.equal(await p.locator('a[href*="google.com"]').count(), 0)
    await click('#heading')
    assert.equal(await p.locator('#details').isVisible(), true)
    const stat = (name: string) =>
      p.locator('#details dl div').filter({ hasText: name }).locator('dd').textContent()
    assert.equal(await stat('Manufacturer'), car.maker)
    assert.equal(await stat('Sections'), String(car.sections))
    assert.equal(await p.getAttribute('[download]', 'href'), `./models/${car.id}.glb`)
    for (const line of car.lines) {
      const button = `[data-line="${line}"]`
      await click(button)
      assert.equal(await p.getAttribute(button, 'aria-expanded'), 'true')
      assert.equal(await p.locator(':popover-open').count(), 1)
      const panel = p.locator(`#line-${line}:popover-open`)
      const { year, branches } = routeFor(car, line)
      const control = panel.locator('.stop-toggle')
      const list = panel.locator('.stops')
      assert.equal(await control.getAttribute('aria-expanded'), 'false')
      assert.equal(await list.evaluate((el: HTMLElement) => el.inert && !el.clientHeight), true)
      assert.equal(await control.getAttribute('aria-controls'), await list.getAttribute('id'))
      assert.deepEqual(
        await panel.locator('small').allTextContents(),
        year < 2026 ? [`${year} route`] : [],
      )
      await control.click()
      assert.equal(await control.getAttribute('aria-expanded'), 'true')
      for (const [i, branch] of branches.entries()) {
        if (i) await panel.locator('.branches button').nth(i).click()
        const from = panel.locator('.terminal b, .branches [aria-pressed=true]')
        assert.equal(await from.textContent(), branch[0])
        assert.equal(await panel.locator('b.terminal').textContent(), branch.at(-1))
        assert.equal(
          await control.locator('span').textContent(),
          `${branch.length - 2} intermediate stops`,
        )
        assert.deepEqual(await list.locator('li').allTextContents(), branch.slice(1, -1))
        assert.ok(
          await list.evaluate(
            (el: HTMLElement) => !el.inert && el.clientHeight > 0 && el.scrollTop === 0,
          ),
        )
      }
      await control.click()
      assert.equal(await list.evaluate((el: HTMLElement) => el.inert && !el.clientHeight), true)
    }
    await p.keyboard.press('Escape')
    assert.equal(await p.locator(':popover-open').count(), 0)
    await click('#next')
  }
  await ready('f8z')
  await click('#prev')
  await ready('gtz99')
  const pick = async (page: string, id: string) => {
    await click('#filter')
    await click(`[data-open="${page}"]`)
    await click(`[data-filter="${id}"]`)
    assert.equal(await p.locator(':popover-open').count(), 0)
    assert.equal(await p.getAttribute('#groups [aria-pressed=true]', 'data-filter'), id)
  }
  const railIds = () =>
    p.locator('#rail button').evaluateAll((buttons) => buttons.map((b) => b.dataset.car))
  await click('#filter')
  assert.equal(await p.locator('#groups button:visible').count(), 5)
  await click('[data-open=line]')
  assert.deepEqual(await p.locator('#groups .options button:visible').allTextContents(), lines)
  await click('[data-back]:visible')
  assert.equal(await p.locator('[data-open=line]:focus').count(), 1)
  await p.keyboard.press('Enter')
  await p.keyboard.press('Tab')
  await p.keyboard.press('Tab')
  await p.keyboard.press('Enter')
  await ready('gtz99')
  assert.equal(await p.locator('#filter:focus span').textContent(), 'Line M4')
  assert.deepEqual(await railIds(), ['f8z', 'gt6u', 'ubl', 'gt6o', 'gtn', 'gtz99'])
  assert.equal(await p.locator('#rail small').count(), 2)
  assert.equal(await p.locator('.step:visible').count(), 0)
  assert.equal(p.url(), server.resolvedUrls!.local[0] + 'gt6z-99?line=M4')
  await p.reload()
  await ready('gtz99')
  assert.equal(await p.locator('#rail button').count(), 6)
  // Previously shared fragments still open the same tram and upgrade the address.
  for (const [id, filter] of [
    ['gotha', '2024'],
    ['ubl', 'line-M4'],
    ['gt6o', 'line-M4'],
    ['gtz99', 'line-M4'],
  ]) {
    await p.goto(`${server.resolvedUrls!.local[0]}#${id}/${filter}`)
    await p.waitForSelector(`#rail [data-car="${id}"][aria-pressed=true]`)
    await ready(id)
    assert.equal(await p.getAttribute('#groups [aria-pressed=true]', 'data-filter'), filter)
    assert.equal(p.url(), new URL(tramPath(id, filter), server.resolvedUrls!.local[0]).href)
    await checkCard(id)
  }
  await click('[data-line=M4]')
  assert.equal(await p.textContent('#line-M4 small'), '2013 route')
  await p.keyboard.press('Escape')
  await p.keyboard.press('ArrowRight')
  await ready('f8z')
  assert.equal(p.url(), server.resolvedUrls!.local[0] + 'f8z?line=M4')
  await checkCard('f8z')
  await p.setViewportSize({ width: 820, height: 1180 })
  await checkHeader()
  await p.waitForSelector('#next:visible')
  assert.equal(await p.locator('.step:visible').count(), 2)
  await pick('line', 'line-1')
  await ready('gtn')
  assert.deepEqual(await railIds(), ['gtn'])
  assert.equal(await p.locator('#rail small').textContent(), 'Archive')
  await pick('model', 'model-flex')
  await ready('f8z')
  assert.equal(p.url(), server.resolvedUrls!.local[0] + 'f8z?model=flexity')
  assert.equal(await p.textContent('#filter span'), 'Flexity Berlin')
  assert.deepEqual(await railIds(), ['f8z', 'f6z', 'f8e', 'f6e'])
  assert.equal(
    await p.locator('#groups [data-filter^=model-]').count(),
    new Set(cars.map((c) => c.family)).size,
  )
  for (const [year] of history) {
    await pick('year', String(year))
    assert.equal(await p.locator('#rail button').count(), selection(year).length)
    assert.equal(await p.locator('#filter span').textContent(), `Year ${year}`)
  }
  await pick('year', '2002')
  await click('[data-car="gtz98"]')
  await ready('gtz98')
  await p.reload()
  await ready('gtz98')
  assert.equal(await p.locator('#rail button').count(), 5)
  await click('[data-line=M10]')
  assert.equal(await p.textContent('#line-M10 small'), '2004 route')
  await pick('fleet', 'Regional')
  assert.equal(await p.locator('#rail button').count(), 4)
  await p.setViewportSize({ width: 320, height: 680 })
  await pick('line', 'line-87')
  assert.deepEqual(await railIds(), ['gamma', 'gotha'])
  await click('#filter')
  await click('[data-filter=all]')
  await click('[data-car=gt6u]')
  await ready('gt6u')
  await checkHeader()
  const overflow = () => p.evaluate(() => document.documentElement.scrollWidth > innerWidth)
  assert.equal(await overflow(), false)
  await click('[data-line="67"]')
  assert.equal(await p.locator('#line-67:popover-open').count(), 1)
  assert.equal(await p.locator('#line-67').evaluate((el) => getComputedStyle(el).transform), 'none')
  await click('#line-67 .stop-toggle')
  const fits = () =>
    p.locator('.service:popover-open').evaluate((el) => {
      const rect = el.getBoundingClientRect()
      const list = el.querySelector('.stops')!
      return (
        rect.bottom <= innerHeight &&
        rect.left >= 0 &&
        rect.right <= innerWidth &&
        el.scrollHeight <= el.clientHeight &&
        el.scrollWidth <= el.clientWidth &&
        list.scrollWidth <= list.clientWidth &&
        list.clientHeight > 50
      )
    })
  assert.ok(await fits())
  await p.setViewportSize({ width: 568, height: 320 })
  await checkHeader()
  await click('#filter')
  for (const page of ['line', 'model', 'year', 'fleet']) {
    await click(`[data-open=${page}]`)
    assert.ok(
      await p
        .locator('#groups')
        .evaluate((el) => el.scrollWidth === el.clientWidth && el.scrollHeight === el.clientHeight),
      `Picker overflows on the ${page} page`,
    )
    await click('[data-back]:visible')
  }
  await p.keyboard.press('Escape')
  await click('[data-line=M4]')
  await click('#line-M4 .stop-toggle')
  assert.ok(await fits())
  await p.setViewportSize({ width: 320, height: 568 })
  assert.ok(await fits())
  assert.equal(await overflow(), false)
  await click('[data-line=M4]')
  assert.equal(await p.locator(':popover-open').count(), 0)
  await click('#heading')
  assert.equal(await p.locator('#details').isVisible(), true)
  await p.setViewportSize({ width: 375, height: 812 })
  await click('#heading')
  assert.equal(await p.locator(':popover-open').count(), 0)
  await p.keyboard.press('ArrowLeft')
  await ready('f8z')
  console.log(
    'Checked all 18 trams and 47 line badges, branches, scrolling, camera interaction, filters, keyboard navigation and narrow viewports.',
  )
  await p.goto(server.resolvedUrls!.local[0] + 'review')
  await checkCard(null, true)
  await p.goto(server.resolvedUrls!.local[0] + 'review#gotha/nose')
  await p.waitForURL('**/review/gotha?view=nose')
  await checkCard('gotha', true)
  const checkReview = async (id: string, view: string) => {
    const url = `${id}-${view}.webp`
    await p.waitForFunction(
      (file) =>
        [...document.images].every((img) => img.src.endsWith(file) && img.complete && img.naturalWidth),
      url,
    )
    const pair = await p.locator('figure img').evaluateAll((els) =>
      (els as HTMLImageElement[]).map((img) => ({
        src: img.getAttribute('src'),
        fullSize: img.closest('a')!.getAttribute('href'),
        size: [img.naturalWidth, img.naturalHeight],
      })),
    )
    assert.equal(pair.length, 2)
    assert.deepEqual(pair[0].size, pair[1].size)
    for (const [i, run] of ['before', 'after'].entries()) {
      assert.equal(pair[i].src, `/review/${run}/${url}`)
      assert.equal(pair[i].fullSize, pair[i].src)
    }
    assert.equal(await p.getAttribute('#open', 'href'), tramPath(id))
    assert.equal(p.url(), new URL(reviewPath(id, view), server.resolvedUrls!.local[0]).href)
    assert.equal(await p.getAttribute('nav [aria-current=true]', 'data-id'), id)
    assert.equal(await p.getAttribute('#views [aria-pressed=true]', 'data-angle'), view)
    assert.equal(await overflow(), false)
  }
  await checkReview('gotha', 'nose')
  await p.selectOption('select', 'mgt')
  await checkReview('mgt', 'nose')
  await p.reload()
  await checkReview('mgt', 'nose')
  await checkCard('mgt', true)
  await p.setViewportSize({ width: 1366, height: 810 })
  assert.equal(await p.locator('nav a').count(), cars.length)
  for (const { id, number } of cars) {
    await click(`nav [data-id="${id}"]`)
    for (const view of ['cab', 'end', 'side', 'roof', 'nose']) {
      await click(`#views [data-angle="${view}"]`)
      await checkReview(id, view)
    }
    assert.equal(await p.textContent('mark'), number)
    const [before, critique, after, changes, remaining] = ratings[id]
    assert.deepEqual(await p.locator('figure p, #remaining span').allTextContents(), [
      critique,
      changes,
      remaining,
    ])
    assert.deepEqual(
      await p.locator('figure h2 span').allTextContents(),
      [before, after].map((n) => `${n.toFixed(1)} / 5`),
    )
  }
  await click('#open')
  await ready(cars.at(-1)!.id)
  assert.deepEqual(failures, [])
  console.log('Checked all 90 image pairs, mobile selection and the link back to the selected tram.')
  await checkCamera(browser, server.resolvedUrls!.local[0])
} finally {
  await browser?.close()
  await server.close()
}

async function checkCamera(browser: Browser, url: string) {
  const page = await browser.newPage({
    viewport: { width: 1100, height: 690 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(5000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    // Stale handles after a lost context show up as driver warnings.
    if (/WebGL|INVALID_/.test(m.text()) && ['warning', 'error'].includes(m.type())) errors.push(m.text())
  })
  await page.goto(url + 'studio/preview.html')
  await page.evaluate(async () => {
    const { Viewer } = await import('/src/viewer.ts')
    const { cars } = await import('/src/fleet.ts')
    document.body.style.margin = '0'
    const el = document.querySelector('canvas')!
    el.style.cssText = 'display:block;width:100vw;height:100dvh;touch-action:none'
    const v = (window.viewer = new Viewer(el))
    window.showCar = (id) =>
      v.show(
        cars.find((c) => c.id === id)!,
        { compare: true },
      )
    await window.showCar('f8z')
    window.cab = () => {
      const screen = v.camera.position.clone().set(-20, 1.8, 0).project(v.camera)
      return [((1 + screen.x) * v.width) / 2, ((1 - screen.y) * v.height) / 2]
    }
  })
  const state = () => page.evaluate(() => viewer.state)
  const summary = () =>
    page.evaluate(() => {
      const hit = viewer.pick()
      return {
        yaw: viewer.state.yaw,
        pitch: viewer.state.pitch,
        span: hit!.span,
        fromEnd: viewer.car!.length / 2 + hit!.point.x,
      }
    })
  const [x, y] = await page.evaluate(() => cab())
  await page.mouse.dblclick(x, y)
  const a = await summary()
  assert.ok(Math.abs(a.span - 2.05) < 0.02 && Math.abs(a.fromEnd) < 0.1, JSON.stringify(a))
  assert.ok(await page.evaluate(() => viewer.renderer.info.render.calls < 200 && !viewer.focus))
  await page.evaluate(() => showCar('gt6u'))
  const b = await summary()
  assert.equal(a.yaw, b.yaw)
  assert.equal(a.pitch, b.pitch)
  assert.ok(Math.abs(a.span - b.span) < 0.12 && Math.abs(b.fromEnd) < 0.2, JSON.stringify(b))
  await page.keyboard.down('Alt')
  await page.mouse.move(550, 340)
  await page.mouse.down()
  await page.mouse.move(590, 363, { steps: 4 })
  await page.mouse.up()
  await page.keyboard.up('Alt')
  const c = await summary()
  assert.notEqual(c.yaw, b.yaw)
  assert.ok(Math.abs(c.span - b.span) < 0.15 && Math.abs(c.fromEnd) < 0.25, JSON.stringify(c))
  // The collector moves from the central section to the front of the GT6.
  const collector = await page.evaluate(async () => {
    await showCar('f8z')
    viewer.preset()
    Object.assign(viewer.state, { yaw: 0, pitch: 0.065 })
    viewer.draw()
    function tip() {
      const { panto, height } = viewer.shape!
      return viewer.camera.position
        .clone()
        .set(panto - 0.37, height + 2.172, 0)
        .project(viewer.camera)
    }
    const p = tip()
    viewer.inspect(p.x / 2, -p.y / 2)
    await showCar('gt6u')
    const next = tip()
    return { zoom: viewer.state.zoom, offset: Math.hypot(next.x, next.y) }
  })
  assert.ok(collector.zoom > 5 && collector.offset < 0.2, JSON.stringify(collector))
  const visible = await page.evaluate(async () => {
    await showCar('ubl')
    const { renderer, shadow, state, canvas } = viewer
    // Exclude the studio shadow when looking for a visible piece of tram.
    shadow!.material.visible = false
    const gl = renderer.getContext()
    const pixels = new Uint8Array(canvas.width * canvas.height * 4)
    for (const [yaw, pitch, dx, dy] of [
      [-1.57, 0.01, -20, 20],
      [-1.07, 0.15, 20, -20],
      [0, 0.01, 20, 20],
    ]) {
      Object.assign(state, { zoom: 14, yaw, pitch, dx, dy })
      viewer.draw()
      gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, pixels)
      if (!pixels.some((a, i) => i % 4 === 3 && a)) return false
    }
    return true
  })
  assert.ok(visible, 'Extreme pans lost the tram')
  await page.evaluate(async () => {
    await showCar('f8z')
    viewer.preset()
  })
  await page.setViewportSize({ width: 390, height: 810 })
  await page.waitForFunction(() => viewer.width === 390)
  await page.evaluate(() => viewer.preset())
  const finger = await page.evaluate(() => cab())
  const cdp = await page.context().newCDPSession(page)
  // Give the gestures a consistent timeline even when rendering takes longer than a tap.
  const start = Date.now() / 1000
  type Finger = { x: number; y: number; id: number }
  type TouchType = 'touchStart' | 'touchMove' | 'touchEnd'
  const touch = (ms: number, type: TouchType, touchPoints: Finger[] = []) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints, timestamp: start + ms / 1000 })
  const twice = async (ms: number, x: number, y: number) => {
    for (const time of [ms, ms + 160]) {
      await touch(time, 'touchStart', [{ x, y, id: 0 }])
      await touch(time + 60, 'touchEnd')
    }
  }
  await twice(0, ...finger)
  assert.ok((await state()).zoom > 2)
  assert.ok(Math.abs((await summary()).fromEnd) < 0.2)
  await twice(600, 195, 405)
  assert.equal((await state()).zoom, 1)
  const fingers = (...xs: number[]) => xs.map((x, id) => ({ x, y: 405, id }))
  // The lens used to change dramatically as a long tram turned end-on,
  // even though the user zoom stayed at 1.
  const lens = async () => {
    await page.waitForFunction(() => !viewer.pending)
    return page.evaluate(() => viewer.camera.zoom)
  }
  const initial = await lens()
  const yaw = (await state()).yaw
  await touch(1100, 'touchStart', fingers(120))
  for (const [i, x] of [152, 185, 265, 36].entries()) {
    await touch(1180 + 80 * i, 'touchMove', fingers(x))
    assert.equal(await lens(), initial)
  }
  await touch(1460, 'touchEnd')
  assert.notEqual((await state()).yaw, yaw)
  // The sides can now reach outside the screen. Pan along the tram at
  // constant scale, then pinch in far enough to see the whole length.
  await touch(1500, 'touchStart', fingers(95, 295))
  await touch(1580, 'touchMove', fingers(135, 335))
  assert.equal(await lens(), initial)
  assert.ok(Math.abs((await state()).dx * 390 - 40) < 1)
  await touch(1660, 'touchMove', fingers(175, 215))
  await touch(1740, 'touchEnd')
  assert.ok((await lens()) < initial)
  assert.ok(Math.abs((await state()).dx) < 0.001)
  assert.ok(await page.evaluate(() => cab()[0] > 0 && cab()[0] < viewer.width))
  await page.evaluate(() => viewer.preset())
  // Browsers report the two pointers separately. Translating both fingers
  // at minimum zoom must not turn a temporary change in distance into a pinch.
  await touch(1800, 'touchStart', fingers(145, 245))
  await touch(1880, 'touchMove', fingers(200, 300))
  await touch(1960, 'touchMove', fingers(145, 245))
  assert.equal(await lens(), initial)
  await touch(2040, 'touchMove', fingers(170, 220))
  await touch(2120, 'touchMove', fingers(95, 295))
  await touch(2200, 'touchEnd')
  await page.waitForFunction(() => !viewer.pending)
  assert.ok(Math.abs((await state()).zoom - 2) < 0.03)
  assert.ok(await page.evaluate(() => !viewer.points.size && !viewer.motion))
  // Keep the 270 ms focus move in progress even on software-rendered CI.
  await page.clock.install({ time: new Date(0) })
  await page.clock.pauseAt(new Date(1000))
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.evaluate(() => {
    viewer.preset()
    viewer.inspect(0, 0)
  })
  await page.clock.runFor(64)
  assert.ok(await page.evaluate(() => viewer.focus && viewer.state.zoom > 1))
  await page.mouse.move(195, 405)
  await page.mouse.down()
  assert.ok(await page.evaluate(() => !viewer.focus))
  await page.mouse.up()
  await page.clock.resume()
  // Corrupt gzip must use the normal editable file. Cancelling a selection
  // must not request the larger file.
  const requests: string[] = []
  page.on('request', (r) => {
    if (/\/models\//.test(r.url())) requests.push(new URL(r.url()).pathname)
  })
  await page.route('**/streams/gamma.bin', (route) => route.fulfill({ body: 'invalid' }))
  await page.evaluate(async () => {
    const { fetchModel } = await import('/src/model.ts')
    const controller = new AbortController()
    const pending = fetchModel('ubl', controller.signal)
    controller.abort()
    await pending.catch((e) => {
      if (e.name !== 'AbortError') throw e
    })
    await showCar('gamma')
  })
  assert.deepEqual(requests, ['/models/gamma.glb'])
  await checkContextLoss(page)
  assert.deepEqual(errors, [])
  await page.close()
  console.log('Checked detail focus, comparison, touch rotation, pan, pinch, interruption and fallback.')
}

// Backgrounded mobile tabs lose the WebGL context. Nothing else repaints an
// on-demand canvas, so it has to come back by itself.
async function checkContextLoss(page: Page) {
  const result = await page.evaluate(async () => {
    const gl = viewer.renderer.getContext()
    const preserve = gl.getContextAttributes()!.preserveDrawingBuffer
    const extension = gl.getExtension('WEBGL_lose_context')!
    const next = (name: string) =>
      new Promise<string>((resolve) =>
        // Added after the viewer's listener, so this runs after its redraw.
        viewer.canvas.addEventListener(name, () => resolve(viewer.canvas.toDataURL()), { once: true }),
      )
    const tick = () => new Promise((resolve) => setTimeout(resolve, 200))
    async function lose() {
      const lost = next('webglcontextlost')
      extension.loseContext()
      await lost
      await tick()
    }
    function restore() {
      const restored = next('webglcontextrestored')
      extension.restoreContext()
      return restored
    }
    function still(id: string) {
      return showCar(id).then(() => {
        viewer.preset()
        return viewer.canvas.toDataURL()
      })
    }
    const gotha = await still('gotha')
    const f8z = await still('f8z')
    await lose()
    const restored = (await restore()) === f8z
    // A selection made while the context is gone waits for it.
    await lose()
    let shown = false
    const pending = showCar('mgt').then(() => (shown = true))
    await tick()
    const waited = !shown
    await restore()
    await pending
    const swapped = (await still('gotha')) === gotha
    // Evict every model that lived through the loss.
    for (const id of ['ubl', 'gt6u', 'kt4']) await showCar(id)
    viewer.dispose()
    const { geometries, textures } = viewer.renderer.info.memory
    return { preserve, restored, waited, swapped, geometries, textures }
  })
  const expected = { preserve: false, restored: true, waited: true, swapped: true }
  assert.deepEqual(result, { ...expected, geometries: 0, textures: 0 })
  console.log('Checked WebGL context loss and restore, and viewer disposal.')
}
