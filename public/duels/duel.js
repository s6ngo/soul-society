'use strict';
/* ---------- Les duels : plateaux, entraînement, analyse ---------- */
const DUELS = {
  echecs: { nom: 'Échecs', court: 'Shinigami contre Quincy, à la pendule.', duree: '2 à 30 minutes', regles: ['Les règles officielles : roque, prise en passant, promotion, toutes les nulles.', 'Les coups possibles ne sont jamais montrés en match. Un coup interdit est simplement refusé.', 'La pendule part après le premier coup de chacun. À zéro, tu perds, sauf si l\'autre n\'a plus de quoi mater.'] },
  puissance4: { nom: 'Puissance 4', court: 'Aligne quatre jetons. En BO3.', duree: '3 minutes', regles: ['Chacun son tour, lâche un jeton dans une colonne.', 'Le premier qui aligne 4 jetons gagne la manche, dans n\'importe quel sens.', 'Deux manches gagnantes. Celui qui commence change à chaque manche.'] },
  morpion: { nom: 'Morpion géant', court: 'Neuf morpions dans un seul.', duree: '5 minutes', regles: ['Gagne une petite grille pour prendre sa case dans la grande.', 'La case où tu joues décide de la grille où l\'autre doit jouer.', 'Si cette grille est finie, il joue où il veut. Trois grandes cases alignées : gagné.'] },
  bataille: { nom: 'Bataille navale', court: 'Cache ta flotte, coule la sienne.', duree: '5 minutes', regles: ['Place tes 5 navires, ou laisse faire le hasard.', 'Tire sur une case. Touché : tu rejoues. À l\'eau : c\'est à l\'autre.', 'Le premier qui coule toute la flotte gagne.'] },
  pfc: { nom: 'Pierre-feuille-ciseaux', court: 'Le premier à 5 points.', duree: '1 minute', regles: ['Choisissez en secret, en même temps.', 'La pierre casse les ciseaux, les ciseaux coupent la feuille, la feuille couvre la pierre.', 'Premier à 5 points.'] },
  dames: { nom: 'Dames', court: 'Grand plateau, prises obligatoires.', duree: '10 minutes', regles: ['Dames internationales, 10 cases sur 10. Les pions avancent en diagonale et prennent dans tous les sens.', 'Prendre est obligatoire, et il faut prendre le plus de pièces possible. Les pions concernés sont cerclés.', 'Arrivé au bout, un pion devient dame et traverse tout le plateau.', 'Plus de pièces ou plus de coup : perdu.'] },
  memory: { nom: 'Memory', court: '18 paires à retrouver.', duree: '4 minutes', regles: ['Retourne deux cartes. Une paire : tu la gardes et tu rejoues.', 'Sinon, elles se cachent et c\'est à l\'autre.', 'Celui qui a le plus de paires gagne.'] },
  reflexes: { nom: 'Réflexes', court: 'Clique avant l\'autre. Premier à 5.', duree: '1 minute', regles: ['Attends que l\'écran change de couleur, puis clique le plus vite possible.', 'Trop tôt : le point est pour l\'autre.', 'Le temps est mesuré chez toi, ta connexion ne te pénalise pas.'] },
};
const CADENCES = [['1+0', '1 min', 'Bullet'], ['2+1', '2 | 1', 'Bullet'], ['3+0', '3 min', 'Blitz'], ['3+2', '3 | 2', 'Blitz'], ['5+0', '5 min', 'Blitz'], ['5+3', '5 | 3', 'Blitz'], ['10+0', '10 min', 'Rapide'], ['15+10', '15 | 10', 'Rapide']];
const cadenceNom = (c) => (!c ? '' : c === '0+0' ? 'Sans pendule' : CADENCES.find((x) => x[0] === c)?.[1] ?? c);
const FINS = { mat: 'par échec et mat', temps: 'au temps', abandon: 'par abandon', absent: 'par forfait', pat: 'Pat', materiel: 'Matériel insuffisant', repetition: 'Position répétée trois fois', cinquante: 'Cinquante coups sans prise', 'temps-materiel': 'Temps écoulé, mais pas de quoi mater', accord: 'D\'un commun accord', calme: 'Trop de coups sans prise', plein: 'Plus de case libre', bloque: 'plus aucun coup possible', ligne: '', points: '', flotte: 'toute la flotte est coulée' };

let D = null, duelCode = (location.pathname.match(/^\/d\/([A-Za-z]{5})$/)?.[1] || '').toUpperCase(); // D : le duel affiché
let recu = 0, recherche = null, ecoleT = null, local_ = null, ui = {}; // ui : sélection en cours sur le plateau
const monTourDuel = (d) => { const v = d?.vue; return !!v && !v.fin && d.moi >= 0 && (v.trait === d.moi || v.trait === 2) && !(d.jeu === 'bataille' && v.jeu.camps[v.cote]?.prete && v.jeu.pose); };

/* ---------- Réseau ---------- */
function agirDuel(a, c) {
  if (local_) return agirLocal(a, c);
  if (S?.round?.jeu && S.game === 'eclair') return send({ t: 'game', a: 'coup', n: S.round.vue.n, c });
  send({ t: 'd.agir', a, c, n: D.vue.n });
}
function recevoirDuel(m) {
  switch (m.t) {
    case 'duel-ok': duelCode = m.code; tab.set('duel:' + m.code, m.token); recherche = null; ui = {}; fermerFenetres(); if (location.pathname !== '/d/' + m.code) history.pushState(null, '', '/d/' + m.code); return true;
    case 'duel': { const A = D?.code === m.code ? D : null; D = m; recu = Date.now(); duelCode = m.code; E.recu(); sonsDuel(A, m); muet = false; changerDuel(A, m); render(); return true; }
    case 'recherche': recherche = m.jeu ? { jeu: m.jeu, cadence: m.cadence, depuis: Date.now() } : null; render(); return true;
    case 'defi': popup(m.id, m.avatar, `${m.de} te défie`, DUELS[m.jeu].nom + (m.cadence ? ', ' + cadenceNom(m.cadence) : ''), ['Accepter', () => { quitterTout(); send({ t: 'd.repondre', id: m.id, oui: true }); }], ['Refuser', () => send({ t: 'd.repondre', id: m.id, oui: false })]); Sons.jouer('monTour'); return true;
    case 'defi-envoye': popup(m.id, null, `Défi envoyé à ${m.a}`, DUELS[m.jeu].nom, null, ['Annuler', () => send({ t: 'd.repondre', id: m.id })]); return true;
    case 'defi-fin': fermerPopup(m.id); if (m.msg) toast(m.msg); return true;
    case 'invitation': popup('salle' + m.code, m.avatar, `${m.de} t'invite`, `Salle ${m.code}`, ['Rejoindre', () => { quitterTout(); code = m.code; send({ t: 'join', code, name: compte?.pseudo }); }], ['Plus tard', () => {}], 60000); Sons.jouer('arrivee'); return true;
    case 'social': social = m; rafraichirSocial(); return true;
    case 'info': toast(m.msg); return true;
  }
  return false;
}
function rejoindreDuel(nom) { send({ t: 'd.rejoindre', code: duelCode, token: tab.get('duel:' + duelCode), nom }); }
function quitterTout() { if (S) { send({ t: 'leave' }); S = null; } else if (D || local_) quitterDuel(true); }
function quitterDuel(muet) {
  if (local_) arreterLocal(); else if (D) { send({ t: 'd.quitter' }); tab.del('duel:' + D.code); }
  D = null; duelCode = ''; ui = {}; nomDuel = false; if (!muet) allerPage('duels');
}
let nomDuel = false;
function changerDuel(A, B) { if (!A?.vue || !B.vue || A.vue.n !== B.vue.n || (A.vue.fin && !B.vue.fin)) { document.querySelector('dialog.revue')?.close(); ui = {}; E.reset(); window.scrollTo(0, 0); } else if (B.vue.coups !== A.vue.coups) { ui.r = null; ui.col = null; } }
function sonsDuel(A, B) {
  const a = A?.vue, b = B.vue; if (!b || muet) return; if (!a) return Sons.jouer('debut');
  if (b.fin && !a.fin) return setTimeout(() => Sons.jouer(B.moi < 0 ? 'vote' : b.fin.g === null ? 'neutre' : b.fin.g === B.moi ? 'victoire' : 'defaite'), 250);
  if (a.fin && !b.fin) return Sons.jouer('debut');
  if (b.pause && !a.pause) return Sons.jouer(b.finManche.g === B.moi ? 'juste' : 'faux');
  if (B.jeu === 'reflexes') { if (b.jeu.phase === 'go' && a.jeu.phase !== 'go') Sons.jouer('tic'); else if (b.jeu.phase === 'bilan' && a.jeu.phase !== 'bilan') Sons.jouer(b.jeu.avant.g === b.cote ? 'juste' : 'faux'); return; }
  if (B.jeu === 'pfc') { if (b.jeu.montre && !a.jeu.montre) Sons.jouer(b.jeu.avant.g === null ? 'etape' : b.jeu.avant.g === b.cote ? 'juste' : 'faux'); return; }
  if (b.nulle !== null && b.nulle !== a.nulle && b.nulle !== B.moi) return Sons.jouer('vote');
  if (b.coups !== a.coups) return Sons.jouer(B.jeu === 'echecs' && b.jeu.echec ? 'vote' : B.jeu === 'bataille' && b.jeu.dernier && b.jeu.camps[1 - b.jeu.dernier.s].tirs[b.jeu.dernier.i] ? 'faux' : 'valide');
}

/* ---------- Entraînement contre l'ordinateur, entièrement dans le navigateur ---------- */
function entrainer(jeu, niveau, cote) {
  fermerFenetres(); arreterLocal();
  const premier = cote === 1 ? 1 : cote === 0 ? 0 : Math.round(Math.random());
  local_ = { jeu, niveau, P: new Partie(REGLES[jeu], { premier, seul: true }), id: Math.random() };
  ui = {}; E.reset(); majLocal(); window.scrollTo(0, 0);
}
function arreterLocal() { clearTimeout(ecoleT); if (local_) D = null; local_ = null; }
function majLocal() {
  const L = local_, P = L.P, A = D; clearTimeout(ecoleT);
  D = { local: true, code: L.id, jeu: L.jeu, cadence: null, moi: 0, spect: 0, revanche: [false, false], vue: structuredClone(P.vue(0)), joueurs: [{ nom: compte?.pseudo || local.get('pseudo') || 'Toi', on: true, avatar: compte?.avatar }, { nom: `Ordinateur, niveau ${L.niveau}`, on: true }] };
  recu = Date.now(); E.recu(); sonsDuel(A, D); changerDuel(A, D); render();
  if (P.fin) return;
  const t = P.trait(), q = P.prochain(), encore = () => local_ === L && !P.fin;
  const robot = (async () => {
    const ph = P.e.phase; if (!(t === 1 || t === 2) || (L.jeu === 'pfc' && P.e.choix[P.cote(1)] !== null) || (L.jeu === 'bataille' && P.e.t === 2 && P.e.flottes[P.cote(1)])) return;
    if (L.jeu === 'reflexes') { if (ph !== 'go' || P.e.temps[P.cote(1)] !== null) return; const m = REGLES.reflexes.robot(P.e, 0, L.niveau), dep = P.e.depart; setTimeout(() => { if (encore() && P.e.phase === 'go' && P.e.depart === dep) { P.agir(1, { a: 'coup', c: m }); majLocal(); } }, m.ms); return; }
    const n = P.total, man = P.n, debut = Date.now(); let m;
    if (L.jeu === 'echecs') { try { const u = await Moteur.coup(P.e.c, L.niveau); m = { de: u.slice(0, 2), vers: u.slice(2, 4), promo: u[4] }; } catch { if (encore()) { toast('Le moteur d\'échecs n\'a pas pu se charger. Recharge la page.'); } return; } }
    else { await new Promise((r) => setTimeout(r, 30)); if (!encore() || P.total !== n) return; m = REGLES[L.jeu].robot(P.e, P.cote(1), L.niveau); }
    setTimeout(() => { if (encore() && P.total === n && P.n === man) { if (P.agir(1, { a: 'coup', c: m }) === true) majLocal(); } }, Math.max(0, (L.jeu === 'bataille' ? 650 : 550) - (Date.now() - debut)));
  })();
  robot.catch(() => {});
  if (q) ecoleT = setTimeout(() => { if (encore() && P.tic(Date.now())) majLocal(); }, Math.max(1, q - Date.now()) + 2);
}
function agirLocal(a, c) { const r = local_.P.agir(0, { a, c }); if (typeof r === 'string') toast(r); if (r === true || a === 'coup') majLocal(); }
function reprendreCoup() { // à l'entraînement seulement : on annule ton dernier coup
  const P = local_?.P; if (!P || local_.jeu !== 'echecs' || P.trait() !== 0 || P.e.coups.length < 2) return;
  P.e.c.undo(); P.e.c.undo(); P.e.coups.splice(-2); P.coups -= 2; P.total++; ui = {}; E.reset(); majLocal();
}

/* ---------- Échiquier : un élément gardé entre deux affichages, pour glisser les pièces sans à-coup ---------- */
const E = (() => {
  const el = document.createElement('div'); el.className = 'echiquier'; const COL = 'abcdefgh';
  let sel = null, tire = null, fantome = null, promo = null, ply = null, retourne = false, attente = null, memo = { k: null, L: [] };
  // Toutes les positions depuis le début, pour pouvoir revenir en arrière.
  function positions(coups, depart) {
    const k = (depart || '') + coups.map((c) => c.u).join(); if (memo.k === k) return memo.L;
    const c = new ChessLib.Chess(depart), L = [{ fen: c.fen(), u: null }]; for (const x of coups) { c.move({ from: x.u.slice(0, 2), to: x.u.slice(2, 4), promotion: x.u[4] }); L.push({ fen: c.fen(), u: x.u, echec: c.isCheck(), trait: c.turn() }); }
    memo = { k, L }; return L;
  }
  const src = () => ui.revue || D; // la partie en cours, ou une partie revue
  const coups = () => (ui.revue ? ui.revue.coups : D?.vue?.jeu.coups || []);
  const direct = () => ply === null || ply >= coups().length;
  const peut = () => !ui.revue && direct() && !attente && D?.jeu === 'echecs' && monTourDuel(D);
  const noir = () => (ui.revue ? ui.revue.noir : D?.vue?.cote === 1) !== retourne;
  const jeuP = () => local.get('pieces') || 'persos';
  const uri = (p) => Pieces.uri(p.toLowerCase(), p === p.toUpperCase() ? 'w' : 'b', jeuP());
  function plateau(fen) { const g = {}; fen.split(' ')[0].split('/').forEach((r, i) => { let c = 0; for (const x of r) if (+x) c += +x; else g[COL[c++] + (8 - i)] = x; }); return g; }
  const lieu = (q) => { let c = COL.indexOf(q[0]), l = 8 - q[1]; if (noir()) { c = 7 - c; l = 7 - l; } return [c, l]; };
  const caseA = (x, y) => { const b = el.getBoundingClientRect(); let c = Math.floor(((x - b.left) / b.width) * 8), l = Math.floor(((y - b.top) / b.height) * 8); if (c < 0 || l < 0 || c > 7 || l > 7) return null; if (noir()) { c = 7 - c; l = 7 - l; } return COL[c] + (8 - l); };
  const pose = (n, q) => { const [c, l] = lieu(q); n.style.left = c * 12.5 + '%'; n.style.top = l * 12.5 + '%'; return n; };
  function peindre() {
    const L = positions(coups()), P = L[direct() ? L.length - 1 : ply]; let g = plateau(P.fen), der = P.u;
    if (attente && direct()) { g = { ...g }; let x = g[attente.de]; delete g[attente.de]; if (attente.promo) x = x === x.toUpperCase() ? attente.promo.toUpperCase() : attente.promo; g[attente.vers] = x; der = attente.de + attente.vers; }
    const out = [];
    for (let i = 0; i < 64; i++) { const q = COL[i % 8] + (8 - Math.floor(i / 8)), n = h('div', { class: 'cz ' + ((i % 8 + Math.floor(i / 8)) % 2 ? 'sombre' : 'claire') + (der && (der.slice(0, 2) === q || der.slice(2, 4) === q) ? ' der' : '') + (sel === q ? ' sel' : '') + (P.echec && !attente && g[q] === (P.trait === 'w' ? 'K' : 'k') ? ' echec' : '') }); const [c, l] = lieu(q); if (c === 0) n.append(h('i', { class: 'rg' }, q[1])); if (l === 7) n.append(h('i', { class: 'cl' }, q[0])); out.push(pose(n, q)); }
    if (D?.local && sel && peut() && local.get('aide') !== 'non') for (const m of new ChessLib.Chess(P.fen).moves({ square: sel, verbose: true })) out.push(pose(h('div', { class: 'aide' + (g[m.to] ? ' prise' : '') }), m.to));
    for (const [q, x] of Object.entries(g)) { const im = h('img', { class: 'pc' + (tire?.de === q && tire.bouge ? ' tiree' : ''), src: uri(x), alt: '', draggable: 'false' }); out.push(pose(im, q)); }
    if (ui.revue?.fleche?.[ply ?? coups().length] && !promo) { const u = ui.revue.fleche[ply ?? coups().length], [a, b] = [lieu(u.slice(0, 2)), lieu(u.slice(2, 4))].map(([c, l]) => [c * 12.5 + 6.25, l * 12.5 + 6.25]); out.push(svg('svg', { class: 'fleche', viewBox: '0 0 100 100' }, svg('line', { x1: a[0], y1: a[1], x2: b[0], y2: b[1] }), svg('circle', { cx: b[0], cy: b[1], r: 2.4 }))); }
    if (promo) { const [c, l] = lieu(promo.vers); out.push(h('div', { class: 'voile' }), h('div', { class: 'promo', style: `left:${c * 12.5}%;${l ? 'bottom:0' : 'top:0'}` }, ['q', 'n', 'r', 'b'].map((t) => h('button', { type: 'button', 'aria-label': Pieces.NOMS[t], onclick: (e) => { e.stopPropagation(); const p = promo; promo = null; envoyer(p.de, p.vers, t); } }, h('img', { src: uri(D.vue.cote ? t : t.toUpperCase()), alt: '' }))))); }
    el.replaceChildren(...out); el.setAttribute('role', 'img'); el.setAttribute('aria-label', 'Échiquier');
  }
  function envoyer(de, vers, p) { attente = { de, vers, promo: p }; sel = null; Sons.jouer('valide'); peindre(); agirDuel('coup', { de, vers, promo: p }); }
  function tenter(de, vers) {
    const c = new ChessLib.Chess(D.vue.jeu.fen), m = c.moves({ verbose: true }).filter((x) => x.from === de && x.to === vers);
    if (!m.length) { sel = null; peindre(); return; } // interdit : la pièce revient, sans donner d'indice
    if (m[0].promotion) { promo = { de, vers }; sel = null; return peindre(); }
    envoyer(de, vers);
  }
  const mien = (q) => { const x = plateau(D.vue.jeu.fen)[q]; return x && (x === x.toUpperCase()) === (D.vue.cote === 0); };
  el.addEventListener('pointerdown', (e) => {
    if (e.button || promo) { if (promo && e.target.className === 'voile') { promo = null; peindre(); } return; } if (!peut()) return; const q = caseA(e.clientX, e.clientY); if (!q) return; e.preventDefault();
    if (mien(q)) { tire = { de: q, deja: sel === q, x: e.clientX, y: e.clientY }; sel = q; peindre(); } else if (sel) tenter(sel, q);
  });
  window.addEventListener('pointermove', (e) => {
    if (!tire) return; if (!tire.bouge && Math.hypot(e.clientX - tire.x, e.clientY - tire.y) < 5) return;
    if (!tire.bouge) { tire.bouge = true; peindre(); fantome = h('img', { class: 'fantome', src: uri(plateau(D.vue.jeu.fen)[tire.de]), alt: '' }); fantome.style.width = el.clientWidth / 8 + 'px'; document.body.append(fantome); }
    fantome.style.left = e.clientX + 'px'; fantome.style.top = e.clientY + 'px';
  });
  const lacher = (e) => { if (!tire) return; const t = tire; tire = null; fantome?.remove(); fantome = null; if (!t.bouge) { if (t.deja) { sel = null; } return peindre(); } const q = e.type === 'pointerup' && caseA(e.clientX, e.clientY); if (q && q !== t.de && peut()) tenter(t.de, q); else { sel = null; peindre(); } };
  window.addEventListener('pointerup', lacher); window.addEventListener('pointercancel', lacher);
  function aller(n) { const N = coups().length; ply = Math.max(0, Math.min(N, n)); if (ply === N && !ui.revue) ply = null; sel = null; ui.revue ? ui.revue.dessine?.() : render(); }
  window.addEventListener('keydown', (e) => { if (!el.isConnected || /INPUT|TEXTAREA/.test(document.activeElement?.tagName) || document.querySelector('dialog[open]:not(.revue)')) return; const p = ply ?? coups().length; const n = { ArrowLeft: p - 1, ArrowRight: p + 1, ArrowUp: 0, ArrowDown: 1e4 }[e.key]; if (n !== undefined) { e.preventDefault(); aller(n); } });
  return { el, peindre, aller, get ply() { return ply ?? coups().length; }, reset() { sel = tire = promo = attente = null; ply = null; fantome?.remove(); fantome = null; }, recu() { attente = null; }, tourner() { retourne = !retourne; ui.revue ? ui.revue.dessine?.() : render(); }, vue() { peindre(); return el; }, positions };
})();

/* ---------- Plateaux des autres jeux ---------- */
const jeton = (c) => (c === 0 || c === 1 ? 'j' + c : '');
const PLATEAUX = {
  echecs: () => (ui.revue ? h('div', { class: 'echiquier' }) : E.vue()), // pendant l'analyse, l'échiquier est dans sa fenêtre
  puissance4(v, moi, act) {
    const g = v.jeu.g;
    return h('div', { class: 'p4' }, [0, 1, 2, 3, 4, 5, 6].map((c) => h('button', { type: 'button', class: 'p4c', 'data-fk': 'p4' + c, disabled: !act || g[c] !== -1, 'aria-label': `Colonne ${c + 1}`, onclick: () => agirDuel('coup', { c }) }, [0, 1, 2, 3, 4, 5].map((l) => { const i = l * 7 + c; return h('span', { class: 'trou' }, g[i] !== -1 && h('i', { class: jeton(g[i]) + (v.jeu.dernier === i ? ' tombe' : '') + (v.jeu.ligne?.includes(i) ? ' gagne' : ''), style: `--l:${l + 1}` })); }))));
  },
  morpion(v, moi, act) {
    const { g, grand, ou, dernier } = v.jeu, signe = (x) => (x === 0 ? '✕' : x === 1 ? '○' : '');
    return h('div', { class: 'mg' }, grand.map((G, b) => h('div', { class: 'mb' + (G === -1 && (ou === -1 || ou === b) && !v.fin ? ' ici' : '') + (G >= 0 ? ' fini ' + jeton(G) : '') }, Array.from({ length: 9 }, (_, k) => { const i = b * 9 + k; return h('button', { type: 'button', class: 'mc ' + jeton(g[i]) + (dernier === i ? ' der' : ''), 'data-fk': 'm' + i, disabled: !act || g[i] !== -1 || G !== -1 || (ou !== -1 && ou !== b), 'aria-label': `Grille ${b + 1}, case ${k + 1}${g[i] !== -1 ? ', ' + signe(g[i]) : ''}`, onclick: () => agirDuel('coup', { i }) }, signe(g[i])); }), G >= 0 && G < 2 && h('span', { class: 'gros', 'aria-hidden': 'true' }, signe(G)))));
  },
  bataille(v, moi, act) {
    const T = REGLES.bataille.FLOTTE, NOMS = ['Porte-avions', 'Croiseur', 'Destroyer', 'Sous-marin', 'Torpilleur'], camps = v.jeu.camps;
    const grille = (camp, { clic, navires, titre, cls = '' }) => { const de = new Map(); (navires || []).forEach((n, k) => n && n.forEach((i) => de.set(i, k))); const noyes = new Set(camp?.coules.flat() || []);
      return h('div', { class: 'mer ' + cls }, h('h3', null, titre), h('div', { class: 'eau' }, Array.from({ length: 100 }, (_, i) => { const t = camp?.tirs[i]; return h('button', { type: 'button', class: 'vague' + (de.has(i) ? ' nav' : '') + (cls.startsWith('pose') && de.get(i) === ui.k ? ' choisi' : '') + (t === 0 ? ' rate' : t === 1 ? ' touche' : '') + (noyes.has(i) ? ' noye' : '') + (v.jeu.dernier?.i === i && camp === camps[1 - v.jeu.dernier.s] ? ' der' : ''), 'data-fk': cls + i, disabled: !clic || (camp && i in camp.tirs), 'aria-label': `${'ABCDEFGHIJ'[Math.floor(i / 10)]}${i % 10 + 1}${t === 0 ? ', à l\'eau' : t === 1 ? ', touché' : ''}`, onclick: clic && (() => clic(i)) }); }))); };
    if (v.jeu.pose) {
      if (moi < 0) return h('p', null, 'Les deux flottes se mettent en place.');
      if (camps[v.cote].prete) return h('div', { class: 'mers' }, grille(null, { navires: camps[v.cote].navires, titre: 'Ta flotte est prête' }));
      ui.F ??= REGLES.bataille.flotteAuHasard(); ui.k ??= 0;
      const ca = (b, t) => Array.from({ length: t }, (_, k) => (b.l + (b.v ? k : 0)) * 10 + b.c + (b.v ? 0 : k)), essai = (b) => { const F = ui.F.map((x, k) => (k === ui.k ? b : x)); if (REGLES.bataille.flotteValide(F)) { ui.F = F; render(); } else toast('Ce navire ne tient pas ici.'); }, B = ui.F[ui.k];
      const pos = ui.F.map((b, k) => ca(b, T[k]));
      return h('div', { class: 'mers' }, grille(null, { navires: pos, titre: 'Place ta flotte', clic: (i) => { const k = pos.findIndex((n) => n.includes(i)); if (k >= 0 && k !== ui.k) { ui.k = k; return render(); } essai({ ...B, l: Math.floor(i / 10), c: i % 10 }); }, cls: 'pose sel' + ui.k }),
        h('div', { class: 'chantier' }, h('p', { class: 'note' }, 'Choisis un navire, puis clique sur la case où il commence.'), T.map((t, k) => h('button', { type: 'button', class: 'bateau', 'data-fk': 'b' + k, 'aria-pressed': String(ui.k === k), onclick: () => { ui.k = k; render(); } }, h('span', null, NOMS[k]), h('span', { class: 'coque' }, Array.from({ length: t }, () => h('i'))))),
          h('div', { class: 'rang' }, btn('Tourner', () => essai({ ...B, v: !B.v }), 'calme petit'), btn('Au hasard', () => { ui.F = REGLES.bataille.flotteAuHasard(); render(); }, 'calme petit')), btn('Ma flotte est prête', () => agirDuel('coup', { flotte: ui.F }))));
    }
    const c = moi < 0 ? 0 : v.cote, reste = (k) => `${T.length - camps[k].coules.length} navires à flot`;
    return h('div', { class: 'mers' }, grille(camps[1 - c], { navires: camps[1 - c].navires || camps[1 - c].coules, titre: moi < 0 ? `Flotte de ${nomCote(v, 1)}, ${reste(1)}` : `Chez l'adversaire, ${reste(1 - c)}`, clic: act && ((i) => agirDuel('coup', { i })), cls: 'adv' }), grille(camps[c], { navires: camps[c].navires || camps[c].coules, titre: moi < 0 ? `Flotte de ${nomCote(v, 0)}, ${reste(0)}` : `Ta flotte, ${reste(c)}`, cls: 'moi' }));
  },
  pfc(v, moi, act) {
    const N = ['Pierre', 'Feuille', 'Ciseaux'], J = v.jeu, c = moi < 0 ? 0 : v.cote, A = J.montre && J.avant;
    const main = (k, qui) => h('div', { class: 'main' + (A && A.g === k ? ' gagne' : '') }, A ? signePfc(A.c[k]) : h('span', { class: 'attend' }, J.pret[k] ? 'Prêt' : '…'), h('span', { class: 'note' }, qui));
    return h('div', { class: 'pfc' }, h('div', { class: 'points' }, h('b', null, J.pts[c]), h('span', null, 'à'), h('b', null, J.pts[1 - c])), h('div', { class: 'mains' }, main(c, nomCote(v, c)), main(1 - c, nomCote(v, 1 - c))),
      moi >= 0 && !v.fin && h('div', { class: 'choixpfc' }, N.map((n, x) => h('button', { type: 'button', 'data-fk': 'x' + x, disabled: !act || J.pret[v.cote] || J.montre, 'aria-pressed': String(J.mien === x), onclick: () => agirDuel('coup', { x }) }, signePfc(x), n))));
  },
  dames(v, moi, act) {
    const g = v.jeu.g, bas = moi >= 0 && v.cote === 1, L = act ? REGLES.dames.coups(g, v.cote) : [], r = ui.r || [], suite = L.filter((m) => r.every((x, i) => m.r[i] === x)), prise = L[0]?.pris.length > 0;
    const der = v.jeu.dernier?.r || [];
    const clic = (i) => { if (r.length) { const n = suite.filter((m) => m.r[r.length] === i || m.r.at(-1) === i); if (n.length) { const direct = n.find((m) => m.r[r.length] !== i), R = direct && new Set(n.map((m) => m.pris.join())).size === 1 ? n[0].r : [...r, i]; if (L.some((m) => m.r.join() === R.join())) { ui.r = null; return agirDuel('coup', { r: R }); } ui.r = R; return render(); } } ui.r = L.some((m) => m.r[0] === i) && r[0] !== i ? [i] : null; if (!ui.r && Math.sign(g[i]) === (v.cote ? -1 : 1) && !r.includes(i) && prise) toast('Une prise est obligatoire avec une pièce cerclée.'); render(); };
    return h('div', { class: 'dames' }, Array.from({ length: 100 }, (_, k) => { const i = bas ? 99 - k : k, l = Math.floor(i / 10), noire = (l + i) % 2, p = r.length > 1 && i === r[0] ? 0 : r.length > 1 && i === r.at(-1) ? g[r[0]] : g[i]; if (!noire) return h('span', { class: 'dc' });
      return h('button', { type: 'button', class: 'dc noire' + (der.includes(i) ? ' der' : '') + (r.at(-1) === i ? ' sel' : ''), 'data-fk': 'd' + i, disabled: !act, 'aria-label': `Case ${l * 5 + Math.floor((i % 10) / 2) + 1}${p ? (Math.abs(p) === 2 ? ', dame ' : ', pion ') + (p > 0 ? 'blanc' : 'noir') : ''}`, onclick: () => clic(i) }, p ? h('i', { class: 'dp ' + (p > 0 ? 'd0' : 'd1') + (prise && !r.length && L.some((m) => m.r[0] === i) ? ' doit' : '') }, Math.abs(p) === 2 && h('span', { 'aria-label': 'dame' }, '王')) : null); }));
  },
  memory(v, moi, act) {
    const J = v.jeu; return h('div', { class: 'memory' }, J.c.map((x, i) => h('button', { type: 'button', class: 'mcarte' + (x ? ' vue' : '') + (J.a[i] !== -1 ? ' prise ' + jeton(J.a[i]) : '') + (J.vue.includes(i) ? ' neuve' : ''), 'data-fk': 'c' + i, disabled: !act || !!x, 'aria-label': x ? `Carte ${i + 1}, ${x}` : `Carte ${i + 1}, cachée`, onclick: () => agirDuel('coup', { i }) }, x || '')));
  },
  reflexes(v, moi) {
    const J = v.jeu, c = moi < 0 ? 0 : v.cote, A = J.avant; if (J.phase === 'go' && ui.go !== J.pts.join() + 'go') { ui.go = J.pts.join() + 'go'; ui.depart = 0; requestAnimationFrame(() => requestAnimationFrame(() => { ui.depart = performance.now(); })); } if (J.phase !== 'go') ui.go = null;
    const dit = J.phase === 'go' ? ['Maintenant !', ''] : J.phase === 'attente' ? ['Attends…', 'Clique dès que ça change.'] : J.phase === 'bilan' && A ? [A.why === 'tot' ? (A.qui === c ? 'Trop tôt' : 'Trop tôt pour l\'autre') : A.why === 'dort' ? 'Personne n\'a cliqué' : A.g === c ? (moi < 0 ? nomCote(v, c) : 'Point pour toi') : A.g === null ? 'Égalité' : `Point pour ${nomCote(v, 1 - c)}`, A.why === 'temps' ? [c, 1 - c].map((k) => `${nomCote(v, k)} : ${A.temps[k] ?? '–'}${A.temps[k] ? ' ms' : ''}`).join(', ') : ''] : ['Prêt ?', 'Premier à 5 points.'];
    const taper = (e) => { e.preventDefault(); if (moi < 0 || J.fait || v.fin) return; agirDuel('coup', { ms: J.phase === 'go' && ui.depart ? Math.round(performance.now() - ui.depart) : 0 }); };
    return h('div', { class: 'pfc' }, h('div', { class: 'points' }, h('b', null, J.pts[c]), h('span', null, 'à'), h('b', null, J.pts[1 - c])), h('button', { type: 'button', class: 'zone ph-' + J.phase + (J.phase === 'bilan' && A?.g === c ? ' bien' : ''), 'data-fk': 'zone', onpointerdown: taper, onkeydown: (e) => { if (!e.repeat && (e.key === ' ' || e.key === 'Enter')) taper(e); } }, h('strong', null, dit[0]), h('span', null, dit[1])));
  },
};
function signePfc(x) { // trois mains dessinées au trait
  const d = [['M30 52Q28 34 42 32L64 32Q76 34 76 48V60Q74 78 54 78H46Q32 76 30 60Z', 'M42 32V50M53 32V50M64 33V50', 'M30 56Q38 52 50 58'], ['M32 56V30M42 52V18M53 52V15M64 52V20M74 56V32', 'M32 56Q28 44 22 46Q20 52 28 64Q36 82 52 82Q74 82 74 56'], ['M40 50L28 18M54 50L64 16', 'M36 52Q52 44 66 52Q74 58 70 70Q64 82 50 82Q34 80 34 64Z', 'M50 54V66M60 54V66']][x];
  const s = svg('svg', { viewBox: '0 0 100 100', class: 'signe', role: 'img', 'aria-label': ['Pierre', 'Feuille', 'Ciseaux'][x] }); s.append(...d.map((p) => svg('path', { d: p }))); return s;
}
const nomCote = (v, c) => { const p = (c + v.decal) % 2, N = S?.round?.duel ? S.round.duel.map((id) => who(id)?.name ?? 'Parti') : D.joueurs.map((j) => j.nom); return N[p] ?? '…'; };

/* ---------- L'écran d'un duel ---------- */
const fmt = (ms) => { if (ms < 20000) return Math.floor(ms / 1000) + ',' + Math.floor((ms % 1000) / 100); const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const restant = (p) => { const v = D.vue; return Math.max(0, v.horloge[p] - (v.tourne && v.trait === p ? Date.now() - recu : 0)); };
function barre(p) {
  const j = D.joueurs[p], v = D.vue; if (!j) return h('div', { class: 'barre-j' }, h('span', { class: 'note' }, 'En attente…'));
  const delta = D.elo?.[p], c = v && (p - v.decal + 2) % 2, actif = v && !v.fin && !v.pause && (v.trait === p || v.trait === 2);
  return h('div', { class: 'barre-j' + (actif ? ' actif' : '') + (j.on ? '' : ' absent') }, portrait(j.avatar && '/photo/' + j.avatar, j.nom), h('div', { class: 'qui-j' }, h('b', null, j.nom, p === D.moi && !D.local ? ' (toi)' : ''), h('span', { class: 'note' }, [j.elo, delta !== undefined && delta !== null && (delta >= 0 ? '+' : '−') + Math.abs(delta), !j.on && (j.parti ? 'parti' : 'déconnecté')].filter(Boolean).join(', '), v && ['puissance4', 'morpion', 'memory'].includes(D.jeu) && h('i', { class: 'puce ' + jeton(c) })), D.jeu === 'echecs' && v && prises(c)),
    v?.manches > 1 && h('span', { class: 'manches', 'aria-label': `${v.score[p]} manche gagnée` }, Array.from({ length: v.manches }, (_, i) => h('i', { class: i < v.score[p] ? 'ok' : null }))), D.jeu === 'memory' && v && h('b', { class: 'compte-p' }, v.jeu.pts[c]),
    v?.temps > 0 && h('span', { class: 'horloge', 'data-p': p, role: 'timer' }, fmt(restant(p))), v && !v.temps && v.limite > 0 && actif && h('span', { class: 'horloge tour', 'data-fin': v.limite - (D.now ? D.now - recu : 0) }));
}
function prises(c) { // pièces prises par ce côté, et avance de matériel
  const V = { p: 1, n: 3, b: 3, r: 5, q: 9 }, L = [[], []], k = D.vue.jeu.coups; k.forEach((m, i) => { if (m.x) L[i % 2].push(m.x); }); const val = (t) => t.reduce((n, x) => n + V[x], 0), promo = (s) => k.reduce((n, m, i) => n + (i % 2 === s && m.u[4] ? V[m.u[4]] - 1 : 0), 0), diff = val(L[c]) + promo(c) - val(L[1 - c]) - promo(1 - c);
  return (L[c].length > 0 || diff > 0) && h('span', { class: 'prises' }, L[c].sort((a, b) => V[a] - V[b]).map((x) => h('img', { src: Pieces.uri(x, c ? 'w' : 'b', local.get('pieces') || 'persos'), alt: Pieces.NOMS[x] })), diff > 0 && `+${diff}`);
}
function listeCoups(coups, notes) {
  const L = []; for (let i = 0; i < coups.length; i += 2) L.push(h('li', null, h('span', { class: 'note' }, i / 2 + 1 + '.'), [i, i + 1].map((k) => coups[k] ? h('button', { type: 'button', 'data-fk': 'ply' + k, class: (E.ply === k + 1 ? 'ici ' : '') + (notes?.[k] || ''), onclick: () => E.aller(k + 1) }, san(coups[k].san), notes?.[k] && h('i', { class: 'mq' }, { gaffe: '??', erreur: '?', imprecis: '?!', bien: '' }[notes[k]])) : h('span'))));
  return h('div', { class: 'coups' }, h('ol', null, L.length ? L : h('li', { class: 'note' }, 'Aucun coup joué.')), h('div', { class: 'nav-coups' }, [['⏮', 'Début', 0], ['◀', 'Coup précédent', E.ply - 1], ['▶', 'Coup suivant', E.ply + 1], ['⏭', 'Fin', 1e4]].map(([t, n, k]) => h('button', { type: 'button', 'data-fk': 'nav' + n, 'aria-label': n, title: n, onclick: () => E.aller(k) }, t)), h('button', { type: 'button', 'data-fk': 'tourner', title: 'Tourner le plateau', 'aria-label': 'Tourner le plateau', onclick: () => E.tourner() }, '⇅')));
}
const montrerCoup = (b) => { const L = b.closest('ol'), y = b.offsetTop - L.offsetTop; if (y < L.scrollTop || y + b.offsetHeight > L.scrollTop + L.clientHeight) L.scrollTop = y - L.clientHeight / 2; }; // garde le coup affiché visible dans la liste
const san = (s) => s.replace(/[KQRBN]/g, (x) => ({ K: 'R', Q: 'D', R: 'T', B: 'F', N: 'C' })[x]); // notation française
function resultat() {
  const v = D.vue, f = v.fin; if (!f) return null; if (f.why === 'annulee') return ['Partie annulée', 'Elle ne compte pas.'];
  if (f.g === null) return ['Match nul', FINS[f.why] || ''];
  const why = FINS[f.why]; return [D.moi < 0 ? `${D.joueurs[f.g].nom} gagne` : f.g === D.moi ? 'Tu gagnes' : D.local ? 'L\'ordinateur gagne' : `${D.joueurs[f.g].nom} gagne`, why ? why[0].toUpperCase() + why.slice(1) + '.' : v.manches > 1 ? `${v.score[f.g]} à ${v.score[1 - f.g]}.` : ''];
}
function ecranDuel() {
  const J = DUELS[D.jeu], v = D.vue, moi = D.moi, bas = moi < 0 ? 0 : moi, act = monTourDuel(D) && !v.pause, r = v && resultat();
  const quitter = () => { if (moi < 0 || !v || v.fin || D.local || confirm('Quitter la partie ? Tu la perds.')) quitterDuel(); };
  const tete = h('header', { class: 'nav' }, h('span', { class: 'nom' }, 'Soul Society'), h('button', { class: 'lien', onclick: quitter }, moi < 0 ? 'Arrêter de regarder' : 'Quitter'), h('span', { class: 'titre-duel' }, J.nom, D.cadence && h('span', { class: 'note' }, ' ' + cadenceNom(D.cadence)), D.local && h('span', { class: 'note' }, ' entraînement')), boutonParam());
  if (!v) { const url = location.origin + '/d/' + D.code; return [tete, h('main', { class: 'salon' }, h('div', { class: 'salle attente-duel' }, h('h2', { class: 'geant' }, 'En attente d\'un adversaire'), h('p', null, 'Envoie ce lien. La partie commence dès qu\'il arrive.'), h('p', { class: 'secours lien-duel' }, url.replace(/^https?:\/\//, '')), h('div', { class: 'rang' }, btn('Copier le lien', () => copierLien(url)), btn('Annuler', () => quitterDuel(), 'calme'))))]; }
  const nulles = ['echecs', 'dames'].includes(D.jeu) && !D.local;
  const statut = r ? h('div', { class: 'verdict' }, h('h2', null, r[0]), r[1] && h('p', null, r[1]),
    moi >= 0 && h('div', { class: 'rang' }, D.local ? btn('Rejouer', () => entrainer(local_.jeu, local_.niveau, 1 - v.cote)) : !D.joueurs[1 - moi].parti && btn(D.revanche[moi] ? 'Annuler la revanche' : D.revanche[1 - moi] ? 'Accepter la revanche' : 'Revanche', () => send({ t: 'd.revanche' }), D.revanche[moi] ? 'calme' : '', { 'data-fk': 'revanche' }), D.jeu === 'echecs' && v.jeu.coups.length > 3 && btn('Analyser la partie', () => ouvrirRevue(v.jeu.coups.map((c) => c.u).join(' '), v.cote === 1, D.joueurs), 'calme')),
    D.revanche?.[1 - moi] && !D.revanche[moi] && moi >= 0 && h('p', { class: 'note' }, `${D.joueurs[1 - moi].nom} veut sa revanche.`))
    : h('p', { class: 'tour-de', role: 'status' }, v.pause ? (v.finManche.g === null ? 'Manche nulle. La suivante arrive.' : `Manche pour ${D.joueurs[v.finManche.g].nom}. La suivante arrive.`) : D.jeu === 'reflexes' || D.jeu === 'pfc' ? `Premier à 5 points` : act ? 'À toi de jouer' : moi < 0 ? `À ${D.joueurs[Math.max(0, v.trait)]?.nom} de jouer` : v.trait === -1 ? '…' : D.local ? 'L\'ordinateur réfléchit' : `${D.joueurs[1 - moi].nom} réfléchit`);
  return [tete, h('main', { class: 'salon duel-ecran d-' + D.jeu }, h('div', { class: 'duel-col' }, barre(1 - bas), h('div', { class: 'plateau' }, PLATEAUX[D.jeu](v, moi, act)), barre(bas)),
    h('aside', { class: 'panneau' }, h('section', { class: 'etat-duel' }, statut,
      v.nulle !== null && moi >= 0 && !v.fin && (v.nulle === moi ? h('p', { class: 'note' }, 'Nulle proposée.') : h('div', { class: 'proposition' }, h('p', null, `${D.joueurs[1 - moi].nom} propose la nulle.`), h('div', { class: 'rang' }, btn('Accepter la nulle', () => agirDuel('nulle'), 'petit'), btn('Refuser la nulle', () => agirDuel('refus'), 'calme petit')))),
      moi >= 0 && !v.fin && h('div', { class: 'rang' }, nulles && v.nulle === null && v.coups > 1 && btn('Proposer la nulle', () => agirDuel('nulle'), 'calme petit'), D.local && D.jeu === 'echecs' && btn('Reprendre mon coup', reprendreCoup, 'calme petit', { disabled: !act || v.jeu.coups.length < 2 }), btn('Abandonner', () => { if (confirm('Abandonner la partie ?')) agirDuel('abandon'); }, 'calme petit'))),
      D.jeu === 'echecs' && h('section', null, listeCoups(v.jeu.coups)),
      D.local && D.jeu === 'echecs' && h('section', { class: 'cases' }, h('label', null, h('input', { type: 'checkbox', 'data-fk': 'aide', checked: local.get('aide') !== 'non', onchange: (e) => { local.set('aide', e.target.checked ? 'oui' : 'non'); render(); } }), 'Montrer les coups possibles')),
      h('details', null, h('summary', { style: 'font-weight:700;cursor:pointer' }, 'Comment on joue'), h('ol', { class: 'regles', style: 'margin-top:9px' }, J.regles.map((x) => h('li', null, x)))),
      D.spect > 0 && h('p', { class: 'note', style: 'padding:0 22px' }, D.spect > 1 ? `${D.spect} spectateurs` : '1 spectateur')))];
}
async function copierLien(url) { try { await navigator.clipboard.writeText(url); toast(/^(localhost|127\.)/.test(location.hostname) ? 'Lien copié, mais « localhost » ne marche que sur ton PC. Ouvre le site par son adresse trycloudflare.com pour inviter.' : 'Lien copié.'); } catch { prompt('Copie ce lien :', url); } }
// Pendules : rafraîchies sans redessiner la page.
setInterval(() => { if (!D?.vue) return; for (const n of document.querySelectorAll('.horloge[data-p]')) { const t = restant(+n.dataset.p); n.textContent = fmt(t); n.classList.toggle('urgent', t < 20000); } for (const n of document.querySelectorAll('.horloge.tour')) { const s = Math.max(0, Math.ceil((n.dataset.fin - Date.now()) / 1000)); n.textContent = s <= 20 ? s + ' s' : ''; n.classList.toggle('urgent', s <= 10); } }, 100);

/* ---------- Duel éclair, dans une Soirée endiablée ---------- */
function centreEclair() {
  const r = S.round, [a, b] = r.duel.map((id) => who(id)?.name ?? 'Parti'), moi = r.moi;
  if (r.over) return fin(r.annulee ? 'Duel annulé' : r.gagnants.length ? (r.gagnants[0] === S.me ? 'Tu gagnes le duel' : `${liste(r.gagnants)} gagne le duel`) : 'Égalité', !r.annulee && r.gagnants.length ? `Bons paris : ${liste(Object.keys(r.paris).filter((k) => r.paris[k] === r.gagnants[0])) || 'aucun'}.` : null);
  if (r.phase === 'pari') return [h('p', { class: 'note' }, 'Duel éclair'), h('h2', null, `${a} contre ${b}`), h('p', null, `${DUELS[r.jeu].nom}. ${moi >= 0 ? 'C\'est toi qui joues, prépare-toi.' : 'Sur qui tu paries ?'}`), chrono(), moi < 0 && r.inRound && h('div', { class: 'rang' }, r.duel.map((id) => btn(who(id)?.name ?? 'Parti', () => jeu('parier', { id }), r.pari === id ? '' : 'calme', { 'aria-pressed': String(r.pari === id), 'data-fk': 'pari' + id }))), isHost() && btn('Lancer le duel', () => jeu('suite'), 'calme petit')];
  const v = r.vue, act = moi >= 0 && !v.pause && (v.trait === moi || v.trait === 2); return [h('h2', null, `${a} contre ${b}`), h('p', { class: 'note' }, DUELS[r.jeu].nom + (moi < 0 ? '' : act ? ', à toi de jouer' : '')), h('div', { class: 'plateau d-' + r.jeu }, PLATEAUX[r.jeu](v, moi, act))];
}

/* ---------- Revoir et analyser une partie d'échecs ---------- */
function ouvrirRevue(coups, noir, joueurs) {
  const c = new ChessLib.Chess(), L = coups.split(' ').filter(Boolean).map((u) => { const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] }); return { u, san: m.san, x: m.captured }; });
  const garde = D, gardeUi = ui; E.reset(); ui = { revue: { coups: L, noir, fleche: {} } };
  const R = ui.revue, corps = h('div', { class: 'revue-corps' }), d = fenetre('Analyse', corps); d.classList.add('revue'); let vivant = true;
  d.addEventListener('close', () => { vivant = false; R.dessine = null; if (ui.revue === R) { ui = gardeUi; E.reset(); } render(); });
  const gain = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * Math.max(-1500, Math.min(1500, cp)))) - 1); // chances de gagner, de 0 à 100
  R.dessine = () => {
    const k = E.ply, ev = R.evals?.[k], n = R.notes?.[k - 1], N = (s) => ['gaffe', 'erreur', 'imprecis'].map((t) => R.notes.filter((x, i) => i % 2 === s && x === t).length), Q = [0, 1].map((s) => (joueurs ? joueurs[(s + (garde?.vue?.decal || 0)) % 2]?.nom : null) || ['Blancs', 'Noirs'][s]);
    corps.replaceChildren(h('div', { class: 'revue-g' }, h('div', { class: 'jauge-ev' + (noir ? ' inv' : ''), title: 'Avantage' }, h('i', { style: `height:${ev ? gain(ev.cp) : 50}%` })), h('div', { class: 'plateau echecs' }, E.vue())),
      h('div', { class: 'revue-d' }, R.erreur ? h('p', { class: 'erreur' }, R.erreur) : !R.evals ? h('div', null, h('p', null, `L'ordinateur relit la partie, coup ${R.fait || 0} sur ${L.length}…`), h('div', { class: 'jauge' }, h('i', { style: `width:${(100 * (R.fait || 0)) / L.length}%` })))
        : [h('div', { class: 'precision' }, [0, 1].map((s) => h('div', null, h('span', { class: 'note' }, Q[s] + (joueurs ? [', blancs', ', noirs'][s] : '')), h('b', null, R.prec[s] + ' %'), h('span', { class: 'note' }, (([g, e, i]) => `${g} gaffe${g > 1 ? 's' : ''}, ${e} erreur${e > 1 ? 's' : ''}, ${i} imprécision${i > 1 ? 's' : ''}`)(N(s)))))), courbe(R, gain, k), h('p', { class: 'avis' }, k ? `${san(L[k - 1].san)} : ` + ({ gaffe: 'une gaffe.', erreur: 'une erreur.', imprecis: 'une imprécision.', bien: 'bon coup.', meilleur: 'le meilleur coup.' }[n] || '') + (R.mieux?.[k - 1] && n !== 'meilleur' && n !== 'bien' ? ` Mieux valait ${san(R.mieux[k - 1])}.` : '') : 'La position de départ.', ev && h('span', { class: 'note' }, ' ' + (ev.mat ? `Mat en ${Math.abs(ev.mat)}` : (ev.cp >= 0 ? '+' : '−') + (Math.abs(ev.cp) / 100).toFixed(1).replace('.', ','))))],
      listeCoups(L, R.notes)));
    for (const c of corps.querySelectorAll('.coups .ici')) montrerCoup(c);
  };
  R.dessine(); E.aller(0);
  (async () => {
    const pos = E.positions(L), ev = [], best = [];
    try { for (let i = 0; i < pos.length; i++) { if (!vivant) return; const c2 = new ChessLib.Chess(pos[i].fen), s = c2.turn() === 'w' ? 1 : -1; if (c2.isCheckmate()) ev.push({ cp: -10000 * s, mat: null }); else if (c2.isGameOver()) ev.push({ cp: 0 }); else { const r = await Moteur.demander(pos[i].fen, { prof: 12, ms: 900 }); ev.push({ cp: r.cp * s, mat: r.mat }); best[i] = r.coup; } if (i % 2 === 0 || i === pos.length - 1) { R.fait = i; if (vivant) R.dessine(); } } }
    catch { R.erreur = 'Le moteur d\'analyse n\'a pas pu se charger. Tu peux quand même revoir les coups.'; if (vivant) R.dessine(); return; }
    const pertes = [[], []]; R.mieux = []; R.notes = L.map((m, i) => { const s = i % 2 ? -1 : 1, w = (x) => gain(x.cp * s), p = Math.max(0, w(ev[i]) - w(ev[i + 1])); pertes[i % 2].push(p); if (best[i] && best[i] !== m.u) { const c2 = new ChessLib.Chess(pos[i].fen); R.mieux[i] = c2.move({ from: best[i].slice(0, 2), to: best[i].slice(2, 4), promotion: best[i][4] }).san; if (p >= 5) R.fleche[i + 1] = null; } return best[i] === m.u ? 'meilleur' : p >= 20 ? 'gaffe' : p >= 10 ? 'erreur' : p >= 5 ? 'imprecis' : 'bien'; });
    R.prec = pertes.map((P) => (P.length ? Math.round(P.reduce((n, p) => n + Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * p) - 3.1669)), 0) / P.length) : 100)); R.evals = ev; best.forEach((b, i) => { if (b && L[i] && b !== L[i].u && ['gaffe', 'erreur', 'imprecis'].includes(R.notes[i])) R.fleche[i] = b; });
    if (vivant) R.dessine();
  })();
}
function courbe(R, gain, k) {
  const n = R.evals.length - 1, P = R.evals.map((e, i) => [(i / Math.max(1, n)) * 300, 60 - gain(e.cp) * .6]), s = svg('svg', { viewBox: '0 0 300 60', class: 'courbe', preserveAspectRatio: 'none', role: 'img', 'aria-label': 'Évolution de l\'avantage, blancs en haut' });
  s.append(svg('path', { class: 'aire', d: `M0 60L${P.map((p) => p.join(' ')).join('L')}L300 60Z` }), svg('path', { class: 'zero', d: 'M0 30H300' }), svg('path', { class: 'ou', d: `M${P[k][0]} 0V60` })); s.addEventListener('click', (e) => { const b = s.getBoundingClientRect(); E.aller(Math.round(((e.clientX - b.left) / b.width) * n)); }); return s;
}
