# Ashidu Dissanayake · Portfolio

A personal portfolio covering selected projects, software engineering experience, teaching, and research. The static site uses HTML, CSS, and JavaScript and requires no build step.

## Preview locally

Run `python3 -m http.server 8000` from the repository root and open [localhost:8000](http://localhost:8000).

## Site files

- `index.html` contains the portfolio content.
- `styles.css` contains the layout and styles.
- `murmuration.js` runs the persistent flock, project view, and motion controls.
- `assets/` holds the site's images.

## Assets and motion

The river and white-eye images are generated illustrations carried over from the portfolio concept work. The project silhouettes are original vector artwork in `index.html`. Instrument Serif and DM Sans are served locally under the SIL Open Font License, with the license texts in `assets/fonts/`.

Select HydraPath, then Shadow, then HydraPath again in **Selected work**. The same flock releases from one shape and assembles the next. Use **Motion** to pause the effect. With reduced motion enabled, project selection uses the static artwork. With JavaScript disabled, the site shows the full project list.

## Redesign brief

[DESIGN_GUIDE.md](DESIGN_GUIDE.md) defines the artistic direction, reference sites, motion behavior, content constraints, and acceptance checks. [CLAUDE.md](CLAUDE.md) gives Claude Code the project context. The guide also works with other coding agents.

To start the redesign in Claude Code with Opus selected, use this prompt from the repository root:

> Read DESIGN_GUIDE.md and implement the redesign in this repository. Make the HydraPath–Shadow assembly and breakup work inside the real portfolio, then carry the flock through the rest of the site. Review the result in a browser, fix what fails, and commit the finished implementation. Report the commit and the checks you ran.
