# Ashidu Dissanayake · Portfolio

A personal portfolio covering selected projects, software engineering experience, teaching, and research. The static site uses HTML, CSS, and JavaScript and requires no build step.

## Preview locally

Run `python3 -m http.server 8000` from the repository root and open [localhost:8000](http://localhost:8000).

## Site files

- `index.html` contains the portfolio content.
- `styles.css` contains the layout and styles.
- `murmuration.js` drives the current hero animation.
- `assets/` holds the site's images.

## Redesign handoff

[DESIGN_GUIDE.md](DESIGN_GUIDE.md) defines the artistic direction, reference sites, motion behavior, content constraints, and acceptance checks. [CLAUDE.md](CLAUDE.md) gives Claude Code the project context. The guide also works with other coding agents.

To start the redesign in Claude Code with Opus selected, use this prompt from the repository root:

> Read DESIGN_GUIDE.md and implement the redesign in this repository. Make the HydraPath–Shadow assembly and breakup work inside the real portfolio, then carry the flock through the rest of the site. Review the result in a browser, fix what fails, and commit the finished implementation. Report the commit and the checks you ran.
