// Mots secrets : deux équipes, deux guides. Le guide voit à qui appartient chaque mot et fait deviner les siens.
// Déroulé d'un tour : indice (le guide écrit un mot et un nombre) -> devine (ses coéquipiers révèlent des mots)
const { rnd, shuffle, txt, oneOf, newId, norm, present, find, gone } = require('./commun');
const WORDS = require('./mots-liste');
const NEUTRE = 2, PIEGE = 3; // 3 : le mot noir. 0 et 1 : les deux équipes

const settings = (s) => ({ timer: oneOf(s.timer, [0, 60, 120], 0), perso: s.perso !== false });

// Choix de l'équipe et du guide, dans le salon.
function team(room, p, m, host) {
  if (m.a === 'mix') { if (host) room.teams = {}; return host; }
  if (![0, 1].includes(m.side)) return false;
  if (m.guide) for (const t of Object.values(room.teams)) if (t.side === m.side) t.guide = false;
  room.teams[p.id] = { side: m.side, guide: !!m.guide };
  return true;
}

function start(room) {
  const who = present(room);
  if (who.length < 4) return 'Il faut être au moins 4, soit 2 par équipe.';
  const sides = [[], []], rest = [];
  for (const p of who) { const t = room.teams[p.id]; t ? sides[t.side].push(p.id) : rest.push(p.id); }
  for (const id of shuffle(rest)) sides[sides[0].length === sides[1].length ? rnd(2) : sides[0].length < sides[1].length ? 0 : 1].push(id);
  if (sides.some((s) => s.length < 2)) return 'Il faut au moins 2 joueurs par équipe. Changez de camp ou mélangez les équipes.';
  const guides = sides.map((s) => {
    const fresh = s.filter((id) => !(room.lastGuides || []).includes(id)); // chacun son tour, sauf si un guide est choisi
    return s.find((id) => room.teams[id]?.guide) || shuffle(fresh.length ? fresh : s)[0];
  });
  room.lastGuides = guides;
  const perso = room.settings.perso ? shuffle(room.players.flatMap((p) => p.words.flat()).filter((w) => w.length <= 18)).slice(0, 8) : [];
  let pool = shuffle(WORDS.filter((w) => !room.used.has('m:' + w)));
  if (pool.length < 25) { for (const w of WORDS) room.used.delete('m:' + w); pool = shuffle(WORDS); }
  const words = [], seen = new Set();
  for (const w of [...perso, ...pool]) { const k = norm(w) || w; if (words.length < 25 && !seen.has(k)) { seen.add(k); words.push(w); } }
  for (const w of words) if (pool.includes(w)) room.used.add('m:' + w);
  const first = rnd(2);
  const colors = shuffle([...Array(9).fill(first), ...Array(8).fill(1 - first), ...Array(7).fill(NEUTRE), PIEGE]);
  room.round = {
    id: newId(), phase: 'indice', over: false, order: sides.flat(), sides, guides, side: first, turn: 0,
    cells: shuffle(words).map((w, i) => ({ w, c: colors[i], seen: false })), clue: null, left: 0, found: 0, log: [], points: {}, deadline: 0,
  };
  arm(room);
  return null;
}

const left = (r, side) => r.cells.filter((c) => c.c === side && !c.seen).length;
const sideOf = (r, id) => r.sides.findIndex((s) => s.includes(id));

function arm(room) {
  clearTimeout(room.turnTimer);
  const r = room.round, sec = room.settings.timer;
  r.deadline = 0;
  if (r.over || !sec) return;
  r.deadline = Date.now() + sec * 1000;
  const turn = r.turn;
  room.turnTimer = setTimeout(() => { if (room.round === r && !r.over && r.turn === turn) { next(room); room.update(); } }, sec * 1000 + 1200);
  room.turnTimer.unref?.();
}
function next(room) {
  const r = room.round;
  Object.assign(r, { phase: 'indice', side: 1 - r.side, clue: null, left: 0, found: 0, points: {} });
  r.turn++; arm(room);
}
function finish(room, winner, why) {
  const r = room.round; r.gain = {};
  clearTimeout(room.turnTimer);
  r.won = winner === null ? null : r.sides[winner];
  for (const id of r.won || []) { r.gain[id] = 2; const p = find(room, id); if (p) p.score += 2; }
  Object.assign(r, { phase: 'result', over: true, winner, why, deadline: 0 });
}

function action(room, p, m, host) {
  const r = room.round, side = sideOf(r, p.id), guide = r.guides.includes(p.id);
  if (r.over || m.turn !== r.turn) return false; // "turn" écarte les clics partis trop tard
  if (m.a === 'skip') { if (!host) return false; next(room); return true; }
  if (side !== r.side) return false;
  if (m.a === 'indice') {
    if (r.phase !== 'indice' || !guide) return false;
    const text = txt(m.text, 30), n = Number(m.n);
    if (!/[\p{L}\p{N}]/u.test(text)) return 'Écris un indice.';
    if (/\s/.test(text)) return 'Un seul mot par indice.';
    if (!Number.isInteger(n) || n < 1 || n > 9) return 'Choisis un nombre entre 1 et 9.';
    const a = norm(text);
    const hit = r.cells.find((c) => { const b = norm(c.w); return !c.seen && a && b && (a === b || (b.length >= 4 && a.includes(b)) || (a.length >= 4 && b.includes(a))); });
    if (hit) return `Ton indice est trop proche de « ${hit.w} », qui est sur la grille.`;
    r.clue = { w: text, n }; r.left = n + 1; r.phase = 'devine'; r.turn++;
    r.log.push({ side, w: text, n, hits: [] });
    arm(room); return true;
  }
  if (r.phase !== 'devine' || guide) return false;
  const cell = r.cells[m.i];
  if (m.a === 'pointe') {
    if (!Number.isInteger(m.i) || !cell || cell.seen) return false;
    if (r.points[p.id] === m.i) delete r.points[p.id]; else r.points[p.id] = m.i;
    return true;
  }
  if (m.a === 'revele') {
    if (!Number.isInteger(m.i) || !cell || cell.seen || r.points[p.id] !== m.i) return false;
    cell.seen = true;
    if (cell.c === PIEGE) r.maudit = p.id;
    r.log.at(-1).hits.push({ w: cell.w, c: cell.c });
    for (const [id, i] of Object.entries(r.points)) if (i === m.i) delete r.points[id];
    if (cell.c === PIEGE) finish(room, 1 - side, 'piege');
    else if (cell.c !== NEUTRE && !left(r, cell.c)) finish(room, cell.c, 'mots');
    else if (cell.c !== side) next(room);
    else { r.found++; if (--r.left === 0) next(room); }
    return true;
  }
  if (m.a === 'stop') {
    if (!r.found) return 'Révélez au moins un mot avant de vous arrêter.';
    next(room); return true;
  }
  return false;
}

function presence(room) {
  const r = room.round;
  if (r.over) return;
  for (const i of [0, 1]) if (gone(room, r.guides[i]) || r.sides[i].every((id) => id === r.guides[i] || gone(room, id))) return finish(room, null, 'depart');
}

function view(room, p) {
  const r = room.round, guide = r.guides.includes(p.id), side = sideOf(r, p.id);
  return {
    id: r.id, phase: r.phase, over: r.over, turn: r.turn, order: r.order, inRound: side >= 0, sides: r.sides, guides: r.guides, side: r.side, mySide: side, isGuide: guide,
    // Seuls les guides reçoivent les couleurs des mots encore cachés.
    cells: r.cells.map((c) => ({ w: c.w, seen: c.seen, c: c.seen || guide || r.over ? c.c : null })),
    rest: [left(r, 0), left(r, 1)], clue: r.clue, left: r.left, found: r.found, log: r.log, points: r.points, deadline: r.deadline,
    ...(r.over && { winner: r.winner, why: r.why, gain: r.gain, won: r.won && r.won.includes(p.id) }),
  };
}

const faits = (r, id) => ({ noir: r.maudit === id });

module.exports = { faits, min: 4, settings, team, start, action, presence, view, options: {} };
