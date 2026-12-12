# Ashidu Dissanayake · Engineering portfolio

A full-stack portfolio about sensing, feedback, and how engineers learn from living systems. The two opening case studies follow the same flock as it gathers into a roadside sensor and a wearable.

## Run locally

Requires Node.js 22.12 or later.

```sh
npm ci
npm run dev
```

Vite serves the frontend and forwards `/api` requests to the same Hono routes used in production. Run `npm run check`, `npm run build`, then `npm test` to type-check, build the edge Worker, and exercise its real HTTP routes.

## Architecture

- **React, TypeScript and Vite** implement the portfolio, accessible chapter navigation, searchable archive and shareable case-study routes.
- **Three.js** renders instanced bird geometry through WebGL2. The scene uses persistent agents, perspective depth and shader-driven wingbeats. The same flight state drives a Canvas 2D renderer when GPU rendering is unavailable. Reduced motion keeps the static concept illustrations.
- **Hono** serves filtered listings at `GET /api/projects` and full cases at `GET /api/projects/:slug`, with cache headers and ETags. `/work/:slug` supplies per-project metadata and a no-JavaScript reading path. The catalogue is maintained in version control.
- **Deployment** bundles Hono, HTML and hashed Vite assets into `dist/server/index.js`. This ESM Worker is the production entry point. The test suite imports that exact Worker.

## Content and artwork

- `src/catalogue.ts` contains project summaries and track labels. `server/cases.ts` contains the shareable decisions and evidence links.
- The project schematics, landscape geometry, and flock are built in code. The photograph of a Sri Lanka white-eye is by [Steve Garvie, CC BY-SA 2.0](https://commons.wikimedia.org/wiki/File:Flickr_-_Rainbirder_-_Ceylon_White-eye_(Zosterops_ceylonensis).jpg). The typefaces are served locally with licenses in `public/fonts/`.
- [Design brief](DESIGN_GUIDE.md) · [Coding agent handoff](CLAUDE.md)

## Recognition and 3D companion

The archive in `src/recognition.ts` includes event placements, academic distinctions, credentials and credited project leadership. The Duothan winners graphic is from the [IEEE NSBM organizer announcement](https://www.linkedin.com/posts/ieeesbnsbm_ieee-ieeensbm-csnsbm-activity-7355232482121670657-BEqn). The HydraPath illustration in the archive is the [research team’s project poster](https://sites.google.com/view/eco-sustainable/road-accessibility-during-flash-floods).

The site’s 3D companion is an original Blender model based on [Ashidu's public GitHub portrait](https://github.com/ashiduDissanayake). It appears when visitors reach selected work, walks alongside the page, reacts to the pointer, and links to the next section. Three.js renders the same rig using WebGL or a simplified Canvas software renderer. The Motion control and the browser’s reduced-motion preference suspend animation while keeping the character’s navigation available.

To regenerate the runtime models and still pose, run `blender -b -t 3 -P scripts/model-companion.py` with Blender 4.3 or later. The Blender-authored models and still pose are committed so the site build does not require Blender.

## Landscape and murmuration

The opening fills the viewport with the lake and starlings. The camera stays anchored on the bank. The pointer can disturb the birds or water across the width of the scene. Initial scrolls or upward swipes bring the leading birds closer, and their approach holds when the visitor pauses. A deliberate scroll sequence sends the flock past the viewpoint and into a twisting passage. The lake and the HydraPath research poster briefly emerge inside the flight before it brightens to white. Three scenes follow with a greeting, one facet of Ashidu’s work, and a welcome. The lake returns beneath the last title as the visitor reaches the portfolio and native scrolling resumes. The featured work and flight path draw on the visitor’s interaction, with a different introduction on the next visit in the same tab.

The starling rig uses the common starling’s broad torso, triangular wings, short tail, fine pointed bill, and dark plumage. The shared proportions start from a 31–40 cm wingspan. Distant silhouettes are slightly enlarged and the low flight comes nearer to the bank so the wing shapes read in the fixed frame. The WebGL mesh and Canvas outlines use the same wing proportions, roll angle, and flight cycle. See the [Cornell Lab identification guide](https://www.allaboutbirds.org/guide/European_Starling/id) and the [RSPB starling profile](https://www.rspb.org.uk/birds-and-wildlife/starling).

Wing motion alternates quick beats with short glides and partial folds. The reflection pass samples the same wing poses. Birds steer using velocities from up to seven nearby individuals, chosen by an approximate nearest-neighbor search, and keep separation at close range. A local flight director starts an opening pass, chooses a ribbon or fan response using the density around a tap, and lets a group return once the interaction settles. Arrival passes vary among a cross, split, and low skim, with gusts influencing that choice. The distant flock borrows turning and spacing from individual guides while retaining its own wingbeats. The first-person introduction just below the opening ties the simulation to HydraPath and Shadow. See [Tobalske on intermittent flight](https://pubmed.ncbi.nlm.nih.gov/9319121/), [Ward et al. on wingbeat kinematics](https://pubmed.ncbi.nlm.nih.gov/15531650/), and [Ballerini et al. on flock neighbors](https://pmc.ncbi.nlm.nih.gov/articles/PMC2234121/).

The browser clock lights the default scene. **Weather → Use my location** takes a one-time browser location reading, rounds it to one decimal place on the device, and sends that approximate point through `POST /api/weather` to [Open-Meteo](https://open-meteo.com/) or [MET Norway](https://www.met.no/en). If the hosted route is unavailable, the browser tries the same providers with the same rounded location. The app keeps the rounded point in memory for this page visit and refreshes conditions every 15 minutes while the page is visible. Coordinates are absent from the response. Solar position drives the lighting, wind direction and gusts move trees, grass, clouds and birds, and temperature, humidity, cloud cover and precipitation change the palette and atmosphere.

The navigation, weather presets, and Motion toggle appear immediately below the opening. Motion pauses the simulation. Keyboard visitors can skip straight to the portfolio or start the entrance and advance the scenes at their own pace. Reduced motion presents the introduction as a single static screen. Section and project links open at their destinations.

### Lakebank

A shared shoreline profile shapes the land, determines where gravel and reeds are placed, and gives the lake its depth. The scene draws damp soil and stones at the edge, then changes how much of the lake bed and sky are visible as depth and viewing angle change. It follows the same general layered approach as [Unreal Landscape materials](https://dev.epicgames.com/documentation/unreal-engine/landscape-materials-in-unreal-engine), [Unreal Single Layer Water](https://dev.epicgames.com/documentation/unreal-engine/single-layer-water-shading-model-in-unreal-engine), and the separately driven disturbances in [Crest Dynamic Waves](https://docs.crest.waveharmonic.com/Manual/Simulation/Ripples.html).

The terrain uses a shared heightfield grid with continuous vertex shading, a depth buffer, and footprint-filtered world-space materials. Dry gravel, saturated mud, and leaf litter blend continuously across the bank. The scene uses albedo, surface normals, and roughness from three CC0 Poly Haven photo scans ([Gravel Floor](https://polyhaven.com/a/gravel_floor), [Mud Forest](https://polyhaven.com/a/mud_forest), and [Forest Ground 01](https://polyhaven.com/a/forrest_ground_01)). Larger rocks are irregular projected meshes with contact shadows and surface texture from the [Rock 3](https://polyhaven.com/a/rock_3) scan. The same depth buffer lets the dry bank occlude the water and limits taps to visible water. Farther out, terrain and trees fade toward the same fog color. Near the waterline, grass, sedge, and rushes grow in clumps, driven by a shared local gust and per-blade flex. The implementation draws on [terrain continuity techniques](https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-2-terrain-rendering-using-gpu-based-geometry) and [the Crysis vegetation shading and wind model](https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-16-vegetation-procedural-animation-and-shading-crysis).

Wind drives the baseline water. Tap the lake or choose rainy weather to add overlapping, radial ripples. Each impact uses a sampled axisymmetric response to a soft pressure impulse. The dispersion relation is `ω² = (gk + σk³/ρ) tanh(kh)`, with a viscous amplitude term `exp(−2νk²t)`. Each band travels with its own phase and group speeds. The renderer uses local depth bands, soft bank damping, and approximate screen-space transmission. A single reflected ray follows the local water normal into a filtered reflection buffer. Low-flying birds are projected from the mirrored eye position, so their reflections move and distort with the same waves as the far bank. Deliberate taps add a wider low-frequency wave packet to the smaller capillary ripples. References are the [MIT OpenCourseWare treatment of water waves](https://ocw.mit.edu/courses/8-03sc-physics-iii-vibrations-and-waves-fall-2016/ef731c1b91d77a6db003f6c27e300d25_MIT8_03SCF16_Textbook.pdf#page=304) and [GPU Gems on real-time water](https://developer.nvidia.com/gpugems/gpugems/part-i-natural-effects/chapter-1-effective-water-simulation-physical-models).
