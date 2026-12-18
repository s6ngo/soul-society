// Soirée endiablée : les jeux s'enchaînent au hasard et désignent un vainqueur à la fin.
// Ce module choisit les jeux et compte les points ; chaque manche est jouée par le vrai jeu.
const { rnd, oneOf, present, find, gone } = require('./commun');
const VICTOIRE = 3, POINT = 1;

module.exports = function creer(GAMES) {
  const ids = Object.keys(GAMES);
  const settings = (s) => ({ total: oneOf(s.total, [3, 5, 8, 12], 5), jeux: Array.isArray(s.jeux) ? ids.filter((k) => s.jeux.includes(k)) : ids });

  // Au hasard, parmi les jeux possibles à ce nombre de joueurs, en commençant par les moins joués de la soirée.
  function tirer(room) {
    const s = room.soiree, n = present(room).length;
    let ok = room.config.soiree.jeux.filter((k) => GAMES[k].min <= n);
    if (ok.length > 1) ok = ok.filter((k) => k !== s.jeu);
    if (!ok.length) return null;
    const min = Math.min(...ok.map((k) => s.joues[k] || 0)), pool = ok.filter((k) => (s.joues[k] || 0) === min);
    return pool[rnd(pool.length)];
  }
  function annoncer(room) {
    const k = tirer(room);
    if (!k) return 'Aucun des jeux choisis ne se joue à ce nombre de joueurs.';
    Object.assign(room.soiree, { phase: 'annonce', jeu: k }); room.round = null;
    return null;
  }
  function commencer(room) {
    if (present(room).length < 3) return 'Il faut être au moins 3 pour une Soirée endiablée.';
    room.soiree = { phase: 'annonce', jeu: null, n: 0, total: room.config.soiree.total, points: {}, noms: {}, joues: {}, gains: {} };
    room.teams = {}; room.duellistes = {};
    const err = annoncer(room);
    if (err) room.soiree = null;
    return err;
  }
  function lancer(room) { // l'hôte a cliqué sur « C'est parti »
    const s = room.soiree, err = GAMES[s.jeu].start(room);
    if (!err) { s.phase = 'jeu'; return null; }
    return annoncer(room) || `${err} On change de jeu.`;
  }
  // Appelé une fois par manche terminée. Tous les jeux pèsent pareil : 3 points pour les gagnants, 1 si tu as marqué sans gagner.
  function compter(room) {
    const s = room.soiree, r = room.round;
    s.gains = {};
    if (!r.won) return; // manche annulée : elle ne compte pas
    s.n++; s.joues[s.jeu] = (s.joues[s.jeu] || 0) + 1;
    for (const id of r.order) {
      const p = find(room, id), n = r.won.includes(id) ? VICTOIRE : r.gain?.[id] > 0 ? POINT : 0;
      if (p) s.noms[id] = p.name;
      s.points[id] = (s.points[id] || 0) + n; s.gains[id] = n;
    }
  }
  function suite(room) {
    const s = room.soiree;
    if (s.n < s.total) return annoncer(room);
    const top = Math.max(0, ...Object.values(s.points));
    Object.assign(s, { phase: 'fin', gagnants: top ? Object.keys(s.points).filter((id) => s.points[id] === top && !gone(room, id)) : [] });
    room.round = null;
    return null;
  }
  const view = (room) => { const { phase, jeu, n, total, points, noms, gains, gagnants } = room.soiree; return { phase, jeu, n, total, points, noms, gains, gagnants: gagnants || [] }; };
  return { min: 3, settings, commencer, lancer, compter, suite, view, options: {} };
};
