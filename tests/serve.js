// Static server mimicking the Artifact host: "/" = wrapper(game.html); other paths from the game dir.
const http = require('http'), fs = require('fs'), path = require('path');
const ROOT = process.env.GAME_ROOT ? require('path').resolve(process.env.GAME_ROOT) : require('path').resolve(__dirname, '..'); // GAME_ROOT: serve another build (e.g. a saved earlier version)
const TYPES = { '.js': 'text/javascript', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.html': 'text/html', '.json': 'application/json' };
function wrapper() {
  return '<!doctype html><html><head><meta charset=utf8><meta name=viewport content="width=device-width,initial-scale=1,viewport-fit=cover"></head><body>' + fs.readFileSync(path.join(ROOT, 'game.html'), 'utf8') + '</body></html>';
}
function start(port, opts = {}) {
  const srv = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/' || u.pathname === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(wrapper()); }
    if (opts.blockPhotos && u.pathname.startsWith('/photos/')) { res.writeHead(404); return res.end(); }
    const f = path.join(ROOT, path.normalize(u.pathname).replace(/^(\.\.[/\\])+/, ''));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404, { 'content-type': 'text/plain' }); return res.end('nope'); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => srv.listen(port, () => r(srv)));
}
module.exports = { start };
if (require.main === module) start(8123).then(() => console.log('on 8123'));
