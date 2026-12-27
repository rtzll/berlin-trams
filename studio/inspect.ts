// Repeatable details at a fixed scale, using the viewer's materials and lighting.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { cars } from '../src/fleet.ts'
import { layout } from './layout.ts'

const [run = 'proof', ...ids] = process.argv.slice(2)
const dir = `.study/${run}`
await mkdir(dir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5194 }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  page.on('pageerror', console.error)
  await page.goto(server.resolvedUrls!.local[0] + 'studio/preview.html')
  await page.evaluate(async () => {
    const { Viewer } = await import('/src/viewer.ts')
    window.v = new Viewer(document.querySelector('canvas')!, () => {}, { pixelRatio: 1 })
    v.observe.disconnect()
  })
  for (const car of cars.filter((c) => !ids.length || ids.includes(c.id))) {
    const { half, openings, panto, bogies } = layout(car)
    const side = car.oneWay ? -1 : 1
    // View, width, height, target X/Y, camera direction, vertical field in m, glazing zoom
    type Shot = [
      key: string,
      width: number,
      height: number,
      x: number,
      y: number,
      direction: [number, number, number],
      span: number,
      zoom: number,
    ]
    const shots: Shot[] = [
      ['cab', 864, 864, 1.03 - half, 1.81, [-1, 0.13, 0.62 * side], 4.35, 1],
      ['end', 640, 800, half - 0.2, 1.82, [1, 0.03, -0.15 * side], 4.13, 2.8],
      ['side', 1320, 720, (openings[0] + bogies[0]) / 2, 1.69, [-0.12, 0.04, -1], 3.93, 3.4],
      ['roof', 1160, 680, panto, 4.04, [0.41, 0.91, 1], 4.47, 1],
      ['nose', 1060, 580, -half, 1.05, [-1, 0.08, 0.045], 1.65, 3.4],
    ]
    const photos = await page.evaluate(
      async ({ car, shots }) => {
        await v.show(car)
        const { camera: c, renderer, scene, canvas } = v
        return Object.fromEntries(
          shots.map(([key, w, h, x, y, dir, span, zoom]) => {
            canvas.style.cssText = `width:${w}px;height:${h}px`
            v.state.zoom = zoom
            v.resize()
            c.clearViewOffset()
            c.near = 2
            c.zoom = 1
            c.fov = (360 / Math.PI) * Math.atan(span / 24)
            c.position.set(...dir).setLength(12)
            c.position.x += x
            c.position.y += y
            c.lookAt(x, y, 0)
            c.updateProjectionMatrix()
            renderer.render(scene, c)
            return [key, canvas.toDataURL('image/webp', 0.96).split(',')[1]]
          }),
        )
      },
      { car, shots },
    )
    for (const [view, image] of Object.entries(photos))
      await writeFile(`${dir}/${car.id}-${view}.webp`, Buffer.from(image, 'base64'))
    console.log(car.id)
  }
} finally {
  await browser.close()
  await server.close()
}
