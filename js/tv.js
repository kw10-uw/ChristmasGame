import * as G from './game.js';
import { createHost } from './net.js';
import { sfx, unlockAudio } from './sfx.js';
import { mountScene, LOGO, confetti } from './scene.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const KEY = 'wiem-stan', USED = 'wiem-uzyte';
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const code = () => Array.from({ length: 4 }, () => 'ABCDEFGHJKLMNPRSTUWXYZ'[Math.floor(Math.random() * 22)]).join('');

// po odświeżeniu TV gra toczy się dalej
let S = load(KEY, null);
if (!S || Date.now() - (S.saved || 0) > 6 * 3600e3) S = G.fresh(code(), load(USED, []));
S.players.forEach((p) => { p.online = false; });
if (S.R && !S.paused) S.deadline = Date.now() + Math.max(15000, S.deadline - S.saved);
let net = null, status = 'Łączę…', dead = false, voice = load('wiem-glos', false), lastStep = '', lastHTML = '';

function changed() {
  S.saved = Date.now();
  localStorage.setItem(KEY, JSON.stringify(S)); localStorage.setItem(USED, JSON.stringify(S.used));
  draw();
  for (const p of S.players) if (p.online) net?.send(p.cid, { t: 'view', v: G.view(S, p.cid) });
}
function onMsg(cid, m) {
  const p = G.P(S, cid);
  if (m.t === 'hello' || m.t === 'bye') {
    if (p) p.online = m.t === 'hello';
    if (m.t === 'hello' && !p) net?.send(cid, { t: 'view', v: G.view(S, cid) });
    if (p) changed();
    return;
  }
  const n = S.players.length;
  if (G.handle(S, cid, m)) {
    if (S.players.length > n) sfx.coin(); else if (m.t !== 'vote') sfx.select();
    changed();
  }
  if (!G.P(S, cid) || m.t === 'join') net?.send(cid, { t: 'view', v: G.view(S, cid) });
}

// ---------------------------------------------------------------- ekrany
const face = (p, cls = '') => `<span class="face ${cls}" style="--c:${p.color}">${esc(p.av)}</span>`;
const RULES = `<ol class="rules"><li>Widzisz kategorię i pytanie. Wybierz, ilu podpowiedzi potrzebujesz: <b>1</b> daje 5 pkt, <b>2</b> dają 3, <b>3</b> dają 1.</li><li>Obstaw, kto z rodziny odpowie dobrze, a kto nie. Trafiony zakład +1, chybiony −1.</li><li>Podpowiedzi idą od trudnej do łatwej. Odpowiadasz na telefonie.</li></ol>`;
const SCREENS = {
  lobby: () => `<section class="lobby"><div>${LOGO}${RULES}
      <div class="roster">${S.players.map((p) => `<button class="who ${p.online ? '' : 'off'}" data-kick="${esc(p.cid)}" title="Kliknij, aby usunąć">${face(p)}<b>${esc(p.name)}</b></button>`).join('') || '<p class="hint0">Zeskanujcie kod telefonem, żeby dołączyć</p>'}</div>
      <div class="start"><button id="start" ${S.players.length ? '' : 'disabled'}>Zaczynamy</button><div class="seg" role="group" aria-label="Liczba rund">${[6, 10, 15].map((n) => `<button data-r="${n}" class="${S.total === n ? 'on' : ''}">${n} rund</button>`).join('')}</div></div></div>
    <aside class="join"><div id="qr"></div><p id="url">${esc(net ? net.joinUrl.replace(/^https?:\/\//, '').replace(/\?.*/, '') : '')}</p><p>Kod pokoju</p><strong>${S.code}</strong></aside></section>`,
  cat: () => { const p = G.P(S, S.R.picker); return `<section class="mid">${face(p, 'xl')}<h2>${esc(p.name)} wybiera kategorię</h2><div class="cats">${G.view(S, p.cid).cats?.map((c) => `<div><span>${c.icon}</span>${c.name}</div>`).join('') || ''}</div></section>`; },
  lv: (q) => `<section class="mid"><p class="cat">${q.cat.icon} ${q.cat.name}</p><h2 class="ask">${q.ask}</h2><p class="lead">Ilu podpowiedzi potrzebujesz?</p><div class="lvs">${[1, 2, 3].map((n) => `<div><b>${n}</b><span>${G.PTS[n]} pkt</span></div>`).join('')}</div></section>`,
  bet: (q) => `<section class="mid ${S.R.who.length > 6 ? "tight" : ""}"><p class="cat">${q.cat.icon} ${q.cat.name}</p><h2 class="ask">${q.ask}</h2><p class="lead">Kto będzie wiedział? Obstawiajcie na telefonach</p><div class="lvcols">${[1, 2, 3].map((n) => `<div><h3>${n} · ${G.PTS[n]} pkt</h3>${S.R.who.filter((c) => S.R.lv[c] === n && G.P(S, c)).map((c) => `<p>${face(G.P(S, c))}${esc(G.P(S, c).name)}</p>`).join('')}</div>`).join('')}</div></section>`,
  hint: (q) => `<section class="hints"><p class="cat">${q.cat.icon} ${q.cat.name}</p><h2 class="ask">${q.ask}</h2>${hintList(q, S.R.hint)}</section>`,
  reveal: (q) => { const pts = G.roundPoints(S); const sg = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0'); return `<section class="rev"><div><p class="cat">${q.cat.icon} ${q.ask}</p><h2 class="answer">${q.answer}</h2>${hintList(q, 3)}</div>
    <div class="sheet"><table class="${S.R.who.length > 6 ? 'dense' : ''}"><thead><tr><th></th><th>Odpowiedź</th><th>Wiedza</th><th>Zakłady</th></tr></thead><tbody>${S.R.who.filter((c) => G.P(S, c)).map((c) => { const p = G.P(S, c), a = S.R.appeals[c]; return `<tr class="${S.R.ok[c] ? 'ok' : 'no'}"><td>${face(p)}</td><td><small>${esc(p.name)}${a ? (a.done ? (a.won ? ' · rodzina uznała' : ' · nie uznano') : ' · rodzina głosuje…') : ''}</small>${S.R.ok[c] ? '✓' : '✗'} ${esc(S.R.ans[c] || 'brak')}</td><td>${sg(pts[c].know)}</td><td>${sg(pts[c].bet)}</td></tr>`; }).join('')}</tbody></table></div></section>`; },
  final: () => { const r = G.ranking(S), pl = (p) => 1 + S.players.filter((x) => x.score > p.score).length; return `<section class="mid"><h1 class="logo">Koniec gry</h1><div class="podium">${[1, 0, 2].filter((i) => r[i]).map((i) => `<div class="p${i + 1}">${face(r[i], 'xl')}<b>${esc(r[i].name)}</b><div><strong>${pl(r[i])}</strong>${String(r[i].score).replace('-', '−')} pkt</div></div>`).join('')}</div><button id="again">Jeszcze raz</button></section>`; },
};
const hintList = (q, n) => `<ol class="hl">${q.hints.map((h, i) => (i < n ? `<li class="${i === n - 1 && S.phase === 'hint' ? 'new' : ''}"><b>${i + 1}</b>${h}</li>` : `<li class="wait"><b>${i + 1}</b></li>`)).join('')}</ol>`;
function chip(c) {
  const R = S.R; if (!R) return '';
  if (!R.who.includes(c)) return 'od nowej rundy';
  switch (S.phase) {
    case 'lv': return R.lv[c] ? 'gotowe' : 'myśli…';
    case 'bet': return R.betDone[c] ? 'obstawione' : 'obstawia…';
    case 'hint': return c in R.ans ? 'odpowiedź jest' : R.lv[c] === R.hint ? 'odpowiada…' : `czeka na ${R.lv[c]}`;
    case 'reveal': return R.ready[c] ? 'dalej!' : '';
  }
  return '';
}
function draw() {
  if (dead) return;
  $('#top').innerHTML = S.phase === 'lobby' ? `<span></span><em>${esc(status)}</em>` : `<span class="brand">Wiem!</span><span>${S.phase === 'final' ? '' : `Runda ${S.round} z ${S.total}`}</span><em>${esc(status)}</em><span class="room">Dołącz: <b>${S.code}</b></span><span id="clock"></span>`;
  const html = SCREENS[S.phase](G.question(S));
  if (html !== lastHTML) {
    $('#main').innerHTML = lastHTML = html;
    if (S.phase === 'lobby') qr();
  }
  $('#strip').innerHTML = S.phase === 'lobby' || S.phase === 'final' ? '' : S.players.map((p) => `<div class="pl ${p.online ? '' : 'off'} ${/!|gotowe|obstawione|jest/.test(chip(p.cid)) ? 'done' : ''}">${face(p)}<div><b>${esc(p.name)}</b><small>${p.online ? chip(p.cid) : 'rozłączony telefon'}</small></div><strong>${String(G.total(S, p.cid)).replace('-', '−')}</strong></div>`).join('');
  document.body.dataset.phase = S.phase;
  $('#bPause').textContent = S.paused ? 'Wznów ▶' : 'Pauza ⏸';
  $('#bVoice').textContent = voice ? 'Lektor: tak' : 'Lektor: nie';
  if (G.step(S) !== lastStep) { const first = !lastStep; lastStep = G.step(S); if (!first) entered(); }
  clock();
}
function entered() {
  const q = G.question(S);
  if (S.phase === 'lv') say(`${q.cat.name}. ${q.ask}`);
  if (S.phase === 'hint') { sfx.whoosh(); say(q.hints[S.R.hint - 1]); }
  if (S.phase === 'reveal') { Object.values(S.R.ok).some(Boolean) ? sfx.star() : sfx.bad(); say(q.answer); }
  if (S.phase === 'final') { sfx.fanfare(); confetti(); }
}
function say(t) {
  if (!voice || !window.speechSynthesis) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(t); u.lang = 'pl-PL';
  const v = speechSynthesis.getVoices().find((x) => x.lang.startsWith('pl')); if (v) u.voice = v;
  speechSynthesis.speak(u);
}
function qr() {
  if (!net) return;
  const q = window.qrcode(0, 'M'); q.addData(net.joinUrl); q.make();
  $('#qr').innerHTML = q.createSvgTag({ scalable: true, margin: 2 });
}
let beep = 0;
function clock() {
  const el = $('#clock'); if (!el || !S.R) return;
  const s = Math.ceil((S.paused || Math.max(0, S.deadline - Date.now())) / 1000);
  el.textContent = S.paused ? "II" : s; el.className = !S.paused && s <= 5 ? 'low' : '';
  if (!S.paused && s <= 5 && s > 0 && s !== beep && S.phase !== 'reveal') sfx.tick();
  beep = s;
}

// ---------------------------------------------------------------- sterowanie z laptopa
const act = {
  skip() { if (S.R) { S.paused = 0; G.advance(S); changed(); } },
  pause() { G.togglePause(S); changed(); },
  full() { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.(); },
};
$('#main').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  unlockAudio();
  if (b.dataset.r) { S.total = +b.dataset.r; changed(); }
  if (b.dataset.kick) { const c = b.dataset.kick; S.players = S.players.filter((p) => p.cid !== c); net?.send(c, { t: 'view', v: G.view(S, c) }); changed(); }
  if (b.id === 'start') { sfx.fanfare(); G.startGame(S); changed(); }
  if (b.id === 'again') { S.phase = 'lobby'; S.players.forEach((p) => { p.score = 0; }); changed(); }
});
$('#bSkip').onclick = act.skip; $('#bPause').onclick = act.pause; $('#bFull').onclick = act.full;
$('#bVoice').onclick = () => { voice = !voice; localStorage.setItem('wiem-glos', voice); if (!voice) window.speechSynthesis?.cancel(); draw(); if (voice) say('Lektor włączony'); };
$('#bEnd').onclick = () => { if (S.R && confirm('Zakończyć grę i pokazać wyniki?')) { S.R = null; S.phase = 'final'; changed(); } };
document.addEventListener('pointerdown', unlockAudio);
document.addEventListener('keydown', (e) => {
  unlockAudio();
  if (e.repeat || e.metaKey || e.ctrlKey) return;
  if (e.code === 'Space') { e.preventDefault(); act.skip(); }
  if (e.key === 'p') act.pause();
  if (e.key === 'f') act.full();
});
document.querySelectorAll('#tools button').forEach((b) => b.addEventListener('click', () => b.blur()));
const fit = () => { const k = Math.min(innerWidth / 1920, innerHeight / 1080); $('#stage').style.transform = `translate(${(innerWidth - 1920 * k) / 2}px, ${(innerHeight - 1080 * k) / 2}px) scale(${k})`; };
addEventListener('resize', fit); fit();
mountScene($('#stage'), true);

draw();
createHost(S.code, {
  onMsg,
  onStatus: (t) => { status = t; draw(); },
  onKicked: () => { dead = true; $('#main').innerHTML = '<section class="mid"><h2>Gra jest otwarta w innej karcie</h2></section>'; },
}).then((n) => {
  net = n; status = ''; lastHTML = ''; changed();
  // telefony, które połączyły się przed gotowością TV, odezwą się same co kilka sekund
  setInterval(() => { if (dead) return; if (G.tick(S)) changed(); else clock(); }, 250);
}).catch((e) => { status = 'Nie udało się połączyć: ' + (e.type || e.message); draw(); });
