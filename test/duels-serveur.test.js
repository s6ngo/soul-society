// Les duels en ligne : recherche, liens, défis, Elo, spectateurs, amis.
const test = require('node:test');
const assert = require('node:assert/strict');
const WebSocket = require('ws'), os = require('os'), path = require('path'), fs = require('fs');
const { createServer } = require('../server'), { Comptes } = require('../comptes'), R = require('../public/duels/regles');
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function monde(t, noms) {
  const comptes = await new Comptes(process.env.TEST_DATABASE_URL ? { url: process.env.TEST_DATABASE_URL } : { url: '', fichier: path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'duel-')), 'c.json') }).ouvrir(), server = createServer(comptes, { antispam: false });
  await new Promise((r) => server.listen(0, r)); t.after(async () => { server.stop(); await comptes.fermer(); }); const url = `127.0.0.1:${server.address().port}`, suf = String(Date.now() % 1e7);
  const joueur = async (nom) => {
    const j = { nom: nom && nom + suf, log: [] }; let cookie;
    if (nom) { const r = await fetch(`http://${url}/api/inscription`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pseudo: j.nom, mdp: 'motdepasse1' }) }); cookie = r.headers.get('set-cookie').split(';')[0]; j.cookie = cookie; }
    j.brancher = async () => { j.ws = new WebSocket(`ws://${url}/ws`, { headers: cookie ? { cookie } : {} }); j.ws.on('message', (d) => { const m = JSON.parse(d); j.log.push(m); if (m.t === 'duel') j.d = m; if (m.t === 'duel-ok') j.ok = m; if (m.t === 'social') j.s = m; if (m.t === 'err') j.err = m.msg; }); await new Promise((r) => j.ws.on('open', r)); };
    j.dire = async (m) => { j.ws.send(JSON.stringify(m)); await wait(20); }; j.coup = (c) => j.dire({ t: 'd.agir', a: 'coup', n: j.d.vue.n, c }); j.der = (k) => j.log.filter((m) => m.t === k).at(-1);
    await j.brancher(); return j;
  };
  const J = []; for (const n of noms) J.push(await joueur(n)); return { J, comptes, url };
}
test('recherche, échecs, Elo, historique, revanche', async (t) => {
  const { J: [a, b, c], comptes, url } = await monde(t, ['A', 'B', 'C']);
  await a.dire({ t: 'd.chercher', jeu: 'echecs', cadence: '3+2' }); await b.dire({ t: 'd.chercher', jeu: 'echecs', cadence: '5+0' }); assert.equal(b.d, undefined);
  await b.dire({ t: 'd.chercher', jeu: 'echecs', cadence: '3+2' }); assert.ok(a.d && b.d); assert.equal(a.d.vue.temps, 180000);
  const [w, n] = a.d.vue.cote === 0 ? [a, b] : [b, a];
  await c.dire({ t: 'd.rejoindre', code: a.d.code, regarder: true }); assert.equal(c.d.moi, -1); await c.dire({ t: 'd.agir', a: 'coup', n: 1, c: { de: 'e2', vers: 'e4' } }); assert.equal(a.d.vue.coups, 0);
  await w.coup({ de: 'e2', vers: 'e5' }); assert.equal(w.d.vue.coups, 0);
  for (const [j, u] of [[w, 'f2f3'], [n, 'e7e5'], [w, 'g2g4'], [n, 'd8h4']]) await j.coup({ de: u.slice(0, 2), vers: u.slice(2) });
  assert.equal(a.d.vue.fin.why, 'mat'); assert.deepEqual(a.d.elo.slice().sort((x, y) => x - y), [-20, 20]); assert.ok(n.der('gain').badges.includes('mat'));
  const p = (await (await fetch(`http://${url}/api/joueur?pseudo=${n.nom}`)).json()).joueur; assert.equal(p.elos.echecs.r, 1220); assert.equal(p.histo[0].coups, 'f2f3 e7e5 g2g4 d8h4'); assert.equal(p.histo[0].r, 1); assert.ok(!/trace|amis/.test(JSON.stringify(p)));
  const L = (await (await fetch(`http://${url}/api/classement?duel=echecs`)).json()).liste.filter((x) => [a.nom, b.nom].includes(x.pseudo)); assert.deepEqual(L.map((x) => [x.pseudo, x.elo, x.taux]), [[n.nom, 1220, 100], [w.nom, 1180, 0]]);
  await a.dire({ t: 'd.revanche' }); await b.dire({ t: 'd.revanche' }); assert.equal(a.d.vue.fin, null); assert.equal(w.d.vue.cote, 1);
  await w.dire({ t: 'd.quitter' }); assert.equal(n.d.vue.fin.why, 'annulee'); assert.equal(n.d.elo, null);
});
test('lien, invité sans compte, reconnexion, abandon', async (t) => {
  const { J: [a, x] } = await monde(t, ['A', null]);
  await x.dire({ t: 'd.chercher', jeu: 'pfc' }); assert.match(x.err, /pseudo/);
  await a.dire({ t: 'd.creer', jeu: 'puissance4' }); assert.equal(a.d.vue, null); await x.dire({ t: 'd.rejoindre', code: a.d.code }); assert.equal(x.der('err').kind, 'nomduel');
  await x.dire({ t: 'd.rejoindre', code: a.d.code, nom: 'Invité' }); assert.ok(x.d.vue); const tok = x.ok.token;
  x.ws.close(); await wait(40); assert.equal(a.d.joueurs[1].on, false); await x.brancher(); await x.dire({ t: 'd.rejoindre', code: a.d.code, token: tok }); assert.equal(x.d.moi, 1); assert.equal(a.d.joueurs[1].on, true);
  await x.dire({ t: 'create', name: 'Z' }); assert.deepEqual(a.d.vue.fin, { g: 0, why: 'abandon' }); assert.equal(a.d.elo, null);
});
test('défis et amis', async (t) => {
  const { J: [a, b] } = await monde(t, ['A', 'B']); await wait(300);
  assert.ok(a.s.enLigne.some((x) => x.pseudo === b.nom && x.etat === 'libre'));
  await a.dire({ t: 'ami', a: 'ajouter', pseudo: 'personne-ici' }); assert.match(a.err, /Personne/);
  await a.dire({ t: 'ami', a: 'ajouter', pseudo: b.nom.toUpperCase() }); assert.equal(b.s.recues[0].pseudo, a.nom); assert.equal(a.s.envoyees.length, 1);
  await b.dire({ t: 'ami', a: 'ajouter', pseudo: a.nom }); assert.equal(a.s.amis[0].pseudo, b.nom); assert.equal(b.s.amis.length, 1);
  await a.dire({ t: 'd.defier', pseudo: b.nom, jeu: 'memory' }); const d = b.der('defi'); assert.equal(d.de, a.nom); await a.dire({ t: 'd.repondre', id: 'faux', oui: true });
  await b.dire({ t: 'd.repondre', id: d.id, oui: false }); assert.match(a.der('defi-fin').msg, /refusé/);
  await a.dire({ t: 'd.defier', pseudo: b.nom, jeu: 'memory' }); await b.dire({ t: 'd.repondre', id: b.der('defi').id, oui: true }); assert.equal(a.d.jeu, 'memory'); await wait(300); assert.equal(a.s.amis[0].etat, 'duel'); assert.equal(a.s.duels.length, 1);
  await a.dire({ t: 'd.quitter' }); await a.dire({ t: 'create', name: a.nom }); await a.dire({ t: 'inviter', pseudo: b.nom }); assert.equal(b.der('invitation').de, a.nom); await a.dire({ t: 'ami', a: 'retirer', pseudo: b.nom }); assert.equal(b.s.amis.length, 0);
});
for (const jeu of ['morpion', 'bataille', 'dames', 'puissance4']) test(`partie en ligne complète : ${jeu}`, async (t) => {
  const { J: P } = await monde(t, ['A', 'B']); for (const j of P) await j.dire({ t: 'd.chercher', jeu });
  for (let k = 0; k < 900 && !P[0].d.vue.fin; k++) {
    const v = P[0].d.vue; if (v.trait === -1) { await wait(200); continue; }
    const j = P[v.trait === 2 ? k % 2 : v.trait], c = j.d.vue.cote, g = j.d.vue.jeu; let m;
    if (jeu === 'bataille') m = g.pose ? { flotte: R.bataille.flotteAuHasard() } : { i: [...Array(100).keys()].find((i) => !(i in g.camps[1 - c].tirs)) };
    else if (jeu === 'dames') { const L = R.dames.coups(g.g, c); m = { r: L[Math.floor(Math.random() * L.length)].r }; }
    else if (jeu === 'morpion') m = { i: g.g.findIndex((x, i) => x === -1 && g.grand[Math.floor(i / 9)] === -1 && (g.ou === -1 || g.ou === Math.floor(i / 9))) };
    else m = { c: [0, 1, 2, 3, 4, 5, 6].find((x) => g.g[x] === -1) };
    await j.coup(m);
  }
  assert.ok(P[0].d.vue.fin, 'finie'); assert.equal(P[0].d.elo.reduce((x, y) => x + y, 0), 0);
});
