// Minimal in-memory mock of the Upstash Redis REST API (single command + /pipeline), for the commands the store uses.
const http = require('http');
function createMock(token) {
  const z = new Map(); const h = new Map(); const kv = new Map(); const log = [];
  const zset = (k) => { if (!z.has(k)) z.set(k, new Map()); return z.get(k); };
  const hash = (k) => { if (!h.has(k)) h.set(k, new Map()); return h.get(k); };
  const sorted = (k) => [...zset(k).entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1));
  function run(a) {
    const c = String(a[0]).toUpperCase(); log.push(c);
    switch (c) {
      case 'ZADD': { const k = a[1]; let i = 2; const fl = new Set(); while (['GT', 'LT', 'NX', 'XX', 'CH'].includes(String(a[i]).toUpperCase())) fl.add(String(a[i++]).toUpperCase());
        let ch = 0; for (; i < a.length; i += 2) { const s = Number(a[i]); const m = a[i + 1]; const cur = zset(k).get(m);
          if (cur === undefined) { zset(k).set(m, s); ch++; } else if (fl.has('GT') ? s > cur : s !== cur) { zset(k).set(m, s); if (fl.has('CH')) ch++; } }
        return ch; }
      case 'ZSCORE': { const v = zset(a[1]).get(a[2]); return v === undefined ? null : String(v); }
      case 'ZRANGE': { const rev = a.map(String).map((x) => x.toUpperCase()).includes('REV'); const ws = a.map(String).map((x) => x.toUpperCase()).includes('WITHSCORES');
        let arr = sorted(a[1]); if (!rev) arr.reverse(); const s0 = Number(a[2]); let s1 = Number(a[3]); if (s1 < 0) s1 = arr.length + s1;
        arr = arr.slice(s0, s1 + 1); return ws ? arr.flatMap(([m, s]) => [m, String(s)]) : arr.map(([m]) => m); }
      case 'ZREVRANK': { const i = sorted(a[1]).findIndex(([m]) => m === a[2]); return i < 0 ? null : i; }
      case 'ZCARD': return zset(a[1]).size;
      case 'HSET': { let n = 0; for (let i = 2; i < a.length; i += 2) { if (!hash(a[1]).has(a[i])) n++; hash(a[1]).set(a[i], String(a[i + 1])); } return n; }
      case 'HMGET': return a.slice(2).map((f) => (hash(a[1]).has(f) ? hash(a[1]).get(f) : null));
      case 'INCR': { const v = (Number(kv.get(a[1])) || 0) + 1; kv.set(a[1], v); return v; }
      case 'EXPIRE': return kv.has(a[1]) ? 1 : 0;
      default: throw new Error('ERR unknown command ' + c);
    }
  }
  const srv = http.createServer((req, res) => {
    let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => {
      const send = (s, o) => { res.writeHead(s, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
      if (req.headers.authorization !== 'Bearer ' + token) return send(401, { error: 'Unauthorized' });
      let body; try { body = JSON.parse(b); } catch (e) { return send(400, { error: 'bad json' }); }
      if (req.url === '/pipeline') return send(200, body.map((cmd) => { try { return { result: run(cmd) }; } catch (e) { return { error: e.message }; } }));
      try { send(200, { result: run(body) }); } catch (e) { send(400, { error: e.message }); }
    });
  });
  return { srv, log, z, h };
}
module.exports = { createMock };
