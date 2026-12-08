import { readdir, readFile, mkdir, writeFile } from 'node:fs/promises';
import { build as vite } from 'vite';
import { build as bundle } from 'esbuild';
import path from 'node:path';

await vite();

const types = {
  '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.webp': 'image/webp', '.glb': 'model/gltf-binary', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8'
};
const client = '.build/client';
const template = await readFile(path.join(client, 'index.html'), 'utf8');
const assets = {};
for (const entry of await readdir(client, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile() || entry.name === 'index.html') continue;
  const mime = types[path.extname(entry.name)];
  if (!mime) throw new Error('Missing MIME type for ' + entry.name);
  const source = path.join(entry.parentPath, entry.name);
  const key = '/' + path.relative(client, source).split(path.sep).join('/');
  assets[key] = { mime, body: (await readFile(source)).toString('base64') };
}
await mkdir('dist/server', { recursive: true });
await writeFile('.build/worker.ts',
  `import { createSite } from '../server/site';\nexport default createSite(${JSON.stringify(template)}, ${JSON.stringify(assets)});\n`);
await bundle({
  entryPoints: ['.build/worker.ts'], outfile: 'dist/server/index.js',
  bundle: true, minify: true, platform: 'browser', format: 'esm', target: 'es2022'
});
