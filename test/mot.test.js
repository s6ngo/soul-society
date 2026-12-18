const test = require('node:test');
const assert = require('node:assert/strict');
const os = require('os'), path = require('path'), fs = require('fs');
const { createServer } = require('../server');
const { Comptes } = require('../comptes');
const { jour, solution, comparer, normal } = require('../mot');
const { A, B } = require('../mot-liste');

test('mot du jour : les lettres en double sont bien comptées', () => {
  assert.deepEqual(comparer('belle', 'belle'), [2, 2, 2, 2, 2]);
  assert.deepEqual(comparer('elles', 'belge'), [1, 0, 2, 1, 0]);
  assert.deepEqual(comparer('salle', 'lasso'), [1, 2, 1, 0, 0]);
  assert.deepEqual(comparer('annee', 'naine'), [1, 1, 1, 0, 2]);
  assert.equal(normal(' Forêt '), 'foret'); assert.equal(normal('Cœur'), 'coeur');
});
test('mot du jour : change à minuit à Paris, été comme hiver, sans répétition', () => {
  assert.equal(jour(Date.parse('2026-12-18T22:59:59Z')).num, 1); assert.equal(jour(Date.parse('2026-12-18T22:59:59Z')).reste, 1);
  assert.equal(jour(Date.parse('2026-12-18T23:00:00Z')).num, 2); assert.equal(jour(Date.parse('2026-12-18T23:00:00Z')).reste, 86400);
  const ete = jour(Date.parse('2027-07-01T21:59:59Z')).num; assert.equal(jour(Date.parse('2027-07-01T22:00:00Z')).num, ete + 1);
  for (let n = 1; n < 800; n++) assert.equal(jour(Date.UTC(2026, 11, 17 + n, 12)).num, n);
  const vus = new Set(Array.from({ length: A.length }, (_, i) => solution(i + 1))); assert.equal(vus.size, A.length);
  assert.ok(A.length > 700 && B.size > 5500); assert.ok([...B].every((m) => /^[a-z]{5}$/.test(m)));
});
test('mot du jour : partie avec un compte, série de jours, rien ne fuit', async (t) => {
  let t0 = Date.parse('2027-03-10T10:00:00Z');
  const comptes = await new Comptes(process.env.TEST_DATABASE_URL ? { url: process.env.TEST_DATABASE_URL } : { url: '', fichier: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'mot-')), 'c.json') }).ouvrir();
  const s = createServer(comptes, { maintenant: () => t0 }); await new Promise((r) => s.listen(0, r)); t.after(async () => { s.stop(); await comptes.fermer(); });
  const u = `http://127.0.0.1:${s.address().port}/api/`, suffixe = Math.random().toString(36).slice(2, 8);
  const va = async (nom, data, cookie = '') => { const r = await fetch(u + nom, data ? { method: 'POST', headers: { 'Content-Type': 'application/json', cookie }, body: JSON.stringify(data) } : { headers: { cookie } }); return { r, o: await r.json() }; };
  const ins = await va('inscription', { pseudo: 'm' + suffixe, mdp: 'motdepasse1' }), ck = ins.r.headers.get('set-cookie').split(';')[0];
  const num = jour(t0).num, sol = solution(num), faux = A.filter((m) => m !== sol);
  let e = (await va('mot', null, ck)).o; assert.equal(e.num, num); assert.equal(e.mot, null); assert.deepEqual(e.essais, []);
  assert.match((await va('mot', { num, mot: 'zzzzz' }, ck)).o.erreur, /pas dans la liste/); assert.match((await va('mot', { num, mot: 'ab' }, ck)).o.erreur, /5 lettres/);
  assert.match((await va('mot', { num: num - 1, mot: sol }, ck)).o.erreur, /nouveau mot/);
  e = (await va('mot', { num, mot: faux[0] }, ck)).o; assert.equal(e.essais.length, 1); assert.equal(e.mot, null); assert.ok(!JSON.stringify(e).includes(sol));
  assert.match((await va('mot', { num, mot: faux[0] }, ck)).o.erreur, /déjà essayé/);
  e = (await va('mot', null, ck)).o; assert.equal(e.essais.length, 1, 'retrouvé après rechargement');
  e = (await va('mot', { num, mot: sol.toUpperCase() }, ck)).o; assert.ok(e.gagne && e.fini); assert.equal(e.mot, sol); assert.deepEqual(e.stats, { joue: 1, gagnes: 1, serie: 1, record: 1, rep: [0, 1, 0, 0, 0, 0] });
  assert.match((await va('mot', { num, mot: faux[1] }, ck)).o.erreur, /déjà fini/);
  // un invité voit les résultats, pas les couleurs ni le mot
  const inv = (await va('mot')).o; assert.equal(inv.stats, null); assert.equal(inv.mot, null); const l = inv.joueurs.find((j) => j.pseudo === 'm' + suffixe); assert.equal(l.n, 2); assert.equal(l.c, null);
  assert.ok(!JSON.stringify((await va('joueur?pseudo=m' + suffixe)).o).includes('essais'));
  // invité : 6 essais ratés, puis le mot
  let g = []; for (let i = 0; i < 6; i++) { const o = (await va('mot', { num, mot: faux[i], essais: g })).o; g = o.essais.map((x) => x.mot); assert.equal(o.fini, i === 5); assert.equal(o.mot, i === 5 ? sol : null); }
  assert.match((await va('mot', { num, mot: sol, essais: g })).o.erreur, /déjà fini/);
  // lendemain : série de 2, puis un jour manqué remet la série à zéro
  t0 += 86400000; e = (await va('mot', null, ck)).o; assert.equal(e.num, num + 1); assert.deepEqual(e.essais, []); assert.equal(e.stats.serie, 1);
  e = (await va('mot', { num: num + 1, mot: solution(num + 1) }, ck)).o; assert.equal(e.stats.serie, 2); assert.equal(e.stats.record, 2); assert.equal(e.stats.rep[0], 1);
  t0 += 2 * 86400000; e = (await va('mot', null, ck)).o; assert.equal(e.stats.serie, 0); assert.equal(e.stats.record, 2);
  for (const m of faux.filter((x) => x !== solution(num + 3)).slice(0, 6)) e = (await va('mot', { num: num + 3, mot: m }, ck)).o;
  assert.ok(e.fini && !e.gagne); assert.equal(e.stats.joue, 3); assert.equal(e.stats.gagnes, 2);
});
