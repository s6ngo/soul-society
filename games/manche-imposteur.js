// Les règles communes à L'Imposteur (on écrit un indice) et au Faux Dessinateur (on fait un trait).
// Déroulé : clues (chacun son tour) -> vote -> guess -> result
// guess : à L'Imposteur, seulement s'il est démasqué sans avoir eu de mot. Au Faux Dessinateur, toujours : s'il trouve le mot, il prend les points de la manche et les autres n'ont rien.
const { rnd, shuffle, txt, oneOf, newId, norm, same, present, find } = require('./commun');

// Un indice doit être un vrai mot, nouveau, et ne pas contenir le mot secret du joueur.
function refuse(text, r, secret) {
  if (!/[\p{L}\p{N}]/u.test(text)) return 'Écris ton indice pour passer la main.';
  const a = norm(text) || text.toLowerCase();
  if (r.clues.some((c) => c.text && (norm(c.text) || c.text.toLowerCase()) === a)) return 'Cet indice a déjà été donné. Trouves-en un autre.';
  const w = secret && norm(secret);
  if (w && (a === w || (w.length >= 4 && a.includes(w)))) return 'Ton indice contient ton mot. Trouves-en un autre.';
  return null;
}

// Un trait = liste plate x1,y1,x2,y2… sur une feuille de 800 x 500, avec une quantité d'encre limitée.
const ENCRE = 1500;
function lireTrait(pts) {
  if (!Array.isArray(pts) || pts.length < 2 || pts.length > 1000 || pts.length % 2) return null;
  const out = []; let long = 0;
  for (let i = 0; i < pts.length; i += 2) {
    const x = Math.round(Number(pts[i])), y = Math.round(Number(pts[i + 1]));
    if (!(x >= 0 && x <= 800 && y >= 0 && y <= 500)) return null;
    if (i) long += Math.hypot(x - out[i - 2], y - out[i - 1]);
    if (long > ENCRE + 60) break;
    out.push(x, y);
  }
  return out;
}

module.exports = function creer({ PACKS, dessin }) {
const ids = Object.keys(PACKS);

function settings(s) {
  const packs = Array.isArray(s.packs) ? [...ids, 'perso'].filter((k) => s.packs.includes(k)) : [...ids, 'perso'];
  return {
    mode: oneOf(s.mode, ['proche', 'vide'], 'proche'),
    impostors: oneOf(s.impostors, [1, 2], 1),
    turns: oneOf(s.turns, [1, 2, 3], 2),
    timer: oneOf(s.timer, [0, 30, 60], 0),
    ...(dessin ? {} : { manches: oneOf(s.manches, [5, 10, 15], 5) }), // une partie = plusieurs manches, puis un classement
    theme: s.theme !== false,
    packs,
  };
}

function pick(room) {
  const { packs, mode } = room.settings;
  const pool = [];
  for (const k of packs) {
    if (k === 'perso') for (const p of room.players) for (const w of p.words) pool.push({ w, theme: 'Vos mots' });
    else for (const w of PACKS[k].words) pool.push({ w, theme: PACKS[k].name });
  }
  const ok = pool.filter((e) => mode === 'vide' || e.w.length === 2);
  if (!ok.length) return null;
  const key = (e) => e.w.join('/');
  let fresh = ok.filter((e) => !room.used.has(key(e)));
  if (!fresh.length) { room.used.clear(); fresh = ok; }
  const e = fresh[rnd(fresh.length)];
  room.used.add(key(e));
  const w = shuffle(e.w);
  return { word: w[0], near: w[1] ?? null, theme: e.theme };
}

// Une partie de L'Imposteur dure 5, 10 ou 15 manches. Pendant une soirée, c'est la soirée qui compte.
const enPartie = (room) => !dessin && !room.soiree;
function start(room) {
  const avant = room.round?.partie;
  if (avant && avant.n >= avant.total && room.round.phase === 'result') { // dernière manche jouée : place au classement final
    const pts = (id) => avant.points[id] || 0, ids = Object.keys(avant.points).filter((id) => !(find(room, id)?.gone ?? true));
    const top = Math.max(0, ...ids.map(pts));
    avant.gagnants = top ? ids.filter((id) => pts(id) === top) : [];
    room.round.phase = 'fin';
    return null;
  }
  const who = present(room);
  if (who.length < 3) return 'Il faut être au moins 3 pour lancer la partie.';
  const n = room.settings.impostors;
  if (n === 2 && who.length < 5) return 'Il faut être au moins 5 pour jouer avec 2 imposteurs.';
  const w = pick(room);
  if (!w) return 'Coche au moins une liste de mots.';
  const order = shuffle(who).map((p) => p.id);
  const partie = !enPartie(room) ? null : avant && room.round.phase !== 'fin' ? avant : { n: 0, total: room.settings.manches, points: {}, noms: {}, gagnants: [] };
  if (partie) for (const p of who) { partie.points[p.id] ||= 0; partie.noms[p.id] = p.name; }
  room.round = {
    id: newId(),
    phase: 'clues', over: false, ...w, mode: room.settings.mode, hint: room.settings.theme, order,
    impostors: shuffle(order).slice(0, n), turn: 0, total: order.length * room.settings.turns, clues: [], votes: {}, deadline: 0, partie,
  };
  arm(room);
  return null;
}

const speaker = (r) => r.order[r.turn % r.order.length];

function arm(room) {
  clearTimeout(room.turnTimer);
  const r = room.round, sec = room.settings.timer;
  r.deadline = 0;
  if (r.phase !== 'clues' || !sec) return;
  r.deadline = Date.now() + sec * 1000;
  const turn = r.turn;
  room.turnTimer = setTimeout(() => { if (room.round === r && r.phase === 'clues' && r.turn === turn) { advance(room, ''); room.update(); } }, sec * 1000 + 1200);
  room.turnTimer.unref?.();
}

function advance(room, text, pts) {
  const r = room.round;
  r.clues.push(dessin ? { id: speaker(r), pts: pts || null } : { id: speaker(r), text });
  do { r.turn++; } while (r.turn < r.total && (find(room, speaker(r))?.gone ?? true));
  if (r.turn >= r.total) r.phase = 'vote';
  arm(room);
}

const voters = (room) => room.round.order.filter((id) => { const p = find(room, id); return p && p.ws && !p.gone; });

function tally(room) {
  const r = room.round, count = {};
  for (const t of Object.values(r.votes)) count[t] = (count[t] || 0) + 1;
  const top = Math.max(0, ...Object.values(count));
  const first = Object.keys(count).filter((id) => count[id] === top);
  r.accused = first.length === 1 ? first[0] : null;
  if (dessin) { r.avant = r.impostors.includes(r.accused) ? 'table' : 'imposteur'; r.phase = 'guess'; r.devine = {}; return devinettes(room); }
  if (r.accused && r.impostors.includes(r.accused)) {
    // Avec un mot proche, pas de seconde chance : démasqué, c'est perdu.
    if (r.mode === 'proche') return finish(room, 'table');
    r.phase = 'guess'; return;
  }
  finish(room, 'imposteur');
}

// Faux Dessinateur : chaque imposteur encore là propose un mot, puis on compte.
function devinettes(room) {
  const r = room.round;
  if (r.impostors.some((id) => r.devine[id] === undefined && !(find(room, id)?.gone ?? true))) return;
  r.voleurs = r.impostors.filter((id) => r.devine[id] && same(r.devine[id], r.word));
  finish(room, r.voleurs.length ? 'vol' : r.avant);
}

function finish(room, winner) {
  const r = room.round, gain = {};
  clearTimeout(room.turnTimer);
  // Les gagnants de la manche, pour les statistiques de chacun.
  r.won = winner === 'annulee' ? null : r.order.filter((id) => (winner === 'vol' ? (dessin ? r.voleurs.includes(id) : id === r.accused) : r.impostors.includes(id) === (winner === 'imposteur')));
  const give = (id, n) => { gain[id] = (gain[id] || 0) + n; };
  for (const id of r.order) {
    const imp = r.impostors.includes(id);
    if (winner === 'table' && !imp) give(id, 2);                       // démasqué, mot non trouvé
    if (winner === 'vol' && dessin) { if (r.voleurs.includes(id)) give(id, 3); continue; } // il rafle la manche
    if (winner === 'vol') give(id, imp ? (id === r.accused ? 2 : 0) : 1); // démasqué, mais il trouve le mot
    if (winner === 'imposteur') {
      if (imp) give(id, 3);                                            // il s'en sort
      else if (r.impostors.includes(r.votes[id])) give(id, 1);         // tu avais vu juste
    }
  }
  for (const [id, n] of Object.entries(gain)) { const p = find(room, id); if (p) p.score += n; }
  if (r.partie && winner !== 'annulee') { // une manche annulée est rejouée
    r.partie.n++;
    for (const [id, n] of Object.entries(gain)) r.partie.points[id] = (r.partie.points[id] || 0) + n;
  }
  Object.assign(r, { phase: 'result', over: true, winner, gain, deadline: 0 });
}

function action(room, p, m, host) {
  const r = room.round;
  if (!r.order.includes(p.id) && !host) return false;
  switch (m.a) {
    case 'clue': // "turn" évite qu'un double-clic passe aussi le tour du suivant
      if (r.phase !== 'clues' || speaker(r) !== p.id || m.turn !== r.turn) return false;
      if (dessin) {
        const pts = lireTrait(m.pts);
        if (!pts) return 'Fais un trait sur la feuille avant de valider.';
        advance(room, '', pts);
      } else {
        const text = txt(m.text, 40), imp = r.impostors.includes(p.id);
        const no = refuse(text, r, !imp ? r.word : r.mode === 'proche' ? r.near : null);
        if (no) return no;
        advance(room, text);
      }
      return true;
    case 'skip':
      if (r.phase !== 'clues' || m.turn !== r.turn || (!host && find(room, speaker(r))?.ws)) return false;
      advance(room, ''); return true;
    case 'toVote': // l'hôte lance le vote quand il veut, même si tout le monde n'a pas joué
      if (!host || r.phase !== 'clues') return false;
      r.phase = 'vote'; arm(room); return true;
    case 'vote': {
      const t = find(room, m.id);
      if (r.phase !== 'vote' || !r.order.includes(p.id) || !t || !r.order.includes(m.id) || m.id === p.id) return false;
      r.votes[p.id] = m.id;
      if (voters(room).every((id) => r.votes[id])) tally(room);
      return true;
    }
    case 'closeVote':
      if (!host || r.phase !== 'vote') return false;
      tally(room); return true;
    case 'guess': {
      if (r.phase !== 'guess') return false;
      if (dessin) {
        if (!r.impostors.includes(p.id) || r.devine[p.id] !== undefined) return false;
        r.devine[p.id] = txt(m.text, 40); devinettes(room); return true;
      }
      if (p.id !== r.accused) return false;
      r.guess = txt(m.text, 40);
      finish(room, same(r.guess, r.word) ? 'vol' : 'table'); return true;
    }
    case 'skipGuess':
      if (dessin) { // l'hôte passe les imposteurs déconnectés
        const absents = host && r.phase === 'guess' ? r.impostors.filter((id) => r.devine[id] === undefined && !find(room, id)?.ws) : [];
        for (const id of absents) r.devine[id] = '';
        if (absents.length) devinettes(room);
        return absents.length > 0;
      }
      if (!host || r.phase !== 'guess' || find(room, r.accused)?.ws) return false;
      r.guess = ''; finish(room, 'table'); return true;
  }
  return false;
}

// Le trait en cours, montré aux autres pendant qu'il se dessine.
function live(room, p, m) {
  const r = room.round;
  if (!dessin || r.phase !== 'clues' || speaker(r) !== p.id) return null;
  return { pts: lireTrait(m.pts) || [], turn: r.turn };
}

// Appelé quand quelqu'un se déconnecte ou quitte la table.
function presence(room) {
  const r = room.round;
  if (r.over) return;
  if (r.impostors.every((id) => find(room, id)?.gone ?? true)) return finish(room, 'annulee');
  if (r.phase === 'clues' && (find(room, speaker(r))?.gone ?? true)) return advance(room, '');
  if (r.phase === 'vote') { const v = voters(room); if (v.length && v.every((id) => r.votes[id])) tally(room); }
  if (dessin && r.phase === 'guess') return devinettes(room);
  if (r.phase === 'guess' && (find(room, r.accused)?.gone ?? true)) { r.guess = ''; finish(room, 'table'); }
}

// Ce que CE joueur a le droit de voir.
function view(room, p) {
  const r = room.round, inRound = r.order.includes(p.id), imp = r.impostors.includes(p.id);
  const v = {
    id: r.id, phase: r.phase, over: r.over, mode: r.mode, inRound, order: r.order, turn: r.turn, total: r.total,
    speaker: r.phase === 'clues' ? speaker(r) : null, clues: r.clues, deadline: r.deadline, voted: Object.keys(r.votes), myVote: r.votes[p.id] ?? null,
    count: r.impostors.length, partie: r.partie || null,
  };
  if (inRound) {
    if (!imp) v.card = { word: r.word };
    else if (r.mode === 'proche') v.card = { word: r.near }; // il ne sait pas qu'il est l'imposteur
    else v.card = { impostor: true, theme: r.hint ? r.theme : null };
  }
  if (r.phase === 'guess' || r.over) { v.accused = r.accused ?? null; v.votes = r.votes; }
  if (dessin && r.phase === 'guess') { v.suspects = r.impostors; v.attendus = r.impostors.filter((id) => r.devine[id] === undefined); v.demasque = r.avant === 'table'; }
  if (r.over) Object.assign(v, { winner: r.winner, word: r.word, near: r.mode === 'proche' ? r.near : null, impostors: r.impostors, gain: r.gain, guess: r.guess ?? null, devine: r.devine ?? null, voleurs: r.voleurs ?? null, won: r.won && r.won.includes(p.id) });
  return v;
}

const options = { packs: [...ids.map((id) => ({ id, name: PACKS[id].name, n: PACKS[id].words.length })), { id: 'perso', name: 'Vos mots' }] };

return { min: 3, settings, start, action, live, presence, view, options };
};
