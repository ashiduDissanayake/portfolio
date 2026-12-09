import { Hono } from 'hono';
import { etag } from 'hono/etag';
import { cases } from './cases.ts';
import { readCoordinate, readWeather } from './weather.ts';
import { projects, tracks, type Track } from '../src/catalogue.ts';

export const api = new Hono().basePath('/api');
api.use('/projects/*', etag());
api.use('/projects', etag());
api.get('/projects', c => {
  const track = c.req.query('track');
  const q = (c.req.query('q') ?? '').normalize('NFKC').trim().toLowerCase();
  if ((track && !tracks.includes(track as Track)) || q.length > 100) {
    return c.json({ error: 'Invalid project filter' }, 400);
  }
  const items = projects.filter(p => (!track || p.track === track) &&
    (!q || [p.title, p.track, p.note, p.summary, ...p.tools].join(' ').toLowerCase().includes(q)));
  c.header('Cache-Control', 'public, max-age=180');
  return c.json({ items, tracks });
});
api.get('/projects/:slug', c => {
  const item = cases.find(p => p.slug === c.req.param('slug'));
  if (!item) return c.json({ error: 'Project not found' }, 404);
  c.header('Cache-Control', 'public, max-age=180');
  return c.json({ item, related: projects.filter(p => p.slug !== item.slug && p.track === item.track) });
});
api.post('/weather', async c => {
  c.header('Cache-Control','no-store');
  const coordinate = readCoordinate(await c.req.json().catch(() => null));
  if (!coordinate) return c.json({error:'Invalid location'},400);
  try {
    return c.json(await readWeather(coordinate));
  } catch {
    return c.json({error:'Nearby weather is temporarily unavailable'},503);
  }
});
api.notFound(c => c.json({ error: 'Endpoint not found' }, 404));
