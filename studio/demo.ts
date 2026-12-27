// Capture the real M4 picker and studio. Drive the camera at fixed times
// so shader compilation and model loading never cost a frame in the demo.
import { execFileSync } from 'node:child_process'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { createServer } from 'vite'

const fps = 48
const dir = await mkdtemp(join(tmpdir(), 'tram-demo-'))
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' })
let browser
try {
  await server.listen()
  browser = await chromium.launch({ channel: 'chrome' })
  const page = await browser.newPage({
    viewport: { width: 1160, height: 720 },
    deviceScaleFactor: 1.5,
    reducedMotion: 'reduce',
  })
  // Expose the camera only in this Playwright page.
  await page.route('**/src/app.ts*', async (route) => {
    const response = await route.fetch()
    await route.fulfill({ response, body: (await response.text()) + '\nwindow.camera = () => view' })
  })
  await page.goto(server.resolvedUrls!.local[0] + 'urbanliner?line=M4')
  await page.waitForSelector('.stage.rendered:not(.loading)')
  await page.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(
      [...document.querySelectorAll<HTMLImageElement>('#rail img')].map((image) => image.decode()),
    )
    const v = window.camera()
    const ease = (x: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2
    window.pose = (time: number) => {
      // Start and finish on a full tram. Match both windscreens at the cut.
      const t = time < 4 ? time : 8 - time
      const move = ease((t - 1.25) / 1.7)
      const arc = ease((t - 0.18) / 3.65)
      // Approach both cabs from the door side of the one-way GT6O.
      const wide = v.car!.oneWay ? 0.96 : 1.17
      const yaw = -Math.PI + wide + (1.27 - wide) * arc - 0.36 * Math.sin(Math.PI * arc)
      const pitch = 0.099 + 0.062 * Math.sin(Math.PI * arc) - 0.05 * arc
      Object.assign(v.state, { yaw, pitch, zoom: 1, dx: 0, dy: 0 })
      if (move) {
        const point = v.camera.position.clone().set(1.7 - v.car!.length / 2, 1.72, 0)
        v.draw({ point, span: v.car!.oneWay ? 4.42 : 4.24 })
        const { zoom, dx, dy } = v.state
        Object.assign(v.state, { zoom: 1 + (zoom - 1) * move, dx: dx * move, dy: dy * move })
      }
      v.draw()
    }
  })
  for (let frame = 0; frame < 8 * fps; frame++) {
    if (frame === 4 * fps) {
      await page.locator('[data-car=gt6o]').click()
      await page.waitForSelector('.stage.rendered:not(.loading)')
    }
    await page.evaluate((t) => window.pose(t), frame / fps)
    await page.screenshot({ path: join(dir, `${frame}.png`) })
  }
  const encode = (...args: string[]) =>
    execFileSync('ffmpeg', ['-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
  const frames = ['-framerate', String(fps), '-i', join(dir, '%d.png')]
  encode(
    ...frames,
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '19',
    '-pix_fmt',
    'yuv420p',
    '-movflags',
    '+faststart',
    'docs/demo.mp4',
  )
  encode(
    ...frames,
    '-vf',
    'fps=12,scale=754:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=160[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle',
    '-loop',
    '0',
    join(dir, 'demo.gif'),
  )
  execFileSync('gifsicle', ['-O2', '--lossy=45', join(dir, 'demo.gif'), '-o', 'docs/demo.gif'])
} finally {
  await browser?.close()
  await server.close()
  await rm(dir, { recursive: true, force: true })
}
