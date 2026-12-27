import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { fetchModel } from './model.ts'
import { layout, type Layout } from '../studio/layout.ts'
import { framing } from './framing.ts'
import type { Car } from './fleet.ts'

const clamp = T.MathUtils.clamp
const tau = Math.PI * 2
const pos = new T.Vector3()
// Scratch values for draw(), which runs every frame.
const projected = new T.Vector3()
const direction = new T.Vector3()
const bounds = new T.Box2()
const corner = new T.Vector2()
const sides = [-1, 1]
// Heights of the sill and of the roof envelope used to frame the body.
const envelope = [0.03, 3.49]
const interiorBackground = new T.Color(0xe4e5e4)
const zoomKeys = ['zoom', 'dx', 'dy'] as const
function bound(camera: T.Camera, x: number, y: number, z: number) {
  pos.set(x, y, z).project(camera)
  bounds.expandByPoint(corner.set(pos.x, pos.y))
}
const lerp = T.MathUtils.lerp
const reduced = matchMedia('(prefers-reduced-motion: reduce)')

// Softboxes as [u, v, half width, half height, intensity].
const panels = [
  [0.585, 0.655, 0.135, 0.036, 3.8],
  [0.83, 0.58, 0.033, 0.125, 2.1],
  [0.272, 0.59, 0.049, 0.153, 3.1],
  [0.455, 0.65, 0.028, 0.098, 2.3],
  [0.118, 0.58, 0.093, 0.017, 3.1],
  [0.765, 0.455, 0.082, 0.008, 1.9],
  [0.32, 0.47, 0.035, 0.026, 1.25],
] as const

// A virtual photo studio, including the dark flags reflected in the windows.
// The caller owns the returned render target.
function studio(renderer: T.WebGLRenderer) {
  const W = 512,
    H = 256,
    pixels = new Float32Array(W * H * 4)
  for (let i = 0; i < W * H; i++) {
    const u = (i % W) / W,
      v = Math.floor(i / W) / H
    const h = Math.sin((v - 0.5) * Math.PI)
    let b = h < -0.08 ? 0.18 + 0.21 * -h : h < 0.035 ? 0.065 : 0.28 + Math.max(0, h) * 0.82
    if (h > 0.69) b = 1.2
    for (let j = 0; j < panels.length; j++) {
      const panel = panels[j]
      if (Math.abs(u - panel[0]) < panel[2] && Math.abs(v - panel[1]) < panel[3]) b += panel[4]
    }
    const k = i * 4
    pixels[k] = b * 0.952
    pixels[k + 1] = b * 0.984
    pixels[k + 2] = b * (h > 0.03 ? 1.06 : 1)
    pixels[k + 3] = 1
  }
  const source = new T.DataTexture(pixels, W, H, T.RGBAFormat, T.FloatType)
  source.mapping = T.EquirectangularReflectionMapping
  source.needsUpdate = true
  const gen = new T.PMREMGenerator(renderer)
  const env = gen.fromEquirectangular(source)
  source.dispose()
  gen.dispose()
  return env
}

// Smooth analytic contact shadow. Its width and end radii stay in metres.
function contact({ length: len, width: w, gauge }: Car, axles: number[] = []) {
  const geometry = new T.PlaneGeometry(len + 9, w + 9)
  // Encode the tyre contact patches once along the length of the car.
  const density = new Uint8Array(1024)
  for (let i = 0; i < density.length; i++) {
    const x = ((i + 0.5) / density.length - 0.5) * (len + 9)
    const d = Math.min(...axles.map((a) => Math.abs(a - x)))
    density[i] = Math.round(255 * (0.66 * Math.exp(-d * d * 34) + 0.34 * Math.exp(-d * d * 0.86)))
  }
  const contactMap = new T.DataTexture(density, density.length, 1, T.RedFormat)
  contactMap.minFilter = contactMap.magFilter = T.LinearFilter
  contactMap.needsUpdate = true
  const shadow = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        size: { value: new T.Vector2(len, w) },
        axleMap: { value: contactMap },
        rail: { value: gauge / 2 + 0.028 },
      },
      vertexShader: `varying vec2 p;
      void main(){p=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;uniform vec2 size;uniform sampler2D axleMap;uniform float rail;
      float falloff(vec2 q,float inset,float power) {
        vec2 a=abs(q)-size*.5+inset+.66;
        float d=max(length(max(a,0.))-.66,0.);
        return exp(-d*d*power);
      }
      void main(){
        float patchWeight=texture2D(axleMap,vec2(p.x/(size.x+9.)+.5,.5)).r;
        float dist=abs(p.y)-rail;
        float a=.46*falloff(p,.26,7.8)+.235*falloff(p-vec2(.11,.23),.19,1.42)+.115*falloff(p-vec2(.34,.48),.1,.32);
        a+=patchWeight*(.14*falloff(p,.09,5.)+.21*exp(-dist*dist*20.));
        gl_FragColor=vec4(.047,.046,.048,min(.995,a));
      }`,
    }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = -0.012
  shadow.material.addEventListener('dispose', () => contactMap.dispose())
  return shadow
}

// Shared mipmapped grain. At fleet scale this averages to neutral; at close
// range it breaks up the lacquer and the brushed hardware without shimmer.
function grainTexture() {
  const values = new Uint8Array(256 * 256)
  let seed = 9102
  for (let i = 0; i < values.length; i++) {
    seed = (seed * 16807) % 2147483647
    values[i] = seed & 255
  }
  const map = new T.DataTexture(values, 256, 256, T.RedFormat)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}
const grain = grainTexture()
const enamel = new Set([
  'taxi',
  'sun',
  'porcelain',
  'straw',
  'vanilla',
  'jade',
  'sea',
  'lime',
  'enamel',
  'piano',
])
const surface = `
  vec3 N=inverseTransformDirection(normal,viewMatrix);
  vec3 V=normalize(cameraPosition-localPoint);
  vec3 ray=reflect(-V,N);
  float fresnel=pow(1.-clamp(dot(N,V),0.,1.),4.);
  // Long luminaires reflected at a finite distance give parallax over the
  // body panels. The low dark band separates the floor from the softboxes.
  vec3 wall=localPoint+ray*6.;
  float y=wall.y+.045*sin(wall.x*1.7+wall.z*.51);
  float flag=smoothstep(.15,.55,y)*(1.-smoothstep(.76,1.3,y));
  float strip=smoothstep(1.37,1.59,y)*(1.-smoothstep(1.74,2.1,y));
  float softbox=smoothstep(2.32,2.84,y)*(1.-smoothstep(4.66,5.72,y));
  float frame=smoothstep(.05,.2,abs(fract(wall.x*.147+wall.z*.092)-.5));
`
const glazing = `
  float bank=(.021*strip+.058*softbox)*(.26+.74*frame);
  float sky=smoothstep(-.4,.56,ray.y);
  outgoingLight=outgoingLight*.51+vec3(.69,.85,.98)*(.033*sky+bank+.041*fresnel);
  outgoingLight*=1.-flag*.21;
`
const lacquer = `
  float streak=texture2D(grain,vec2(localPoint.x+localPoint.z,localPoint.y*.095)*.37).r-.5;
  float dust=1.-smoothstep(.2,.82,localPoint.y);
  outgoingLight*=1.-.058*flag-dust*(.054+.066*streak);
  outgoingLight+=vec3(.92,.97,1.)*(.018*strip+.047*softbox)*(.38+.62*frame)*(.8+1.6*fresnel);
`

// GLTFLoader builds one standard material per mesh.
type Surface = T.Mesh<T.BufferGeometry, T.MeshStandardMaterial>
const isMesh = (o: T.Object3D): o is T.Mesh => (o as T.Mesh).isMesh === true
const isSurface = (o: T.Object3D): o is Surface =>
  isMesh(o) && !Array.isArray(o.material) && 'isMeshStandardMaterial' in o.material

function prepare(object: T.Object3D) {
  const materials = new Set<T.MeshStandardMaterial>()
  object.traverse((o) => {
    if (!isSurface(o)) return
    const m = o.material
    o.castShadow = !m.transparent && !m.alphaTest
    o.receiveShadow = !m.transparent
    if (materials.has(m)) return
    materials.add(m)
    if (m.map) m.map.anisotropy = 8
    if (m.transparent) {
      m.depthWrite = false
      m.side = T.DoubleSide
      m.forceSinglePass = true
      m.envMapIntensity = 1.1
    }
    if (m.name.startsWith('display')) m.emissiveIntensity = 1.12
    if (m.name === 'taxi') m.color.set('#ffc400')
    if (m.name === 'porcelain') m.color.set('#c7cace')
    if (m.name === 'lit') m.emissiveIntensity = 0.94
    if (['aluminium', 'chrome'].includes(m.name)) m.envMapIntensity = 1.3
    // Contact darkening on the underframe, across the sill and on the
    // interior of the shell. Local geometry remains unchanged in the GLB.
    const finish = m.transparent ? 'glass' : enamel.has(m.name) ? 'paint' : 'hardware'
    m.customProgramCacheKey = () => finish
    m.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 localPoint;\n' +
        shader.vertexShader.replace(
          '#include <project_vertex>',
          `
        localPoint=(modelMatrix*vec4(transformed,1.)).xyz;
        #include <project_vertex>`,
        )
      shader.uniforms.grain = { value: grain }
      shader.fragmentShader =
        'varying vec3 localPoint; uniform sampler2D grain;\n' +
        shader.fragmentShader
          .replace(
            '#include <roughnessmap_fragment>',
            `
        #include <roughnessmap_fragment>
        vec2 uvGrain=vec2(localPoint.x+localPoint.z*.71,localPoint.y-localPoint.z*.41);
        float textureGrain=texture2D(grain,uvGrain*vec2(.93,1.82)).r-.5;
        roughnessFactor=clamp(roughnessFactor+textureGrain*.076,.06,1.);
        `,
          )
          .replace(
            '#include <opaque_fragment>',
            `
        float factor=.32+.68*smoothstep(-.06,.69,localPoint.y);
        factor*=.862+.138*smoothstep(.15,2.55,localPoint.y);
        factor*=1.+textureGrain*.035;
        outgoingLight*=factor;
        ${finish === 'hardware' ? '' : surface + (m.transparent ? glazing : lacquer)}
        #include <opaque_fragment>`,
          )
    }
  })
}

// Geometry, materials and every texture they reference.
function resources(object: T.Object3D) {
  const geometries = new Set<T.BufferGeometry>()
  const materials = new Set<T.Material>()
  const textures = new Set<T.Texture>()
  object.traverse((o) => {
    if (!isMesh(o)) return
    geometries.add(o.geometry)
    for (const material of Array.isArray(o.material) ? o.material : [o.material]) materials.add(material)
  })
  for (const material of materials)
    for (const value of Object.values(material)) if (value instanceof T.Texture) textures.add(value)
  return { geometries, materials, textures }
}

// Free GPU memory and keep the source data, so three can upload it again.
function release(object: T.Object3D) {
  const { geometries, materials, textures } = resources(object)
  for (const item of [...geometries, ...materials, ...textures]) item.dispose()
  return textures
}

// Release for good.
function dispose(object: T.Object3D) {
  for (const texture of release(object)) (texture.image as { close?: () => void } | null)?.close?.()
}

interface View {
  yaw: number
  pitch: number
  zoom: number
  dx: number
  dy: number
  walk: number
}
interface Target {
  point: T.Vector3
  span: number
}
interface Pinch extends View {
  startX: number
  startY: number
  span: number
}
export type Mode = 'orbit' | 'side' | 'front' | 'roof' | 'inside'

export interface ViewerOptions {
  // Fixed backing-store scale for scripted renders. Follows the display otherwise.
  pixelRatio?: number
}

export class Viewer {
  canvas: HTMLCanvasElement
  changed: () => void
  renderer: T.WebGLRenderer
  scene: T.Scene
  camera: T.PerspectiveCamera
  fill: T.HemisphereLight
  key: T.DirectionalLight
  loader = new GLTFLoader()
  cache = new Map<string, T.Group>()
  points = new Map<number, T.Vector2>()
  state: View = { zoom: 1, dx: 0, dy: 0, yaw: -1.08, pitch: 0.174, walk: 0 }
  mode: Mode = 'orbit'
  observe: ResizeObserver
  width = 0
  height = 0
  // Set by print scripts to fill the thumbnail.
  thumbnail = false
  spin = false
  explored = false
  minZoom = 1
  factor = 1
  // Lens held fixed during and after a touch orbit.
  orbitFactor: number | null = null
  car?: Car
  shape?: Layout
  framing?: ReturnType<typeof framing>
  current?: T.Group
  shadow?: ReturnType<typeof contact>
  glass = new Set<T.MeshStandardMaterial>()
  // Latest animation frame requests.
  frame = 0
  pending: number | null = null
  requested?: symbol
  // Gesture and animation state.
  motion: T.Vector2 | null = null
  velocity: T.Vector2 | null = null
  coast = false
  pan = false
  focus: { from: View; to: Pick<View, 'zoom' | 'dx' | 'dy'>; start: number } | null = null
  pivot: Target | null = null
  pinch: Pinch | null = null
  touch: PointerEvent | null = null
  tap: PointerEvent | null = null
  time = 0
  lastTouch?: number
  private environment: T.WebGLRenderTarget
  private fixedRatio?: number
  private listeners = new AbortController()
  // Pending while the WebGL context is lost.
  private restored?: Promise<void>
  private restore?: () => void

  constructor(canvas: HTMLCanvasElement, changed: () => void = () => {}, options: ViewerOptions = {}) {
    this.canvas = canvas
    this.changed = changed
    this.fixedRatio = options.pixelRatio
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    }))
    renderer.setPixelRatio(this.pixelRatio())
    const scene = (this.scene = new T.Scene())
    this.camera = new T.PerspectiveCamera(42, 1, 0.04, 300)
    this.environment = studio(renderer)
    scene.environment = this.environment.texture
    scene.environmentIntensity = 0.64
    this.fill = new T.HemisphereLight(0xfffcfa, 0xdedcda, 0.84)
    const key = (this.key = new T.DirectionalLight(0xfffafa, 2.17))
    // The subject never moves in the studio. Cache one shadow map per change.
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.shadowMap.autoUpdate = false
    key.castShadow = true
    key.shadow.mapSize.set(Math.min(renderer.capabilities.maxTextureSize, 4096), 1024)
    key.shadow.normalBias = 0.009
    key.shadow.bias = -0.00015
    key.shadow.radius = 3
    const rim = new T.DirectionalLight(0xf3f7ff, 1.33)
    rim.position.set(6, 4, -5.7)
    scene.add(this.fill, key, rim)
    this.observe = new ResizeObserver(() => this.resize())
    this.observe.observe(canvas)
    this.attach()
    this.watchContext()
    this.watchDensity()
    this.resize()
  }
  // Supersample 1x displays for the millimetre seams and decals.
  pixelRatio() {
    return this.fixedRatio ?? Math.min(Math.max(window.devicePixelRatio, 1.5), 2)
  }
  // Moving a window between displays changes the density but not the CSS size.
  private watchDensity() {
    matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener(
      'change',
      () => {
        this.watchDensity()
        this.resize()
      },
      { once: true, signal: this.listeners.signal },
    )
  }
  // Three restores its own GL state. Render targets come back empty, and with
  // rendering on demand nothing would repaint the canvas.
  private watchContext() {
    const { signal } = this.listeners
    this.canvas.addEventListener(
      'webglcontextlost',
      (event) => {
        event.preventDefault()
        this.restored ??= new Promise((resolve) => (this.restore = resolve))
        // Drop stale handles while GL calls are ignored.
        for (const model of this.cache.values()) release(model)
        if (this.shadow) release(this.shadow)
        grain.dispose()
        this.environment.dispose()
        this.key.shadow.dispose()
        this.key.shadow.map = null
      },
      { signal },
    )
    this.canvas.addEventListener(
      'webglcontextrestored',
      () => {
        this.environment = studio(this.renderer)
        this.scene.environment = this.environment.texture
        this.renderer.shadowMap.needsUpdate = true
        this.restore?.()
        this.restored = this.restore = undefined
        this.draw()
      },
      { signal },
    )
  }
  dispose() {
    this.requested = undefined
    this.stop()
    if (this.pending) cancelAnimationFrame(this.pending)
    this.pending = null
    this.observe.disconnect()
    this.listeners.abort()
    this.restore?.()
    for (const model of this.cache.values()) dispose(model)
    this.cache.clear()
    if (this.shadow) dispose(this.shadow)
    this.current = this.shadow = this.car = undefined
    grain.dispose()
    this.environment.dispose()
    this.key.shadow.dispose()
    this.renderer.dispose()
  }
  resize() {
    const { clientWidth, clientHeight } = this.canvas
    const ratio = this.pixelRatio()
    const dense = ratio !== this.renderer.getPixelRatio()
    if (clientWidth === this.width && clientHeight === this.height && !dense) return
    const target =
      this.current && this.mode === 'orbit' && this.state.zoom > 1.04
        ? this.pick(0, 0, Infinity)
        : undefined
    this.width = clientWidth
    this.height = clientHeight
    if (!this.height || !this.width) return
    this.orbitFactor = null
    this.state.zoom = Math.max(1, this.state.zoom)
    if (dense) this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(this.width, this.height, false)
    this.camera.aspect = this.width / this.height
    this.draw(target)
  }
  async show(
    car: Car,
    {
      compare = false,
      data,
      signal,
    }: { compare?: boolean; data?: ArrayBuffer; signal?: AbortSignal } = {},
  ) {
    const id = car.id
    const request = (this.requested = Symbol(id))
    let model = this.cache.get(id)
    if (!model) {
      model = (await this.loader.parseAsync(data ?? (await fetchModel(id, signal)), '')).scene
      if (this.requested !== request || signal?.aborted) {
        dispose(model)
        return
      }
      prepare(model)
      model.updateMatrixWorld(true)
      model.traverse((part) => {
        part.matrixAutoUpdate = false
        part.matrixWorldAutoUpdate = false
      })
      // Programs can't be built on a lost context.
      await this.restored
      if (this.requested !== request || signal?.aborted) {
        dispose(model)
        return
      }
      // Let Chrome compile new material variants in parallel while the
      // current tram (or the initial still) stays on screen.
      if (this.renderer.extensions.has('KHR_parallel_shader_compile')) {
        await this.renderer.compileAsync(model, this.camera, this.scene)
        if (this.requested !== request || signal?.aborted) {
          dispose(model)
          return
        }
      }
    }
    if (this.current === model) {
      if (!compare) this.preset()
      return true
    }
    const shape = layout(car)
    const previous = compare && this.mode === 'orbit' && this.explored ? this.comparison(shape) : null
    this.cache.delete(id)
    this.cache.set(id, model)
    if (this.current) {
      this.scene.remove(this.current, this.shadow!)
      dispose(this.shadow!)
    }
    if (this.cache.size > 3) {
      const [old, entry] = this.cache.entries().next().value!
      dispose(entry)
      this.cache.delete(old)
    }
    this.car = car
    this.shape = shape
    const axles = model.userData.axles as number[]
    this.framing = framing(shape, axles)
    this.current = model
    this.shadow = contact(car, axles)
    this.scene.add(model, this.shadow)
    const h = car.length / 2 + 1
    this.key.position.set(-7, 27, car.oneWay ? -21 : 21)
    Object.assign(this.key.shadow.camera, { left: -h, right: h, top: 9, bottom: -5, near: 18, far: 52 })
    this.key.shadow.camera.updateProjectionMatrix()
    this.renderer.shadowMap.needsUpdate = true
    this.preset('orbit', previous)
    return true
  }
  // Keep the user's angle. For a close view, preserve the detail's height
  // and distance from the nearest cab, blending into proportional placement
  // in the saloon so a short tram and a long one can be compared.
  comparison(next: Layout) {
    const car = this.car!
    const shape = this.shape!
    const { yaw, pitch, zoom } = this.state
    const target = zoom > 1.04 ? this.pick(0, 0, Infinity) : undefined
    if (target) {
      const p = target.point
      const half = car.length / 2
      const fromEnd = half - Math.abs(p.x)
      const end = Math.sign(p.x) * (next.length / 2 - fromEnd)
      if (p.y > shape.height + 0.43) {
        // A GT6 carries its collector near the cab, a UBL in the middle.
        p.x += next.panto - shape.panto
        p.y += next.height - shape.height
      } else {
        p.x = lerp(end, (p.x * next.length) / car.length, T.MathUtils.smoothstep(fromEnd, 2, 5))
      }
      p.z *= next.width / car.width
    }
    return { yaw, pitch, target }
  }
  preset(mode: Mode = 'orbit', previous: ReturnType<Viewer['comparison']> | null = null) {
    this.mode = mode
    this.stop()
    const car = this.car
    if (!car) return
    const portrait = T.MathUtils.smoothstep(this.height / this.width, 0.48, 1.21)
    const a = (car.length > 35 ? 1.07 : car.length > 25 ? 0.956 : 0.8) + 0.217 * portrait
    const views: Record<Mode, [yaw: number, pitch: number]> = {
      orbit: [car.oneWay ? a - Math.PI : -a, 0.089 + 0.104 * portrait],
      side: [car.oneWay ? Math.PI : 0, 0.009],
      front: [-Math.PI / 2, 0.016],
      roof: [0, 1.568],
      inside: [Math.PI / 2, -0.044],
    }
    const [yaw, pitch] = views[mode]
    this.state = { yaw, pitch, zoom: 1, dx: 0, dy: 0, walk: 0.066 }
    this.explored = !!previous
    if (previous) Object.assign(this.state, { yaw: previous.yaw, pitch: previous.pitch })
    this.orbitFactor = null
    this.touch = this.tap = this.pinch = null
    this.points.clear()
    this.glass = new Set()
    this.current!.traverse((o) => {
      if (isSurface(o) && o.material.transparent) {
        const m = o.material
        m.userData.originalOpacity ??= m.opacity
        this.glass.add(m)
      }
    })
    this.changed()
    this.draw(previous?.target)
  }
  stop() {
    this.spin = false
    this.motion = null
    this.coast = false
    this.focus = null
    this.pivot = null
    cancelAnimationFrame(this.frame)
    this.changed()
  }
  toggleSpin() {
    if (this.spin) {
      this.stop()
      return
    }
    if (this.mode !== 'orbit' || this.state.zoom !== 1) this.preset()
    this.spin = true
    this.motion = null
    this.changed()
    this.start()
  }
  start() {
    cancelAnimationFrame(this.frame)
    let time = performance.now()
    const animate = (now: number) => {
      const dt = clamp((now - time) / 1000, 0, 0.048)
      time = now
      if (this.focus) {
        const { from, to, start } = this.focus
        const t = clamp((now - start) / 270, 0, 1)
        const f = 1 - (1 - t) ** 3
        for (const k of zoomKeys) this.state[k] = lerp(from[k], to[k], f)
        if (t === 1) this.focus = null
      } else if (this.spin) this.state.yaw += dt * 0.235
      else if (this.motion) {
        const decay = Math.exp(-dt * 11)
        const travel = (1 - decay) / 11
        if (this.coast) {
          this.state.dx += (this.motion.x * travel) / this.width
          this.state.dy += (this.motion.y * travel) / this.height
        } else this.turn(this.motion.x * travel, this.motion.y * travel)
        this.motion.multiplyScalar(decay)
        if (this.motion.lengthSq() < 36) this.motion = null
      }
      this.draw()
      if (this.spin || this.motion || this.focus) this.frame = requestAnimationFrame(animate)
      else this.pivot = null
    }
    this.frame = requestAnimationFrame(animate)
  }
  // Coalesce high-rate trackpad and pointer events without delaying input.
  invalidate() {
    if (!this.pending) this.pending = requestAnimationFrame(() => this.draw())
  }
  draw(target: Target | null | undefined = this.pivot) {
    if (this.pending) cancelAnimationFrame(this.pending)
    this.pending = null
    if (!this.car || !this.width || !this.height) return
    const { state: s, camera: c, car, scene, renderer } = this
    const interior = this.mode === 'inside'
    const d = direction.set(
      Math.sin(s.yaw) * Math.cos(s.pitch),
      Math.sin(s.pitch),
      Math.cos(s.yaw) * Math.cos(s.pitch),
    )
    this.shadow!.visible = !interior
    // Let close inspection through a window reveal the seats and fittings.
    const close = interior ? 1 : T.MathUtils.smoothstep(s.zoom, 1.1, 3.2)
    for (const m of this.glass)
      m.opacity = lerp(m.userData.originalOpacity, m.name === 'windshield' ? 0.39 : 0.33, close)
    this.fill.intensity = interior ? 1.69 : 0.84
    c.zoom = 1
    c.clearViewOffset()
    scene.background = interior ? interiorBackground : null
    if (interior) {
      c.near = 0.04
      const high = ['gotha', 'tatra'].includes(car.family)
      const x = (s.walk - 0.5) * (car.length - 5)
      const drop = car.id === 'ktnf' ? 0.54 * (1 - T.MathUtils.smoothstep(Math.abs(x), 3.48, 4.17)) : 0
      c.position.set(x, high ? 2.16 - drop : 1.632, 0)
      c.lookAt(pos.copy(c.position).add(d))
      c.fov = clamp(84 / Math.sqrt(c.aspect), 56, 92)
      c.updateProjectionMatrix()
    } else {
      // Measure the full tram at this angle, including its roof equipment.
      const h = car.length * 0.5,
        w = car.width * 0.5
      const dist = Math.max(16, car.length * 0.968)
      // Optical zoom stays far from the vehicle. Keep depth precision for
      // millimetre seams and decals even at the far end of the 51 m car.
      c.near = Math.max(0.1, dist - h - 5)
      c.position.copy(d).multiplyScalar(dist)
      c.position.y += 1.785
      c.lookAt(0, 1.785, 0)
      c.fov = 42
      c.updateProjectionMatrix()
      c.updateMatrixWorld()
      bounds.min.set(10, 10)
      bounds.max.set(-10, -10)
      for (const i of sides)
        for (const j of sides) {
          for (const z of envelope) {
            bound(c, i * (h - 0.52), z, j * w)
            bound(c, i * (h + 0.16), z, j * w * 0.64)
          }
          bound(c, i * (h - 0.7), 2.9, j * (w + 0.31))
        }
      const px = this.shape!.panto
      for (const i of sides) bound(c, px - 0.46, 5.78, i * 1.061)
      const { x: x0, y: y0 } = bounds.min
      const { x: x1, y: y1 } = bounds.max
      const wide = this.width > 720
      const maxW = this.thumbnail ? 0.98 : wide ? 0.864 : 0.947
      const maxH = this.thumbnail ? 0.98 : this.mode === 'orbit' ? 0.89 : 0.91
      const fit = Math.min((2 * maxW) / (x1 - x0), (2 * maxH) / (y1 - y0))
      // A touch orbit keeps the lens fixed. A long tram can now extend
      // past the edges, so allow a pinch back out to the full side view.
      this.factor = this.orbitFactor ?? fit
      this.minZoom = Math.min(1, fit / this.factor)
      if (target) this.framePoint(target, (x0 + x1) / 4, -(y0 + y1) / 4)
      c.zoom = this.factor * s.zoom
      // The projected train can run diagonally across several screens.
      // Keep the focus inside its silhouette when panning past a corner.
      const coverage = s.zoom / this.minZoom
      const max = Math.max(0, coverage - 1) * 0.94
      const maxX = Math.min(max, (x1 - x0) * c.zoom * 0.25)
      const maxY = Math.min(max, (y1 - y0) * c.zoom * 0.25)
      s.dx = clamp(s.dx, -maxX, maxX)
      s.dy = clamp(s.dy, -maxY, maxY)
      if (coverage > 1.04) this.framing!.limitPan(c, s, (x0 + x1) / 4, -(y0 + y1) / 4)
      const xShift = (x0 + x1) * c.zoom * 0.25 - s.dx
      const yShift = -(y0 + y1) * c.zoom * 0.25 - s.dy + (this.thumbnail ? 0 : 0.012)
      c.setViewOffset(
        this.width,
        this.height,
        xShift * this.width,
        yShift * this.height,
        this.width,
        this.height,
      )
    }
    renderer.render(scene, c)
  }
  pick(x = 0, y = 0, tolerance = 0): Target | null {
    if (!this.current) return null
    const ray = new T.Raycaster()
    ray.setFromCamera(new T.Vector2(x * 2, -y * 2), this.camera)
    // Ray tests only run at the start of an inspection, orbit or swap.
    const hit = ray.intersectObject(this.current)[0]
    const scale = 2 / this.camera.projectionMatrix.elements[5]
    const point =
      hit?.point || (tolerance ? this.framing!.anchor(ray.ray, (tolerance * scale) / this.height) : null)
    if (!point) return null
    const depth = -point.clone().applyMatrix4(this.camera.matrixWorldInverse).z
    return { point, span: depth * scale }
  }
  // Zoom and pan so that the target keeps its screen size and position.
  framePoint({ point, span }: Target, centerX: number, centerY: number) {
    const p = projected.copy(point).project(this.camera)
    const depth = -pos.copy(point).applyMatrix4(this.camera.matrixWorldInverse).z
    const scale = (2 * depth) / (this.camera.projectionMatrix.elements[5] * span)
    const zoom = clamp((scale * this.camera.zoom) / this.factor, this.minZoom, 14)
    const k = zoom * this.factor
    const s = this.state
    s.zoom = zoom
    s.dx = (centerX - p.x / 2) * k
    s.dy = (centerY + p.y / 2) * k + 0.012
  }
  inspect(x: number, y: number) {
    if (!this.current) return
    this.stop()
    if (this.pending) this.draw()
    const s = this.state
    let to = { zoom: this.minZoom, dx: 0, dy: 0 }
    if (s.zoom < 1.3) {
      const hit = this.pick(x, y, 9)
      // Frame about two metres at the selected depth, even at the far end
      // of the Urbanliner. Keep the intended detail visible in portrait.
      const span = 2.05 / Math.min(1, this.camera.aspect)
      const zoom = hit ? clamp((s.zoom * hit.span) / span, 2.2, 14) : 2.8
      const scale = zoom / s.zoom
      to = {
        zoom,
        dx: (s.dx - x) * scale,
        dy: (s.dy - y - 0.012) * scale + 0.012,
      }
      if (!hit) to = { zoom, dx: 0, dy: 0 }
    }
    this.explored = true
    if (reduced.matches) {
      Object.assign(s, to)
      this.draw()
    } else {
      this.focus = { from: { ...s }, to, start: performance.now() }
      this.start()
    }
  }
  zoom(amount: number, x = 0, y = 0, defer = false, from: View | Pinch = this.state) {
    if (!this.current) return
    this.stop()
    this.explored = true
    const s = this.state
    if (this.mode === 'inside') {
      s.walk = clamp(from.walk + Math.log(amount) * 0.21, 0.002, 0.998)
    } else {
      const n = clamp(from.zoom * amount, Math.min(from.zoom, this.minZoom), 14),
        k = n / from.zoom
      const pinch = 'startX' in from ? from : null
      s.dx = x + (from.dx - (pinch?.startX ?? x)) * k
      s.dy = y + (from.dy - (pinch?.startY ?? y) - 0.012) * k + 0.012
      s.zoom = n
    }
    if (defer) this.invalidate()
    else this.draw()
    this.changed()
  }
  turn(x: number, y: number) {
    const s = this.state
    this.explored = true
    if (s.zoom > 1.04 && this.mode !== 'inside') this.pivot ??= this.pick(0, 0, Infinity)
    if (this.mode !== 'inside' && this.mode !== 'orbit') {
      this.mode = 'orbit'
      this.changed()
    }
    const rate =
      ((this.mode === 'inside' ? -1 : 1) * tau) /
      Math.max(this.orbitFactor ? 1200 : 700, this.width * 1.27) /
      Math.pow(Math.max(1, s.zoom), 0.22)
    s.yaw -= x * rate
    s.pitch = clamp(s.pitch + y * rate, this.mode === 'inside' ? -1.42 : 0.003, 1.569)
  }
  attach() {
    const el = this.canvas,
      points = this.points
    const anchor = (e: { clientX: number; clientY: number }): [number, number] => {
      const r = el.getBoundingClientRect()
      return [(e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5]
    }
    const span = () => {
      const [a, b] = points.values()
      return a.distanceTo(b)
    }
    const midpoint = () => {
      const [a, b] = points.values()
      return anchor({ clientX: (a.x + b.x) / 2, clientY: (a.y + b.y) / 2 })
    }
    const { signal } = this.listeners
    // Reused by every pointermove.
    const delta = new T.Vector2()
    const fling = new T.Vector2()
    el.addEventListener('contextmenu', (e) => e.preventDefault(), { signal })
    el.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        const y = e.deltaY * (e.deltaMode === 1 ? 16 : 1)
        this.zoom(Math.exp(clamp(-y * (e.ctrlKey ? 0.014 : 0.0023), -0.55, 0.55)), ...anchor(e), true)
      },
      { passive: false, signal },
    )
    const dblclick = (
      e: MouseEvent & { sourceCapabilities?: { firesTouchEvents?: boolean } | null },
    ) => {
      const sinceTouch = e.timeStamp - (this.lastTouch ?? -Infinity)
      if (e.sourceCapabilities?.firesTouchEvents || sinceTouch < 500) return
      if (this.mode === 'inside') {
        this.zoom(1.6)
        return
      }
      this.inspect(...anchor(e))
    }
    el.addEventListener('dblclick', dblclick, { signal })
    el.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.car || points.size >= 2) return
        this.stop()
        el.setPointerCapture(e.pointerId)
        points.set(e.pointerId, new T.Vector2(e.clientX, e.clientY))
        this.touch = points.size === 1 && e.pointerType === 'touch' ? e : null
        if (!this.touch) this.tap = null
        if (points.size === 2) {
          // The two pointer moves arrive separately. Measure from the start
          // so an intermediate, clamped pinch can't change a parallel pan.
          const [startX, startY] = midpoint()
          this.pinch = { ...this.state, startX, startY, span: Math.max(span(), 1) }
        }
        this.time = e.timeStamp
        this.velocity = null
        this.pan = false
      },
      { signal },
    )
    el.addEventListener(
      'pointermove',
      (e) => {
        const a = points.get(e.pointerId)
        if (!a) return
        if (this.touch) {
          if (Math.hypot(e.clientX - this.touch.clientX, e.clientY - this.touch.clientY) < 5) return
          this.touch = this.tap = null
        }
        if (this.pinch) {
          a.set(e.clientX, e.clientY)
          // Lifting one finger a little earlier must not flick the camera.
          if (points.size === 2) this.zoom(span() / this.pinch.span, ...midpoint(), true, this.pinch)
          return
        }
        delta.set(e.clientX, e.clientY).sub(a)
        a.set(e.clientX, e.clientY)
        const pan =
          this.mode !== 'inside' &&
          (e.buttons === 2 || e.shiftKey || (this.state.zoom > 1.04 && !e.altKey))
        if (pan !== this.pan) this.velocity = null
        this.pan = pan
        if (pan) {
          this.pivot = null
          this.state.dx += delta.x / this.width
          this.state.dy += delta.y / this.height
        } else {
          if (e.pointerType === 'touch' && this.mode !== 'inside') this.orbitFactor ??= this.factor
          this.turn(delta.x, delta.y)
        }
        if (!reduced.matches && (!pan || e.pointerType === 'touch')) {
          const elapsed = Math.max(4, e.timeStamp - this.time)
          const speed = delta.multiplyScalar(1000 / elapsed).clampLength(0, 820)
          this.velocity = this.velocity?.lerp(speed, 1 - Math.exp(-elapsed / 24)) ?? fling.copy(speed)
        }
        this.time = e.timeStamp
        this.invalidate()
      },
      { signal },
    )
    el.addEventListener(
      'pointerup',
      (e) => {
        if (!points.delete(e.pointerId)) return
        if (!points.size) this.pinch = null
        if (e.pointerType === 'touch') this.lastTouch = e.timeStamp
        if (this.touch && e.timeStamp - this.touch.timeStamp < 260) {
          if (
            this.tap &&
            e.timeStamp - this.tap.timeStamp < 350 &&
            Math.hypot(e.clientX - this.tap.clientX, e.clientY - this.tap.clientY) < 30
          ) {
            this.tap = null
            this.inspect(...anchor(e))
          } else this.tap = e
        }
        this.touch = null
        if (!points.size && e.timeStamp - this.time < 60 && !reduced.matches && this.velocity) {
          this.coast = this.pan
          this.motion = this.velocity
          this.start()
        } else if (!points.size && this.pivot) {
          if (this.pending) this.draw()
          this.pivot = null
        }
      },
      { signal },
    )
    const cancel = (e: PointerEvent) => {
      if (!points.delete(e.pointerId)) return
      if (!points.size) this.pinch = null
      this.touch = this.tap = this.velocity = this.pivot = null
    }
    el.addEventListener('pointercancel', cancel, { signal })
    el.addEventListener('lostpointercapture', cancel, { signal })
  }
}
