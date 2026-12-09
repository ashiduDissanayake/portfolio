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
- The project schematics, canopy, landscape, and flock are built from graphics in code. The photograph of a Sri Lanka white-eye is by [Steve Garvie, CC BY-SA 2.0](https://commons.wikimedia.org/wiki/File:Flickr_-_Rainbirder_-_Ceylon_White-eye_(Zosterops_ceylonensis).jpg). The typefaces are served locally with licenses in `public/fonts/`.
- [Design brief](DESIGN_GUIDE.md) · [Coding agent handoff](CLAUDE.md)

## Recognition and 3D companion

The archive in `src/recognition.ts` includes event placements, academic distinctions, credentials and credited project leadership. The Duothan winners graphic is from the [IEEE NSBM organizer announcement](https://www.linkedin.com/posts/ieeesbnsbm_ieee-ieeensbm-csnsbm-activity-7355232482121670657-BEqn). The HydraPath illustration in the archive is the [research team’s project poster](https://sites.google.com/view/eco-sustainable/road-accessibility-during-flash-floods).

The site’s 3D companion is an original Blender model based on [Ashidu's public GitHub portrait](https://github.com/ashiduDissanayake). It appears when visitors reach selected work, walks alongside the page, reacts to the pointer, and links to the next section. Three.js renders the same rig using WebGL or a simplified Canvas software renderer. The Motion control and the browser’s reduced-motion preference suspend animation while keeping the character’s navigation available.

To regenerate the runtime models and still pose, run `blender -b -t 3 -P scripts/model-companion.py` with Blender 4.3 or later. The Blender-authored models and still pose are committed so the site build does not require Blender.

## Landscape and murmuration

The opening dolly passes through two moving banks of branches and leaves. Behind them, projected terrain, trees, grass, several cloud layers, sunlight, stars, and precipitation are drawn each frame. The flock moves independently through the same perspective view. Three.js draws the birds as an instanced mesh on WebGL2. The Canvas fallback projects the same positions.

The browser clock lights the default scene. **Weather → Use my location** takes a one-time browser location reading, rounds it to one decimal place on the device, and sends that approximate point through `POST /api/weather` to [Open-Meteo](https://open-meteo.com/) or [MET Norway](https://www.met.no/en). If the hosted route is unavailable, the browser tries the same providers with the same rounded location. The app keeps the rounded point in memory for this page visit and refreshes conditions every 15 minutes while the page is visible. Coordinates are absent from the response. Solar position drives the lighting, wind direction and gusts move trees, grass, clouds and birds, and temperature, humidity, cloud cover and precipitation change the palette and atmosphere.

Dawn, Daylight, Rain, and Night are available in the same menu without a location request. **Motion** pauses the simulation and skips the entrance. **Say hello** forms a greeting with the same birds, and **Selected work** jumps directly to the portfolio.
