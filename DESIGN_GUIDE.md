# Ashidu Dissanayake’s portfolio redesign

Build a complete, responsive engineering portfolio for Ashidu Dissanayake. The visitor should understand who Ashidu is, find evidence of his work, and experience a flock that changes what the site shows. Design and implement the site, inspect the motion in a browser, revise it, and commit the finished changes when the redesign is requested. Use this guide as the brief and the current portfolio as the source of verified content.

## Creative direction

**Engineering starts with observation.** Ashidu draws connections between how living things sense change, respond, and coordinate and how engineers build software and embedded systems. Begin with the intimacy of watching a small bird and then reveal the scale of a murmuration. Borrow the collective banking and slight disorder of the starling reference from *VisionQuest*, and the assembly, release, and reuse of units from the microbots in *Big Hero 6*. Create original visuals, silhouettes, and motion.

The signature is **one population of recognizable birds that can form an object, break away from it, travel together, and rebuild**. The flock should have a compositional role in every main section. It can be quiet or resting. Reserve the strongest motion for the transitions a visitor controls. Keep the person and the engineering evidence prominent through readable type, direct navigation, and original project imagery.

Use the light in the scene, terrain and natural materials to choose colors. Try a landscape-led opening, a more precise editorial composition for work, and open space for contact. Choose the palette, grid, typography, image treatment and final compositions as a coherent system. The palette should be explainable from the concept and support contrast. A single fixed background, a repeating card grid, or a particle layer over finished layouts is insufficient. Leave visible room for birds to pass in front of and behind visual elements without obscuring copy or controls. Keep headings, project descriptions and calls to action in semantic HTML.

## What to study

Open and interact with the highest-priority references early. If a site fails to load, use its case study or recorded interaction and disclose the limit. Study timing, framing, and how motion responds to input. Create an original page structure and art direction from those observations.

| Reference | Observe | Apply here |
| --- | --- | --- |
| Daiki Fujita | A signature object made of particles for each project. [Portfolio](https://da-san333.com/) · [Case study](https://tympanus.net/codrops/2025/09/30/abstract-feelings-concrete-forms-daiki-fujita-portfolio-2025/) | Give the featured projects clearly distinguishable forms that belong to the same visual language. |
| Kojiro Futamura | Hold and release on the homepage to see a portrait break apart, then settle into the next. [Portfolio](https://futamura.dev/) · [Author’s breakdown](https://discourse.threejs.org/t/futamura-dev-personal-portfolio-where-every-page-is-a-different-webgl-experiment/93642) | Give assembly, release, travel, and settling different timing and silhouettes. |
| Kelcode’s Murmuration | Disturb the flock and watch it bank, break, and contract. [Experiment](https://experiments.kelcode.co.uk/murmuration/play/) | Use local order and a traveling change of heading so the flock reads as living at both scales. |
| The Prize and Phantom Studios | A selection changes the sculpture in the former. Particle portraits morph with disturbances strongest around the midpoint in the latter. [The Prize](https://www.itstheprize.com/) · [Phantom case study](https://tympanus.net/codrops/2025/06/30/invisible-forces-the-making-of-phantom-lands-interactive-grid-and-3d-face-particle-system/) | Make project selection drive the object, and let the motion peak between two legible states. |
| Igloo Inc. | Follow the camera to the closing particle scene and interact with the form there. [Site](https://www.igloo.inc/) · [Case study](https://www.awwwards.com/igloo-inc-case-study.html) | Give the closing section a payoff to the opening flight. |
| Saai Syvendra and Sehan Dissanayake | Assess how an engineer’s personality, work and public proof are discoverable. Sehan’s live page was unavailable during the earlier review. [Saai](https://saai.syvendra.com/) · [Sehan](https://sehan.codes/) | Let Ashidu’s own interests and voice determine the visual identity and information hierarchy. |

For a closer look at two behaviors, use [Unseen Studio’s Rapier collision experiment](https://unseen.co/labs/cellular/) for local repulsion and [Interactive Text Destruction](https://tympanus.net/Tutorials/InteractiveTextDestruction/) for edge-first breakup. A dissolve or color wipe can supplement the flight. It cannot stand in for the birds physically leaving one arrangement and joining the next.

## Visitor journey

| Section | Content and composition | Role of the flock |
| --- | --- | --- |
| **Opening** | Use Ashidu’s full name as the principal typography, explain his software and embedded engineering focus, and give visitors a direct route to Work. Consider a layered Sri Lankan landscape with an intentional near-field bird and a distant flock at a different scale. | Establish the flight direction in a readable shape. As the visitor scrolls toward Work, let the flock bank across the scene boundary. Use real depth cues and spacing to carry the eye into the next composition. |
| **Work** | Build a clear, easy-to-scan project index and a distinct feature stage with readable project summaries and evidence links. Give HydraPath and Shadow the strongest art direction. All six projects remain easy to reach. | The flock arrives and gathers into the active form. Selecting a new item causes the current object to release its birds, then the same population travels into the next form. The selected title and evidence respond immediately. |
| **About** | Use a quieter composition for the personal story, University of Moratuwa, WSO2, teaching, and KESS. A short paragraph should connect observation and engineering in Ashidu’s voice. | Let the stream loosen or come to rest near the margin and help connect the personal introduction to the experience timeline. Keep the reading area still and clear. |
| **Research** | Give the paper, finding and official recognition a visible feature, with other verified achievements subordinate. Keep the existing Research anchor even if About and Research sit together. | Consider a brief sweep that reveals a quiet aerial or contour motif. Keep the visual separate from any actual research figure or data. |
| **Contact** | End with a distinct, calm composition and immediately usable email, LinkedIn and GitHub links. | Let the birds gather once more, then thin out or pass beyond the frame. End the same motion story that began at the top. |

The table establishes intent. Own the composition and choose the exact transitions. Sketch the opening, one project state and the closing side by side before committing to the layout. Check that text hierarchy and reading order stay clear in still frames. Use regular scroll and stable native links. Optional pointer effects add detail while preserving direct access through ordinary scrolling, tapping, and keyboard use.

## First interaction to build

Get **HydraPath → Shadow → HydraPath** working in the real Work section before expanding the system. Use a recognizable roadside sensor silhouette for HydraPath and a clear pulse or wearable form for Shadow. Artwork is a concept illustration. Keep it distinct from a photograph of the prototype or measured health data.

| Beat | What the visitor should see |
| --- | --- |
| **Hold** | The starting silhouette reads at a glance. A few birds bank or pass close to its edge while the form holds steady. |
| **Release** | A change of project releases a few birds from the edge. Small groups follow at slightly different times and directions. The old shape remains identifiable for a moment as it loses structure. |
| **Travel** | The released birds make a short, clearly visible collective turn. Use staggered headings and depth so nearby birds carry the movement into the distance. |
| **Gather** | Arrivals approach the target along a curve, find their positions, and settle into the new silhouette. The next selection starts from their current motion, even mid-transition. |

A first timing pass could take roughly a second from release to readable form. Tune in the browser using screenshots of key frames and real-time playback. Responsive UI feedback matters at the start. Avoid rushing the bank or adding a long compulsory wait.

SchemaDiff can use two slightly divergent branches. ResumeRover can use a document or layered folio. ASCON can use a chip with traces. TelQ can use a generic radio signal or network motif with no internal/client data. These are starting points for the model to refine.

## Build for continuity and resilience

- Read `src/App.tsx`, `src/styles.css`, and `src/flight.ts` first. The same scene drives the hero and the featured chapters. The React app and Hono endpoints share the typed catalogue. Preserve shareable case-study routes and the reduced-motion, Canvas 2D, and no-JavaScript experiences.
- Keep a persistent flock state across sections and selections. Give birds stable identities, positions and velocities. Build target points from original path or silhouette shapes and reuse these identities when targets change. Use nearby separation, alignment and cohesion to guide free flight, with attraction and damping near targets. A spatial grid can bound neighbor checks. Use the simplest renderer that gives a convincing result on a phone and desktop.
- Tie chapter motion to normalized scroll progress and stable section geometry. Retarget from live positions on rapid selections, scroll reversals or viewport changes. Snap cleanly to the current content on anchor loads. Keep semantic selection state and evidence links synchronized with the active project.
- Batch drawing and avoid measuring the DOM for each bird or reallocating per frame. Reduce agent count or pixel density when useful and measure the result. Stop frame work when paused or hidden. Keep the first content and navigation usable while visuals initialize. Optimize and document the provenance of any new assets.
- Maintain keyboard, touch and pointer access. Keep focus visible, with sensible tab order and named controls. Respect `prefers-reduced-motion` from first paint and provide a reachable pause control. The reduced, paused, no-JS and renderer-failure paths all need usable text, links, and project evidence. A compact list with static forms is a suitable fallback.

## Portfolio content constraints

- **HydraPath** is the only public final-year project name. Describe a research system for flood-road accessibility and Ashidu’s STM32 water-level and rainfall nodes. Retain the public research link. Keep planned evaluation distinct from completed work and omit LoRaWAN.
- **Shadow** is a wearable stress-monitoring prototype with an ESP32-S3, a WESAD-trained MLP implemented in C, and a SwiftUI macOS companion receiving BLE events. Keep the team source link and avoid unsupported performance or medical claims.
- Preserve the six projects and their established public evidence. **TelQ** is SLT-Mobitel’s internal assistant for inventory lookup, RAN performance, and alarm investigation. Share that purpose only. Keep its source, datasets, interface captures, and implementation details private. For **ResumeRover**, keep the documented parsing leadership and gateway contributions. Describe retrieval in specific terms only when supported by evidence.
- Keep the official award title **Best Presenter Award**, Core AI and Machine Learning track, for *A Road State Error Taxonomy for Flood Road Segmentation in UAV Imagery*. Retain the university announcement. Avoid duplicate entries for the same award. Treat the current DevQuest and SpiritX listings as one item. Include it only if the final label and award wording can be verified.
- Use **August 2026** for the start of KESS Secretary and **January 2026** for the RYSERA lecturer role. Preserve Computer Architecture (In24-S3-CS2053) without inventing an exact start date. Keep existing public contact links and proof URLs. Preserve `#work`, `#about`, `#research`, and `#contact`.

## Acceptance and handoff

1. Run `npm ci` and `npm run dev` at the repo root. Inspect the result in a real browser. Iterate on first-screen composition, project readability, departure, banking and assembly. A screenshot of the settled state alone cannot verify the motion. Inspect playback or the successive release, travel and assembly frames.
2. Test desktop and phone-width layouts, including a narrow viewport around 320 px. Verify native scrolling in both directions, direct anchor loads, every project, fast repeated clicks, keyboard operation, touch-size controls, paused and reduced motion, and content access with JavaScript disabled. Check for console errors, missing assets and overflow. Record which checks actually ran.
3. On a representative device or browser profile, check that ordinary scrolling remains responsive and the animation pauses when expected. Fix visible jank, contrast, spacing and clipped controls before declaring the redesign finished. No fabricated Lighthouse scores, device checks, or performance measurements.
4. Review `git status --short` and `git diff --check`. Review the final diff for unintended changes, private material and transient outputs. Commit the tested implementation on the branch requested for the redesign, or use a focused topic branch when none is specified. Follow the user’s instructions and repository permissions for pushing or opening a pull request. Return the commit SHA, a brief description of the motion, the checks run, and known limitations.
