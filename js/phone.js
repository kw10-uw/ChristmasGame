import { joinRoom } from './net.js';
import { mountScene, LOGO } from './scene.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const qs = new URLSearchParams(location.search);
// ?test=nazwa pozwala udawać kilka telefonów w jednej przeglądarce
const NS = 'wiem-' + (qs.get('test') || '');
let cid = localStorage.getItem(NS + 'cid');
if (!cid) { cid = 'p' + Math.random().toString(36).slice(2, 12); localStorage.setItem(NS + 'cid', cid); }
const FACES = ['🎅', '🤶', '⛄', '🦌', '🧝', '🎄', '🎁', '🐧', '🍪', '🦊', '🐻', '🦉', '🐱', '🐶', '🦄'];
let net = null, v = null, key = '', end = 0, bets = {}, editing = false;
const send = (m) => { navigator.vibrate?.(15); net?.send({ step: v?.step, ...m }); };

let wake = null;
const awake = async () => { try { if (!wake && navigator.wakeLock) { wake = await navigator.wakeLock.request('screen'); wake.onrelease = () => { wake = null; }; } } catch { /* nieobsługiwane */ } };
document.addEventListener('pointerdown', awake);

mountScene(document.body, false);
const M = $('#main');
const room = (qs.get('room') || '').toUpperCase();
if (!room) {
  M.innerHTML = `${LOGO}<form id="f"><label>Kod pokoju z TV<input id="code" maxlength="4" autocapitalize="characters" autocomplete="off" required></label><button class="big">Dołącz</button></form>`;
  $('#f').onsubmit = (e) => { e.preventDefault(); const u = new URL(location.href); u.searchParams.set('room', $('#code').value.trim().toUpperCase()); location.href = u.href; };
} else {
  M.innerHTML = `${LOGO}<p class="big-t">Łączę z TV…</p><div id="slow"></div>`;
  setTimeout(() => { if (!v && $('#slow')) $('#slow').innerHTML = `<p>Nie łączy? Telefon musi być w tym samym Wi-Fi co laptop. Wyłącz VPN i otwórz link w Safari albo Chrome.</p><button class="big" onclick="location.reload()">Spróbuj ponownie</button>`; }, 9000);
  joinRoom(room, cid, { onMsg: (m) => { if (m.t === 'view') { v = m.v; end = v.paused ? 0 : Date.now() + (v.left || 0); render(); } }, onStatus: (ok) => { $('#net').hidden = ok || !v; } }).then((n) => { net = n; });
}

const hints = () => (v.hints ? `<ol class="hl">${v.hints.map((h, i) => `<li class="${i === v.hints.length - 1 ? 'new' : ''}"><b>${i + 1}</b>${h}</li>`).join('')}</ol>` : '');
const head = () => (v.ask ? `<p class="cat">${v.cat}</p><h2>${v.ask}</h2>` : '');
const sg = (n) => (n > 0 ? '+' + n : n < 0 ? '−' + -n : '0');

function joinForm() {
  const old = JSON.parse(localStorage.getItem(NS + 'ja') || '{}');
  let av = old.av || FACES.find((f) => !(v.taken || []).includes(f)) || FACES[0];
  M.innerHTML = v.full ? '<p class="big-t">Pokój jest pełny (10 osób)</p>' : `${LOGO}<form id="f"><label>Twoje imię<input id="name" maxlength="12" autocomplete="off" value="${esc(old.name || '')}" required></label>
    <div class="faces" role="group" aria-label="Postać">${FACES.map((f) => `<button type="button" data-f="${f}" class="${f === av ? 'on' : ''}">${f}</button>`).join('')}</div>
    <label class="chk"><input type="checkbox" id="easy" ${old.easy ? 'checked' : ''}><span><b>Tryb łatwy</b>Wybierasz z czterech odpowiedzi zamiast pisać. Dla dzieci i dziadków.</span></label><button class="big">Gram</button></form>`;
  if (v.full) return;
  M.querySelectorAll('[data-f]').forEach((b) => { b.onclick = () => { av = b.dataset.f; M.querySelectorAll('[data-f]').forEach((x) => x.classList.toggle('on', x === b)); }; });
  $('#f').onsubmit = (e) => { e.preventDefault(); const d = { name: $('#name').value.trim(), av, easy: $('#easy').checked }; if (!d.name) return; localStorage.setItem(NS + 'ja', JSON.stringify(d)); editing = false; key = ''; awake(); send({ t: 'join', ...d }); };
}

function render() {
  const h = $('#hdr');
  h.hidden = !v.me;
  if (v.me) { document.body.style.setProperty('--c', v.me.color); h.innerHTML = `<span class="face">${esc(v.me.av)}</span><b>${esc(v.me.name)}</b><strong>${String(v.me.score).replace('-', '−')} pkt</strong>`; }
  $('#time').hidden = !v.step || !v.dur || ['lobby', 'final'].includes(v.type);
  if (editing) return;
  // nie przerysowuj ekranu, na którym ktoś właśnie pisze lub wybiera
  const { me, left, dur, taken, ...rest } = v;
  const k = JSON.stringify(v.type === 'join' ? { type: 'join', full: v.full } : rest);
  if (k === key) return;
  const newStep = !key.includes(`"step":"${v.step}"`);
  key = k;
  if (newStep) { bets = {}; scrollTo(0, 0); }
  if (v.paused) { M.innerHTML = '<p class="big-t">Pauza</p>'; return; }
  const on = (sel, fn) => M.querySelectorAll(sel).forEach((b) => { b.onclick = () => fn(b); });
  switch (v.type) {
    case 'join': return joinForm();
    case 'lobby':
      M.innerHTML = `<p class="big-t">Jesteś w grze!</p><p>Patrz na TV. Zaraz zaczynamy.</p><button class="ghost" id="ed">Zmień imię lub postać</button>`;
      $('#ed').onclick = () => { editing = true; joinForm(); };
      return;
    case 'cat':
      M.innerHTML = `<h2>Wybierz kategorię</h2>${v.cats.map((c) => `<button class="big" data-v="${c.id}">${c.icon} ${c.name}</button>`).join('')}`;
      navigator.vibrate?.([60, 60, 60]);
      return on('[data-v]', (b) => send({ t: 'cat', v: b.dataset.v }));
    case 'lv':
      M.innerHTML = `${head()}<p>Ilu podpowiedzi potrzebujesz?</p><div class="lvs">${[[1, 'Jedna, trudna', 5], [2, 'Dwie', 3], [3, 'Wszystkie trzy', 1]].map(([n, t, p]) => `<button data-v="${n}" class="${v.mine === n ? 'on' : ''}"><b>${n}</b><span>${t}</span><strong>${p} pkt</strong></button>`).join('')}</div>`;
      return on('[data-v]', (b) => send({ t: 'lv', v: +b.dataset.v }));
    case 'bet': {
      const draw = () => {
        const n = Object.keys(bets).length;
        M.innerHTML = `${head()}<p>Kto będzie wiedział? Możesz obstawić ${v.max === 2 ? 'dwie osoby' : v.max}. Trafisz: +1, pudło: −1.</p><div class="bets">${v.who.map((p) => `<div><span class="face" style="--c:${p.color}">${esc(p.av)}</span><span><b>${esc(p.name)}</b><small>podpowiedzi: ${p.lv}</small></span>${[['y', 'Wie'], ['n', 'Nie wie']].map(([x, t]) => `<button data-c="${esc(p.cid)}" data-b="${x}" class="${x} ${bets[p.cid] === x ? 'on' : ''}" ${!bets[p.cid] && n >= v.max ? 'disabled' : ''}>${t}</button>`).join('')}</div>`).join('')}</div><button class="big" id="ok">${n ? 'Zatwierdź' : 'Nie obstawiam'}</button>`;
        on('[data-c]', (b) => { const { c, b: x } = b.dataset; if (bets[c] === x) delete bets[c]; else bets[c] = x; draw(); });
        $('#ok').onclick = () => send({ t: 'bet', v: bets });
      };
      return draw();
    }
    case 'ans':
      M.innerHTML = `${head()}${hints()}${v.opts ? `<div class="opts">${v.opts.map((o) => `<button class="big" data-v="${esc(o)}">${esc(o)}</button>`).join('')}</div>` : `<form id="f"><input id="a" maxlength="60" placeholder="Twoja odpowiedź" autocomplete="off" autocorrect="off" spellcheck="false" aria-label="Twoja odpowiedź"><button class="big">Wyślij</button></form><button class="ghost" id="pass">Nie wiem</button>`}`;
      navigator.vibrate?.([60, 60, 60]);
      if (v.opts) return on('[data-v]', (b) => send({ t: 'ans', v: b.dataset.v }));
      { let t; $('#a').oninput = () => { clearTimeout(t); const step = v.step; t = setTimeout(() => net?.send({ t: 'draft', step, v: $('#a')?.value }), 250); };
        $('#f').onsubmit = (e) => { e.preventDefault(); clearTimeout(t); if ($('#a').value.trim()) send({ t: 'ans', v: $('#a').value }); };
        $('#pass').onclick = () => { clearTimeout(t); send({ t: 'ans', v: '' }); }; }
      return;
    case 'reveal':
      M.innerHTML = `<p>Odpowiedź</p><h2>${v.answer}</h2><p class="big-t ${v.ok ? 'ok' : 'no'}">${v.ok ? 'Dobrze!' : 'Pudło'}</p><p>Wiedza ${sg(v.pts.know)}, zakłady ${sg(v.pts.bet)}. Razem <b>${sg(v.pts.sum)}</b></p>
        ${v.votes.map((x) => `<div class="vote"><p><b>${esc(x.name)}</b> prosi o uznanie: <b>${esc(x.text)}</b></p><button data-w="${esc(x.cid)}" data-y="1">Uznaję</button><button data-w="${esc(x.cid)}" data-y="">Nie</button></div>`).join('')}
        ${v.appeal ? `<p>${v.appeal.done ? (v.appeal.won ? 'Rodzina uznała odpowiedź!' : 'Rodzina nie uznała odpowiedzi.') : 'Rodzina głosuje…'}</p>` : ''}
        ${v.canAppeal ? '<button class="ghost" id="ap">To dobra odpowiedź! Niech rodzina zagłosuje</button>' : ''}
        <button class="big" id="rdy" ${v.ready ? 'disabled' : ''}>${v.ready ? 'Czekamy na resztę' : 'Dalej'}</button>`;
      on('[data-w]', (b) => send({ t: 'vote', who: b.dataset.w, v: !!b.dataset.y }));
      if ($('#ap')) $('#ap').onclick = () => send({ t: 'appeal' });
      $('#rdy').onclick = () => send({ t: 'ready' });
      return;
    case 'final':
      M.innerHTML = `<p>Twoje miejsce</p><p class="place">${v.place}</p><p class="big-t">${v.place === 1 ? 'Wygrana!' : 'Brawo!'}</p>`;
      return;
    default:
      M.innerHTML = `${head()}${hints()}<p class="big-t">${esc(v.text)}</p>${v.sub ? `<p>${v.sub}</p>` : ''}`;
  }
}
setInterval(() => { if (v && end) $('#time i').style.width = Math.max(0, Math.min(100, ((end - Date.now()) / v.dur) * 100)) + '%'; }, 200);
