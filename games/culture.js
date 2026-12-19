// Culture G : un quiz où tout le monde répond en même temps, puis on corrige ensemble.
// Déroulé : question (une par une, sans la réponse) -> correction (une par une) -> result. Les scores restent cachés jusqu'au bout.
const crypto = require('crypto');
const { rnd, shuffle, txt, oneOf, newId, norm, same, present, find, gone, minuteur, actifs, meilleurs } = require('./commun');
const PACKS = require('./culture-questions');
const ids = Object.keys(PACKS);
for (const k of ids) for (const q of PACKS[k].questions) q.id = crypto.createHash('sha1').update(q.type + q.q + (q.rep[0] || '')).digest('base64url').slice(0, 6);
const MEMOIRE = 400; // questions déjà vues, retenues dans chaque compte pour éviter les répétitions
const recentes = new Map(); let horloge = 0;

const settings = (s) => ({
  total: oneOf(s.total, [10, 20, 30, 40], 10), timer: oneOf(s.timer, [15, 30, 45, 60], 30),
  packs: Array.isArray(s.packs) ? ids.filter((k) => s.packs.includes(k)) : ids,
});

// Les questions jamais vues d'abord, puis les plus anciennes. Les thèmes se mélangent à parts égales.
function tirer(room, who, n) {
  const vues = new Map();
  for (const p of who) (p.compte?.quiz || []).forEach((id, i) => vues.set(id, Math.max(vues.get(id) || 0, i + 1)));
  const age = (q) => (recentes.has(q.id) ? 1e6 + recentes.get(q.id) : vues.get(q.id) || 0);
  const tas = shuffle(room.settings.packs).map((k) => ({ theme: PACKS[k].name, L: shuffle(PACKS[k].questions).sort((a, b) => age(a) - age(b)) }));
  const out = [];
  while (out.length < n && tas.some((t) => t.L.length)) for (const t of tas) if (t.L.length && out.length < n) out.push({ ...t.L.shift(), theme: t.theme });
  for (const q of out) recentes.set(q.id, ++horloge);
  return shuffle(out).map((q) => ({ ...q, choix: q.type === 'choix' ? shuffle(q.choix) : null, montre: q.type === 'lettres' ? melanger(q.rep[0]) : q.montre }));
}
function melanger(mot) {
  const L = [...norm2(mot)];
  for (let k = 0; k < 20; k++) { const m = shuffle(L).join(''); if (m !== L.join('')) return m.toUpperCase(); }
  return L.reverse().join('').toUpperCase();
}
const norm2 = (s) => s.normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/gi, 'oe').replace(/[^a-z]/gi, '').toLowerCase();

function start(room) {
  const who = present(room);
  if (who.length < 2) return 'Il faut être au moins 2 pour lancer la partie.';
  if (!room.settings.packs.length) return 'Coche au moins un thème.';
  const L = tirer(room, who, room.settings.total);
  room.round = { id: newId(), over: false, order: shuffle(who).map((p) => p.id), L, n: 0, total: L.length, turn: 0, phase: 'question', textes: L.map(() => ({})), juste: L.map(() => ({})), prets: new Set(), gain: {}, deadline: 0 };
  minuteur(room, room.settings.timer, () => suivante(room));
  return null;
}

function suivante(room) {
  const r = room.round;
  r.n++; r.turn++; r.prets = new Set();
  if (r.n < r.total) return minuteur(room, room.settings.timer, () => suivante(room));
  minuteur(room, 0);
  Object.assign(r, { phase: 'correction', n: 0 });
  r.L.forEach((q, i) => { r.juste[i] = juger(q, r.textes[i]); });
}

// Première correction, faite par le serveur. L'hôte peut tout changer ensuite.
const nombre = (t) => { const m = /-?\d+(?:[.,]\d+)?/.exec(String(t).replace(/(\d)[\s\u00a0\u202f](?=\d{3}\b)/g, '$1')); return m ? Number(m[0].replace(',', '.')) : null; };
function bonne(t, rep) {
  if (/^\d+$/.test(norm(rep))) return norm(t) === norm(rep) || (/^\D*\d+\D*$/.test(t) && nombre(t) === Number(norm(rep)));
  return same(t, rep);
}
function juger(q, textes) {
  const out = {}, E = Object.entries(textes);
  if (q.type === 'nombre') {
    const d = E.map(([id, t]) => [id, nombre(t)]).filter(([, x]) => x !== null).map(([id, x]) => [id, Math.abs(x - Number(q.rep[0]))]), min = Math.min(...d.map(([, x]) => x));
    for (const [id, x] of d) out[id] = x === min;
  } else if (q.type === 'liste') {
    for (const [id, t] of E) {
      // D'abord le mot exact, puis la faute de frappe (jamais sur un nombre : 100 m n'est pas 200 m).
      const chercher = (brut) => { const x = brut.trim(); if (!x) return -1; const i = q.rep.findIndex((y) => norm(x) === norm(y)); return i >= 0 || /\d/.test(x) ? i : q.rep.findIndex((y) => same(x, y)); };
      const trouves = new Set();
      for (const x of t.split(/[,;\n]/)) { const i = chercher(x); for (const j of i >= 0 ? [i] : x.split(/ et | \/ | - /).map(chercher)) if (j >= 0) trouves.add(j); }
      out[id] = trouves.size >= q.combien;
    }
  } else for (const [id, t] of E) out[id] = ['choix', 'vf'].includes(q.type) ? t === q.rep[0] : q.rep.some((x) => bonne(t, x));
  return out;
}

function finir(room, annulee) {
  const r = room.round;
  clearTimeout(room.turnTimer);
  if (!annulee) {
    r.L.forEach((q, i) => { for (const id of r.order) if (r.juste[i][id]) r.gain[id] = (r.gain[id] || 0) + q.pts; });
    for (const id of r.order) { const p = find(room, id); if (!p) continue; p.score += r.gain[id] || 0; if (p.compte) p.compte.quiz = [...(p.compte.quiz || []).filter((x) => !r.L.some((q) => q.id === x)), ...r.L.map((q) => q.id)].slice(-MEMOIRE); }
  }
  Object.assign(r, { phase: 'result', over: true, deadline: 0, annulee: !!annulee, won: annulee ? null : meilleurs(r) });
}
function avancer(room) {
  const r = room.round, la = actifs(room);
  if (r.phase === 'question' && la.length && la.every((id) => r.prets.has(id))) suivante(room);
}

function action(room, p, m, host) {
  const r = room.round, dedans = r.order.includes(p.id);
  if (r.over || m.turn !== r.turn) return false;
  switch (m.a) {
    case 'repondre': {
      if (r.phase !== 'question' || !dedans) return false;
      const q = r.L[r.n], t = txt(m.text, 120);
      if (!t) return 'Écris une réponse.';
      if (q.type === 'choix' && !q.choix.includes(t)) return false;
      if (q.type === 'vf' && !['Vrai', 'Faux'].includes(t)) return false;
      r.textes[r.n][p.id] = t; r.prets.add(p.id); avancer(room); return true;
    }
    case 'passer': // « je ne sais pas »
      if (r.phase !== 'question' || !dedans) return false;
      delete r.textes[r.n][p.id]; r.prets.add(p.id); avancer(room); return true;
    case 'modifier':
      return r.phase === 'question' && dedans && r.prets.delete(p.id);
    case 'juger': // l'hôte a le dernier mot
      if (!host || r.phase !== 'correction' || !r.textes[r.n][m.id]) return false;
      r.juste[r.n][m.id] = !r.juste[r.n][m.id]; return true;
    case 'avant':
      if (!host || r.phase !== 'correction' || !r.n) return false;
      r.n--; r.turn++; return true;
    case 'suite':
      if (!host) return false;
      if (r.phase === 'question') suivante(room); else if (r.n + 1 >= r.total) finir(room); else { r.n++; r.turn++; }
      return true;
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
  const r = room.round, v = { id: r.id, phase: r.phase, over: r.over, order: r.order, inRound: r.order.includes(p.id), turn: r.turn, n: r.n, total: r.total, deadline: r.deadline, prets: [...r.prets], mien: null };
  if (!r.over) {
    const { type, q, pts, theme, choix, montre, combien, unite, rep, info } = r.L[r.n];
    v.question = { type, q, pts, theme, choix, montre, combien, unite };
    v.mien = r.textes[r.n][p.id] ?? null;
    if (r.phase === 'correction') {
      v.reponse = type === 'liste' ? rep.slice(0, 8).join(', ') + (rep.length > 8 ? '…' : '') : rep[0];
      v.info = info || null;
      v.copies = r.order.map((id) => ({ id, text: r.textes[r.n][id] ?? null, ok: !!r.juste[r.n][id] }));
    }
  } else Object.assign(v, { gain: r.gain, gagnants: r.won || [], annulee: r.annulee, won: r.won && r.won.includes(p.id) });
  return v;
}

module.exports = { min: 2, settings, start, action, presence, view, juger, options: { packs: ids.map((id) => ({ id, name: PACKS[id].name, n: PACKS[id].questions.length })) } };
