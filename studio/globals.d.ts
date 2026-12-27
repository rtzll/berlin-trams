// Handles that the studio scripts and tests leave on their Playwright pages.
import type { Viewer } from '../src/viewer.ts'

declare global {
  var v: Viewer
  var view: Viewer
  var viewer: Viewer
  var camera: () => Viewer
  var pose: (time: number) => void
  var cab: () => [number, number]
  var showCar: (id: string) => Promise<true | undefined>
}
