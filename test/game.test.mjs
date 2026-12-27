import test from 'node:test';
import assert from 'node:assert/strict';
import { CATS, byId } from '../js/questions.js';
import * as G from '../js/game.js';

test('pytania są kompletne, a błędne opcje nie przechodzą', () => {
  for (const [c, cat] of Object.entries(CATS)) cat.q.forEach((_, i) => {
    const q = byId(`${c}:${i}`);
    assert.equal(q.hints.length, 3, q.answer); assert.equal(q.wrong.length, 3, q.answer);
    assert.ok(G.matches(q.answer, q)); q.alt.forEach((a) => assert.ok(G.matches(a, q), a));
    q.wrong.forEach((w) => assert.ok(!G.matches(w, q), `${w} / ${q.answer}`));
    q.hints.forEach((h) => assert.ok(!G.norm(h).includes(G.norm(q.answer)), h));
  });
});
test('literówki i ogonki', () => {
  const q = { answer: 'Król Lew', alt: [], wrong: ['Bambi'] };
  assert.ok(G.matches('krol lew', q)); assert.ok(G.matches('KRÓL LWE!', { ...q, answer: 'Król Lwe' }));
  assert.ok(G.matches('to jest król lew', q)); assert.ok(!G.matches('', q)); assert.ok(!G.matches('lew', q));
});
test('liczby i dekady', () => {
  const q = byId('dekady:2');
  for (const a of ['60', 'lata 60', 'w latach 60-tych', '1960', 'lata sześćdziesiąte']) assert.ok(G.matches(a, q), a);
  for (const a of ['lata 90', 'lata 61', '50 60', 'lata siedemdziesiąte']) assert.ok(!G.matches(a, q), a);
  assert.ok(!G.matches('13', byId('liczby:1'))); assert.ok(G.matches('dwanaście', byId('liczby:1')));
});
const setup = (n) => { const S = G.fresh('T'); for (let i = 0; i < n; i++) G.handle(S, 'p' + i, { t: 'join', name: 'G' + i, av: 'x' }); S.total = 2; G.startGame(S); return S; };
const say = (S, c, m) => G.handle(S, c, { step: G.step(S), ...m });
test('runda: punkty, zakłady, odwołanie, finał', () => {
  const S = setup(3);
  say(S, S.R.picker, { t: 'cat', v: S.R.cats[0] }); assert.equal(S.phase, 'lv');
  say(S, 'p0', { t: 'lv', v: 1 }); say(S, 'p1', { t: 'lv', v: 2 }); say(S, 'p2', { t: 'lv', v: 2 }); G.tick(S);
  assert.equal(S.phase, 'bet');
  say(S, 'p0', { t: 'bet', v: { p1: 'y', p2: 'y' } }); say(S, 'p1', { t: 'bet', v: { p0: 'n' } }); say(S, 'p2', { t: 'bet', v: {} }); G.tick(S);
  assert.equal(S.R.hint, 1);
  const stale = G.step(S);
  say(S, 'p0', { t: 'ans', v: G.question(S).answer }); G.tick(S); assert.equal(S.R.hint, 2);
  assert.equal(G.handle(S, 'p1', { t: 'ans', v: 'x', step: stale }), false);
  say(S, 'p1', { t: 'ans', v: 'zupełnie nie to' }); say(S, 'p2', { t: 'draft', v: G.question(S).answer }); G.advance(S);
  assert.equal(S.phase, 'reveal');
  let r = G.roundPoints(S);
  assert.deepEqual([r.p0.sum, r.p1.sum, r.p2.sum], [5, -1, 3]);
  say(S, 'p1', { t: 'appeal' }); say(S, 'p0', { t: 'vote', who: 'p1', v: 1 }); say(S, 'p2', { t: 'vote', who: 'p1', v: 1 }); G.tick(S);
  r = G.roundPoints(S);
  assert.deepEqual([r.p0.sum, r.p1.sum], [7, 2]);
  for (const c of ['p0', 'p1', 'p2']) say(S, c, { t: 'ready' }); G.tick(S);
  assert.equal(S.phase, 'cat'); assert.equal(S.R.picker, 'p1'); assert.equal(G.P(S, 'p0').score, 7);
  let n = 0; while (S.phase !== 'final' && n++ < 20) { S.players.forEach((p) => G.view(S, p.cid)); G.advance(S); }
  assert.equal(S.phase, 'final');
});
test('rozłączony gracz nie blokuje', () => {
  const S = setup(2); G.advance(S); G.P(S, 'p1').online = false;
  say(S, 'p0', { t: 'lv', v: 3 }); G.tick(S); assert.equal(S.phase, 'bet');
  const T = setup(1); G.advance(T); say(T, 'p0', { t: 'lv', v: 3 }); G.tick(T); assert.equal(T.phase, 'hint');
});
