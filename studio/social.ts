import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'
import type { Plugin } from 'vite'
import { fileURLToPath } from 'node:url'
import { cars, type Car } from '../src/fleet.ts'
import { metadata, reviewPath, tramPath } from '../src/links.ts'

const inter = fileURLToPath(
  import.meta.resolve('@fontsource-variable/inter/files/inter-latin-wght-normal.woff2'),
)
GlobalFonts.registerFromPath(inter, 'Card')

// Use the same transparent vehicle prints as the loading screen. Leave the
// raised pantograph clear of the title and put route badges opposite the cab.
async function card(car: Car) {
  const image = await loadImage(`public/previews/${car.id}-large.webp`)
  const canvas = createCanvas(1280, 640)
  const ctx = canvas.getContext('2d')
  const ink = '#191a19'
  const red = '#d51f35'
  const ground = ctx.createRadialGradient(614, 653, 0, 614, 653, 790)
  ground.addColorStop(0, '#dedfdd')
  ground.addColorStop(0.5, '#edeef0')
  ground.addColorStop(1, '#f6f6f4')
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, 1280, 640)
  const scale = car.id === 'ubl' || car.id === 'artic' ? 0.97 : car.length >= 28 ? 0.94 : 1
  const x = car.id === 'gotha' ? 60 : car.id === 'artic' ? 10 : 0
  const y = car.length >= 30 ? 28 : 14
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(image, 640 + x - 720 * scale, 320 + y - 316 * scale, 1440 * scale, 632 * scale)

  function badge(
    text: string,
    left: number,
    top: number,
    width: number,
    height: number,
    color: string,
    background: string,
    outline = false,
  ) {
    ctx.beginPath()
    ctx.roundRect(left, top, width, height, 7)
    ctx.fillStyle = background
    ctx.fill()
    if (outline) {
      ctx.lineWidth = 3
      ctx.strokeStyle = color
      ctx.stroke()
    }
    ctx.fillStyle = color
    ctx.textAlign = 'center'
    ctx.fillText(text, left + width / 2, top + height / 2 + 10)
  }
  const right = ['f8e', 'f6e', 'gt98', 'gt99', 'gtz98', 'gtz99', 'mgt', 'artic'].includes(car.id)
  const plate = car.name.includes(car.code) ? car.number : `${car.code} · ${car.number}`
  ctx.font = '760 26px Card'
  ctx.letterSpacing = '-0.8px'
  const width = Math.ceil(ctx.measureText(plate).width) + 28
  ctx.font = '720 72px Card'
  ctx.letterSpacing = '-4.32px'
  const nameWidth = ctx.measureText(car.name).width
  const left = right ? 1224 - width - 22 - nameWidth : 56
  ctx.fillStyle = ink
  ctx.fillText(car.name, left, 106)
  ctx.font = '760 26px Card'
  ctx.letterSpacing = '-0.8px'
  badge(plate, Math.round(left + nameWidth + 22), 54, width, 52, ink, '#ffca0a')
  const former = car.group === 'Archive'
  const start = car.oneWay ? 56 : 1224 - car.lines.length * 84 + 8
  for (const [i, line] of car.lines.entries()) {
    badge(line, start + i * 84, 539, 76, 47, former ? red : 'white', former ? 'white' : red, former)
  }
  return canvas.encode('png')
}

function escape(value: string) {
  return value.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;')
}

// Use the finished Vite HTML so all pages reference the same hashed bundles.
function page(html: string, tags: Record<string, string>) {
  return html
    .replace(/<title>.*?<\/title>/, () => `<title>${escape(tags['og:title'])}</title>`)
    .replace(/(<link rel="canonical" href=")[^"]*/, (_, prefix: string) => prefix + tags['og:url'])
    .replace(
      /(<meta\s+(?:name|property)="([^"]+)"\s+content=")[^"]*/g,
      (original, prefix: string, key: string) =>
        Object.hasOwn(tags, key) ? prefix + escape(tags[key]) : original,
    )
}

export function socialPages(): Plugin {
  const pages = new Map<string, { template: string; tags: Record<string, string> }>()
  const images = new Map<string, Car>()
  for (const car of cars) {
    pages.set(tramPath(car.id), { template: 'index.html', tags: metadata(car) })
    pages.set(reviewPath(car.id), { template: 'review.html', tags: metadata(car, true) })
    images.set(`/og${tramPath(car.id)}.png`, car)
  }
  return {
    name: 'tram-social-pages',
    enforce: 'post',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const path = req.url!.split('?')[0]
        const entry = pages.get(path)
        if (entry) req.url = '/' + entry.template
        if (!images.has(path)) return next()
        try {
          res.setHeader('Content-Type', 'image/png')
          res.end(await card(images.get(path)!))
        } catch (error) {
          next(error)
        }
      })
    },
    transformIndexHtml(html, { originalUrl }) {
      const entry = pages.get(originalUrl?.split('?')[0] ?? '')
      return entry ? page(html, entry.tags) : html
    },
    async generateBundle(_, bundle) {
      for (const [path, { template, tags }] of pages) {
        const entry = bundle[template]
        if (entry?.type !== 'asset') throw Error(`Missing ${template}`)
        const source = page(String(entry.source), tags)
        this.emitFile({ type: 'asset', fileName: path.slice(1) + '.html', source })
      }
      for (const [path, car] of images) {
        this.emitFile({ type: 'asset', fileName: path.slice(1), source: await card(car) })
      }
    },
  }
}
