// Render the same meshes, shaders and lighting as the viewer into transparent
// catalogue prints. No external images are loaded.
import { chromium } from 'playwright'
import { createServer } from 'vite'
import { mkdir, writeFile } from 'node:fs/promises'
import { cars } from '../src/fleet.ts'
import type { Mode } from '../src/viewer.ts'

const server = await createServer({ server: { port: 5193, host: '127.0.0.1' }, logLevel: 'error' })
await server.listen()
let browser
try {
  browser = await chromium.launch({ channel: 'chrome', headless: true })
  const page = await browser.newPage({ viewport: { width: 1500, height: 800 } })
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) console.log(m.text().slice(0, 320))
  })
  await page.goto(server.resolvedUrls!.local[0] + 'studio/preview.html')
  await page.evaluate(async () => {
    const { Viewer } = await import('/src/viewer.ts')
    window.view = new Viewer(document.querySelector('canvas')!, () => {}, { pixelRatio: 1 })
  })
  await mkdir('public/previews', { recursive: true })
  await mkdir('.study', { recursive: true })
  for (const car of cars.filter(
    (c) => process.argv.length < 3 || process.argv.slice(2).includes(c.id),
  )) {
    const images = await page.evaluate(async (car) => {
      const { view: v } = window
      function print(mode: Mode, w: number, h: number, thumb = false) {
        v.canvas.style.cssText = `width:${w}px;height:${h}px`
        v.thumbnail = thumb
        v.resize()
        v.preset(mode)
        if (thumb) {
          v.state.yaw = -1.174
          v.state.pitch = 0.094
          v.draw()
        }
        return v.canvas.toDataURL('image/webp', 0.94).split(',')[1]
      }
      await v.show(car)
      const pics: Record<string, string> = {
        thumb: print('orbit', 450, 195, true),
        large: print('orbit', 1440, 632),
        portrait: print('orbit', 720, 1090),
      }
      if (car.id === 'f8z' || car.id === 'gt98') {
        pics.front = print('front', 690, 640)
        pics.inside = print('inside', 980, 544)
      }
      return pics
    }, car)
    for (const [k, image] of Object.entries(images)) {
      const path =
        k === 'thumb'
          ? `public/previews/${car.id}.webp`
          : k === 'large' || k === 'portrait'
            ? `public/previews/${car.id}-${k}.webp`
            : `.study/${car.id}-${k}.webp`
      await writeFile(path, Buffer.from(image, 'base64'))
    }
    console.log('Rendered', car.id)
  }
} finally {
  await browser?.close()
  await server.close()
}
