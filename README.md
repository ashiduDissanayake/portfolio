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
- The highlands, river and white-eye images are generated illustrations. The project schematics and flock geometry are original concept art. The typefaces are served locally with licenses in `public/fonts/`.
- [Design brief](DESIGN_GUIDE.md) · [Coding agent handoff](CLAUDE.md)

## Recognition and portfolio guide

The archive in `src/recognition.ts` includes event placements, academic distinctions, credentials and credited project leadership. The Duothan winners graphic is from the [IEEE NSBM organizer announcement](https://www.linkedin.com/posts/ieeesbnsbm_ieee-ieeensbm-csnsbm-activity-7355232482121670657-BEqn). The HydraPath illustration in the archive is the [research team’s project poster](https://sites.google.com/view/eco-sustainable/road-accessibility-during-flash-floods). The illustrated guide avatar was generated using the [public GitHub profile portrait](https://github.com/ashiduDissanayake) as reference.

The guide matches questions to curated portfolio answers and links. Questions stay in the browser.
