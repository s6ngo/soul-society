// Qui a écrit ça ? Une question, des réponses anonymes, il faut retrouver les auteurs.
// Déroulé d'une question : ecrire -> deviner -> revele. Après la dernière : result
const { rnd, shuffle, txt, oneOf, newId, present, find, gone, minuteur, actifs, meilleurs } = require('./commun');
const PACKS = require('./auteur-questions');
const ids = Object.keys(PACKS);

function settings(s) {
  return {
    total: oneOf(s.total, [3, 5, 8], 5), timer: oneOf(s.timer, [0, 60, 120], 0),
    packs: Array.isArray(s.packs) ? [...ids, 'perso'].filter((k) => s.packs.includes(k)) : ['soft', 'potes', 'perso'],
  };
}

function start(room) {
  const who = present(room);
  if (who.length < 3) return 'Il faut être au moins 3 pour lancer la partie.';
  if (!banque(room).length) return room.settings.packs.includes('perso') ? 'Personne n\'a encore écrit de question. Ajoutez-en, ou cochez une autre liste.' : 'Coche au moins une liste de questions.';
  room.round = { id: newId(), over: false, order: shuffle(who).map((p) => p.id), n: 0, total: room.settings.total, turn: -1, gain: {}, introuvable: {}, deadline: 0 };
  question(room);
  return null;
}

const banque = (room) => room.settings.packs.flatMap((k) => (k === 'perso' ? room.players.flatMap((p) => p.questions) : PACKS[k].questions));

function question(room) {
  const r = room.round, pool = banque(room);
  let fresh = pool.filter((q) => !room.used.has('q:' + q));
  if (!fresh.length) { for (const q of pool) room.used.delete('q:' + q); fresh = pool; }
  const q = fresh[rnd(fresh.length)]; room.used.add('q:' + q);
  const la = r.order.filter((id) => !gone(room, id)), nom = find(room, la[rnd(la.length)]).name;
  // Fonction de remplacement : un pseudo contenant « $& » resterait intact.
  Object.assign(r, { phase: 'ecrire', question: q.replaceAll('{J}', () => nom), textes: {}, reponses: [], choix: {}, prets: new Set(), delta: {} });
  r.turn++;
  minuteur(room, room.settings.timer, () => deviner(room));
}
function deviner(room) {
  const r = room.round;
  r.reponses = shuffle(Object.entries(r.textes)).map(([auteur, text]) => ({ id: newId(), auteur, text }));
  if (r.reponses.length < 2) return reveler(room);
  Object.assign(r, { phase: 'deviner', prets: new Set() });
  r.turn++;
  minuteur(room, room.settings.timer && room.settings.timer + 30, () => reveler(room));
}
function reveler(room) {
  const r = room.round, give = (id, n) => { r.delta[id] = (r.delta[id] || 0) + n; };
  if (r.reponses.length >= 2) for (const a of r.reponses) {
    const ok = r.order.filter((id) => id !== a.auteur && r.choix[id]?.[a.id] === a.auteur), essais = r.order.filter((id) => id !== a.auteur && r.choix[id]?.[a.id]);
    for (const id of ok) give(id, 1);
    if (!ok.length && essais.length) { give(a.auteur, 2); r.introuvable[a.auteur] = (r.introuvable[a.auteur] || 0) + 1; } // personne ne l'a reconnu
  }
  for (const [id, n] of Object.entries(r.delta)) { r.gain[id] = (r.gain[id] || 0) + n; const p = find(room, id); if (p) p.score += n; }
  r.n++; r.turn++;
  Object.assign(r, { phase: 'revele', prets: new Set() });
  minuteur(room, 0);
}
function finir(room, annulee) {
  const r = room.round;
  clearTimeout(room.turnTimer);
  Object.assign(r, { phase: 'result', over: true, deadline: 0, annulee: !!annulee, won: annulee ? null : meilleurs(r) });
}
function avancer(room) {
  const r = room.round, la = actifs(room);
  if (!la.length || !la.every((id) => r.prets.has(id))) return;
  if (r.phase === 'ecrire') deviner(room); else if (r.phase === 'deviner') reveler(room);
}

function action(room, p, m, host) {
  const r = room.round, dedans = r.order.includes(p.id);
  if (r.over || m.turn !== r.turn) return false;
  switch (m.a) {
    case 'ecrire': {
      if (r.phase !== 'ecrire' || !dedans) return false;
      const t = txt(m.text, 120);
      if (!t) return 'Écris une réponse.';
      r.textes[p.id] = t; r.prets.add(p.id); avancer(room); return true;
    }
    case 'modifier':
      if (!dedans || !r.prets.delete(p.id)) return false;
      return true;
    case 'attribue': {
      const a = r.reponses.find((x) => x.id === m.r);
      if (r.phase !== 'deviner' || !dedans || r.prets.has(p.id) || !a || a.auteur === p.id || !r.order.includes(m.id) || m.id === p.id) return false;
      const c = (r.choix[p.id] ??= {});
      const avant = c[a.id];
      for (const k of Object.keys(c)) if (c[k] === m.id) delete c[k]; // un joueur n'a écrit qu'une réponse
      if (avant === m.id) delete c[a.id]; else c[a.id] = m.id;
      return true;
    }
    case 'pret':
      if (r.phase !== 'deviner' || !dedans) return false;
      r.prets.add(p.id); avancer(room); return true;
    case 'suite': // l'hôte fait avancer la partie
      if (!host) return false;
      if (r.phase === 'ecrire') deviner(room); else if (r.phase === 'deviner') reveler(room); else if (r.n >= r.total) finir(room); else question(room);
      return true;
    case 'autre': // une question qui ne plaît pas
      if (!host || r.phase !== 'ecrire') return false;
      question(room); return true;
  }
  return false;
}

function presence(room) {
  const r = room.round;
  if (r.over) return;
  if (r.order.filter((id) => !gone(room, id)).length < 2) return finir(room, true);
  avancer(room);
}

function view(room, p) {
  const r = room.round, v = { id: r.id, phase: r.phase, over: r.over, order: r.order, inRound: r.order.includes(p.id), turn: r.turn, n: r.n, total: r.total, question: r.question, deadline: r.deadline, prets: [...r.prets], mien: r.textes[p.id] ?? null };
  if (r.phase === 'deviner') { v.reponses = r.reponses.map((a) => ({ id: a.id, text: a.text, mienne: a.auteur === p.id })); v.choix = r.choix[p.id] || {}; }
  if (r.phase === 'revele') {
    v.delta = r.delta;
    v.reponses = r.reponses.map((a) => ({ id: a.id, text: a.text, auteur: a.auteur, choix: r.order.filter((id) => r.choix[id]?.[a.id]).map((id) => [id, r.choix[id][a.id]]) }));
  }
  if (r.over) Object.assign(v, { gain: r.gain, gagnants: r.won || [], annulee: r.annulee, won: r.won && r.won.includes(p.id) });
  return v;
}

const faits = (r, id) => ({ auteur: r.gain[id] || 0, introuvable: r.introuvable[id] || 0 });

module.exports = { faits, min: 3, settings, start, action, presence, view, options: { packs: [...ids.map((id) => ({ id, name: PACKS[id].name })), { id: 'perso', name: 'Vos questions' }] } };
