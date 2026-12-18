// Le Traître : une équipe part en mission, des infiltrés la sabotent en secret.
// Déroulé d'une mission : equipe (le chef choisit) -> vote (tout le monde) -> mission (l'équipe agit) -> mission suivante
const { rnd, shuffle, newId, present, find, gone, oneOf } = require('./commun');

const TRAITRES = { 4: 1, 5: 2, 6: 2, 7: 3, 8: 3, 9: 3, 10: 4 };
const TAILLES = { 4: [2, 3, 2, 3, 3], 5: [2, 3, 2, 3, 3], 6: [2, 3, 4, 3, 4], 7: [2, 3, 3, 4, 4], 8: [3, 4, 4, 5, 5], 9: [3, 4, 4, 5, 5], 10: [3, 4, 4, 5, 5] };
const REFUS_MAX = 5;
const seuil = (r) => (r.order.length === 4 ? 2 : 3); // seul contre trois, l'infiltré gagne dès 2 sabotages

const settings = (s) => ({ votes: oneOf(s.votes, ['publics', 'secrets'], 'publics') });

function start(room) {
  const who = present(room);
  if (who.length < 4) return 'Il faut être au moins 4 pour jouer au Traître.';
  const order = shuffle(who).map((p) => p.id), n = order.length;
  room.round = {
    id: newId(), over: false, phase: 'equipe', order, impostors: shuffle(order).slice(0, TRAITRES[n]), tailles: TAILLES[n], chef: rnd(n), turn: 0,
    mission: 0, refus: 0, equipe: [], votes: {}, actes: {}, resultats: [], dernier: null, publics: room.settings.votes === 'publics',
  };
  return null;
}
const requis = (r, i) => (i === 3 && r.order.length >= 7 ? 2 : 1); // à 7 et plus, la 4e mission demande deux sabotages
const gagnes = (r, ok) => r.resultats.filter((x) => x.ok === ok).length;

function chefSuivant(r) { r.chef = (r.chef + 1) % r.order.length; Object.assign(r, { phase: 'equipe', equipe: [], votes: {}, actes: {} }); r.turn++; }
function finir(room, camp, why) {
  const r = room.round; r.gain = {};
  r.won = camp === null ? null : r.order.filter((id) => r.impostors.includes(id) === (camp === 'traitres'));
  for (const id of r.won || []) { r.gain[id] = 2; const p = find(room, id); if (p) p.score += 2; }
  Object.assign(r, { phase: 'result', over: true, camp, why });
}

function action(room, p, m) {
  const r = room.round;
  if (r.over || m.turn !== r.turn || !r.order.includes(p.id)) return false;
  const chef = r.order[r.chef] === p.id, taille = r.tailles[r.mission];
  switch (m.a) {
    case 'choisir': {
      if (r.phase !== 'equipe' || !chef || !r.order.includes(m.id)) return false;
      const i = r.equipe.indexOf(m.id);
      if (i >= 0) r.equipe.splice(i, 1); else if (r.equipe.length < taille) r.equipe.push(m.id); else return `Cette mission se fait à ${taille}. Retire d'abord quelqu'un.`;
      return true;
    }
    case 'proposer':
      if (r.phase !== 'equipe' || !chef || r.equipe.length !== taille) return false;
      r.phase = 'vote'; r.votes = {}; r.turn++; return true;
    case 'voter': {
      if (r.phase !== 'vote' || typeof m.oui !== 'boolean') return false;
      r.votes[p.id] = m.oui;
      if (Object.keys(r.votes).length < r.order.length) return true;
      const pour = Object.values(r.votes).filter(Boolean).length, ok = pour * 2 > r.order.length;
      r.dernier = { type: 'vote', ok, pour, contre: r.order.length - pour, equipe: r.equipe, votes: r.publics ? { ...r.votes } : null };
      if (ok) { r.phase = 'mission'; r.refus = 0; r.turn++; } else if (++r.refus >= REFUS_MAX) finir(room, 'traitres', 'refus'); else chefSuivant(r);
      return true;
    }
    case 'agir': {
      if (r.phase !== 'mission' || !r.equipe.includes(p.id) || p.id in r.actes || typeof m.ok !== 'boolean') return false;
      if (!m.ok && !r.impostors.includes(p.id)) return false; // un Shinigami ne sabote jamais
      r.actes[p.id] = m.ok;
      if (Object.keys(r.actes).length < r.equipe.length) return true;
      const sabotages = Object.values(r.actes).filter((x) => !x).length, ok = sabotages < requis(r, r.mission);
      r.resultats.push({ ok, sabotages, equipe: r.equipe });
      r.dernier = { type: 'mission', ok, sabotages };
      if (gagnes(r, true) === 3) finir(room, 'loyaux', 'missions'); else if (gagnes(r, false) === seuil(r)) finir(room, 'traitres', 'missions'); else { r.mission++; chefSuivant(r); }
      return true;
    }
  }
  return false;
}

// Sans un des joueurs, les rôles ne tiennent plus : un départ définitif annule la partie. Une simple coupure, non.
function presence(room) { const r = room.round; if (!r.over && r.order.some((id) => gone(room, id))) finir(room, null, 'depart'); }

function view(room, p) {
  const r = room.round, dedans = r.order.includes(p.id), traitre = r.impostors.includes(p.id);
  const v = {
    id: r.id, phase: r.phase, over: r.over, order: r.order, inRound: dedans, turn: r.turn, chef: r.order[r.chef], mission: r.mission, tailles: r.tailles, refus: r.refus, refusMax: REFUS_MAX,
    equipe: r.equipe, resultats: r.resultats, dernier: r.dernier, deux: r.order.length >= 7, nb: r.impostors.length, seuil: seuil(r),
    // On voit qui a joué, jamais ce qu'il a choisi.
    prets: r.phase === 'vote' ? Object.keys(r.votes) : r.phase === 'mission' ? Object.keys(r.actes) : [], monVote: r.votes[p.id] ?? null,
  };
  if (dedans) v.role = traitre ? { traitre: true, allies: r.impostors.filter((id) => id !== p.id) } : { traitre: false };
  if (r.over) Object.assign(v, { impostors: r.impostors, camp: r.camp, why: r.why, gain: r.gain, won: r.won && r.won.includes(p.id) });
  return v;
}

module.exports = { min: 4, settings, start, action, presence, view, options: {} };
