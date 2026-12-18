// Duel éclair, pendant une Soirée endiablée : deux joueurs tirés au sort s'affrontent, les autres parient.
const { rnd, shuffle, newId, present, gone, find } = require('./commun');
const { Partie } = require('../public/duels/partie');
const REGLES = require('../public/duels/regles');
const JEUX = ['reflexes', 'pfc', 'puissance4']; // les plus courts

function start(room) {
  const who = present(room); if (who.length < 3) return 'Il faut être au moins 3 pour un duel éclair.';
  // Ceux qui ont le moins dueliste dans la soirée passent d'abord.
  const vus = (room.duellistes ??= {}), L = shuffle(who).sort((a, b) => (vus[a.id] || 0) - (vus[b.id] || 0)).slice(0, 2).map((p) => p.id);
  for (const id of L) vus[id] = (vus[id] || 0) + 1;
  room.round = { id: newId(), over: false, phase: 'pari', order: who.map((p) => p.id), duel: L, jeu: JEUX[rnd(JEUX.length)], paris: {}, partie: null, turn: 0, gain: {}, deadline: Date.now() + 25000 };
  armer(room); return null;
}
function armer(room) {
  clearTimeout(room.turnTimer); const r = room.round; if (r.over) return;
  const q = r.phase === 'pari' ? r.deadline : r.partie.prochain(); if (!q) return;
  room.turnTimer = setTimeout(() => { if (room.round !== r || r.over) return; if (r.phase === 'pari') lancer(room); else { r.partie.tic(Date.now()); apres(room); } room.update(); }, Math.max(1, q - Date.now()) + 2);
  room.turnTimer.unref?.();
}
function lancer(room) { const r = room.round; Object.assign(r, { phase: 'duel', deadline: 0, partie: new Partie(REGLES[r.jeu], { manches: 1 }) }); r.turn++; armer(room); }
function apres(room) { const r = room.round; if (r.partie.fin) finir(room, r.partie.fin.why === 'annulee'); else armer(room); }
function finir(room, annulee) {
  const r = room.round, g = annulee ? null : r.partie?.fin?.g ?? null; clearTimeout(room.turnTimer);
  if (g !== null) { r.gain[r.duel[g]] = 2; for (const [id, x] of Object.entries(r.paris)) if (x === r.duel[g]) r.gain[id] = 1; }
  for (const [id, n] of Object.entries(r.gain)) { const p = find(room, id); if (p) p.score += n; }
  Object.assign(r, { phase: 'result', over: true, annulee: !!annulee, won: annulee ? null : g === null ? [] : [r.duel[g]], deadline: 0 });
}
function action(room, p, m, host) {
  const r = room.round, k = r.duel.indexOf(p.id); if (r.over) return false;
  if (r.phase === 'pari') {
    if (m.a === 'suite') { if (!host) return false; lancer(room); return true; }
    if (m.a !== 'parier' || k >= 0 || !r.order.includes(p.id) || !r.duel.includes(m.id)) return false;
    r.paris[p.id] = m.id; if (r.order.every((id) => r.duel.includes(id) || r.paris[id] || !find(room, id)?.ws)) lancer(room); return true;
  }
  if (k < 0 || m.a !== 'coup' || m.n !== r.partie.n) return false;
  const x = r.partie.agir(k, { a: 'coup', c: m.c }); if (x === true) apres(room); return x;
}
function presence(room) { const r = room.round; if (!r.over && r.duel.some((id) => gone(room, id))) finir(room, true); }
function view(room, p) {
  const r = room.round, k = r.duel.indexOf(p.id);
  return { id: r.id, phase: r.phase, over: r.over, order: r.order, inRound: r.order.includes(p.id), turn: r.turn, duel: r.duel, jeu: r.jeu, deadline: r.deadline, prets: Object.keys(r.paris), pari: r.paris[p.id] ?? null, moi: k, vue: r.partie?.vue(k) ?? null,
    ...(r.over && { gain: r.gain, gagnants: r.won || [], paris: r.paris, annulee: r.annulee, won: r.won && (r.won.length ? r.won.includes(p.id) : null) }) };
}
module.exports = { min: 3, cache: true, settings: () => ({}), start, action, presence, view, options: {} };
