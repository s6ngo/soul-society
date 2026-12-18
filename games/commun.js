// Outils partagés par les jeux.
const crypto = require('crypto');
const rnd = (n) => crypto.randomInt(n);
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const txt = (s, n) => String(s ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const oneOf = (v, list, def) => (list.includes(v) ? v : def);
const newId = () => crypto.randomBytes(6).toString('hex');

// « L'Écran » et « ecrans » comptent comme le même mot ; une faute de frappe passe sur les mots longs.
function norm(s) {
  return s.toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').normalize('NFD').replace(/\p{M}/gu, '')
    .replace(/[’']/g, "'").replace(/^(les?|la|une?|des?|du)\s+|^[ld]'/, '').replace(/[^a-z0-9]/g, '').replace(/[sx]$/, '');
}
function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] !== b[j - 1]));
    row = next;
  }
  return row[b.length];
}
function same(guess, word) {
  const a = norm(guess), b = norm(word);
  if (!a || !b) return txt(guess, 60).toLowerCase() === word.toLowerCase();
  return a === b || (b.length >= 6 && distance(a, b) <= 1);
}
// Une ligne = « mot » ou « mot / mot proche »
function parseWords(text) {
  return text.split('\n').slice(0, 200).map((l) => l.split('/').slice(0, 2).map((w) => txt(w, 40)).filter(Boolean)).filter((l) => l.length);
}
const present = (room) => room.players.filter((p) => p.ws && !p.gone);
const find = (room, id) => room.players.find((p) => p.id === id);
const gone = (room, id) => find(room, id)?.gone ?? true;

module.exports = { rnd, shuffle, txt, oneOf, newId, norm, same, parseWords, present, find, gone };

// Lance un compte à rebours sur l'étape en cours (r.turn). S'il arrive au bout, « fin » est appelée.
module.exports.minuteur = function minuteur(room, sec, fin) {
  clearTimeout(room.turnTimer);
  const r = room.round, turn = r.turn;
  r.deadline = 0;
  if (r.over || !sec) return;
  r.deadline = Date.now() + sec * 1000;
  // Un peu de marge : chaque joueur envoie tout seul ce qu'il avait commencé.
  room.turnTimer = setTimeout(() => { if (room.round === r && !r.over && r.turn === turn) { fin(); room.update(); } }, sec * 1000 + 1500);
  room.turnTimer.unref?.();
};
// Les joueurs de la manche encore là (pour savoir si tout le monde est prêt).
module.exports.actifs = (room) => room.round.order.filter((id) => { const p = find(room, id); return p && p.ws && !p.gone; });
// Fin de partie aux points : les meilleurs gagnent, à égalité s'il le faut.
module.exports.meilleurs = (r) => { const top = Math.max(0, ...r.order.map((id) => r.gain[id] || 0)); return top ? r.order.filter((id) => r.gain[id] === top) : []; };
