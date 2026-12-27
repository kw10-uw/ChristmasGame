// Zasady gry. Bez DOM i sieci, cały stan to zwykły JSON.
import { CATS, byId, unused } from './questions.js';

export const PTS = { 1: 5, 2: 3, 3: 1 };
export const MAX_BETS = 2;
export const MAX_PLAYERS = 10;
const SEC = { cat: 20, lv: 30, bet: 35, hint: 45, look: 7, reveal: 35 };
const COLORS = ['#e4572e', '#2e86ab', '#f2a900', '#7b4fa3', '#3a9d5d', '#d6457f', '#1aa6a6', '#a05a2c', '#5566d6', '#8a9a1b'];

export const norm = (s) => String(s ?? '').toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function lev(a, b) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const c = [i];
    for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    p = c;
  }
  return p[b.length];
}
export function matches(text, q) {
  const a = norm(text);
  if (!a) return false;
  // literówka nie może zamienić odpowiedzi w inną, znaną nam błędną (Islandia / Irlandia)
  if (q.wrong.some((w) => norm(w) === a)) return false;
  return [q.answer, ...q.alt].map(norm).some((g) => {
    if (a === g || a.replace(/ /g, '') === g.replace(/ /g, '')) return true;
    // liczby muszą się zgadzać co do cyfry: „w latach 60-tych” tak, „lata 50” nie
    const dig = (x) => x.replace(/\D/g, '');
    if (/^\d+$/.test(g)) return dig(a) === g;
    if (dig(a) !== dig(g)) return false;
    const extra = a.split(' ').length - g.split(' ').length;
    if (g.length > 2 && extra > 0 && extra <= 2 && ` ${a} `.includes(` ${g} `)) return true;
    return lev(a, g) <= (g.length >= 9 ? 2 : g.length >= 5 ? 1 : 0);
  });
}
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export const fresh = (code, used = []) => ({ code, phase: 'lobby', players: [], total: 10, round: 0, used, R: null, deadline: 0, paused: 0 });
export const P = (S, cid) => S.players.find((p) => p.cid === cid);
export const question = (S) => (S.R?.q ? byId(S.R.q) : null);

function setPhase(S, phase, sec) { S.phase = phase; S.dur = sec * 1000; S.deadline = Date.now() + S.dur; S.paused = 0; }
const live = (S) => S.R.who.filter((c) => P(S, c)?.online);

export function roundPoints(S) {
  const { who, lv, bets, ok } = S.R;
  const out = {};
  for (const c of who) {
    const know = ok[c] ? PTS[lv[c]] : 0;
    let bet = 0;
    for (const [t, v] of Object.entries(bets[c] || {})) bet += (v === 'y') === !!ok[t] ? 1 : -1;
    out[c] = { know, bet, sum: know + bet };
  }
  return out;
}
export const total = (S, cid) => (P(S, cid)?.score || 0) + (S.phase === 'reveal' ? roundPoints(S)[cid]?.sum || 0 : 0);
export const ranking = (S) => [...S.players].sort((a, b) => total(S, b.cid) - total(S, a.cid));

export function startGame(S) {
  if (!S.players.length) return;
  S.players.forEach((p) => { p.score = 0; });
  S.round = 0;
  nextRound(S);
}
function nextRound(S) {
  if (S.round >= S.total) { S.phase = 'final'; S.deadline = 0; S.R = null; return; }
  S.round++;
  const who = S.players.map((p) => p.cid);
  let cats = Object.keys(CATS).filter((c) => unused(c, S.used).length);
  if (cats.length < 3) { S.used = []; cats = Object.keys(CATS); }
  // kategorię wybiera ostatni w rankingu, w pierwszej rundzie los
  const on = S.players.filter((p) => p.online);
  const pool = on.length ? on : S.players;
  const low = Math.min(...pool.map((p) => p.score));
  const picker = shuffle(pool.filter((p) => p.score === low))[0].cid;
  S.R = { who, cats: shuffle(cats).slice(0, 3), picker, q: null, lv: {}, bets: {}, betDone: {}, ans: {}, draft: {}, ok: {}, appeals: {}, ready: {}, hint: 0, opts: [] };
  setPhase(S, 'cat', SEC.cat);
}
function chooseCat(S, cat) {
  const R = S.R;
  R.q = shuffle(unused(cat, S.used))[0];
  S.used.push(R.q);
  const q = byId(R.q);
  R.opts = shuffle([q.answer, ...q.wrong]);
  setPhase(S, 'lv', SEC.lv);
}
const answering = (S) => live(S).filter((c) => S.R.lv[c] === S.R.hint);
function showHint(S, n) {
  const R = S.R;
  if (n > Math.max(...R.who.map((c) => R.lv[c]))) return reveal(S);
  R.hint = n;
  setPhase(S, 'hint', answering(S).length ? SEC.hint : SEC.look);
}
function reveal(S) {
  const R = S.R, q = question(S);
  for (const c of R.who) R.ok[c] = matches(R.ans[c], q);
  setPhase(S, 'reveal', SEC.reveal);
}
// Koniec etapu: czas minął, wszyscy gotowi albo prowadzący pominął.
export function advance(S) {
  const R = S.R;
  switch (S.phase) {
    case 'cat': return chooseCat(S, R.cats[Math.floor(Math.random() * R.cats.length)]);
    case 'lv': for (const c of R.who) R.lv[c] ??= 3; return R.who.length > 1 ? setPhase(S, 'bet', SEC.bet) : showHint(S, 1);
    case 'bet': return showHint(S, 1);
    case 'hint':
      for (const c of R.who) if (R.lv[c] === R.hint) R.ans[c] ??= R.draft[c] || '';
      return showHint(S, R.hint + 1);
    case 'reveal': {
      for (const c of Object.keys(R.appeals)) settle(S, c);
      const pts = roundPoints(S);
      S.players.forEach((p) => { p.score += pts[p.cid]?.sum || 0; });
      return nextRound(S);
    }
  }
}
function settle(S, c) {
  const a = S.R.appeals[c];
  if (a.done) return;
  const v = Object.values(a.votes);
  a.done = true;
  a.won = v.filter(Boolean).length > v.length / 2;
  if (a.won) S.R.ok[c] = true;
}
export function tick(S) {
  if (!S.R || S.paused) return false;
  const R = S.R, on = live(S);
  let changed = false;
  if (S.phase === 'reveal') for (const [c, a] of Object.entries(R.appeals)) {
    if (!a.done && on.filter((x) => x !== c).every((x) => x in a.votes)) { settle(S, c); changed = true; }
  }
  const pending = S.phase === 'reveal' && Object.values(R.appeals).some((a) => !a.done);
  const done = on.length > 0 && {
    lv: () => on.every((c) => R.lv[c]),
    bet: () => on.every((c) => R.betDone[c]),
    hint: () => answering(S).length > 0 && answering(S).every((c) => c in R.ans),
    reveal: () => !pending && on.every((c) => R.ready[c]),
  }[S.phase]?.();
  if (done || Date.now() > S.deadline) { advance(S); return true; }
  return changed;
}
export function togglePause(S) {
  if (!S.R) return;
  if (S.paused) { S.deadline = Date.now() + S.paused; S.paused = 0; } else S.paused = Math.max(1000, S.deadline - Date.now());
}

// Wiadomość z telefonu. Zwraca true, gdy stan się zmienił.
export function handle(S, cid, m) {
  const p = P(S, cid), R = S.R;
  if (m.t === 'join') {
    const name = String(m.name || '').trim().slice(0, 12);
    if (!name || (!p && S.players.length >= MAX_PLAYERS)) return false;
    const d = { name, av: String(m.av || '🎅').slice(0, 8), easy: !!m.easy, online: true };
    if (p) { if (S.phase === 'lobby' || S.phase === 'final') Object.assign(p, d); } else {
      S.players.push({ cid, score: 0, color: COLORS.find((c) => !S.players.some((x) => x.color === c)), ...d });
    }
    return true;
  }
  if (!p) return false;
  if (m.t === 'leave' && S.phase === 'lobby') { S.players = S.players.filter((x) => x !== p); return true; }
  if (!R || !R.who.includes(cid) || S.paused) return false;
  // spóźniona wiadomość z poprzedniego etapu
  if (m.step !== step(S)) return false;
  switch (m.t) {
    case 'cat': if (S.phase === 'cat' && cid === R.picker && R.cats.includes(m.v)) { chooseCat(S, m.v); return true; } break;
    case 'lv': if (S.phase === 'lv' && PTS[m.v]) { R.lv[cid] = m.v; return true; } break;
    case 'bet': if (S.phase === 'bet' && !R.betDone[cid]) {
      const b = Object.entries(m.v || {}).filter(([t, v]) => t !== cid && R.who.includes(t) && (v === 'y' || v === 'n')).slice(0, MAX_BETS);
      R.bets[cid] = Object.fromEntries(b); R.betDone[cid] = true; return true;
    } break;
    case 'draft': if (S.phase === 'hint' && R.lv[cid] === R.hint) R.draft[cid] = String(m.v || '').slice(0, 60); break;
    case 'ans': if (S.phase === 'hint' && R.lv[cid] === R.hint && !(cid in R.ans)) { R.ans[cid] = String(m.v || '').trim().slice(0, 60); return true; } break;
    case 'ready': if (S.phase === 'reveal') { R.ready[cid] = true; return true; } break;
    case 'appeal': if (S.phase === 'reveal' && canAppeal(S, cid)) { R.appeals[cid] = { votes: {} }; S.deadline = Math.max(S.deadline, Date.now() + 25000); return true; } break;
    case 'vote': { const a = R.appeals[m.who]; if (S.phase === 'reveal' && a && !a.done && m.who !== cid) { a.votes[cid] = !!m.v; return true; } } break;
  }
  return false;
}
export const step = (S) => `${S.round}-${S.phase}-${S.R?.hint || 0}`;
const canAppeal = (S, c) => S.R.who.length > 1 && !P(S, c).easy && !S.R.ok[c] && !!S.R.ans[c] && !S.R.appeals[c];

// Co ma pokazać telefon danego gracza.
export function view(S, cid) {
  const p = P(S, cid), R = S.R, q = question(S);
  if (!p) return { type: 'join', taken: S.players.map((x) => x.av), full: S.players.length >= MAX_PLAYERS };
  const v = { type: 'wait', step: step(S), me: { name: p.name, av: p.av, color: p.color, easy: p.easy, score: total(S, cid) }, left: S.paused || Math.max(0, S.deadline - Date.now()), dur: S.dur, paused: !!S.paused };
  if (S.phase === 'lobby') return { ...v, type: 'lobby' };
  if (S.phase === 'final') return { ...v, type: 'final', place: 1 + S.players.filter((x) => x.score > p.score).length };
  if (!R.who.includes(cid)) return { ...v, text: 'Wchodzisz od następnej rundy' };
  if (q) Object.assign(v, { cat: `${q.cat.icon} ${q.cat.name}`, ask: q.ask });
  const brief = (c) => { const x = P(S, c); return { cid: c, name: x.name, av: x.av, color: x.color, lv: R.lv[c] }; };
  switch (S.phase) {
    case 'cat': return cid === R.picker ? { ...v, type: 'cat', cats: R.cats.map((c) => ({ id: c, name: CATS[c].name, icon: CATS[c].icon })) } : { ...v, text: `${P(S, R.picker).name} wybiera kategorię` };
    case 'lv': return { ...v, type: 'lv', mine: R.lv[cid] || 0 };
    case 'bet': return R.betDone[cid] ? { ...v, text: 'Zakłady przyjęte. Czekamy na resztę' } : { ...v, type: 'bet', max: MAX_BETS, who: R.who.filter((c) => c !== cid && P(S, c)).map(brief) };
    case 'hint': {
      const h = { ...v, hints: q.hints.slice(0, R.hint) };
      if (R.lv[cid] === R.hint && !(cid in R.ans)) return { ...h, type: 'ans', opts: p.easy ? R.opts : null };
      if (cid in R.ans) return { ...h, text: R.ans[cid] ? `Twoja odpowiedź: ${R.ans[cid]}` : 'Bez odpowiedzi', sub: 'Czekamy na resztę' };
      return { ...h, text: `Odpowiadasz po podpowiedzi ${R.lv[cid]}`, sub: 'Na razie czytaj i myśl' };
    }
    case 'reveal': return { ...v, type: 'reveal', answer: q.answer, ok: !!R.ok[cid], pts: roundPoints(S)[cid], ready: !!R.ready[cid], canAppeal: canAppeal(S, cid), appeal: R.appeals[cid] || null,
      votes: Object.entries(R.appeals).filter(([c, a]) => c !== cid && !a.done && !(cid in a.votes)).map(([c]) => ({ ...brief(c), text: R.ans[c] })) };
  }
  return v;
}
