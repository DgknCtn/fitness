// Testler için küçük statik sunucu: repo kökünü /fitness/ altında sunar (GitHub Pages ile aynı yol).
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve(process.argv[2] || '.');
const port = Number(process.argv[3] || 4173);
const types = { '.html':'text/html; charset=utf-8', '.js':'text/javascript', '.json':'application/json',
  '.svg':'image/svg+xml', '.png':'image/png', '.css':'text/css', '.webmanifest':'application/manifest+json',
  '.woff2':'font/woff2' };

createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (!url.pathname.startsWith('/fitness/')) { res.writeHead(302, { Location: '/fitness/' }); return res.end(); }
  let p = normalize(join(root, decodeURIComponent(url.pathname.slice('/fitness/'.length))));
  if (!p.startsWith(root)) { res.writeHead(403); return res.end(); }
  try { if ((await stat(p)).isDirectory()) p = join(p, 'index.html'); } catch {}
  try {
    const body = await readFile(p);
    res.writeHead(200, { 'Content-Type': types[extname(p)] || 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
}).listen(port, () => console.log(`http://localhost:${port}/fitness/`));
