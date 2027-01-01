// Runs in Baku's Blender session. The caller supplies absolute paths and an
// ordered manifest. Keep each vehicle in its own scene at the same origin.
const { root, manifest, save, proof } = params
const prefix = 'Tram · '
const first = manifest[0]
if (!first) throw Error('Missing tram manifest')
const staging = C.scene
if (D.scenes.length !== 1 || D.objects.length > 0) throw Error('Start with an empty Blender session.')

function link(collection: Baku.Group, name: string, data: object) {
  const o = D.objects.new(name, data)
  collection.objects.link(o)
  return o
}
function studio(scene: Baku.Scene, car: (typeof manifest)[number], collection: Baku.Group) {
  const L = car.length,
    w = car.width / 2
  const v = car.oneWay ? 1 : -1
  const dist = Math.max(18, L)
  const eye = Vector([-dist * 1.04, v * dist * 0.73, 2 + dist * 0.157])
  const rot = Vector([0, 0, 1.9]).sub(eye).to_track_quat('-Z', 'Y')
  const cam = link(collection, 'Portrait · ' + car.code, D.cameras.new(car.code))
  cam.location = eye
  cam.rotation_euler = rot.to_euler()
  scene.camera = cam
  const aspect = 2.1
  const proj: [number, number][] = []
  function add(x: number, y: number, z: number) {
    const p = rot.inverted().matmul(Vector([x, y, z]).sub(eye))
    proj.push([p.x / -p.z, p.y / -p.z])
  }
  for (const s of [-1, 1])
    for (const t of [-1, 1]) {
      for (const z of [0, 3.54]) add(s * (L / 2 + 0.24), t * w, z)
      add(s * (L / 2 - 1), t * (w + 0.35), 2.71)
    }
  for (const t of [-1, 1]) add(car.panto - 0.34, t * 1.1, 5.91)
  const X = proj.map((p) => p[0]),
    Y = proj.map((p) => p[1])
  const k = 0.875 / Math.max(Math.max(...X) - Math.min(...X), aspect * (Math.max(...Y) - Math.min(...Y)))
  cam.data.lens = 36 * k
  cam.data.shift_x = ((Math.max(...X) + Math.min(...X)) * k) / 2
  cam.data.shift_y = ((Math.max(...Y) + Math.min(...Y)) * k) / 2
  cam.data.clip_end = 400
  scene.unit_settings.system = 'METRIC'
  scene.unit_settings.scale_length = 1
  scene.render.resolution_x = 2100
  scene.render.resolution_y = 1000
  scene.render.resolution_percentage = 100
  scene.render.engine = 'CYCLES'
  scene.cycles.samples = 32
  scene.cycles.use_denoising = true
  scene.render.image_settings.file_format = 'PNG'
  scene.render.filepath = '//renders/' + car.id + '.png'
  scene.view_settings.look = 'None'
  scene.view_settings.view_transform = 'Khronos PBR Neutral'
  const world = D.worlds.new('Skylight · ' + car.code)
  scene.world = world
  world.node_tree.nodes.get('Background').inputs.get('Color').default_value = [0.62, 0.672, 0.735, 1]
  world.node_tree.nodes.get('Background').inputs.get('Strength').default_value = 0.65
  function softbox(
    name: string,
    at: [number, number, number],
    size: number,
    width: number,
    power: number,
    colour: [number, number, number],
  ) {
    const data = D.lights.new(name, 'AREA')
    data.shape = 'RECTANGLE'
    data.size = size
    data.size_y = width
    data.energy = power
    data.color = colour
    const light = link(collection, name, data)
    light.location = at
    light.rotation_euler = Vector([at[0] * 0.45, 0, 1.65])
      .sub(Vector(at))
      .to_track_quat('-Z', 'Y')
      .to_euler()
  }
  softbox('Key', [-0.24 * L, 7 * v, 11], L * 0.89, 6, 142.6 * L, [1, 0.965, 0.889])
  softbox('Rim', [0.2 * L, -6 * v, 8], L, 0.91, 96.3 * L, [0.79, 0.889, 1])
  softbox('Face', [-L * 0.5 - 5, -2 * v, 6], 3, 6, 697.5, [1, 0.98, 0.955])
  const mesh = D.meshes.new('Ground')
  backdrop(mesh, v)
  mesh.update()
  const mat = D.materials.new('Warm grey')
  mat.diffuse_color = [0.514, 0.52, 0.535, 1]
  mat.node_tree.nodes.get('Principled BSDF').inputs.get('Base Color').default_value = [
    0.514, 0.52, 0.535, 1,
  ]
  mesh.materials.append(mat)
  const ground = link(collection, 'Ground', mesh)
  ground.hide_select = true
  ground.display_type = 'WIRE'
}
function backdrop(mesh: Baku.Mesh, v: number) {
  const verts: [number, number, number][] = [],
    faces: number[][] = []
  const row = (y: number, z: number) => {
    const n = verts.length
    verts.push([v * 200, y * v, z - 0.011], [-v * 200, y * v, z - 0.011])
    if (n) faces.push([n - 2, n - 1, n + 1, n])
  }
  row(100, 0)
  for (let i = 0; i <= 24; i++) {
    const a = (i * Math.PI) / 48
    row(-15 - 9 * Math.sin(a), 9 - 9 * Math.cos(a))
  }
  row(-24, 100)
  mesh.from_pydata(verts, [], faces)
  for (const face of Array.from(mesh.polygons)) face.use_smooth = true
}
const checks: [id: string, sections: number, objects: number, warnings: number][] = []
for (const [i, car] of manifest.entries()) {
  const name = prefix + car.code + (car.variant ? ' · ' + car.variant : '') + ' · ' + car.number
  const scene = i === 0 ? staging : D.scenes.new(name)
  scene.name = name
  C.window.scene = scene
  const imported = await ba.asset.import({
    path: root + '/public/models/' + car.id + '.glb',
    import_pack_images: true,
  })
  if (imported.warnings?.length) throw Error(JSON.stringify(imported.warnings))
  const objects = Array.from(scene.objects)
  const model = D.collections.new(car.code + ' · ' + car.number)
  scene.collection.children.link(model)
  let groups = 0
  for (const obj of objects) {
    if (obj.type === 'MESH' && !obj.data.color_attributes.length) {
      for (const mat of Array.from(obj.data.materials)) {
        if (mat.node_tree?.nodes.get('Attribute')?.attribute_name === 'Color')
          throw Error(`${car.id}: ${obj.name} lacks the colour layer needed by ${mat.name}`)
      }
    }
    if (obj.type === 'EMPTY') {
      obj.empty_display_size = 0.14
      if (obj.name.startsWith('Section ')) groups++
    }
    if (!obj.parent) {
      obj['Vehicle'] = car.name
      obj['Reference'] = car.ref
      obj['Gauge_mm'] = Math.round(car.gauge * 1000)
      obj['Notes'] = 'Representative reconstruction. See REFERENCES.md for dimensions and assumptions.'
    }
    obj.select_set(false)
    model.objects.link(obj)
    scene.collection.objects.unlink(obj)
  }
  if (groups !== car.sections) throw Error('Bad section count for ' + car.id)
  const rig = D.collections.new('Studio · ' + car.number)
  scene.collection.children.link(rig)
  studio(scene, car, rig)
  C.view_layer.update()
  const valid = await ba.scene.validate({})
  if (!valid.ok) throw Error(JSON.stringify(valid.issues.slice(0, 4)))
  checks.push([car.id, groups, objects.length, valid.warning_count])
}
C.window.scene = staging
// Render before enabling texture view: that viewport requests additional UV
// layers in Blender's temporary scene mask, which a render worker discards.
const out: {
  checks: typeof checks
  images: number
  objects: number
  render?: string
  saved?: unknown
} = { checks, images: D.images.length, objects: D.objects.length }
if (proof) {
  await ba.render.frame({
    path: proof.replace('.png', '-workbench.png'),
    preset: 'workbench',
    width: 1050,
    height: 500,
    attach: 'none',
  })
  out.render = (
    await ba.render.frame({ path: proof, width: 1050, height: 500, samples: 5, attach: 'none' })
  ).path
}
for (const area of Array.from(C.screen.areas)) {
  if (area.type !== 'VIEW_3D') continue
  const space = area.spaces.active
  space.overlay.show_overlays = false
  space.shading.type = 'SOLID'
  space.shading.color_type = 'TEXTURE'
  space.shading.show_cavity = true
  space.region_3d.view_distance = first.length * 0.98
  space.region_3d.view_location = [0, 0, 1.88]
  space.region_3d.view_rotation = Vector([0.96, 0.79, -0.172]).to_track_quat('-Z', 'Y')
  space.region_3d.view_perspective = 'PERSP'
}
const missing = Array.from(D.images).filter((im) => im.users && im.source === 'FILE' && !im.packed_file)
if (missing.length) throw Error('Unpacked: ' + missing.map((im) => im.name).join(', '))
// Blender serializes entire fixed-size fields, including bytes after the NUL.
// Clear the old import and home paths before writing shorter relative paths.
const blank = '//' + ' '.repeat(1016)
for (const screen of Array.from(D.screens)) {
  for (const area of Array.from(screen.areas)) {
    if (area.type !== 'FILE_BROWSER') continue
    const browser = area.spaces.active.params
    if (browser) {
      browser.directory = blank
      browser.directory = '//'
    }
  }
}
for (const [i, image] of Array.from(D.images).entries()) {
  if (!image.packed_file) continue
  image.filepath = blank
  image.filepath = `//textures/${i + 1}.png`
  for (const file of Array.from(image.packed_files)) {
    file.filepath = blank
    file.filepath = image.filepath
  }
}
if (save) out.saved = await ba.session.save({ path: save, compress: true })
// oxlint-disable-next-line no-unused-expressions -- Baku returns the final expression.
out
