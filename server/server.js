'use strict';
/*
 * Local / self-hosted server: serves public/ (run `node scripts/build.js` first) and the same
 * leaderboard API as Vercel at /api/scores, stored in server/data/scores.json.
 *   PORT        port to listen on (default 3000)
 *   SCORES_FILE path of the JSON store (default server/data/scores.json)
 */
const http = require('http');
const fs = require('fs');
const path = require('path');
const { createHandler } = require('../lib/scores-core');
const { createFileStore } = require('../lib/store-file');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC = path.join(ROOT, 'public');
const FILE = process.env.SCORES_FILE ? path.resolve(process.env.SCORES_FILE) : path.join(__dirname, 'data', 'scores.json');
const PORT = Number(process.env.PORT) || 3000;
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon' };

const store = createFileStore(FILE);
const api = createHandler(() => store);

function serveStatic(req, res) {
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://local').pathname); } catch (e) { res.writeHead(400); return res.end(); }
  if (p.endsWith('/')) p += 'index.html';
  const file = path.join(PUBLIC, path.normalize(p));
  if (!file.startsWith(PUBLIC + path.sep)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) {
      if (!fs.existsSync(PUBLIC)) { res.writeHead(500, { 'Content-Type': 'text/plain' }); return res.end('public/ is missing: run `node scripts/build.js` first.'); }
      res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found');
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
    fs.createReadStream(file).pipe(res);
  });
}

const server = http.createServer((req, res) => {
  const pathname = (req.url || '/').split('?')[0];
  if (pathname === '/api/scores') return api(req, res);
  if (pathname.startsWith('/api/')) { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end('{"ok":false,"error":"Not found"}'); }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  return serveStatic(req, res);
});
server.listen(PORT, () => console.log(`MMG Charity Ride on http://localhost:${PORT}  (scores: ${path.relative(ROOT, FILE)})`));
const stop = () => { store.flush().then(() => process.exit(0)); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
