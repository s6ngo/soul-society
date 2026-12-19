'use strict';
/* ---------- Les pages du site : Jouer, Duels, Classement, Amis, Profil ---------- */
const PAGES = { jouer: ['/', 'Jouer'], duels: ['/duels', 'Duels'], classement: ['/classement', 'Classement'], amis: ['/amis', 'Amis'], profil: ['/profil', 'Profil'], mot: ['/mot', 'Mot du jour'] };
const pageDe = () => Object.keys(PAGES).find((k) => PAGES[k][0] === location.pathname) || 'jouer';
let page = pageDe(), social = { enLigne: [], duels: [], attente: [], total: 0 }, sousProfil = 'apercu', histo = null, rang_ = { mode: 'duel', jeu: 'echecs', liste: null };
function allerPage(p, remplacer) {
  if (!PAGES[p]) p = 'jouer'; const change = page !== p; page = p; if (location.pathname !== PAGES[p][0]) history[remplacer ? 'replaceState' : 'pushState'](null, '', PAGES[p][0]);
  if (change) window.scrollTo(0, 0); if (p === 'classement') chargerRang(); if (p === 'profil') { histo = null; chargerHisto(); } if (p === 'mot' || p === 'jouer') chargerMot(); render();
}
const enAttente = () => (social.recues?.length || 0);
function coquille() {
  const onglet = (k) => h('button', { type: 'button', 'data-fk': 'page' + k, 'aria-current': page === k || (k === 'jouer' && page === 'mot') ? 'page' : null, onclick: () => allerPage(k) }, PAGES[k][1], k === 'amis' && enAttente() > 0 && h('span', { class: 'pastille-n', 'aria-label': `${enAttente()} demandes` }, enAttente()));
  return [h('header', { class: 'nav pages' }, h('button', { class: 'nom', type: 'button', onclick: () => allerPage('jouer') }, 'Soul Society'), h('nav', { class: 'onglets-site', 'aria-label': 'Pages' }, Object.keys(PAGES).filter((k) => k !== 'mot').map(onglet)), boutonParam()),
    recherche && h('div', { class: 'recherche', role: 'status' }, h('i', { class: 'onde' }), h('span', null, h('b', null, 'Recherche d\'un adversaire'), ` ${DUELS[recherche.jeu].nom}${recherche.cadence ? ', ' + cadenceNom(recherche.cadence) : ''}`), btn('Contre l\'ordinateur', () => { const j = recherche.jeu; send({ t: 'd.annuler' }); recherche = null; fenetreDuel(j); }, 'calme petit'), btn('Annuler', () => send({ t: 'd.annuler' }), 'calme petit')),
    h('main', { class: 'page ' + (page === 'mot' ? 'page-mot' : page) }, { jouer: pageJouer, duels: pageDuels, classement: pageClassement, amis: pageAmis, profil: pageProfil, mot: pageMot }[page]())];
}
// Le pseudo des joueurs sans compte est demandé au moment de jouer, pas avant.
function avecPseudo(suite, titre = 'Ton pseudo') {
  const n = (compte?.pseudo || local.get('pseudo') || '').trim(); if (n) return suite(n);
  const i = h('input', { type: 'text', id: 'n-pseudo', maxlength: 16, required: '', autocomplete: 'off' });
  const d = formulaire(titre, [h('label', { class: 'champ' }, 'Comment les autres te voient', i)], 'Continuer', async (f) => { const v = i.value.trim(); if (!v) throw new Error('Écris un pseudo.'); local.set('pseudo', v); draft.pseudo = v; f.close(); suite(v); }, h('button', { type: 'button', class: 'lien', onclick: () => { d.close(); fenetreCompte('connexion'); } }, "J'ai un compte"));
  i.focus();
}
function fermerFenetres() { for (const d of document.querySelectorAll('dialog[open]')) d.close(); }

/* ---------- Jouer ---------- */
const FICHES = {
  imposteur: ['3 à 10', '5 min', '影'], dessin: ['3 à 10', '5 min', '絵'], culture: ['2 à 10', '10 à 40 min', '学'], mots: ['4 à 10', '15 min', '言'], auteur: ['3 à 10', '10 min', '筆'], telephone: ['3 à 10', '10 min', '心'], traitre: ['4 à 10', '20 min', '刀'], soiree: ['3 à 10', '3 à 12 manches', '祭'],
};
function pageJouer() {
  const rejoindre = (e) => { e.preventDefault(); const c = (draft.code || '').trim().toUpperCase(); if (/^[A-Z]{5}$/.test(c)) return avecPseudo((n) => { duelCode = c; rejoindreDuel(n); }); if (!/^[A-Z]{4}$/.test(c)) return toast('Un code fait 4 lettres pour une salle, 5 pour un duel.'); avecPseudo((n) => { code = c; delete draft.code; send({ t: 'join', code: c, name: n }); }); };
  return [h('div', { class: 'titre-page' }, h('h1', null, 'On joue à quoi ?'), h('form', { class: 'capsule code-form', onsubmit: rejoindre }, field('code', { maxlength: 5, placeholder: 'Code reçu', 'aria-label': 'Code de la salle ou du duel' }), h('button', { class: 'btn' }, 'Rejoindre'))),
    h('div', { class: 'cartes' }, h('button', { type: 'button', class: 'carte-jeu soiree', 'data-fk': 'jsoiree', onclick: () => fenetreJeu('soiree') }, h('span', { class: 'embleme', 'aria-hidden': 'true' }, '祭'), h('span', null, h('b', null, 'Soirée endiablée'), h('span', null, 'Tous les jeux au hasard, un seul vainqueur.'))), carteMot(),
      Object.keys(FICHES).filter((k) => k !== 'soiree').map((k) => h('button', { type: 'button', class: 'carte-jeu j-' + k, 'data-fk': 'j' + k, onclick: () => fenetreJeu(k) }, h('span', { class: 'embleme', 'aria-hidden': 'true' }, FICHES[k][2]), h('span', null, h('b', null, JEUX[k].nom), h('span', null, FICHES[k][0] + ' joueurs')))),
      h('button', { type: 'button', class: 'bandeau', 'data-fk': 'versduels', onclick: () => allerPage('duels') }, h('img', { src: Pieces.uri('n', 'w'), alt: '' }), h('img', { src: Pieces.uri('n', 'b'), alt: '' }), h('span', null, h('b', null, 'Vous n\'êtes que deux ?'), h('span', null, 'Échecs, Puissance 4, dames et cinq autres duels.'))))];
}
function fenetreJeu(k) {
  const d = fenetre(JEUX[k].nom, h('div', { class: 'fiche-jeu' }, h('span', { class: 'embleme', 'aria-hidden': 'true' }, FICHES[k][2]), h('p', null, JEUX[k].court)), h('p', { class: 'note' }, `${FICHES[k][0]} joueurs, ${FICHES[k][1]}`),
    REGLES_GROUPE[k] && h('ol', { class: 'regles' }, REGLES_GROUPE[k].slice(0, 4).map((x) => h('li', null, x))), btn('Ouvrir une salle', () => { d.close(); avecPseudo((n) => send({ t: 'create', name: n, game: k })); }));
}

/* ---------- Duels ---------- */
const VIGNETTES = {
  echecs: () => h('div', { class: 'v-echecs' }, ['k', 'q', 'n', 'p'].flatMap((t, i) => ['w', 'b'].map((c, j) => h('i', { class: (i + j) % 2 ? 'sombre' : 'claire' }, h('img', { src: Pieces.uri(t, c, local.get('pieces') || 'persos'), alt: '' }))))),
  puissance4: () => h('div', { class: 'v-p4' }, [-1, -1, -1, 1, -1, -1, 1, 0, -1, 1, 0, 0, 1, 0, 0, 1].map((x) => h('i', { class: jeton(x) }))),
  morpion: () => h('div', { class: 'v-mg' }, [0, 1, -1, -1, 0, 1, 1, -1, 0].map((x) => h('i', { class: jeton(x) }, x === 0 ? '✕' : x === 1 ? '○' : ''))),
  bataille: () => h('div', { class: 'v-eau' }, Array.from({ length: 24 }, (_, i) => h('i', { class: [8, 9, 10].includes(i) ? 'nav' : [3, 17, 20].includes(i) ? 'rate' : i === 11 ? 'touche' : null }))),
  pfc: () => h('div', { class: 'v-pfc' }, [0, 1, 2].map(signePfc)),
  dames: () => h('div', { class: 'v-dames' }, Array.from({ length: 16 }, (_, i) => { const n = (Math.floor(i / 4) + i) % 2; return h('i', { class: n ? 'noire' : null }, n && i < 7 ? h('b', { class: 'd1' }) : n && i > 9 ? h('b', { class: 'd0' }) : null); })),
  memory: () => h('div', { class: 'v-mem' }, ['霧', '', '月', '', '炎', '', '', '炎'].map((x) => h('i', { class: x && x !== '月' ? 'vue' : null }, x === '月' ? '' : x))),
  reflexes: () => h('div', { class: 'v-ref' }, '速'),
};
const moiElo = (k) => compte?.elos?.[k];
function pageDuels() {
  return [h('div', { class: 'titre-page' }, h('h1', null, 'Duels'), h('p', null, social.total > 1 ? `${social.total} joueurs sur le site en ce moment.` : 'Cherche un adversaire, défie un ami ou entraîne-toi.')),
    h('div', { class: 'cartes duels' }, Object.entries(DUELS).map(([k, j]) => { const e = moiElo(k), a = social.attente?.filter((x) => x.jeu === k).length; return h('button', { type: 'button', class: 'carte-duel', 'data-fk': 'd' + k, onclick: () => fenetreDuel(k) }, h('span', { class: 'vignette', 'aria-hidden': 'true' }, VIGNETTES[k]()), h('span', null, h('b', null, j.nom), h('span', null, a ? 'Un joueur cherche un adversaire' : e ? `${e.r} Elo, ${tauxDe(e)} % de victoires` : j.court))); })),
    h('section', { id: 'zone-direct' }, zoneDirect())];
}
const tauxDe = (e) => (e.n ? Math.round((100 * (e.g + e.d / 2)) / e.n) : 0);
function zoneDirect() {
  const L = social.duels || []; return L.length > 0 && [h('h2', null, 'En direct'), h('div', { class: 'lignes' }, L.map((x) => h('div', { class: 'ligne' }, h('span', { class: 'qui-l' }, h('b', null, x.noms.join(' contre ')), h('span', { class: 'note' }, DUELS[x.jeu].nom + (x.cadence ? ', ' + cadenceNom(x.cadence) : '') + (x.spect ? `, ${x.spect} qui regarde${x.spect > 1 ? 'nt' : ''}` : ''))), btn('Regarder', () => { duelCode = x.code; send({ t: 'd.rejoindre', code: x.code, regarder: true }); }, 'calme petit'))))];
}
function rafraichirSocial() { // sans redessiner la page pendant une partie ou une saisie
  if (S || D || needName) return; if (page === 'duels' || page === 'amis' || page === 'jouer') render();
  const z = document.getElementById('defiables'); if (z) z.replaceWith(defiables(z.dataset.jeu));
}
function fenetreDuel(k) {
  const J = DUELS[k], e = moiElo(k); let cadence = local.get('cadence') || '10+0', niveau = +(local.get('niveau:' + k) || (k === 'echecs' ? 3 : 2)), cote = null;
  const seg = (opts, val, f) => { const s = h('div', { class: 'seg' }, opts.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String(v === val()), onclick: (ev) => { f(v); for (const b of s.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget)); } }, l))); return s; };
  const choix = h('div', { class: 'cadences', role: 'group', 'aria-label': 'Cadence' }, CADENCES.map(([v, l, t]) => h('button', { type: 'button', 'aria-pressed': String(v === cadence), onclick: (ev) => { cadence = v; local.set('cadence', v); for (const b of choix.children) b.setAttribute('aria-pressed', String(b === ev.currentTarget)); } }, h('b', null, l), h('span', null, t))));
  const C = () => (k === 'echecs' ? cadence : undefined), niv = k === 'echecs' ? Array.from({ length: 8 }, (_, i) => [i + 1, String(i + 1)]) : [[1, 'Facile'], [2, 'Moyen'], [3, 'Difficile']];
  const corps = h('div', { class: 'corps-duel' }), vues = {
    ligne: () => [k === 'echecs' && choix, btn('Chercher un adversaire', () => { d.close(); avecPseudo((n) => send({ t: 'd.chercher', jeu: k, cadence: C(), nom: n })); }), btn('Créer un lien à envoyer', () => { d.close(); avecPseudo((n) => send({ t: 'd.creer', jeu: k, cadence: C(), nom: n })); }, 'calme'), h('h3', null, 'Défier quelqu\'un'), defiables(k, C), h('p', { class: 'note' }, compte ? (e ? `Ton Elo : ${e.r}, record ${e.max}. ${e.g} victoires, ${e.p} défaites, ${e.d} nulles.` : 'Ta première partie classée te donnera un Elo. Tout le monde part de 1200.') : 'Connecte-toi pour que la partie compte au classement.')],
    robot: () => [h('label', { class: 'champ' }, 'Niveau'), seg(niv, () => niveau, (v) => { niveau = v; local.set('niveau:' + k, v); }), k === 'echecs' && h('p', { class: 'note' }, 'De 1, débutant, à 8, quasi imbattable.'), !['pfc', 'reflexes', 'bataille'].includes(k) && [h('label', { class: 'champ' }, k === 'echecs' ? 'Ton camp' : 'Qui commence'), seg(k === 'echecs' ? [[0, 'Quincy (blancs)'], [null, 'Au hasard'], [1, 'Shinigami (noirs)']] : [[0, 'Moi'], [null, 'Au hasard'], [1, 'L\'ordinateur']], () => cote, (v) => { cote = v; })], btn('Commencer l\'entraînement', () => { d.close(); entrainer(k, niveau, cote); }), h('p', { class: 'note' }, 'L\'entraînement ne compte pas au classement.')],
    regles: () => h('ol', { class: 'regles' }, J.regles.map((x) => h('li', null, x))),
  };
  const montrer = (v) => corps.replaceChildren(...[vues[v]()].flat(9).filter(Boolean)), d = fenetre(J.nom, h('p', { class: 'note' }, `${J.court} Environ ${J.duree}.`), (() => { let v = 'ligne'; return seg([['ligne', 'En ligne'], ['robot', 'Entraînement'], ['regles', 'Règles']], () => v, (x) => { v = x; montrer(x); }); })(), corps);
  montrer('ligne');
}
const ETATS = { libre: 'Disponible', salle: 'Dans une salle', duel: 'En duel', regarde: 'Regarde un duel' };
let cadDe = null;
function defiables(k, C) {
  if (C) cadDe = C; const amis = new Set((social.amis || []).map((a) => a.pseudo)), L = [...social.enLigne].sort((a, b) => amis.has(b.pseudo) - amis.has(a.pseudo));
  return h('div', { id: 'defiables', 'data-jeu': k, class: 'lignes' }, !compte ? h('p', { class: 'note' }, 'Il faut un compte pour défier quelqu\'un. Sinon, envoie un lien.') : !L.length ? h('p', { class: 'note' }, 'Personne d\'autre n\'est connecté à un compte pour le moment.') : L.map((a) => h('div', { class: 'ligne' }, portrait(a.avatar && '/photo/' + a.avatar, a.pseudo), h('span', { class: 'qui-l' }, h('b', null, a.pseudo), h('span', { class: 'note' }, ETATS[a.etat] + (amis.has(a.pseudo) ? ', ami' : ''))), btn('Défier', () => { fermerFenetres(); send({ t: 'd.defier', pseudo: a.pseudo, jeu: k, cadence: k === 'echecs' ? cadDe?.() : undefined }); }, 'petit', { disabled: a.etat !== 'libre', 'aria-label': 'Défier ' + a.pseudo }))));
}

/* ---------- Classement ---------- */
async function chargerRang() {
  const { mode, jeu } = rang_; let L; try { L = (await api('classement?' + (mode === 'duel' ? 'duel=' : 'jeu=') + jeu)).liste; } catch (x) { L = x.message; }
  if (rang_.mode === mode && rang_.jeu === jeu) { rang_.liste = L; if (page === 'classement' && !S && !D) render(); }
}
function pageClassement() {
  const { mode, jeu, liste: L } = rang_, duel = mode === 'duel', aller = (m, j) => { rang_ = { mode: m, jeu: j, liste: null }; chargerRang(); render(); }, N = duel ? Object.entries(DUELS).map(([k, j]) => [k, j.nom]) : [['', 'Général'], ...Object.entries(JEUX).map(([k, j]) => [k, j.nom])];
  return [h('div', { class: 'titre-page' }, h('h1', null, 'Classement'), h('div', { class: 'seg large-seg' }, [['duel', 'Duels'], ['groupe', 'Jeux de groupe']].map(([m, n]) => h('button', { type: 'button', 'data-fk': 'mode' + m, 'aria-pressed': String(mode === m), onclick: () => aller(m, m === 'duel' ? 'echecs' : '') }, n)))),
    h('div', { class: 'onglets', role: 'group', 'aria-label': 'Jeu' }, N.map(([k, n]) => h('button', { type: 'button', 'data-fk': 'rg' + k, 'aria-pressed': String(jeu === k), onclick: () => aller(mode, k) }, n))),
    typeof L === 'string' ? h('p', { class: 'erreur' }, L) : !L ? h('p', { class: 'note' }, 'Chargement…') : !L.length ? h('div', { class: 'vide' }, h('p', null, duel ? `Personne n'a encore joué de partie classée : ${DUELS[jeu].nom}.` : 'Personne encore. La première victoire avec un compte ouvre le classement.'), duel && btn('Être le premier', () => fenetreDuel(jeu)))
      : h('div', { class: 'tableau-rang' }, h('table', null, h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Rang'), h('th', { scope: 'col' }, 'Joueur'), duel ? [h('th', { scope: 'col' }, 'Elo'), h('th', { scope: 'col' }, 'Win rate'), h('th', { scope: 'col', class: 'large' }, 'Parties')] : [h('th', { scope: 'col' }, 'Victoires'), h('th', { scope: 'col' }, 'Win rate'), h('th', { scope: 'col', class: 'large' }, 'Manches')])),
        h('tbody', null, L.map((p) => h('tr', { class: p.pseudo === compte?.pseudo ? 'moi' : null }, h('td', null, p.place), h('td', null, h('button', { type: 'button', class: 'joueur-l', onclick: () => voirJoueur(p.pseudo) }, portrait(p.avatar && '/photo/' + p.avatar, p.pseudo), h('span', null, h('b', null, p.pseudo), h('span', { class: 'note' }, p.rang.nom)))), h('td', null, h('b', null, duel ? p.elo : p.won)), h('td', null, (duel ? p.taux : Math.round((100 * p.won) / p.played)) + ' %'), h('td', { class: 'large' }, duel ? p.n : p.played))))))];
}

/* ---------- Amis ---------- */
function pageAmis() {
  if (!compte) return [h('div', { class: 'titre-page' }, h('h1', null, 'Amis')), sansCompte('Avec un compte, tu retrouves tes amis, tu vois qui est connecté et tu les défies en un clic.')];
  const A = social.amis || [], amis = new Set(A.map((a) => a.pseudo)), demandes = new Set([...(social.envoyees || []), ...(social.recues || [])].map((a) => a.pseudo)), autres = social.enLigne.filter((a) => !amis.has(a.pseudo) && !demandes.has(a.pseudo));
  const ligne = (a, ...actions) => h('div', { class: 'ligne' }, h('button', { type: 'button', class: 'joueur-l', onclick: () => voirJoueur(a.pseudo) }, h('span', { class: 'avec-point' + (a.etat ? ' co' : '') }, portrait(a.avatar && '/photo/' + a.avatar, a.pseudo)), h('span', null, h('b', null, a.pseudo), h('span', { class: 'note' }, a.etat ? ETATS[a.etat] : 'Hors ligne'))), h('span', { class: 'rang' }, actions));
  const ami = (a, pseudo) => send({ t: 'ami', a, pseudo });
  return [h('div', { class: 'titre-page' }, h('h1', null, 'Amis'), h('form', { class: 'capsule code-form', onsubmit: (e) => { e.preventDefault(); const p = (draft.ami || '').trim(); if (p) { ami('ajouter', p); delete draft.ami; render(); } } }, field('ami', { maxlength: 16, placeholder: 'Pseudo d\'un ami', 'aria-label': 'Pseudo à ajouter' }), h('button', { class: 'btn' }, 'Ajouter'))),
    social.recues?.length > 0 && h('section', null, h('h2', null, 'Demandes reçues'), h('div', { class: 'lignes' }, social.recues.map((a) => ligne(a, btn('Accepter', () => ami('ajouter', a.pseudo), 'petit', { 'data-fk': 'acc' + a.pseudo }), btn('Refuser', () => ami('retirer', a.pseudo), 'calme petit', { 'data-fk': 'ref' + a.pseudo }))))),
    h('section', null, h('h2', null, A.length ? `Tes amis (${A.length})` : 'Tes amis'), A.length ? h('div', { class: 'lignes' }, A.map((a) => ligne(a, a.etat === 'libre' && btn('Défier', () => choisirDefi(a.pseudo), 'petit', { 'data-fk': 'def' + a.pseudo }), h('button', { type: 'button', class: 'lien', 'aria-label': `Retirer ${a.pseudo} de tes amis`, onclick: () => { if (confirm(`Retirer ${a.pseudo} de tes amis ?`)) ami('retirer', a.pseudo); } }, 'Retirer')))) : h('p', { class: 'note' }, 'Ajoute quelqu\'un avec son pseudo. Il recevra ta demande.')),
    social.envoyees?.length > 0 && h('section', null, h('h2', null, 'Demandes envoyées'), h('div', { class: 'lignes' }, social.envoyees.map((a) => ligne(a, btn('Annuler', () => ami('retirer', a.pseudo), 'calme petit', { 'data-fk': 'ann' + a.pseudo }))))),
    autres.length > 0 && h('section', null, h('h2', null, 'Aussi connectés'), h('div', { class: 'lignes' }, autres.map((a) => ligne(a, btn('Ajouter', () => ami('ajouter', a.pseudo), 'calme petit', { 'data-fk': 'aj' + a.pseudo })))))];
}
function choisirDefi(pseudo) { const d = fenetre(`Défier ${pseudo}`, h('div', { class: 'choix-defi' }, Object.entries(DUELS).map(([k, j]) => h('button', { type: 'button', onclick: () => { d.close(); send({ t: 'd.defier', pseudo, jeu: k, cadence: k === 'echecs' ? local.get('cadence') || '10+0' : undefined }); } }, h('span', { class: 'vignette', 'aria-hidden': 'true' }, VIGNETTES[k]()), h('b', null, j.nom), k === 'echecs' && h('span', { class: 'note' }, cadenceNom(local.get('cadence') || '10+0')))))); }
const sansCompte = (texte) => h('div', { class: 'vide' }, h('p', null, texte), h('div', { class: 'rang' }, btn('Créer un compte', () => fenetreCompte('inscription')), btn('Se connecter', () => fenetreCompte('connexion'), 'calme')));

/* ---------- Profil ---------- */
const TEINTES = [['#4f5de4', '#262c78'], ['#bf2c4b', '#4c1526'], ['#0f7d76', '#0b3540'], ['#b4600f', '#47240f'], ['#7a3fc4', '#2c1a55'], ['#3c4457', '#171a24'], ['#2f7d3a', '#122f20'], ['#b03a86', '#431a3d']];
const SOUS = [['apercu', 'Profil'], ['stats', 'Statistiques'], ['badges', 'Badges et rang'], ['parties', 'Historique'], ['compte', 'Compte']];
async function chargerHisto() { if (!compte) return; try { const j = (await api('joueur?pseudo=' + encodeURIComponent(compte.pseudo))).joueur; histo = j.histo; Object.assign(compte, j); } catch { histo = []; } if (page === 'profil' && !S && !D) render(); }
const banniere = (p) => h('div', { class: 'banniere', style: p.banniere ? `background-image:url(${p.banniere.startsWith('data:') ? p.banniere : '/photo/' + p.banniere})` : `background:linear-gradient(120deg,${TEINTES[p.teinte || 0].join(',')})` });
const enTete = (p, ...kids) => h('div', { class: 'carte-profil' }, banniere(p), h('div', { class: 'id-profil' }, portrait(p.avatar && (p.avatar.startsWith('data:') ? p.avatar : '/photo/' + p.avatar), p.pseudo, 'geante'), h('div', null, h('h1', null, p.pseudo), p.rang && h('p', { class: 'note' }, p.rang.nom)), kids));
function pageProfil() {
  if (!compte) { const g = profil(); return [enTete({ pseudo: local.get('pseudo') || 'Invité', avatar: g.avatar }), sansCompte('Crée un compte pour garder ton profil, ta bannière, tes statistiques, ton Elo et tes badges sur tous tes appareils.'), h('section', null, h('h2', null, 'En attendant'), h('p', { class: 'note' }, 'Ton pseudo, ta photo et ta bio restent dans ce navigateur.'), btn('Modifier mon profil', () => editerProfil(), 'calme'))]; }
  return [enTete(compte, btn('Modifier', () => editerProfil(), 'calme petit')), h('div', { class: 'onglets sections', role: 'group', 'aria-label': 'Sections du profil' }, SOUS.map(([k, n]) => h('button', { type: 'button', 'data-fk': 'sp' + k, 'aria-pressed': String(sousProfil === k), onclick: () => { sousProfil = k; render(); } }, n))), sectionProfil(sousProfil, compte, histo, true)];
}
function sectionProfil(k, p, H, moi) {
  const s = p.stats, d = s.duels || { played: 0, won: 0, nuls: 0 }, bloc = (n, t) => h('div', { class: 'chiffre' }, h('b', null, n), h('span', null, t)), taux = (w, n) => (n ? Math.round((100 * w) / n) + ' %' : '–');
  if (k === 'apercu') { const best = Object.entries(p.elos || {}).sort((a, b) => b[1].r - a[1].r)[0]; return h('div', { class: 'pile' }, h('p', { class: 'bio' }, p.bio || (moi ? 'Pas encore de bio. Clique sur Modifier pour te présenter.' : 'Pas encore de bio.')), h('div', { class: 'chiffres-g' }, bloc(s.won + d.won, s.won + d.won > 1 ? 'victoires' : 'victoire'), bloc(taux(s.won + d.won + d.nuls / 2, s.played + d.played), 'win rate'), bloc(best ? best[1].r : '–', best ? `Elo, ${DUELS[best[0]]?.nom}` : 'pas encore d\'Elo')), grade(p.rang), p.badges.length > 0 && h('div', { class: 'sceaux' }, p.badges.slice(-8).reverse().map((id) => { const b = CATALOGUE.badges.find((x) => x.id === id); return b && h('span', { class: 'sceau', title: `${b.nom} : ${b.desc}`, role: 'img', 'aria-label': b.nom }, b.kanji); }))); }
  if (k === 'stats') return h('div', { class: 'pile' }, p.mot?.joue > 0 && [h('h2', null, 'Mot du jour'), statsMot(p.mot)], h('h2', null, 'Duels'), Object.keys(p.elos || {}).length ? h('div', { class: 'tableau-rang' }, h('table', null, h('thead', null, h('tr', null, ['Jeu', 'Elo', 'Win rate', 'V / N / D'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', null, Object.entries(p.elos).filter(([j]) => DUELS[j]).map(([j, e]) => h('tr', null, h('td', null, h('b', null, DUELS[j].nom)), h('td', null, e.r, h('span', { class: 'note' }, ` max ${e.max}`)), h('td', null, tauxDe(e) + ' %'), h('td', null, `${e.g} / ${e.d} / ${e.p}`)))))) : h('p', { class: 'note' }, 'Aucun duel classé pour le moment.'),
    h('h2', null, 'Jeux de groupe'), h('div', { class: 'chiffres-g' }, bloc(s.won, 'victoires'), bloc(taux(s.won, s.played), 'win rate'), bloc(s.record ?? 0, 'meilleure série'), bloc(`${s.impWon} / ${s.imp}`, 'gagnées en imposteur ou traître')), h('div', { class: 'tableau-rang' }, h('table', null, h('thead', null, h('tr', null, ['Jeu', 'Victoires', 'Win rate', 'Manches'].map((x) => h('th', { scope: 'col' }, x)))), h('tbody', null, Object.entries(JEUX).filter(([j]) => s.jeux?.[j]).map(([j, o]) => h('tr', null, h('td', null, h('b', null, o.nom)), h('td', null, s.jeux[j].won), h('td', null, taux(s.jeux[j].won, s.jeux[j].played)), h('td', null, s.jeux[j].played)))))));
  if (k === 'badges') return h('div', { class: 'pile' }, grade(p.rang), badges(p.badges));
  if (k === 'parties') return h('div', { class: 'pile' }, !H ? h('p', { class: 'note' }, 'Chargement…') : !H.length ? h('p', { class: 'note' }, 'Aucune partie pour le moment. Les 20 dernières apparaîtront ici.') : h('div', { class: 'lignes' }, H.map((x) => h('div', { class: 'ligne' }, h('span', { class: 'issue ' + (x.r === 1 ? 'v' : x.r === 0 ? 'd' : 'n') }, x.r === 1 ? 'Victoire' : x.r === 0 ? 'Défaite' : 'Nulle'), h('span', { class: 'qui-l' }, h('b', null, DUELS[x.jeu]?.nom || JEUX[x.jeu]?.nom || (x.jeu === 'eclair' ? 'Duel éclair' : x.jeu)), h('span', { class: 'note' }, [x.contre?.length && (DUELS[x.jeu] ? 'contre ' : 'avec ') + x.contre.join(', '), x.cadence && cadenceNom(x.cadence), ilYA(x.quand)].filter(Boolean).join(', '))), x.elo !== undefined && h('b', { class: 'delta' }, (x.elo >= 0 ? '+' : '−') + Math.abs(x.elo)), x.coups && btn('Analyser', () => ouvrirRevue(x.coups, !x.blanc), 'calme petit')))));
  return h('div', { class: 'pile' }, h('p', null, 'Ton compte garde ton profil, tes amis et tes résultats sur le site.'), h('div', { class: 'rang' }, btn('Se déconnecter', async () => { try { await api('deconnexion', {}); quitterCompte(); } catch (x) { toast(x.message); } }, 'calme'), h('button', { type: 'button', class: 'lien', onclick: supprimerCompte }, 'Supprimer mon compte')));
}
function ilYA(t) { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? 'à l\'instant' : m < 60 ? `il y a ${m} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }); }
// Le profil de quelqu'un d'autre, dans une fenêtre, avec les mêmes sections.
async function voirJoueur(pseudo) {
  if (pseudo === compte?.pseudo && !S && !D) return allerPage('profil');
  let j; try { j = (await api('joueur?pseudo=' + encodeURIComponent(pseudo))).joueur; } catch (x) { return toast(x.message); }
  const corps = h('div'), on = h('div', { class: 'onglets sections' }, SOUS.slice(0, 4).map(([k, n], i) => h('button', { type: 'button', 'aria-pressed': String(!i), onclick: (e) => { for (const b of on.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); corps.replaceChildren(sectionProfil(k, j, j.histo, false)); } }, n)));
  corps.append(sectionProfil('apercu', j, j.histo, false)); const ami = compte && pseudo !== compte.pseudo && !(social.amis || []).some((a) => a.pseudo === pseudo) && !(social.envoyees || []).some((a) => a.pseudo === pseudo);
  fenetre('Profil', enTete(j, ami && btn('Ajouter en ami', (e) => { send({ t: 'ami', a: 'ajouter', pseudo }); e.currentTarget.remove(); toast('Demande envoyée.'); }, 'petit')), on, corps).classList.add('large');
}
function editerProfil() {
  const p = compte || { ...profil(), pseudo: local.get('pseudo') || '' }; let avatar = p.avatar, ban = p.banniere, teinte = p.teinte || 0;
  const nom = h('input', { type: 'text', id: 'p-nom', maxlength: 16, value: p.pseudo, autocomplete: 'off', oninput: () => voir() }), bio = h('textarea', { id: 'p-bio', maxlength: 140, value: p.bio || '', placeholder: 'Deux mots sur toi' }), vue = h('div'), info = h('p', { class: 'erreur', role: 'alert' });
  const voir = () => vue.replaceChildren(enTete({ pseudo: nom.value || '…', avatar, banniere: ban, teinte }));
  const fichier = (id, f) => { const i = h('input', { type: 'file', accept: 'image/*', hidden: '', id }); i.addEventListener('change', async () => { if (!i.files[0]) return; try { await f(i.files[0]); info.textContent = ''; voir(); } catch { info.textContent = "Cette image ne s'ouvre pas. Essaie un JPG ou un PNG."; } i.value = ''; }); return i; };
  const fp = fichier('photo', async (f) => { avatar = await reduire(f); }), fb = fichier('f-ban', async (f) => { ban = await reduire(f, 1200, 340, 215000); });
  const couleurs = h('div', { class: 'teintes', role: 'group', 'aria-label': 'Couleur de la bannière' }, TEINTES.map((t, i) => h('button', { type: 'button', style: `background:linear-gradient(120deg,${t.join(',')})`, 'aria-label': `Couleur ${i + 1}`, 'aria-pressed': String(teinte === i && !ban), onclick: (e) => { teinte = i; ban = null; for (const b of couleurs.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); voir(); } })));
  voir();
  const d = fenetre('Modifier mon profil', vue, h('form', { class: 'profil', onsubmit: async (e) => {
    e.preventDefault(); const n = nom.value.trim(); if (!n) { info.textContent = 'Écris un pseudo.'; return; }
    if (compte) { try { const o = await api('profil', { pseudo: n, bio: bio.value, teinte, ...(avatar !== p.avatar && { photo: avatar }), ...(ban !== p.banniere && { banniere: ban }) }); entrer(o.compte); d.close(); render(); toast(o.note || 'Profil enregistré.'); } catch (x) { info.textContent = x.message; } return; }
    local.set('pseudo', n); draft.pseudo = n; saveProfil({ bio: bio.value.trim(), avatar }); if (S) send({ t: 'profile', name: n, bio: bio.value, avatar }); d.close(); render(); toast('Profil enregistré dans ce navigateur.');
  } }, h('div', { class: 'rang' }, fp, btn('Changer la photo', () => fp.click(), 'calme petit'), h('button', { type: 'button', class: 'lien', onclick: () => { avatar = null; voir(); } }, 'Retirer la photo')),
    compte && [h('div', { class: 'rang' }, fb, btn('Photo de bannière', () => fb.click(), 'calme petit'), h('span', { class: 'note' }, 'ou une couleur :')), couleurs], h('label', { class: 'champ' }, 'Pseudo', nom), h('label', { class: 'champ' }, 'Bio', bio), info, h('button', { class: 'btn' }, 'Enregistrer le profil')));
  d.classList.add('large');
}

/* ---------- Paramètres : l'apparence et le son, rien d'autre ---------- */
function parametres() {
  const seg = (cle, defaut, opts, f) => { const s = h('div', { class: 'seg' }, opts.map(([v, l]) => h('button', { type: 'button', 'aria-pressed': String((local.get(cle) || defaut) === v), onclick: (e) => { local.set(cle, v); f?.(v); for (const b of s.children) b.setAttribute('aria-pressed', String(b === e.currentTarget)); render(); } }, l))); return s; };
  const niveau = h('output', { for: 'p-volume' }), dire = () => { niveau.textContent = Sons.volume ? Sons.volume + ' %' : 'Coupé'; }; dire();
  const groupe = (t, ...k) => h('fieldset', { class: 'choix' }, h('legend', null, t), k), apercu = (j) => h('span', { class: 'apercu-pieces' }, ['w', 'b'].map((c) => h('img', { src: Pieces.uri('k', c, j), alt: '' })));
  fenetre('Paramètres', groupe('Apparence', seg('theme', 'sombre', [['sombre', 'Sombre'], ['clair', 'Clair']], (v) => { document.documentElement.dataset.theme = v; })),
    h('label', { class: 'champ son' }, h('span', null, 'Volume des sons'), niveau, h('input', { type: 'range', id: 'p-volume', min: 0, max: 100, step: 5, value: Sons.volume, oninput: (e) => { Sons.regler(+e.target.value); local.set('volume', e.target.value); dire(); }, onchange: () => Sons.jouer('monTour') })),
    groupe('Pièces d\'échecs', seg('pieces', 'persos', [['persos', h('span', { class: 'choix-pieces' }, apercu('persos'), h('span', null, 'Shinigami et Quincy'))], ['classique', h('span', { class: 'choix-pieces' }, apercu('classique'), h('span', null, 'Classiques'))]])),
    h('details', null, h('summary', { style: 'font-weight:700;cursor:pointer' }, 'Nouveautés'), h('ul', { class: 'regles', style: 'margin-top:9px' }, ['Culture G, un quiz à corriger ensemble, avec plus de 450 questions.', 'Au Faux Dessinateur, l\'imposteur peut voler la manche en trouvant le mot.', 'Le mot du jour, à trouver en solo, avec ta série de jours.', 'Le chat est en bas à droite, et il se réduit.', 'L\'Imposteur : plus de 480 paires de mots et des parties de 5, 10 ou 15 manches.', 'Huit duels à deux, avec recherche d\'adversaire, Elo et entraînement.', 'Des échecs complets : pendule, pièces Shinigami et Quincy, analyse après la partie.', 'Une page Amis, une page Profil avec bannière et historique.', 'Des duels éclair dans la Soirée endiablée.'].map((x) => h('li', null, x)))),
    h('p', { class: 'note' }, 'Le moteur d\'analyse est ', h('a', { href: 'https://github.com/nmrugg/stockfish.js', target: '_blank', rel: 'noopener' }, 'Stockfish'), ', un logiciel libre sous licence GPL 3.'));
}

/* ---------- Petites annonces : défis et invitations ---------- */
const popups = new Map();
function popup(id, avatar, titre, texte, oui, non, duree = 60000) {
  fermerPopup(id); const b = h('div', { class: 'annonce-gain defi', role: 'alertdialog', 'aria-label': titre }, portrait(avatar && '/photo/' + avatar, titre), h('div', null, h('b', null, titre), h('span', { class: 'note' }, texte), h('div', { class: 'rang' }, oui && btn(oui[0], () => { fermerPopup(id); oui[1](); }, 'petit'), non && btn(non[0], () => { fermerPopup(id); non[1](); }, 'calme petit'))));
  document.getElementById('defis').append(b); popups.set(id, [b, setTimeout(() => fermerPopup(id), duree)]);
}
function fermerPopup(id) { const p = popups.get(id); if (p) { p[0].remove(); clearTimeout(p[1]); popups.delete(id); } }
