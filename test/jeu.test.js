const test = require('node:test');
const assert = require('node:assert/strict');
const WebSocket = require('ws');
const os = require('os'), path = require('path'), fs = require('fs');
const { createServer } = require('../server');
const { Comptes } = require('../comptes');

// Base vide à chaque test : un fichier temporaire, ou PostgreSQL si TEST_DATABASE_URL est défini.
async function base(fichier) {
  return new Comptes(process.env.TEST_DATABASE_URL ? { url: process.env.TEST_DATABASE_URL } : { url: '', fichier: fichier || path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'jeu-')), 'c.json') }).ouvrir();
}
const { same, norm } = require('../games/commun');

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function table(t, n, antispam = false) { // les robots jouent plus vite que des humains
  const server = createServer({ deJeton: () => null, photos: new Map(), parPseudo: () => null, parId: new Map(), elo: () => null }, { antispam });
  await new Promise((r) => server.listen(0, r));
  t.after(() => server.stop());
  const url = `ws://127.0.0.1:${server.address().port}/ws`;
  const bot = async (first) => {
    const b = { ws: new WebSocket(url), log: [], raw: [] };
    b.send = async (m) => { b.ws.send(JSON.stringify(m)); await wait(25); };
    b.ws.on('message', (d) => { const m = JSON.parse(d); b.log.push(m); b.raw.push(String(d)); if (m.t === 'state') b.s = m; if (m.t === 'joined') { b.id = m.id; b.code = m.code; b.token = m.token; } if (m.t === 'err') b.err = m; });
    await new Promise((r) => b.ws.on('open', r));
    await b.send(first); return b;
  };
  const bots = [await bot({ t: 'create', name: 'J0' })];
  for (let i = 1; i < n; i++) bots.push(await bot({ t: 'join', code: bots[0].code, name: 'J' + i }));
  await bots[0].send({ t: 'settings', settings: { mode: 'vide' } });
  return { bots, bot, host: bots[0] };
}
const by = (bots, id) => bots.find((b) => b.id === id);
async function clues(bots) {
  while (bots[0].s.round.phase === 'clues') { const r = bots[0].s.round; await by(bots, r.speaker).send({ t: 'game', a: 'clue', turn: r.turn, text: 'indice ' + r.turn }); }
}

for (const n of [4, 5, 6]) test(`partie complète à ${n}, imposteur démasqué`, async (t) => {
  const { bots, host } = await table(t, n);
  await host.send({ t: 'start' });
  const imp = bots.filter((b) => b.s.round.card.impostor);
  assert.equal(imp.length, 1);
  const word = bots.find((b) => !b.s.round.card.impostor).s.round.card.word;
  await clues(bots);
  assert.equal(host.s.round.clues.length, n * 2);
  const other = bots.find((b) => b !== imp[0]);
  for (const b of bots) await b.send({ t: 'game', a: 'vote', id: b === imp[0] ? other.id : imp[0].id });
  assert.equal(host.s.round.phase, 'guess');
  assert.ok(!imp[0].raw.some((x) => x.includes(JSON.stringify(word))), 'le mot ne doit jamais arriver chez l\'imposteur avant la fin');
  await imp[0].send({ t: 'game', a: 'guess', text: 'nimportequoi' });
  assert.equal(host.s.round.winner, 'table');
  for (const b of bots) assert.equal(b.s.round.won, b !== imp[0]);
  for (const p of host.s.players) assert.equal(p.score, p.id === imp[0].id ? 0 : 2);
  await host.send({ t: 'start' });
  assert.equal(host.s.round.phase, 'clues');
});

test('le mot deviné rapporte 2 points à l\'imposteur', async (t) => {
  const { bots, host } = await table(t, 4);
  await host.send({ t: 'start' }); await clues(bots);
  const imp = bots.find((b) => b.s.round.card.impostor), o = bots.find((b) => b !== imp);
  for (const b of bots) await b.send({ t: 'game', a: 'vote', id: b === imp ? o.id : imp.id });
  await imp.send({ t: 'game', a: 'guess', text: o.s.round.card.word.toUpperCase() });
  assert.equal(host.s.round.winner, 'vol');
  assert.equal(host.s.players.find((p) => p.id === imp.id).score, 2);
  assert.equal(host.s.players.find((p) => p.id === o.id).score, 1);
});

test('égalité : l\'imposteur s\'en sort', async (t) => {
  const { bots, host } = await table(t, 4);
  await host.send({ t: 'start' }); await clues(bots);
  for (let i = 0; i < 4; i++) await bots[i].send({ t: 'game', a: 'vote', id: bots[(i + 1) % 4].id });
  assert.equal(host.s.round.winner, 'imposteur');
});

test('mode mot proche : rien ne trahit l\'imposteur', async (t) => {
  const { bots, host } = await table(t, 5);
  await host.send({ t: 'settings', settings: { mode: 'proche', impostors: 2 } });
  await host.send({ t: 'start' });
  const words = {};
  for (const b of bots) { assert.deepEqual(Object.keys(b.s.round.card), ['word']); words[b.s.round.card.word] = (words[b.s.round.card.word] || 0) + 1; assert.equal(b.s.round.impostors, undefined); }
  assert.deepEqual(Object.values(words).sort(), [2, 3]);
});

test('triches refusées', async (t) => {
  const { bots, host } = await table(t, 4);
  await bots[1].send({ t: 'start' }); assert.equal(host.s.round, null);
  await host.send({ t: 'start' });
  const r = host.s.round, not = bots.find((b) => b.id !== r.speaker && b !== host);
  await not.send({ t: 'game', a: 'clue', turn: r.turn, text: 'x' });
  await not.send({ t: 'game', a: 'skip', turn: r.turn });
  await not.send({ t: 'game', a: 'vote', id: host.id });
  assert.equal(host.s.round.turn, 0);
  await clues(bots);
  await not.send({ t: 'game', a: 'vote', id: not.id });
  assert.equal(host.s.round.voted.length, 0);
});

test('reconnexion en pleine manche, avec le même papier', async (t) => {
  const { bots, bot, host } = await table(t, 4);
  await host.send({ t: 'start' });
  const b = bots[2], card = b.s.round.card;
  b.ws.close(); await wait(50);
  assert.equal(host.s.players.find((p) => p.id === b.id).on, false);
  const back = await bot({ t: 'join', code: b.code, token: b.token });
  assert.equal(back.id, b.id); assert.deepEqual(back.s.round.card, card);
});

test('un joueur qui part ne bloque pas la partie, l\'hôte est remplacé', async (t) => {
  const { bots, host } = await table(t, 5);
  await host.send({ t: 'start' });
  const imp = bots.find((b) => b.s.round.card.impostor);
  const quit = host === imp ? bots[1] : host;
  await quit.send({ t: 'leave' });
  const rest = bots.filter((b) => b !== quit);
  await clues(rest);
  assert.equal(rest[0].s.round.phase, 'vote');
  if (quit === host) assert.ok(rest.some((b) => b.id === rest[0].s.hostId));
  for (const b of rest) await b.send({ t: 'game', a: 'vote', id: b === imp ? rest.find((x) => x !== imp).id : imp.id });
  assert.equal(rest[0].s.round.phase, 'guess');
  await imp.send({ t: 'leave' });
  assert.equal(rest.find((b) => b !== imp).s.round.over, true);
});

test('arrivée en cours de manche, pseudo déjà pris, table inconnue', async (t) => {
  const { bot, host } = await table(t, 3);
  await host.send({ t: 'start' });
  const late = await bot({ t: 'join', code: host.code, name: 'Retard' });
  assert.equal(late.s.round.card, undefined);
  assert.match((await bot({ t: 'join', code: host.code, name: 'j1' })).err.msg, /déjà pris/);
  assert.equal((await bot({ t: 'join', code: 'ZZZZ', name: 'a' })).err.kind, 'noroom');
});

test('indice obligatoire : ni vide, ni répété, ni le mot lui-même', async (t) => {
  const { bots, host } = await table(t, 4);
  await host.send({ t: 'start' });
  const say = async (text) => { const r = host.s.round, b = by(bots, r.speaker); b.err = null; await b.send({ t: 'game', a: 'clue', turn: r.turn, text }); return b; };
  for (const x of ['', '   ', '...']) { assert.ok((await say(x)).err); assert.equal(host.s.round.turn, 0); }
  await say('Premier'); assert.equal(host.s.round.turn, 1);
  assert.match((await say('premier')).err.msg, /déjà/); assert.equal(host.s.round.turn, 1);
  if (by(bots, host.s.round.speaker).s.round.card.impostor) await say('autre');
  const turn = host.s.round.turn;
  assert.match((await say(by(bots, host.s.round.speaker).s.round.card.word)).err.msg, /contient/);
  assert.equal(host.s.round.turn, turn);
});

test('profil : photo, bio, pseudo, statistiques', async (t) => {
  const { bots, host } = await table(t, 3);
  const jpg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200)]);
  await bots[1].send({ t: 'profile', name: 'Rukh', bio: 'Salut', avatar: 'data:image/jpeg;base64,' + jpg.toString('base64'), stats: { played: 4, won: '3', imp: -2, x: 1 } });
  const p = host.s.players[1];
  assert.equal(p.name, 'Rukh'); assert.equal(p.bio, 'Salut'); assert.deepEqual(p.stats, { played: 4, won: 3, imp: 0, impWon: 0, points: 0 });
  const base = bots[0].ws.url.replace('ws:', 'http:').replace('/ws', '');
  const r = await fetch(base + '/photo/' + p.avatar); assert.equal(r.headers.get('content-type'), 'image/jpeg'); assert.equal((await r.arrayBuffer()).byteLength, jpg.length);
  await bots[1].send({ t: 'profile', avatar: 'data:image/jpeg;base64,' + Buffer.from('<svg onload=x>').toString('base64') });
  assert.equal(host.s.players[1].avatar, null);
  assert.equal((await fetch(base + '/photo/' + p.avatar)).status, 404);
  await bots[1].send({ t: 'profile', name: 'j0' }); assert.equal(host.s.players[1].name, 'Rukh');
});

test('l\'hôte peut passer au vote à tout moment, lui seul', async (t) => {
  for (const game of ['imposteur', 'dessin']) {
    const { bots, host } = await table(t, 4);
    await host.send({ t: 'choose', game }); await host.send({ t: 'settings', settings: { timer: 30 } }); await host.send({ t: 'start' });
    await bots[1].send({ t: 'game', a: 'toVote' }); assert.equal(host.s.round.phase, 'clues');
    await host.send({ t: 'game', a: 'toVote' }); assert.equal(host.s.round.phase, 'vote'); assert.equal(host.s.round.deadline, 0); assert.equal(host.s.round.speaker, null);
    for (const b of bots) await b.send({ t: 'game', a: 'vote', id: bots.find((x) => x !== b).id });
    assert.notEqual(host.s.round.phase, 'vote');
  }
});

test('par défaut, l\'imposteur a un mot proche, sans seconde chance', async (t) => {
  const { bots, host } = await table(t, 4);
  await host.send({ t: 'settings', settings: { mode: 'x' } });
  assert.equal(host.s.settings.mode, 'proche');
  await host.send({ t: 'start' }); await clues(bots);
  const w = bots.map((b) => b.s.round.card.word), odd = bots[w.findIndex((x) => w.filter((y) => y === x).length === 1)], o = bots.find((b) => b !== odd);
  for (const b of bots) await b.send({ t: 'game', a: 'vote', id: b === odd ? o.id : odd.id });
  assert.equal(host.s.round.phase, 'result'); assert.equal(host.s.round.winner, 'table'); assert.deepEqual(host.s.round.impostors, [odd.id]);
});

test('faux dessinateur : un trait chacun, en direct, puis vote', async (t) => {
  const { bots, host } = await table(t, 4);
  await host.send({ t: 'choose', game: 'dessin' }); await host.send({ t: 'start' });
  assert.equal(host.s.game, 'dessin');
  while (host.s.round.phase === 'clues') {
    const r = host.s.round, b = by(bots, r.speaker), o = bots.find((x) => x !== b);
    if (r.turn === 0) {
      for (const pts of [[], null, 'x', [1, 2, 3], [-5, 3], [900, 10]]) { b.err = null; await b.send({ t: 'game', a: 'clue', turn: 0, pts }); assert.ok(b.err); }
      await o.send({ t: 'game', a: 'clue', turn: 0, pts: [1, 1, 9, 9] }); assert.equal(host.s.round.turn, 0);
      await b.send({ t: 'live', pts: [1, 1, 9, 9] }); assert.deepEqual(o.log.at(-1), { t: 'live', pts: [1, 1, 9, 9], turn: 0 });
      const n = b.log.length; await o.send({ t: 'live', pts: [1, 1] }); assert.equal(b.log.length, n);
    }
    await b.send({ t: 'game', a: 'clue', turn: r.turn, pts: [10, 10, 100, 100] });
  }
  assert.equal(host.s.round.clues.length, 8); assert.equal(host.s.round.phase, 'vote');
});

async function motsTable(t, n) {
  const x = await table(t, n);
  await x.host.send({ t: 'choose', game: 'mots' }); await x.host.send({ t: 'start' });
  const r = () => x.host.s.round, guide = () => by(x.bots, r().guides[r().side]), op = () => x.bots.find((b) => r().sides[r().side].includes(b.id) && !r().guides.includes(b.id));
  const reveal = async (i) => { const b = op(); await b.send({ t: 'game', a: 'pointe', i, turn: r().turn }); await b.send({ t: 'game', a: 'revele', i, turn: r().turn }); };
  return { ...x, r, guide, op, reveal };
}
test('mots secrets : seuls les guides voient les couleurs', async (t) => {
  const { bots, r } = await motsTable(t, 5);
  assert.deepEqual(r().sides.map((s) => s.length).sort(), [2, 3]);
  for (const b of bots) { const seen = b.s.round.cells.filter((c) => c.c !== null).length; assert.equal(seen, b.s.round.isGuide ? 25 : 0); }
  const g = bots.find((b) => b.s.round.isGuide), n = [0, 0, 0, 0]; for (const c of g.s.round.cells) n[c.c]++;
  assert.deepEqual([...n.slice(0, 2).sort(), ...n.slice(2)], [8, 9, 7, 1]); assert.equal(n[r().side], 9);
  assert.equal(new Set(g.s.round.cells.map((c) => norm(c.w))).size, 25);
});
test('mots secrets : indices refusés, tours, victoire', async (t) => {
  const { bots, host, r, guide, op, reveal } = await motsTable(t, 4);
  const g = guide(), bad = async (text, n = 1) => { g.err = null; await g.send({ t: 'game', a: 'indice', turn: r().turn, text, n }); assert.ok(g.err, text); };
  await bad(''); await bad('deux mots'); await bad('zzz', 0); await bad('zzz', 99); await bad(r().cells[0].w.toLowerCase());
  await op().send({ t: 'game', a: 'indice', turn: r().turn, text: 'zzz', n: 1 }); assert.equal(r().phase, 'indice');
  const colors = g.s.round.cells.map((c) => c.c), s0 = r().side, mine = colors.flatMap((c, i) => (c === s0 ? [i] : [])), theirs = colors.flatMap((c, i) => (c === 1 - s0 ? [i] : []));
  await g.send({ t: 'game', a: 'indice', turn: r().turn, text: 'zzz', n: 2 }); assert.equal(r().phase, 'devine');
  await g.send({ t: 'game', a: 'pointe', i: 0, turn: r().turn }); assert.deepEqual(r().points, {});
  op().err = null; await op().send({ t: 'game', a: 'stop', turn: r().turn }); assert.ok(op().err);
  for (const i of mine.slice(0, 3)) await reveal(i);
  assert.equal(r().side, 1 - s0); assert.equal(r().rest[s0], 6);
  await guide().send({ t: 'game', a: 'indice', turn: r().turn, text: 'yyy', n: 1 });
  await reveal(colors.indexOf(2)); assert.equal(r().side, s0);
  await g.send({ t: 'game', a: 'indice', turn: r().turn, text: 'xxx', n: 9 });
  for (const i of mine.slice(3)) await reveal(i);
  assert.equal(r().over, true); assert.equal(r().winner, s0); assert.equal(r().why, 'mots');
  assert.equal(bots.filter((b) => b.s.round.won).length, 2); assert.equal(host.s.players.reduce((n, p) => n + p.score, 0), 4);
});
test('mots secrets : le piège fait perdre, un guide qui part annule', async (t) => {
  const a = await motsTable(t, 4), g = a.guide(), s0 = a.r().side;
  await g.send({ t: 'game', a: 'indice', turn: 0, text: 'zzz', n: 1 });
  await a.reveal(g.s.round.cells.findIndex((c) => c.c === 3));
  assert.equal(a.r().winner, 1 - s0); assert.equal(a.r().why, 'piege');
  await a.host.send({ t: 'start' }); assert.ok(!a.r().over);
  const left = a.bots.find((b) => a.r().guides.includes(b.id) && b !== a.host) ; await left.send({ t: 'leave' });
  const any = a.bots.find((b) => b !== left); assert.equal(any.s.round.over, true); assert.equal(any.s.round.winner, null);
});
test('mots secrets : choix des équipes et du guide', async (t) => {
  const { bots, host } = await table(t, 4);
  await host.send({ t: 'choose', game: 'mots' });
  await bots[0].send({ t: 'team', side: 1, guide: true }); await bots[1].send({ t: 'team', side: 1, guide: true });
  assert.equal(host.s.teams[bots[0].id].guide, false);
  await bots[2].send({ t: 'team', side: 1 }); await host.send({ t: 'start' }); assert.equal(host.s.round, null); assert.ok(host.err);
  await bots[2].send({ t: 'team', side: 0 }); await host.send({ t: 'start' });
  assert.equal(host.s.round.guides[1], bots[1].id); assert.ok(host.s.round.sides[1].includes(host.id));
});

test('mots perso', async (t) => {
  const { bots, host } = await table(t, 3);
  await bots[1].send({ t: 'words', text: 'Camping\n\nLéo / Son frère' });
  assert.equal(host.s.players[1].words, 2);
  await host.send({ t: 'settings', settings: { packs: ['perso'] } });
  await host.send({ t: 'start' });
  assert.ok(bots.some((b) => ['Camping', 'Léo', 'Son frère'].includes(b.s.round.card.word)));
});

test('comparaison des mots', () => {
  assert.ok(same("l'ecran", 'Écran')); assert.ok(same('Ascensseur', 'Ascenseur')); assert.ok(same('oeuf', 'Œuf')); assert.ok(same('les frites', 'Frites'));
  assert.ok(!same('Ski', 'Surf')); assert.ok(!same('', 'Chat'));
});

test('comptes : inscription, profil permanent, statistiques, secours, suppression', async (t) => {
  const fichier = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'jeu-')), 'c.json'), nom = 'T' + Date.now() % 1e8;
  let comptes = await base(fichier), server = createServer(comptes), url;
  const ouvrir = async () => { await new Promise((r) => server.listen(0, r)); url = `http://127.0.0.1:${server.address().port}`; };
  const post = async (n, data, cookie, h = {}) => { const r = await fetch(url + '/api/' + n, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie && { cookie }), ...h }, body: JSON.stringify(data) }); return { s: r.status, o: await r.json(), c: r.headers.get('set-cookie')?.split(';')[0], brut: r.headers.get('set-cookie') }; };
  const moi = async (cookie) => (await (await fetch(url + '/api/moi', { headers: { cookie } })).json()).compte;
  await ouvrir();
  assert.equal((await post('inscription', { pseudo: nom, mdp: 'court' })).s, 400);
  const a = await post('inscription', { pseudo: nom, mdp: 'motdepasse1', bio: 'Yo' });
  assert.equal(a.s, 200); assert.match(a.brut, /HttpOnly; SameSite=Lax/); assert.match(a.o.code, /^.{4}-.{4}-.{4}$/);
  assert.ok(!/trace|mdp/.test(JSON.stringify(a.o)));
  assert.match((await post('inscription', { pseudo: nom.toLowerCase(), mdp: 'motdepasse1' })).o.erreur, /déjà pris/);
  assert.equal((await post('profil', { bio: 'x' })).s, 400);
  assert.equal((await post('profil', { bio: 'x' }, a.c, { origin: 'https://mechant.example' })).s, 403);
  const jpg = 'data:image/jpeg;base64,' + Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(99)]).toString('base64');
  assert.equal((await post('profil', { bio: 'Toujours là', photo: jpg }, a.c)).s, 200);

  // une partie : le compte est reconnu, le serveur compte la manche, le joueur ne peut pas tricher
  const bots = [];
  for (let i = 0; i < 4; i++) {
    const b = { ws: new WebSocket(url.replace('http', 'ws') + '/ws', i ? {} : { headers: { cookie: a.c } }) };
    b.send = async (m) => { b.ws.send(JSON.stringify(m)); await wait(25); };
    b.ws.on('message', (d) => { const m = JSON.parse(d); if (m.t === 'state') b.s = m; if (m.t === 'joined') Object.assign(b, { id: m.id, code: m.code }); });
    await new Promise((r) => b.ws.on('open', r));
    await b.send(i ? { t: 'join', code: bots[0].code, name: 'B' + i } : { t: 'create', name: nom }); bots.push(b);
  }
  assert.equal(bots[1].s.players[0].bio, 'Toujours là');
  await bots[0].send({ t: 'profile', bio: 'triche', stats: { won: 999 } }); assert.equal(bots[1].s.players[0].stats.won, 0);
  await bots[0].send({ t: 'start' }); await clues(bots);
  for (const b of bots) await b.send({ t: 'game', a: 'vote', id: bots.find((x) => x !== b).id });
  assert.equal(bots[0].s.round.over, true); assert.equal(bots[0].s.players[0].stats.played, 1);
  for (const b of bots) b.ws.close();
  const avant = await moi(a.c); assert.equal(avant.stats.played, 1);

  // le site redémarre : tout est encore là
  server.stop(); await comptes.fermer();
  comptes = await base(fichier); server = createServer(comptes); await ouvrir();
  assert.deepEqual(await moi(a.c), avant);
  assert.equal((await fetch(url + '/photo/' + avant.avatar)).status, 200);
  assert.equal((await fetch(url + '/donnees/comptes.json')).status, 404);

  assert.equal((await post('connexion', { pseudo: nom, mdp: 'faux-faux' })).s, 400);
  const b = await post('connexion', { pseudo: nom.toUpperCase(), mdp: 'motdepasse1' }); assert.equal(b.s, 200);
  await post('deconnexion', {}, b.c); assert.equal(await moi(b.c), null); assert.ok(await moi(a.c));
  const c = await post('secours', { pseudo: nom, code: a.o.code.toLowerCase(), mdp: 'nouveaumdp' });
  assert.equal(c.s, 200); assert.equal(await moi(a.c), null); assert.ok(await moi(c.c));
  assert.equal((await post('connexion', { pseudo: nom, mdp: 'motdepasse1' })).s, 400);
  for (let i = 0; i < 8; i++) await post('connexion', { pseudo: 'inconnu' + nom, mdp: 'xxxxxxxxx' });
  assert.match((await post('connexion', { pseudo: 'inconnu' + nom, mdp: 'xxxxxxxxx' })).o.erreur, /Trop d'essais/);
  assert.equal((await post('suppression', { mdp: 'faux-faux' }, c.c)).s, 400);
  assert.equal((await post('suppression', { mdp: 'nouveaumdp' }, c.c)).s, 200); assert.equal(await moi(c.c), null);
  server.stop(); await comptes.fermer();
  comptes = await base(fichier); assert.equal(comptes.parCle.has(nom.toLowerCase()), false); await comptes.fermer();
});

async function partie(t, n, game, set) {
  const x = await table(t, n); await x.host.send({ t: 'choose', game }); if (set) await x.host.send({ t: 'settings', settings: set });
  await x.host.send({ t: 'start' }); const r = () => x.host.s.round, jeu = (b, m) => b.send({ t: 'game', turn: r().turn, ...m });
  return { ...x, r, jeu };
}
test('qui a écrit ça : anonymat, points, gagnant', async (t) => {
  const { bots, host, r, jeu } = await partie(t, 4, 'auteur', { total: 3 });
  assert.ok(!r().question.includes('{J}'));
  for (let k = 0; k < 3; k++) {
    bots[0].err = null; await jeu(bots[0], { a: 'ecrire', text: '  ' }); assert.ok(bots[0].err);
    for (const [i, b] of bots.entries()) { assert.equal(r().phase, 'ecrire'); await jeu(b, { a: 'ecrire', text: 'reponse' + i }); }
    assert.equal(r().phase, 'deviner');
    for (const b of bots) { assert.equal(b.s.round.reponses.filter((a) => a.mienne).length, 1); assert.ok(b.s.round.reponses.every((a) => !('auteur' in a))); }
    const rep = (i) => r().reponses.find((a) => a.text === 'reponse' + i).id;
    await jeu(bots[0], { a: 'attribue', r: rep(0), id: bots[1].id }); assert.deepEqual(host.s.round.choix, {}); // pas sa propre réponse
    await jeu(bots[1], { a: 'attribue', r: rep(0), id: bots[0].id }); // juste
    await jeu(bots[2], { a: 'attribue', r: rep(3), id: bots[0].id }); await jeu(bots[2], { a: 'attribue', r: rep(1), id: bots[0].id });
    assert.deepEqual(bots[2].s.round.choix, { [rep(1)]: bots[0].id }); // un nom ne sert qu'une fois
    for (const b of bots) await jeu(b, { a: 'pret' });
    assert.equal(r().phase, 'revele'); assert.deepEqual(r().delta, { [bots[1].id]: 3 }); // 1 trouvé + 2 car personne ne l'a reconnu
    await jeu(bots[1], { a: 'suite' }); assert.equal(r().phase, 'revele');
    await jeu(host, { a: 'suite' });
  }
  assert.equal(r().over, true); assert.deepEqual(r().gagnants, [bots[1].id]); assert.equal(host.s.players[1].score, 9);
});
test('qui a écrit ça : un joueur qui part ne bloque rien', async (t) => {
  const { bots, host, r, jeu } = await partie(t, 4, 'auteur');
  for (const b of bots.slice(0, 3)) await jeu(b, { a: 'ecrire', text: 'x' + b.id });
  assert.equal(r().phase, 'ecrire'); await bots[3].send({ t: 'leave' }); assert.equal(r().phase, 'deviner');
  assert.equal(host.s.round.reponses.length, 3);
});
const trait = (c = 0) => [{ c, w: 9, p: [1, 1, 50, 60] }];
test('téléphone dessiné : les carnets tournent, on ne voit que la page d\'avant', async (t) => {
  for (const n of [3, 4, 5]) {
    const { bots, host, r, jeu } = await partie(t, n, 'telephone');
    const vus = new Map(bots.map((b) => [b.id, []]));
    for (let e = 0; e < n; e++) {
      assert.equal(r().phase, e % 2 ? 'dessiner' : 'ecrire');
      for (const b of bots) if (e) { assert.notEqual(b.s.round.avant, null); vus.get(b.id).push(JSON.stringify(b.s.round.avant)); assert.equal(b.s.round.pages, undefined); }
      if (e === 1) for (const d of [[], 'x', [{ c: 99, w: 9, p: [1, 1] }], [{ c: 0, w: 7, p: [1, 1] }], [{ c: 0, w: 9, p: [1, 900] }], [{ c: 0, w: 9, p: [1, null, 'a', 2] }]]) { bots[1].err = null; await jeu(bots[1], { a: 'rendre', dessin: d }); assert.ok(bots[1].err, JSON.stringify(d)); }
      for (const [i, b] of bots.entries()) await jeu(b, e % 2 ? { a: 'rendre', dessin: [{ c: i, w: 9, p: [e, i] }] } : { a: 'rendre', text: `phrase ${e} ${i}` });
    }
    assert.equal(r().phase, 'revele'); assert.equal(r().pages.length, 1);
    const tout = [];
    for (let l = 0; l < n; l++) for (let p = 0; p < n; p++) {
      if (p === n - 1) { assert.equal(new Set(r().pages.map((g) => g.id)).size, n); tout.push(...r().pages); }
      if (l === 0 && p === 0) { const a = by(bots, r().pages[0].id), o = bots.find((b) => b !== a); await jeu(a, { a: 'coeur', i: 0 }); await jeu(o, { a: 'coeur', i: 0 }); await jeu(o, { a: 'coeur', i: 1 }); assert.equal(r().pages[0].coeurs.length, 1); var star = a; }
      const de = r().livre * 100 + r().page; await jeu(host, { a: 'page', de }); if (!r().over) { const now = r().page; await jeu(host, { a: 'page', de }); assert.equal(r().page, now); }
    }
    assert.equal(tout.length, n * n); assert.equal(r().over, true); assert.deepEqual(r().gagnants, [star.id]);
  }
});
test('le traître : rôles secrets, votes, missions, victoire', async (t) => {
  for (const camp of ['loyaux', 'traitres']) {
    const { bots, host, r, jeu } = await partie(t, 6, 'traitre');
    const T = bots.filter((b) => b.s.round.role.traitre), L = bots.filter((b) => !b.s.round.role.traitre);
    assert.equal(T.length, 2); assert.deepEqual(T[0].s.round.role.allies, [T[1].id]);
    for (const b of L) { assert.deepEqual(b.s.round.role, { traitre: false }); assert.equal(b.s.round.impostors, undefined); }
    let tours = 0;
    while (!r().over && tours++ < 6) {
      const chef = by(bots, r().chef), taille = r().tailles[r().mission], eq = camp === 'loyaux' ? L.slice(0, taille) : [T[0], ...L].slice(0, taille);
      await jeu(bots.find((b) => b !== chef), { a: 'choisir', id: L[0].id }); assert.deepEqual(r().equipe, []);
      await jeu(chef, { a: 'proposer' }); assert.equal(r().phase, 'equipe');
      for (const b of eq) await jeu(chef, { a: 'choisir', id: b.id });
      await jeu(chef, { a: 'proposer' }); assert.equal(r().phase, 'vote');
      for (const b of bots) { assert.equal(r().dernier?.type === 'vote' && r().phase === 'vote' && tours === 1, false); await jeu(b, { a: 'voter', oui: true }); }
      assert.equal(r().phase, 'mission');
      for (const b of eq) { if (L.includes(b)) { await jeu(b, { a: 'agir', ok: false }); assert.ok(!r().prets.includes(b.id) || r().phase !== 'mission'); } await jeu(b, { a: 'agir', ok: !T.includes(b) }); }
      for (const b of L) assert.ok(!b.raw.at(-1).includes('"actes"'));
    }
    assert.equal(r().camp, camp); assert.equal(r().resultats.length, 3); assert.equal(host.s.players.filter((p) => p.score === 2).length, camp === 'loyaux' ? 4 : 2);
  }
});
test('le traître : cinq refus de suite, départ, minimum de joueurs', async (t) => {
  const { bots, host, r, jeu } = await partie(t, 5, 'traitre', { votes: 'secrets' });
  for (let k = 0; k < 5; k++) {
    const chef = by(bots, r().chef); for (const id of r().order.slice(0, r().tailles[0])) await jeu(chef, { a: 'choisir', id }); await jeu(chef, { a: 'proposer' });
    for (const b of bots) await jeu(b, { a: 'voter', oui: false }); assert.equal(r().dernier.votes, null);
  }
  assert.equal(r().camp, 'traitres'); assert.equal(r().why, 'refus');
  await host.send({ t: 'start' }); await bots[4].send({ t: 'leave' }); assert.equal(r().over, true); assert.equal(r().camp, null);
  await bots[3].send({ t: 'leave' }); await host.send({ t: 'start' }); assert.match(host.err.msg, /au moins 4/);
});

test('le traître à 4 : un infiltré, deux sabotages suffisent', async (t) => {
  const { bots, r, jeu } = await partie(t, 4, 'traitre');
  const T = bots.find((b) => b.s.round.role.traitre); assert.equal(bots.filter((b) => b.s.round.role.traitre).length, 1);
  for (let k = 0; k < 2; k++) {
    const chef = by(bots, r().chef), eq = [T, ...bots.filter((b) => b !== T)].slice(0, r().tailles[k]);
    for (const b of eq) await jeu(chef, { a: 'choisir', id: b.id }); await jeu(chef, { a: 'proposer' });
    for (const b of bots) await jeu(b, { a: 'voter', oui: true }); for (const b of eq) await jeu(b, { a: 'agir', ok: b !== T });
  }
  assert.equal(r().camp, 'traitres');
});
test('anti-spam : une rafale de messages est ignorée', async (t) => {
  const { bots, host } = await table(t, 3, true);
  for (let i = 0; i < 300; i++) bots[1].ws.send(JSON.stringify({ t: 'team', side: i % 2 }));
  await host.send({ t: 'choose', game: 'mots' }); const n = host.log.length;
  for (let i = 0; i < 300; i++) bots[1].ws.send(JSON.stringify({ t: 'team', side: i % 2 }));
  await wait(300); assert.ok(host.log.length - n < 20);
});
test('vos questions, et le chat', async (t) => {
  const { bots, bot, host } = await table(t, 3);
  await host.send({ t: 'choose', game: 'auteur' }); await host.send({ t: 'settings', settings: { packs: ['perso'] } });
  await host.send({ t: 'start' }); assert.match(host.err.msg, /Personne/);
  await bots[1].send({ t: 'questions', text: 'Que cache {J} ?\n\nQue cache {J} ?\nx' }); assert.equal(host.s.players[1].questions, 1);
  await host.send({ t: 'start' }); assert.match(host.s.round.question, /^Que cache J\d \?$/);
  await bots[1].send({ t: 'chat', text: '  <b>salut</b>\n ' }); await bots[1].send({ t: 'chat', text: 'trop vite' }); await bots[2].send({ t: 'chat', text: ' ' });
  assert.deepEqual(host.log.filter((m) => m.t === 'chat').map((m) => m.msg), [{ id: bots[1].id, nom: 'J1', text: '<b>salut</b>' }]);
  const late = await bot({ t: 'join', code: host.code, name: 'Z' }); assert.equal(late.log.find((m) => m.t === 'chats').liste.length, 1);
});
// Joue n'importe quelle manche jusqu'au bout, tous jeux confondus.
async function finirManche(bots, host) {
  const r = () => host.s.round, j = (b, m) => b.send({ t: 'game', turn: r().turn, ...m });
  for (let g = 0; g < 1500 && r() && !r().over; g++) {
    const R = r(), G = host.s.game;
    if (G === 'imposteur' || G === 'dessin') {
      if (R.phase === 'clues') await j(by(bots, R.speaker), { a: 'clue', text: 'i' + R.turn, pts: [1, 1, 9, 9] });
      else if (R.phase === 'guess') await j(by(bots, R.attendus?.[0] ?? R.accused), { a: 'guess', text: 'zz' });
      else for (const b of bots) await j(b, { a: 'vote', id: bots.find((x) => x !== b).id });
    } else if (G === 'eclair') {
      if (R.phase === 'pari') { for (const b of bots) if (!R.duel.includes(b.id)) await j(b, { a: 'parier', id: R.duel[0] }); }
      else { const t = R.vue.trait; if (R.jeu === 'reflexes' ? R.vue.jeu.phase !== 'go' && R.vue.jeu.phase !== 'attente' : t === -1) { await wait(120); continue; } const k = t === 2 || t === -1 ? g % 2 : t, b = by(bots, R.duel[k]), v = b.s.round.vue, libre = v.jeu.c?.map((x, i) => (x === null ? i : -1)).filter((i) => i >= 0);
        await b.send({ t: 'game', a: 'coup', n: v.n, c: R.jeu === 'pfc' ? { x: Math.floor(Math.random() * 3) } : R.jeu === 'memory' ? { i: libre[Math.floor(Math.random() * libre.length)] } : R.jeu === 'puissance4' ? { c: v.jeu.g.slice(0, 7).indexOf(-1) } : { ms: 200 } }); }
    } else if (G === 'mots') {
      if (R.phase === 'indice') await j(by(bots, R.guides[R.side]), { a: 'indice', text: 'qzx', n: 9 });
      else { const b = bots.find((x) => R.sides[R.side].includes(x.id) && !R.guides.includes(x.id)), i = R.cells.findIndex((c) => !c.seen); await j(b, { a: 'pointe', i }); await j(b, { a: 'revele', i }); }
    } else if (G === 'auteur') {
      if (R.phase === 'ecrire') for (const b of bots) await j(b, { a: 'ecrire', text: 'r' + b.id }); else if (R.phase === 'deviner') for (const b of bots) await j(b, { a: 'pret' }); else await j(host, { a: 'suite' });
    } else if (G === 'culture') {
      if (R.phase === 'question') for (const [i, b] of bots.entries()) await j(b, i ? { a: 'passer' } : { a: 'repondre', text: R.question.type === 'choix' ? R.question.choix[0] : R.question.type === 'vf' ? 'Vrai' : 'zz' }); else { if (!R.n && R.copies.some((c) => c.text && !c.ok)) await j(host, { a: 'juger', id: R.copies.find((c) => c.text).id }); await j(host, { a: 'suite' }); }
    } else if (G === 'telephone') {
      if (R.phase === 'revele') { if (!R.page) await j(bots.find((b) => b.id !== R.pages[0].id), { a: 'coeur', i: 0 }); await j(host, { a: 'page', de: R.livre * 100 + R.page }); }
      else for (const b of bots) await j(b, R.phase === 'dessiner' ? { a: 'rendre', dessin: trait() } : { a: 'rendre', text: 'p' });
    } else {
      if (R.phase === 'equipe') { const c = by(bots, R.chef); for (const id of R.order.slice(0, R.tailles[R.mission])) await j(c, { a: 'choisir', id }); await j(c, { a: 'proposer' }); }
      else if (R.phase === 'vote') for (const b of bots) await j(b, { a: 'voter', oui: true }); else for (const id of R.equipe) await j(by(bots, id), { a: 'agir', ok: true });
    }
  }
  assert.ok(r().over, host.s.game);
}
test('soirée endiablée : les sept jeux s\'enchaînent, points et vainqueur', async (t) => {
  const { bots, host } = await table(t, 4);
  await host.send({ t: 'choose', game: 'soiree' }); await host.send({ t: 'settings', settings: { total: 8, jeux: ['imposteur', 'dessin', 'mots', 'auteur', 'telephone', 'traitre', 'culture'] } });
  await bots[1].send({ t: 'start' }); assert.equal(host.s.soiree, null);
  await host.send({ t: 'start' });
  const vus = [];
  for (let k = 0; k < 8; k++) {
    assert.equal(host.s.soiree.phase, 'annonce'); assert.equal(host.s.round, null); vus.push(host.s.game);
    await host.send({ t: 'choose', game: 'mots' }); await host.send({ t: 'settings', settings: { total: 3 } }); assert.equal(host.s.game, vus.at(-1));
    await host.send({ t: 'start' }); assert.ok(host.s.round, 'manche lancée');
    await finirManche(bots, host); assert.equal(host.s.soiree.n, k + 1);
    await host.send({ t: 'start' });
  }
  assert.equal(new Set(vus.slice(0, 7)).size, 7, 'les sept jeux passent avant toute répétition'); assert.ok(vus.every((x, i) => x !== vus[i - 1]));
  const s = host.s.soiree; assert.equal(s.phase, 'fin'); const top = Math.max(...Object.values(s.points));
  assert.ok(top >= 3); assert.deepEqual(s.gagnants.sort(), Object.keys(s.points).filter((id) => s.points[id] === top).sort());
  await host.send({ t: 'lobby' }); assert.equal(host.s.soiree, null); assert.equal(host.s.game, 'soiree');
});
test('badges, rangs et classement', async () => {
  const c = await base(), nom = 'B' + Date.now() % 1e8, { compte: a } = await c.inscrire({ pseudo: nom, mdp: 'motdepasse1' }), { compte: b } = await c.inscrire({ pseudo: nom + 'b', mdp: 'motdepasse1' });
  assert.deepEqual(c.compter(a, { jeu: 'imposteur', won: true, imp: true, points: 3 }), { badges: ['premier'], rang: null });
  c.compter(a, { jeu: 'mots', won: true, faits: {} });
  const g = c.compter(a, { jeu: 'mots', won: true, faits: { noir: true } }); assert.deepEqual(g.badges.sort(), ['noir', 'serie3']);
  assert.deepEqual(c.compter(a, { jeu: 'mots', won: false, faits: { noir: true } }).badges, []); assert.equal(a.stats.serie, 0); assert.equal(a.stats.record, 3);
  assert.equal(c.public(a).rang.nom, "Élève de l'Académie");
  assert.deepEqual(c.compter(a, { jeu: 'soiree', won: true, general: false }).badges, ['fete']); assert.equal(a.stats.played, 4);
  c.compter(b, { jeu: 'mots', won: true }); c.compter(b, { jeu: 'mots', won: true });
  const moi = (L) => L.filter((x) => x.pseudo.startsWith(nom)).map((x) => x.pseudo + x.won);
  assert.deepEqual(moi(c.classement(null)), [nom + '3', nom + 'b2']); assert.deepEqual(moi(c.classement('mots')), [nom + 'b2', nom + '2']); assert.deepEqual(moi(c.classement('imposteur')), [nom + '1']);
  assert.ok(!/trace/.test(JSON.stringify(c.classement(null))));
  // un compte créé avant cette version
  c.ranger({ id: 'vieux', pseudo: nom + 'v', stats: { played: 2, won: 1, imp: 0, impWon: 0, points: 2 }, bio: '', photo: null }); c.compter(c.parId.get('vieux'), { jeu: 'dessin', won: true }); assert.equal(c.parId.get('vieux').stats.played, 3);
  await c.fermer();
});

test('soirée : duels éclair, paris, points', async (t) => {
  const { bots, host } = await table(t, 4); await host.send({ t: 'choose', game: 'eclair' }); assert.notEqual(host.s.game, 'eclair');
  await host.send({ t: 'choose', game: 'soiree' }); await host.send({ t: 'settings', settings: { total: 3, jeux: ['eclair'] } }); await host.send({ t: 'start' }); const passes = new Set();
  for (let k = 0; k < 2; k++) { await host.send({ t: 'start' }); const D = host.s.round.duel; D.forEach((id) => passes.add(id)); await by(bots, D[0]).send({ t: 'game', a: 'parier', id: D[0] }); assert.deepEqual(host.s.round.prets, []); await finirManche(bots, host); if (host.s.round.gagnants.length) assert.equal(host.s.soiree.gains[host.s.round.gagnants[0]], 3); await host.send({ t: 'start' }); }
  assert.equal(passes.size, 4, 'tout le monde passe avant de repasser');
});
test('imposteur : une partie dure le nombre de manches choisi, puis désigne le vainqueur', async (t) => {
  for (const total of [5, 10, 15]) {
    const { bots, host } = await table(t, 3);
    await host.send({ t: 'settings', settings: { manches: 7 } }); assert.equal(host.s.settings.manches, 5);
    await bots[1].send({ t: 'settings', settings: { manches: 15 } }); assert.equal(host.s.settings.manches, 5, 'seul l\'hôte règle');
    await host.send({ t: 'settings', settings: { manches: total, mode: 'proche', turns: 1 } });
    const somme = {}, mots = new Set();
    for (let k = 1; k <= total; k++) {
      await host.send({ t: 'start' }); assert.equal(host.s.round.phase, 'clues'); assert.equal(host.s.round.partie.n, k - 1);
      await finirManche(bots, host);
      const r = host.s.round; assert.equal(r.partie.n, k); mots.add(r.word);
      for (const [id, n] of Object.entries(r.gain)) somme[id] = (somme[id] || 0) + n;
      for (const b of bots) assert.equal(r.partie.points[b.id], somme[b.id] || 0);
    }
    assert.equal(mots.size >= total - 1, true, 'les mots changent');
    await bots[1].send({ t: 'start' }); assert.equal(host.s.round.phase, 'result');
    await host.send({ t: 'start' }); const q = host.s.round.partie, top = Math.max(...Object.values(q.points));
    assert.equal(host.s.round.phase, 'fin'); assert.deepEqual([...q.gagnants].sort(), Object.keys(q.points).filter((id) => q.points[id] === top).sort());
    await host.send({ t: 'start' }); assert.equal(host.s.round.phase, 'clues'); assert.equal(host.s.round.partie.n, 0); assert.deepEqual(Object.values(host.s.round.partie.points), [0, 0, 0]);
  }
});
test('imposteur : un départ en cours de partie ne bloque pas la suite', async (t) => {
  const { bots, host } = await table(t, 4);
  await host.send({ t: 'settings', settings: { mode: 'proche', turns: 1 } });
  await host.send({ t: 'start' }); await finirManche(bots, host);
  await bots[3].send({ t: 'leave' }); const reste = bots.slice(0, 3);
  for (let k = 2; k <= 5; k++) { await host.send({ t: 'start' }); await finirManche(reste, host); assert.equal(host.s.round.partie.n, k); }
  await host.send({ t: 'start' }); assert.equal(host.s.round.phase, 'fin'); assert.equal(host.s.round.partie.noms[bots[3].id], 'J3'); assert.ok(!host.s.round.partie.gagnants.includes(bots[3].id));
  await host.send({ t: 'lobby' }); assert.equal(host.s.round, null); await host.send({ t: 'choose', game: 'dessin' }); assert.equal(host.s.settings.manches, undefined);
  await host.send({ t: 'start' }); assert.equal(host.s.round.partie, null);
});
test('imposteur : les listes de mots sont propres', () => {
  const P = require('../games/imposteur-mots'), vus = new Set();
  for (const k in P) for (const w of P[k].words) {
    assert.equal(w.length, 2, w.join()); const [a, b] = w.map(norm); assert.ok(a && b && a !== b, w.join()); assert.ok(w.every((x) => x.length <= 40));
    const c = [a, b].sort().join('|'); assert.ok(!vus.has(c), 'paire en double : ' + w.join(' / ')); vus.add(c);
  }
  assert.ok(vus.size > 480);
});

// Faux Dessinateur : après le vote, l'imposteur tente toujours le mot.
async function dessinJusquauVol(t, n, reglages, demasque) {
  const { bots, host } = await table(t, n); await host.send({ t: 'choose', game: 'dessin' }); await host.send({ t: 'settings', settings: { turns: 1, ...reglages } }); await host.send({ t: 'start' });
  while (host.s.round.phase === 'clues') { const r = host.s.round; await by(bots, r.speaker).send({ t: 'game', a: 'clue', turn: r.turn, pts: [1, 1, 9, 9] }); }
  const w = bots.map((b) => b.s.round.card.word ?? null), mot = w.filter(Boolean).sort((a, b) => w.filter((y) => y === b).length - w.filter((y) => y === a).length)[0], imps = bots.filter((b, i) => w[i] !== mot), bons = bots.filter((b, i) => w[i] === mot);
  for (const b of bots) await b.send({ t: 'game', a: 'vote', id: demasque ? (b === imps[0] ? bons[0] : imps[0]).id : (b === bons[0] ? imps[0] : bons[0]).id });
  return { bots, host, mot, imps, bons };
}
test('faux dessinateur : l\'imposteur qui trouve le mot prend tout, démasqué ou non', async (t) => {
  for (const mode of ['proche', 'vide']) for (const demasque of [true, false]) {
    const { host, mot, imps, bons } = await dessinJusquauVol(t, 4, { mode }, demasque); let r = host.s.round;
    assert.equal(r.phase, 'guess'); assert.deepEqual(r.suspects, [imps[0].id]); assert.equal(r.demasque, demasque); assert.equal(bons[0].s.round.word, undefined);
    assert.ok(!JSON.stringify(imps[0].s).includes(JSON.stringify(mot)), 'le mot ne fuit pas');
    await bons[0].send({ t: 'game', a: 'guess', text: mot }); assert.equal(host.s.round.phase, 'guess');
    await imps[0].send({ t: 'game', a: 'guess', text: ' ' + mot.toUpperCase() }); r = host.s.round;
    assert.equal(r.winner, 'vol'); assert.deepEqual(r.gain, { [imps[0].id]: 3 }); assert.equal(imps[0].s.round.won, true); assert.equal(bons[0].s.round.won, false);
  }
});
test('faux dessinateur : s\'il rate, les points restent ceux du vote', async (t) => {
  let x = await dessinJusquauVol(t, 4, {}, true); await x.imps[0].send({ t: 'game', a: 'guess', text: 'zzz' }); assert.equal(x.host.s.round.winner, 'table'); assert.deepEqual(x.host.s.round.gain, Object.fromEntries(x.bons.map((b) => [b.id, 2]))); assert.equal(x.host.s.round.devine[x.imps[0].id], 'zzz');
  x = await dessinJusquauVol(t, 4, {}, false); await x.imps[0].send({ t: 'game', a: 'guess', text: '' }); assert.equal(x.host.s.round.winner, 'imposteur'); assert.equal(x.host.s.round.gain[x.imps[0].id], 3); assert.equal(x.host.s.round.gain[x.bons[0].id], 1);
  // deux imposteurs : chacun tente sa chance, un seul trouve
  x = await dessinJusquauVol(t, 5, { impostors: 2 }, false); await x.imps[0].send({ t: 'game', a: 'guess', text: 'zzz' }); assert.equal(x.host.s.round.phase, 'guess'); assert.equal(x.host.s.round.attendus.length, 1);
  await x.imps[0].send({ t: 'game', a: 'guess', text: x.mot }); assert.equal(x.host.s.round.phase, 'guess', 'un seul essai'); await x.imps[1].send({ t: 'game', a: 'guess', text: x.mot }); assert.deepEqual(x.host.s.round.gain, { [x.imps[1].id]: 3 });
});
test('culture : réponses cachées, correction par l\'hôte, points et classement', async (t) => {
  const { bots, host } = await table(t, 3); await host.send({ t: 'choose', game: 'culture' }); await host.send({ t: 'settings', settings: { total: 7, timer: 5 } }); assert.equal(host.s.settings.total, 10); assert.equal(host.s.settings.timer, 30);
  await host.send({ t: 'settings', settings: { packs: [] } }); await host.send({ t: 'start' }); assert.match(host.err.msg, /thème/);
  await host.send({ t: 'settings', settings: { packs: ['histoire', 'drapeaux'] } }); await host.send({ t: 'start' });
  const P = require('../games/culture-questions'), T = [...P.histoire.questions, ...P.drapeaux.questions], vues = new Set(), j = (b, m) => b.send({ t: 'game', turn: host.s.round.turn, ...m }), bonnes = [];
  for (let k = 0; k < 10; k++) {
    const r = host.s.round, q = r.question; assert.equal(r.phase, 'question'); assert.equal(r.n, k); assert.equal(r.reponse, undefined); assert.equal(r.copies, undefined); assert.equal(q.rep, undefined); assert.ok(r.deadline);
    const vrai = T.find((x) => x.type === q.type && (q.type === 'drapeau' ? x.montre === q.montre : x.q === q.q && (q.type !== 'lettres' || [...x.rep[0].toUpperCase()].sort().join('') === [...q.montre].sort().join('')) && (q.type !== 'emoji' || x.montre === q.montre))); vues.add(vrai); bonnes.push(vrai);
    if (q.type === 'lettres') assert.notEqual(q.montre, vrai.rep[0].toUpperCase());
    await j(bots[1], { a: 'repondre', text: q.type === 'liste' ? vrai.rep.slice(0, q.combien).join(', ') : vrai.rep[0] }); assert.equal(host.s.round.n, k); assert.ok(!JSON.stringify(host.s.round).includes('"text"'));
    if (k === 0) { await j(bots[1], { a: 'modifier' }); assert.equal(host.s.round.prets.length, 0); await j(bots[1], { a: 'repondre', text: q.type === 'liste' ? vrai.rep.slice(0, q.combien).join(', ') : vrai.rep[0] }); }
    await j(bots[2], { a: 'passer' }); await j(host, { a: 'passer' });
  }
  assert.equal(vues.size, 10, 'pas de doublon');
  let r = host.s.round; assert.equal(r.phase, 'correction'); assert.equal(r.deadline, 0); assert.ok(host.s.players.every((p) => p.score === 0), 'scores cachés');
  let total = 0;
  for (let k = 0; k < 10; k++) {
    r = host.s.round; assert.equal(r.n, k); const c = r.copies.find((x) => x.id === bots[1].id); assert.equal(c.ok, true, r.question.q + ' ' + c.text); total += r.question.pts;
    if (k === 1) { await j(bots[1], { a: 'juger', id: bots[1].id }); assert.equal(host.s.round.copies.find((x) => x.id === bots[1].id).ok, true); await j(host, { a: 'juger', id: bots[1].id }); assert.equal(host.s.round.copies.find((x) => x.id === bots[1].id).ok, false); total -= r.question.pts; await j(host, { a: 'avant' }); assert.equal(host.s.round.n, 0); await j(host, { a: 'suite' }); }
    await j(bots[1], { a: 'suite' }); assert.equal(host.s.round.n, k); await j(host, { a: 'suite' });
  }
  r = host.s.round; assert.ok(r.over); assert.deepEqual(r.gain, { [bots[1].id]: total }); assert.deepEqual(r.gagnants, [bots[1].id]); assert.equal(host.s.players.find((p) => p.id === bots[1].id).score, total);
});
test('culture : correction automatique et banque de questions', () => {
  const { juger } = require('../games/culture'), P = require('../games/culture-questions'), ids = new Set(); let n = 0;
  for (const k in P) for (const q of P[k].questions) {
    n++; assert.ok(!ids.has(q.id), 'double : ' + q.q); ids.add(q.id); assert.ok([1, 2, 3].includes(q.pts) && q.q && q.rep[0], JSON.stringify(q));
    if (q.type === 'choix') assert.equal(new Set(q.choix).size, 4, q.q); if (q.type === 'vf') assert.ok(['Vrai', 'Faux'].includes(q.rep[0]), q.q); if (q.type === 'nombre') assert.ok(Number(q.rep[0]) > 0, q.q);
    assert.equal(juger(q, { a: q.type === 'liste' ? q.rep.slice(0, q.combien).join(', ') : q.rep[0] }).a, true, q.q); if (q.type !== 'nombre') assert.equal(juger(q, { a: 'qzxw' }).a, false, q.q);
  }
  assert.ok(n > 450);
  const Q = (type, rep, o) => ({ type, rep, ...o });
  assert.deepEqual(juger(Q('nombre', ['330']), { a: '300 m', b: '350', c: '310', d: 'aucune idée', e: '350m' }), { a: false, b: true, c: true, e: true });
  assert.deepEqual(juger(Q('nombre', ['384400']), { a: '384 400 km', b: '400000' }), { a: true, b: false });
  assert.deepEqual(juger(Q('texte', ['1789']), { a: '1788', b: 'en 1789', c: '1789 ' }), { a: false, b: true, c: true });
  assert.deepEqual(juger(Q('liste', ['Gâteau', 'Râteau', 'Château'], { combien: 2 }), { a: 'gateau, rateau', b: 'gateau, gateau', c: 'château et gâteau', d: 'gateau' }), { a: true, b: false, c: true, d: false });
});
