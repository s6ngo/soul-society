// Le Téléphone Dessiné : une phrase, un dessin, une phrase… Chaque carnet passe de main en main.
// Déroulé : ecrire / dessiner en alternance, tout le monde en même temps -> revele (l'hôte tourne les pages) -> result
const { rnd, shuffle, txt, oneOf, newId, present, find, gone, minuteur, actifs, meilleurs } = require('./commun');
const IDEES = require('./telephone-idees');
const COULEURS = 10, MAX_POINTS = 9000;

const settings = (s) => ({ timer: oneOf(s.timer, [0, 60, 90, 120], 90) });

// Un dessin = liste de traits { c: couleur, w: épaisseur, p: [x,y,x,y…] } sur une feuille de 800 x 500.
function lireDessin(d) {
  if (!Array.isArray(d) || !d.length || d.length > 600) return null;
  const out = []; let n = 0;
  for (const t of d) {
    if (!t || !Array.isArray(t.p) || t.p.length < 2 || t.p.length % 2 || !Number.isInteger(t.c) || t.c < 0 || t.c >= COULEURS || ![4, 9, 24].includes(t.w)) return null;
    if ((n += t.p.length) > MAX_POINTS) return null;
    const p = t.p.map((v) => Math.round(Number(v)));
    if (!p.every((v, i) => v >= 0 && v <= (i % 2 ? 500 : 800))) return null;
    out.push({ c: t.c, w: t.w, p });
  }
  return out;
}

const idee = (r) => { let x; do { x = IDEES[rnd(IDEES.length)]; } while (Object.values(r.idees).includes(x) && Object.keys(r.idees).length < IDEES.length / 2); return x; };

function start(room) {
  const who = present(room);
  if (who.length < 3) return 'Il faut être au moins 3 pour lancer la partie.';
  const order = shuffle(who).map((p) => p.id);
  const r = room.round = { id: newId(), over: false, phase: 'ecrire', order, etape: 0, etapes: order.length, turn: 0, prets: new Set(), carnets: order.map((id) => ({ de: id, pages: [] })), idees: {}, gain: {}, deadline: 0 };
  for (const id of order) r.idees[id] = idee(r);
  minuteur(room, room.settings.timer, () => suivante(room));
  return null;
}
// À chaque étape, les carnets se décalent d'un joueur : personne ne retombe sur le même.
const carnet = (r, id) => { const n = r.order.length; return r.carnets[(((r.order.indexOf(id) - r.etape) % n) + n) % n]; };

function suivante(room) {
  const r = room.round;
  for (const id of r.order) { const c = carnet(r, id); c.pages[r.etape] ??= { id, type: r.phase, v: null, coeurs: [] }; } // page laissée blanche
  r.etape++; r.turn++; r.prets = new Set();
  if (r.etape >= r.etapes) { Object.assign(r, { phase: 'revele', livre: 0, page: 0 }); return minuteur(room, 0); }
  r.phase = r.etape % 2 ? 'dessiner' : 'ecrire';
  minuteur(room, room.settings.timer, () => suivante(room));
}
function avancer(room) {
  const la = actifs(room);
  if (la.length && la.every((id) => room.round.prets.has(id))) suivante(room);
}
function finir(room, annulee) {
  const r = room.round;
  clearTimeout(room.turnTimer);
  if (!annulee) for (const c of r.carnets) for (const g of c.pages) if (g.coeurs.length) r.gain[g.id] = (r.gain[g.id] || 0) + g.coeurs.length;
  for (const [id, n] of Object.entries(r.gain)) { const p = find(room, id); if (p) p.score += n; }
  Object.assign(r, { phase: 'result', over: true, deadline: 0, annulee: !!annulee, won: annulee ? null : meilleurs(r) });
}

function action(room, p, m, host) {
  const r = room.round, dedans = r.order.includes(p.id);
  if (r.over || m.turn !== r.turn) return false;
  if (r.phase === 'revele') {
    if (m.a === 'coeur') {
      const g = r.carnets[r.livre].pages[m.i];
      if (!dedans || !Number.isInteger(m.i) || !g || m.i > r.page || g.id === p.id || g.v === null) return false;
      const k = g.coeurs.indexOf(p.id); k < 0 ? g.coeurs.push(p.id) : g.coeurs.splice(k, 1);
      return true;
    }
    // « de » évite qu'un double-clic saute une page
    if (m.a !== 'page' || !host || m.de !== r.livre * 100 + r.page) return false;
    if (r.page < r.etapes - 1) r.page++; else if (r.livre < r.carnets.length - 1) { r.livre++; r.page = 0; } else finir(room);
    return true;
  }
  switch (m.a) {
    case 'rendre': {
      if (!dedans) return false;
      const v = r.phase === 'dessiner' ? lireDessin(m.dessin) : txt(m.text, 100);
      if (!v) return r.phase === 'dessiner' ? 'Dessine quelque chose avant de valider.' : 'Écris une phrase avant de valider.';
      carnet(r, p.id).pages[r.etape] = { id: p.id, type: r.phase, v, coeurs: [] };
      r.prets.add(p.id); avancer(room); return true;
    }
    case 'modifier': return dedans && r.prets.delete(p.id);
    case 'idee':
      if (!dedans || r.etape) return false;
      r.idees[p.id] = idee(r); return true;
    case 'suite':
      if (!host) return false;
      suivante(room); return true;
  }
  return false;
}

function presence(room) {
  const r = room.round;
  if (r.over || r.phase === 'revele') return;
  if (r.order.filter((id) => !gone(room, id)).length < 2) return finir(room, true);
  avancer(room);
}

function view(room, p) {
  const r = room.round, dedans = r.order.includes(p.id);
  const v = { id: r.id, phase: r.phase, over: r.over, order: r.order, inRound: dedans, turn: r.turn, etape: r.etape, etapes: r.etapes, deadline: r.deadline, prets: [...r.prets] };
  if (dedans && (r.phase === 'ecrire' || r.phase === 'dessiner')) {
    const c = carnet(r, p.id);
    if (r.etape) v.avant = c.pages[r.etape - 1]?.v ?? null; else v.idee = r.idees[p.id]; // on ne voit que la page juste avant
    v.mien = c.pages[r.etape]?.v ?? null;
  }
  if (r.phase === 'revele') Object.assign(v, { livre: r.livre, livres: r.carnets.length, page: r.page, de: r.carnets[r.livre].de, pages: r.carnets[r.livre].pages.slice(0, r.page + 1) });
  if (r.over) Object.assign(v, { gain: r.gain, gagnants: r.won || [], annulee: r.annulee, won: r.won && r.won.includes(p.id) });
  return v;
}

const faits = (r, id) => ({ coeurs: r.gain[id] || 0 });

module.exports = { faits, min: 3, settings, start, action, presence, view, options: {} };
