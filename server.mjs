// Mały serwer na laptop: podaje pliki i przekazuje wiadomości TV <-> telefony. Bez instalowania paczek.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import { exec } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = +(process.env.PORT || 3000);
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', woff2: 'font/woff2', svg: 'image/svg+xml' };
const PUBLIC = /^\/(index\.html|play\.html|(js|css|vendor)\/[\w.-]+\.(js|css|woff2))$/;

function lanIP() {
  const all = Object.entries(networkInterfaces()).flatMap(([n, a]) => a.filter((x) => x.family === 'IPv4' && !x.internal).map((x) => ({ n, ip: x.address })));
  const score = ({ n, ip }) => (/^(utun|tun|tap|docker|br-|veth|vmnet|bridge|vEthernet)/i.test(n) ? 10 : 0) + (ip.startsWith('192.168.') ? 0 : ip.startsWith('10.') ? 1 : 2);
  return all.sort((a, b) => score(a) - score(b))[0]?.ip || 'localhost';
}
const origin = () => process.env.JOIN_ORIGIN || `http://${lanIP()}:${PORT}`;

let host = null;               // strumień TV
const phones = new Map();      // cid -> strumień telefonu
const push = (res, msg) => res && res.write(`data: ${JSON.stringify(msg)}\n\n`);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/api/info') return json(res, { origin: origin() });
  if (url.pathname === '/api/events') {
    const cid = url.searchParams.get('cid');
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache', connection: 'keep-alive' });
    res.write(': ok\n\n');
    const beat = setInterval(() => res.write('data: {"t":"hb"}\n\n'), 4000);
    if (cid) {
      phones.get(cid)?.end();
      phones.set(cid, res);
      push(host, { from: cid, msg: { t: 'hello' } });
    } else {
      push(host, { kicked: true });
      host = res;
      for (const c of phones.keys()) push(host, { from: c, msg: { t: 'hello' } });
    }
    req.on('close', () => {
      clearInterval(beat);
      if (cid) { if (phones.get(cid) === res) { phones.delete(cid); push(host, { from: cid, msg: { t: 'bye' } }); } } else if (host === res) host = null;
    });
    return;
  }
  if (url.pathname === '/api/send' && req.method === 'POST') {
    let body = '';
    for await (const c of req) { body += c; if (body.length > 1e6) return res.destroy(); }
    let d; try { d = JSON.parse(body); } catch { return res.writeHead(400).end(); }
    if (d.from) push(host, { from: String(d.from), msg: d.msg });
    else for (const x of d.batch || []) push(phones.get(x.to), x.msg);
    return json(res, { ok: 1 });
  }
  const p = url.pathname === '/' ? '/index.html' : url.pathname;
  if (!PUBLIC.test(p)) return res.writeHead(404).end();
  try {
    const f = await readFile(path.join(ROOT, p));
    res.writeHead(200, { 'content-type': (TYPES[p.split('.').pop()] || 'text/plain') + (p.endsWith('woff2') ? '' : '; charset=utf-8'), 'cache-control': 'no-cache' }).end(f);
  } catch { res.writeHead(404).end(); }
});
const json = (res, d) => res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(d));

server.on('error', (e) => { console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} jest zajęty. Spróbuj: PORT=3001 node server.mjs` : e); process.exit(1); });
server.listen(PORT, '0.0.0.0', () => {
  const tv = `http://localhost:${PORT}/`;
  console.log(`\n  WIEM! działa.\n\n  TV (ten komputer):  ${tv}\n  Telefony:           ${origin()}/play.html\n\n  Zostaw to okno otwarte. Koniec: Ctrl+C\n`);
  if (!process.env.NO_OPEN) exec(process.platform === 'darwin' ? `open ${tv}` : process.platform === 'win32' ? `start ${tv}` : `xdg-open ${tv}`, () => {});
});
