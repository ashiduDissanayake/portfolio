import { Hono } from 'hono';
import { api } from './api';
import { cases } from './cases';
import { projects, type Detail } from '../src/catalogue';
import { recognitions } from '../src/recognition.ts';
import { lakeStory } from '../src/lake-story';

type Asset = { mime: string; body: string };
const escape = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] ?? c));

function fallback(project?: Detail) {
  const contact = '<footer class="contact"><div class="wrap"><h2>Contact</h2><p><a href="mailto:ashidu.22@cse.mrt.ac.lk">Email Ashidu</a> · <a href="https://github.com/ashiduDissanayake">GitHub</a></p></div></footer>';
  if (project) {
    const ref = project.evidence.map(e => `<li><a href="${escape(e.url)}">${escape(e.label)}</a></li>`).join('');
    return `<main class="case" id="main"><div class="wrap"><a class="back" href="/#work">Back to work</a><div class="case-head"><h1>${escape(project.title)}</h1><p>${escape(project.summary)}</p></div><div class="case-body"><aside><h2>${escape(project.question)}</h2></aside><div class="case-notes">${project.contribution.map(c => `<section><h3>${escape(c.title)}</h3><p>${escape(c.text)}</p></section>`).join('')}${ref ? `<section><h3>Evidence</h3><ul>${ref}</ul></section>` : ''}</div></div></div></main>${contact}`;
  }
  return `<main class="case" id="main"><div class="wrap"><div class="case-head"><h1>Ashidu Dissanayake</h1><p>Software, embedded systems, and flood-resilience research.</p></div><section class="case-notes" aria-labelledby="lake-story-title"><h2 id="lake-story-title">${escape(lakeStory.title)}</h2>${lakeStory.paragraphs.map(paragraph => `<p>${escape(paragraph)}</p>`).join('')}</section><section id="work" class="case-notes"><h2>Selected work</h2>${projects.map(p => `<section><h3><a href="/work/${p.slug}">${escape(p.title)}</a></h3><p>${escape(p.summary)}</p></section>`).join('')}</section><section id="recognition" class="case-notes"><h2>Recognition</h2>${recognitions.map(item => `<section><h3>${escape(item.result)} · ${escape(item.title)}</h3><p>${escape(item.description)}</p><a href="${escape(item.source.url)}">${escape(item.source.label)}</a></section>`).join('')}</section><section id="research"><h2>Research</h2><p><a href="https://cse.mrt.ac.lk/achievements/slaai-icai2026-3">A Road State Error Taxonomy for Flood Road Segmentation in UAV Imagery</a></p></section><section id="about"><h2>About</h2><p>Computer Science and Engineering undergraduate at the University of Moratuwa.</p></section></div></main>${contact}`;
}

export function createSite(template: string, assets: Record<string, Asset>) {
  const app = new Hono();
  app.use('*', async (c, next) => {
    await next();
    c.header('X-Content-Type-Options', 'nosniff');
    c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  });
  app.mount('/api', request => api.fetch(request), { replaceRequest: request => request });
  function html(project?: Detail) {
    const title = project ? project.title + ' — Ashidu Dissanayake' : 'Ashidu Dissanayake — Engineering portfolio';
    const description = project?.summary ?? 'Ashidu Dissanayake’s work across embedded systems, software engineering and flood-resilience research.';
    return template.replace(/<title>[^<]+<\/title>/, `<title>${escape(title)}</title>`)
      .replace(/(<meta name="description" content=")[^"]+(")/, (_, pre, post) => pre + escape(description) + post)
      .replace('<div id="root"></div>', '<div id="root"><noscript>' + fallback(project) + '</noscript></div>');
  }
  app.get('/', c => {
    c.header('Cache-Control', 'public, max-age=120');
    return c.html(html());
  });
  app.get('/work/:slug', c => {
    const item = cases.find(candidate => candidate.slug === c.req.param('slug'));
    c.header('Cache-Control', 'public, max-age=120');
    return c.html(html(item), item ? 200 : 404);
  });
  app.get('*', c => {
    const name = c.req.path;
    if (!Object.hasOwn(assets, name)) return c.text('Not found', 404);
    const asset = assets[name];
    const bytes = Uint8Array.from(atob(asset.body), char => char.charCodeAt(0));
    return new Response(bytes, { headers: {
      'Content-Type': asset.mime,
      'Cache-Control': name.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'public, max-age=86400'
    } });
  });
  return app;
}
