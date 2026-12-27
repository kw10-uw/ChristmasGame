// Połączenie TV <-> telefony. Dwa tryby, wybierane same:
//  - lan:  strona podana przez server.mjs (wszystko po domowym Wi-Fi)
//  - peer: strona na GitHub Pages (WebRTC przez PeerJS)
const PREFIX = 'wiem-rodzina-v1-';
const qs = new URLSearchParams(location.search);
const DEAD = 13000;

let info;
async function lan() {
  if (info === undefined) {
    try { const r = await fetch('/api/info', { cache: 'no-store' }); info = r.ok && (r.headers.get('content-type') || '').includes('json') ? await r.json() : null; } catch { info = null; }
  }
  return info;
}
const post = (d) => fetch('/api/send', { method: 'POST', body: JSON.stringify(d) });
const loadPeer = () => window.Peer ? Promise.resolve() : new Promise((ok, bad) => {
  const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = ok; s.onerror = () => bad(new Error('Nie wczytano PeerJS')); document.head.append(s);
});
const peerOpts = () => ({ debug: 1, ...(qs.get('peer') ? { host: qs.get('peer'), port: 9000, path: '/', secure: false } : {}),
  config: { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:stun.cloudflare.com:3478' }] } });

// h = { onMsg(cid, msg), onStatus(text, ok) }; wiadomości 'hello' i 'bye' oznaczają wejście i wyjście telefonu
export async function createHost(code, h) {
  const i = await lan();
  const joinUrl = (base) => { const u = new URL('play.html', base); u.searchParams.set('room', code); if (qs.get('peer')) u.searchParams.set('peer', qs.get('peer')); return u.href; };
  if (i) {
    const es = new EventSource('/api/events');
    let q = [], busy = false;
    es.onopen = () => h.onStatus('', true);
    es.onerror = () => h.onStatus('Brak połączenia z serwerem na laptopie', false);
    es.onmessage = (e) => { const d = JSON.parse(e.data); if (d.kicked) { es.close(); h.onStatus('Gra jest otwarta w innej karcie. Odśwież, aby wrócić tutaj.', false); h.onKicked?.(); } else if (d.from) h.onMsg(d.from, d.msg); };
    const flush = async () => { if (busy) return; busy = true; while (q.length) { const batch = q; q = []; try { await post({ batch }); } catch { /* telefon i tak pobierze stan po powrocie */ } } busy = false; };
    return { joinUrl: joinUrl(i.origin + '/'), send(to, msg) { q.push({ to, msg }); queueMicrotask(flush); } };
  }
  await loadPeer();
  const conns = new Map();
  const open = () => new Promise((ok, bad) => {
    const peer = new window.Peer(PREFIX + code, peerOpts());
    let up = false;
    peer.on('open', () => { up = true; h.onStatus('', true); ok(); });
    peer.on('error', (e) => { if (!up) { peer.destroy(); bad(e); } else if (e.type !== 'peer-unavailable') h.onStatus('Problem z siecią: ' + e.type, false); });
    peer.on('disconnected', () => setTimeout(() => { if (!peer.destroyed) peer.reconnect(); }, 1500));
    peer.on('connection', (c) => {
      let cid = null;
      const gone = () => { if (cid && conns.get(cid)?.c === c) { conns.delete(cid); h.onMsg(cid, { t: 'bye' }); } };
      c.on('data', (d) => {
        if (d.cid) { cid = String(d.cid); const old = conns.get(cid); conns.set(cid, { c, seen: Date.now() }); if (old && old.c !== c) old.c.close(); h.onMsg(cid, { t: 'hello' }); return; }
        const x = conns.get(cid); if (!x || x.c !== c) return;
        x.seen = Date.now();
        if (d.t === 'ping') c.send({ t: 'hb' }); else h.onMsg(cid, d);
      });
      c.on('close', gone);
      setInterval(() => { const x = conns.get(cid); if (x?.c === c && Date.now() - x.seen > DEAD) { gone(); c.close(); } }, 3000);
    });
  });
  // po odświeżeniu TV stary identyfikator zwalnia się dopiero po chwili
  for (let n = 0; ; n++) {
    try { await open(); break; } catch (e) { if (n > 20) throw e; h.onStatus('Łączę z internetem…', false); await new Promise((r) => setTimeout(r, 3000)); }
  }
  return { joinUrl: joinUrl(location.href), send(to, msg) { const x = conns.get(to); if (x?.c.open) x.c.send(msg); } };
}

// h = { onMsg(msg), onStatus(ok) }
export async function joinRoom(code, cid, h) {
  let last = Date.now(), reconnect;
  const got = (d) => { last = Date.now(); h.onStatus(true); if (d.t !== 'hb') h.onMsg(d); };
  const watch = (ping) => {
    setInterval(() => { ping?.(); if (Date.now() - last > DEAD) { last = Date.now(); h.onStatus(false); reconnect(); } }, 3000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && Date.now() - last > 5000) { last = Date.now(); reconnect(); } });
  };
  if (await lan()) {
    let es, chain = Promise.resolve();
    reconnect = () => { es?.close(); es = new EventSource('/api/events?cid=' + cid); es.onmessage = (e) => got(JSON.parse(e.data)); es.onerror = () => { h.onStatus(false); if (es.readyState === 2) setTimeout(reconnect, 1500); }; };
    reconnect(); watch();
    return { send(msg) { chain = chain.then(() => post({ from: cid, msg })).catch(() => h.onStatus(false)); } };
  }
  await loadPeer();
  let peer, conn, timer;
  const retry = (ms) => { clearTimeout(timer); timer = setTimeout(reconnect, ms); };
  const dial = () => {
    const c = conn = peer.connect(PREFIX + code, { serialization: 'json', reliable: true });
    c.on('open', () => { clearTimeout(timer); last = Date.now(); c.send({ cid }); });
    c.on('data', got);
    c.on('close', () => { if (c === conn) { h.onStatus(false); retry(1000); } });
  };
  reconnect = () => {
    const old = peer; peer = null; conn = null; old?.destroy();
    const p = peer = new window.Peer(peerOpts());
    p.on('open', () => { if (p === peer) dial(); });
    p.on('error', () => { if (p === peer) { h.onStatus(false); retry(2500); } });
    retry(14000);
  };
  reconnect(); watch(() => { if (conn?.open) conn.send({ t: 'ping' }); });
  return { send(msg) { if (conn?.open) conn.send(msg); else h.onStatus(false); } };
}
