# Berlin Tram Archive

![The nine-section Urbanliner 5008 turns to show its M4 Falkenberg sign. The view switches to the cab of GT6O 1201 on the M4 to Zingster Straße, then pulls back to show its three sections.](docs/demo.gif)

**Explore 18 Berlin trams in 3D, from the two-axle Gotha to the nine-section Urbanliner.** Download a single tram or open the whole fleet in Blender.

[Explore the archive](https://tram.christianrotzoll.com/) · [Watch the 8-second demo](docs/demo.mp4) · [Open the Blender project](blender/Berlin%20Tram%20Archive.blend) · [Run locally](#run-locally)

Start with [the Urbanliner on the M4](https://tram.christianrotzoll.com/urbanliner?line=M4). Double-click the windscreen, then choose **GT6O** below. Watch the Urbanliner’s swept silver lights give way to round lamps in black frames. Zoom out and count the sections: nine on the Urbanliner, three on the GT6O.

## Explore

| Action                                    | What happens                                                                                              |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| Drag                                      | Rotate the tram. Once zoomed in, drag to pan or hold **Alt** to rotate around a detail.                   |
| Scroll or pinch                           | Zoom in. The windows clear as you get closer so you can see the seats, handrails and driver’s desk.       |
| Double-click or double-tap                | Centre a detail. Repeat to see the whole tram.                                                            |
| Select a thumbnail or press **←** / **→** | Switch vehicles while keeping the viewing angle. Select the same tram again or press **R** to reset.      |
| Select the name or yellow badge           | See dimensions, fleet number, construction notes and the editable GLB download.                           |
| Select a red badge                        | See the termini. Expand the stop count to see the route between them. M1 and M4 have two starting points. |
| Choose **All trams**                      | Browse by line, model family, year or fleet. Copy the URL to share the tram and filter.                   |

On a touchscreen, drag with one finger to rotate the tram at a steady scale. If the ends go off screen, move two fingers in parallel to pan along the tram or pinch inward to see the whole vehicle.

Press **F** to hide the controls, **+** and **−** to zoom, or **Shift** and the arrow keys to rotate when the viewer has focus.

Try [the first four Flexity types in 2011](https://tram.christianrotzoll.com/f6e?year=2011) or [a Gotha on line 87 in 2024](https://tram.christianrotzoll.com/gotha?year=2024). The six years are snapshots of vehicle types in service. Each model keeps its own destination sign. Outlined badges mark earlier services, and each historical route gives the year of its stop list. For travel, check [BVG](https://www.bvg.de/de/verbindungen/linienuebersicht) or [SRS](https://www.srs-tram.de/368.html).

**Sharing a tram:** Copy the address after choosing a vehicle. The path selects the tram, and the optional `line`, `year`, `model` or `fleet` parameter restores the picker. For example, [GT6O on the M4](https://tram.christianrotzoll.com/gt6o?line=M4) and [GT6O in the GT6N family](https://tram.christianrotzoll.com/gt6o?model=gt6n) show the same tram with different neighbours. Both links preview car 1201. Older links such as `/#ubl/line-M4` update when opened.

## How the trams were built

The starting point for the Flexity was [a 2008 Bombardier drawing](docs/notes/flexity.md). Page two gives a side elevation, a seating plan and the distances between bogies. Even the pair of doors near the middle sits slightly off centre.

JavaScript builds the shells, joints, doors and interiors in metres. Published measurements set the main dimensions. Photographs and footage helped place the windows, lights and roof equipment. Some shapes, fittings and seat layouts are estimates. The [fleet guide](docs/fleet-guide.md) and [source notes](REFERENCES.md) explain the evidence for each tram.

The [before-and-after viewer](https://tram.christianrotzoll.com/review/gotha) records the first round of changes from five matching angles per car. **View in 3D** opens the latest version. The ratings describe visible finish; dimensions and mechanical clearances need separate verification.

## Edit in Blender

Open [Berlin Tram Archive.blend](blender/Berlin%20Tram%20Archive.blend) in Blender 5.3. The file opens on F8Z 9102. Switch trams with the **Scene** selector at the top right. Each scene has its own lights, camera and ground, with all textures packed. Use Material Preview to see the glazing and decals, or **F12** to render.

Expand a **Section** or **Joint** in the Outliner. Doors, running gear, cab and saloon are separate assemblies. Use **Select Linked** in Edit Mode for individual parts. Keep the `Color` vertex attribute on shaded hardware. The meshes are triangulated and have no animation rig.

For a single vehicle, download the **3D model (.glb)** from its name in the viewer, or import a generated file from `public/models/`. Blender converts glTF’s Y-up coordinates on import. One unit is one metre. X runs from cab A to end B, the origin is halfway along the body and Z = 0 is rail height.

## Run locally

Use Node.js 26, npm and [just](https://just.systems/). Install Google Chrome for the Playwright checks and capture tools. The first run builds the 18 editable GLBs and smaller viewer files from source. Later runs reuse them.

```sh
just setup
just run
```

Open the URL Vite prints. The models, routes, typeface and icons are served locally. The Three.js viewer needs WebGL 2 and falls back to a still preview if 3D is unavailable.

| Command                        | Result                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `npm run models -- f8z`        | Rebuild one editable GLB and its viewer file. Omit the ID to rebuild the fleet.                         |
| `npm run previews -- f8z`      | Refresh the thumbnail and both loading previews in Chrome.                                              |
| `npm run inspect -- proof f8z` | Render five detail views for comparison in `.study/proof/`.                                             |
| `just fmt`                     | Apply Oxfmt to TypeScript in `src/`, `studio/` and the Vite and Cloudflare configs.                     |
| `just lint`                    | Run type-aware Oxlint.                                                                                  |
| `npm run typecheck`            | Check source, tools, tests and Vite in strict mode, then check `cloudflare.config.ts` with Worker globals. |
| `just test`                    | Simulate navigation, validate both model formats, check rendering budgets and exercise the viewer in muted Chrome. |
| `just build`                   | Build the static site in `dist/`. Run `npm run preview` to serve it locally.                            |
| `just check`                   | Verify formatting without editing, lint, type-check, build and run the regular tests, as CI does.       |
| `just stress 42`               | Run 10,000 Tear navigation sequences. Change the seed to explore a different set.                       |
| `npm run demo`                 | Capture the M4 comparison in Chrome and encode the GIF and MP4 with FFmpeg and Gifsicle.                |

The regular tests include 250 Tear sequences with seed 42. They follow shared links, change filters, move between trams and restore earlier addresses. If a sequence fails, use the printed `PBT_REPLAY` command to repeat the minimized case.

The model generator writes to `public/models/` and `public/streams/`. Save hand edits elsewhere. Lettering uses Inter where Arial, Helvetica or Georgia are unavailable. Each viewer file groups opaque parts by finish, keeps glass separate for sorting and uses lossless compression. The browser requests one vehicle at a time and keeps up to three decoded models in memory.

<details>
<summary>Rebuild the Blender collection</summary>

Only this step requires Baku’s `ba` CLI. Pick a new session name because `session.reset` clears an existing session of the same name. The script refuses to overwrite an existing Blender file.

```sh
ba --session new-depot session.reset
npm run blender -- new-depot "blender/Revised fleet.blend"
ba --session new-depot session.shutdown
```

Append vehicle IDs to build a subset. The script imports the GLBs, adds the studios, validates each scene and packs the textures.

</details>

## Deployment

Cloudflare Workers Builds watches `main` on GitHub. Each push runs `npm run build` and `npm run deploy` from the repository root. Cloudflare serves only `dist/` at [tram.christianrotzoll.com](https://tram.christianrotzoll.com/). GitHub Actions runs the tests separately.

The build generates one 1280 × 640 social image per tram from the large loading previews. Each tram and its comparison page include the preview metadata in the HTML, so link previews work without JavaScript. The homepage and review index keep the archive cover.

To host a fork, change the Worker name and domain in [cloudflare.config.ts](cloudflare.config.ts) and update the site URLs in the HTML, documentation, [notices](public/NOTICE.txt) and [model attribution](studio/mesh.ts). Run `just dry-run` to build and check the deployment locally without publishing.

## Contribute

Found a missing panel or a stop in the wrong order? Include the vehicle ID, year and a link to a drawing, photograph or timetable. Mark estimates as such and link to third-party material at its source.

The [catalogue](src/fleet.ts) and [stop lists](src/routes.ts) drive the picker and line badges. For geometry, start with [dimensions](studio/layout.ts), [bodywork](studio/body.ts) or [cabs](studio/cab.ts). Regenerate affected previews and run `just check` before submitting a change.

## License

- Code and documentation: [MIT](LICENSE).
- Original 3D models, textures, renders and demo media: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Credit **Berlin Tram Archive by Christian Rotzoll**, link to the license and indicate changes. See the [attribution example and third-party notices](public/NOTICE.txt).

This is an independent reconstruction. Vehicle designs, liveries, logos, trademarks, route data and reference materials may carry separate rights. The licenses cover only the author’s contributions.
