// The slice of Baku's Blender globals that depot.ts uses.
import type { Car } from '../src/fleet.ts'

type Triple = [number, number, number]
type Quad = [number, number, number, number]

declare global {
  namespace Baku {
    interface Vec {
      x: number
      y: number
      z: number
      sub(other: Vec): Vec
      to_track_quat(track: string, up: string): Quat
    }
    interface Quat {
      inverted(): Quat
      matmul(v: Vec): Vec
      to_euler(): unknown
    }
    interface Collection<T> extends Iterable<T>, ArrayLike<T> {
      new: (name: string) => T
      link(item: T): void
      unlink(item: T): void
    }
    interface Socket {
      default_value: number | number[]
    }
    interface Material {
      name: string
      diffuse_color: Quad
      node_tree: {
        nodes: { get(name: string): { attribute_name?: string; inputs: { get(name: string): Socket } } }
      }
    }
    interface Mesh {
      materials: { append(material: Material): void } & Iterable<Material>
      color_attributes: ArrayLike<unknown>
      polygons: Iterable<{ use_smooth: boolean }>
      from_pydata(vertices: Triple[], edges: number[], faces: number[][]): void
      update(): void
    }
    interface Camera {
      lens: number
      shift_x: number
      shift_y: number
      clip_end: number
    }
    interface Light {
      shape: string
      size: number
      size_y: number
      energy: number
      color: Triple
    }
    interface SceneObject {
      name: string
      type: string
      data: Mesh & Camera
      parent: SceneObject | null
      location: Vec | Triple
      rotation_euler: unknown
      empty_display_size: number
      hide_select: boolean
      display_type: string
      select_set(state: boolean): void
      [property: `${Uppercase<string>}${string}`]: string | number
    }
    interface Group {
      children: { link(child: Group): void }
      objects: { link(item: SceneObject): void; unlink(item: SceneObject): void }
    }
    interface Scene {
      name: string
      camera: SceneObject
      world: World
      collection: Group
      objects: Iterable<SceneObject>
      unit_settings: { system: string; scale_length: number }
      render: {
        resolution_x: number
        resolution_y: number
        resolution_percentage: number
        engine: string
        filepath: string
        image_settings: { file_format: string }
      }
      cycles: { samples: number; use_denoising: boolean }
      view_settings: { look: string; view_transform: string }
    }
    interface World {
      node_tree: Material['node_tree']
    }
    interface PackedFile {
      filepath: string
    }
    interface Image {
      name: string
      users: number
      source: string
      filepath: string
      packed_file: PackedFile | null
      packed_files: Iterable<PackedFile>
    }
    interface Area {
      type: string
      spaces: {
        active: {
          params: { directory: string } | null
          overlay: { show_overlays: boolean }
          shading: { type: string; color_type: string; show_cavity: boolean }
          region_3d: {
            view_distance: number
            view_location: Triple
            view_rotation: Quat
            view_perspective: string
          }
        }
      }
    }
  }

  var params: {
    root: string
    manifest: (Omit<Car, 'oneWay'> & { oneWay?: boolean; panto: number })[]
    save?: string
    proof?: string
  }
  function Vector(values: number[]): Baku.Vec
  var C: {
    scene: Baku.Scene
    window: { scene: Baku.Scene }
    view_layer: { update(): void }
    screen: { areas: Iterable<Baku.Area> }
  }
  var D: {
    scenes: { new: (name: string) => Baku.Scene; readonly length: number }
    collections: { new: (name: string) => Baku.Group }
    objects: { new: (name: string, data: object) => Baku.SceneObject; readonly length: number }
    cameras: { new: (name: string) => Baku.Camera }
    lights: { new: (name: string, type: string) => Baku.Light }
    meshes: { new: (name: string) => Baku.Mesh }
    materials: { new: (name: string) => Baku.Material }
    worlds: { new: (name: string) => Baku.World }
    images: Iterable<Baku.Image> & { readonly length: number }
    screens: Iterable<{ areas: Iterable<Baku.Area> }>
  }
  var ba: {
    asset: {
      import(options: { path: string; import_pack_images: boolean }): Promise<{ warnings?: unknown[] }>
    }
    scene: {
      validate(options: object): Promise<{ ok: boolean; issues: unknown[]; warning_count: number }>
    }
    render: { frame(options: object): Promise<{ path: string }> }
    session: { save(options: { path: string; compress: boolean }): Promise<unknown> }
  }
}
