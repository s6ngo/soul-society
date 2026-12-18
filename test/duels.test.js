// Les règles des duels, sans réseau.
const test = require('node:test');
const assert = require('node:assert/strict');
const J = { ...require('../public/duels/regles'), echecs: require('../public/duels/echecs') };
const { Partie } = require('../public/duels/partie');

// Fait jouer deux robots l'un contre l'autre, avec une horloge simulée.
function duel(id, n0, n1, opts = {}) {
  let now = 1e6; const P = new Partie(J[id], opts, now); let k = 0;
  while (!P.fin && k++ < 3000) {
    const t = P.trait();
    if (t === -1 || (id === 'reflexes' && P.e.phase !== 'go')) { now = Math.max(now, P.prochain()); assert.ok(P.tic(now), 'tic'); continue; }
    const p = t === 2 ? k % 2 : t, m = J[id].robot(P.e, P.cote(p), p ? n1 : n0); now += 100; if (id === 'reflexes') now = P.e.depart + 600;
    const r = P.agir(p, { a: 'coup', c: m }, now); if (r !== true) { const q = 1 - p, m2 = J[id].robot(P.e, P.cote(q), q ? n1 : n0); assert.equal(P.agir(q, { a: 'coup', c: m2 }, now), true, id + ' coup du robot refusé'); }
  }
  assert.ok(P.fin, id + ' ne finit pas'); return P;
}
for (const id of ['puissance4', 'morpion', 'bataille', 'pfc', 'dames', 'memory', 'reflexes']) test(`${id} : parties complètes entre robots`, () => {
  const n = id === 'dames' || id === 'morpion' ? 3 : 12;
  for (let i = 0; i < n; i++) { const P = duel(id, 1 + (i % 2), 1 + ((i + 1) % 2), { premier: i % 2 }); if (['puissance4', 'bataille', 'pfc', 'reflexes'].includes(id) && P.fin.g !== null) assert.ok([0, 1].includes(P.fin.g)); }
});
test('un robot fort bat un robot faible', () => {
  for (const id of ['puissance4', 'bataille', 'memory', 'dames']) { let w = 0; const n = id === 'dames' ? 4 : 40; for (let i = 0; i < n; i++) { const g = duel(id, 3, 1, { premier: i % 2 }).fin.g; w += g === 0 ? 1 : g === null ? .5 : 0; } assert.ok(w >= n * .6, `${id} ${w}/${n}`); }
});
test('puissance 4 : BO3, les joueurs alternent', () => {
  let now = 0; const P = new Partie(J.puissance4, {}, now), c = (p, col) => P.agir(p, { a: 'coup', c: { c: col } }, ++now);
  assert.equal(c(1, 0), false);
  for (let m = 0; m < 2; m++) { const a = P.trait(), w = 0; if (a === 1) { c(1, 6); } for (let i = 0; i < 3; i++) { c(0, 0); c(1, 1 + (i % 2) * 4); } c(0, 0); assert.equal(P.finManche.g, w); if (!m) { assert.deepEqual(P.score, [1, 0]); assert.equal(P.trait(), -1); P.tic(P.prochain()); assert.equal(P.trait(), 1); } }
  assert.deepEqual(P.fin, { g: 0, why: 'ligne' });
});
test('dames : nombre de coups connu, prise maximale, dame volante', () => {
  const perft = (g, t, p) => { const L = J.dames.coups(g, t); if (p === 1) return L.length; let n = 0; for (const m of L) { const e = { g: [...g], t, vus: {}, calme: 0 }; J.dames.jouer(e, t, { r: m.r }); n += perft(e.g, 1 - t, p - 1); } return n; };
  // valeurs de référence des dames internationales : 9, 81, 658, 4265
  assert.deepEqual([1, 2, 3, 4].map((p) => perft(J.dames.creer().g, 0, p)), [9, 81, 658, 4265]);
  const g = Array(100).fill(0); g[72] = 1; g[63] = -1; g[45] = -1; g[61] = -1; // deux prises valent mieux qu'une
  assert.deepEqual(J.dames.coups(g, 0).map((m) => m.r), [[72, 54, 36]]);
  const h = Array(100).fill(0); h[90] = 2; h[54] = -1; assert.ok(J.dames.coups(h, 0).length === 5 && J.dames.coups(h, 0).every((m) => m.pris[0] === 54));
});
test('morpion géant : le coup envoie dans la bonne grille', () => {
  const e = J.morpion.creer(); assert.ok(J.morpion.jouer(e, 0, { i: 4 })); assert.equal(e.ou, 4); assert.equal(J.morpion.jouer(e, 1, { i: 0 }), false); assert.ok(J.morpion.jouer(e, 1, { i: 36 })); assert.equal(e.ou, 0);
});
test('rien de secret dans les vues', () => {
  const b = J.bataille.creer(); J.bataille.jouer(b, 0, { flotte: J.bataille.flotteAuHasard() }); assert.equal(J.bataille.vue(b, 1).camps[0].navires, null); assert.equal(J.bataille.vue(b, -1).camps[0].navires, null); assert.ok(J.bataille.vue(b, 0).camps[0].navires);
  const p = J.pfc.creer(); J.pfc.jouer(p, 0, { x: 1 }, 0); assert.equal(J.pfc.vue(p, 1).mien, null); assert.equal(J.pfc.vue(p, 1).avant, null); assert.deepEqual(J.pfc.vue(p, 1).pret, [true, false]);
  assert.ok(J.memory.vue(J.memory.creer(), 0).c.every((x) => x === null)); assert.ok(!('quand' in J.reflexes.vue(J.reflexes.creer(), 0)));
});
const jouer = (P, L, t) => { for (const u of L.split(' ')) { const p = P.trait(); assert.equal(P.agir(p, { a: 'coup', c: { de: u.slice(0, 2), vers: u.slice(2, 4), promo: u[4] } }, (t.now += t.pas ?? 1000)), true, u); } };
test('échecs : mat, coup illégal, pendule, nulles, annulation', () => {
  const t = { now: 0 }; let P = new Partie(J.echecs, { temps: 60000, inc: 2000 }, 0);
  assert.equal(P.agir(0, { a: 'coup', c: { de: 'e2', vers: 'e5' } }, 1), false); assert.equal(P.agir(1, { a: 'coup', c: { de: 'e7', vers: 'e5' } }, 1), false);
  jouer(P, 'f2f3 e7e5', t); assert.equal(P.horloge[0], 60000); jouer(P, 'g2g4', t); assert.equal(P.horloge[0], 61000); jouer(P, 'd8h4', t); assert.deepEqual(P.fin, { g: 1, why: 'mat' });
  P = new Partie(J.echecs, { temps: 60000, premier: 1 }, 0); assert.equal(P.trait(), 1); t.now = 0; jouer(P, 'e2e4 e7e5', t); assert.equal(P.prochain(), 62000); assert.equal(P.tic(61999), false); P.tic(62000); assert.deepEqual(P.fin, { g: 0, why: 'temps' });
  P = new Partie(J.echecs, { temps: 60000 }, 0); P.tic(30000); assert.equal(P.fin.why, 'annulee');
  P = new Partie(J.echecs, {}, 0); assert.equal(P.prochain(), 0); t.now = 0; jouer(P, 'g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8', t); assert.equal(P.fin.why, 'repetition');
  P = new Partie(J.echecs, {}, 0); jouer(P, 'e2e4 e7e5', t); assert.equal(P.agir(0, { a: 'nulle' }, 1), true); assert.equal(P.agir(0, { a: 'nulle' }, 1), false); P.agir(1, { a: 'refus' }); assert.equal(P.agir(0, { a: 'nulle' }, 1), false); P.agir(1, { a: 'nulle' }); P.agir(0, { a: 'nulle' }); assert.equal(P.fin.why, 'accord');
  P = new Partie(J.echecs, {}, 0); P.e.c.load('7k/P7/8/8/8/8/8/K7 w - - 0 1'); jouer(P, 'a7a8n', t); assert.equal(P.fin.why, 'materiel');
  P = new Partie(J.echecs, {}, 0); P.e.c.load('7k/8/8/8/8/8/8/K6R b - - 0 1'); assert.equal(J.echecs.peutMater(P.e, 0), true); assert.equal(J.echecs.peutMater(P.e, 1), false);
});
test('réflexes : faux départ, temps invraisemblable', () => {
  const e = J.reflexes.creer(); J.reflexes.tic(e, 0); J.reflexes.jouer(e, 0, {}, 10); assert.deepEqual(e.pts, [0, 1]); J.reflexes.tic(e, 3000); J.reflexes.tic(e, 9000); assert.equal(e.phase, 'go');
  J.reflexes.jouer(e, 0, { ms: 1 }, 9300); assert.equal(e.temps[0], 300); J.reflexes.jouer(e, 1, { ms: 250 }, 9400); assert.deepEqual(e.pts, [0, 2]);
});
test('temps par coup : celui qui ne joue pas perd', () => { const P = new Partie(J.puissance4, {}, 0); P.tic(P.prochain()); assert.deepEqual(P.fin, { g: 1, why: 'temps' }); });
