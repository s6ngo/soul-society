'use strict';
const KANJI = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const $app = document.getElementById('app'), $toast = document.getElementById('toast');

/* Petit utilitaire de rendu. Les textes des joueurs passent toujours par des nœuds texte, jamais par du HTML. */
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'class') el.className = v;
    else if (k === 'value' || k === 'checked' || k === 'disabled') el[k] = v;
    else if (k === 'style') el.style.cssText = v;
    else el.setAttribute(k, v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false) el.append(c.nodeType ? c : String(c).replace(/(\p{L})'(?=\p{L})/gu, '$1’')); // apostrophes typographiques
  return el;
}
// Le stockage peut être bloqué par le navigateur : le site marche quand même, sans mémoire.
const store = (area) => ({
  get(k) { try { return window[area].getItem(k); } catch { return null; } },
  set(k, v) { try { window[area].setItem(k, v); } catch {} },
  del(k) { try { window[area].removeItem(k); } catch {} },
});
const local = store('localStorage'), tab = store('sessionStorage');

const JEUX = {
  imposteur: { nom: "L'Imposteur", court: 'Un indice écrit chacun, un intrus à démasquer.' },
  dessin: { nom: 'Le Faux Dessinateur', court: 'Un trait chacun, un saboteur dans le dessin.' },
  culture: { nom: 'Culture G', court: 'Un quiz, des réponses libres, on corrige ensemble.' },
  mots: { nom: 'Mots secrets', court: 'Deux équipes, deux guides, 25 mots.' },
  auteur: { nom: 'Qui a écrit ça ?', court: 'Des réponses anonymes, des auteurs à retrouver.' },
  telephone: { nom: 'Le Téléphone Dessiné', court: 'Phrase, dessin, phrase… et tout dérape.' },
  traitre: { nom: 'Le Traître', court: 'Cinq missions, des infiltrés. Dès 4 joueurs.' },
  soiree: { nom: 'Soirée endiablée', court: "Les jeux s'enchaînent au hasard. Un seul vainqueur à la fin." },
};
// Les jeux proposés seulement dans une Soirée endiablée.
const JEUX_TOUS = { ...JEUX, eclair: { nom: 'Duel éclair', court: 'Deux joueurs tirés au sort s\'affrontent, les autres parient.' } };
// Une couleur de trait par joueur, lisible sur la feuille blanche.
const TRAITS = ['#d9342b', '#2563d9', '#16874a', '#dd7300', '#7c3aed', '#c2258f', '#0b8a9c', '#8a5a2b', '#4b5563', '#748600'];
const CAMPS = ['Shinigami', 'Quincy'], MARQUES = ['●', '◆', '', '✕'];

let ws, S = null, skew = 0, offline = false, retry = 0, leaving = false, toastTimer;
let code = (location.pathname.match(/^\/s\/([A-Za-z]{4})$/)?.[1] || '').toUpperCase();
let needName = false, opened = false, justOpened = false, phaseKey = '', wordsSent = false, rulesOpen = false, justRevealed = false, sentLate = '', pageNeuve = false, muet = false, dernierTic = '', chats = [], editQuestions = false;
const draft = {}; // texte en cours de saisie, conservé entre deux rafraîchissements

/* ---------- Compte : gardé sur le serveur. Sans compte, le profil reste dans ce navigateur. ---------- */
let compte = null;
async function api(nom, data) {
  let r, o;
  try { r = await fetch('/api/' + nom, data ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {}); o = await r.json(); }
  catch { throw new Error('Le site ne répond pas. Réessaie dans un instant.'); }
  if (!r.ok) throw new Error(o.erreur || 'Ça n\'a pas marché. Réessaie.');
  return o;
}
let CATALOGUE = { badges: [], rangs: [] }; // badges et rangs, reçus du serveur
function entrer(c) { compte = c; if (c) { draft.pseudo = c.pseudo; local.set('pseudo', c.pseudo); } }
// Le serveur reconnaît le compte à l'ouverture de la connexion : on la rouvre, et tu reprends ta place.
let voulu = false;
const reconnecter = () => { retry = 0; voulu = true; ws?.close(); };

const NOSTATS = { played: 0, won: 0, imp: 0, impWon: 0, points: 0 };
function profil() {
  if (compte) return { rang: compte.rang, badges: compte.badges, bio: compte.bio, avatar: compte.avatar && '/photo/' + compte.avatar, stats: compte.stats };
  let p; try { p = JSON.parse(local.get('profil')); } catch {}
  return { bio: '', avatar: null, last: null, ...p, stats: { ...NOSTATS, ...p?.stats } };
}
const saveProfil = (o) => local.set('profil', JSON.stringify({ ...profil(), ...o }));
function countRound(r) {
  if (compte) { const me = S.players.find((p) => p.id === S.me); if (me?.compte && me.stats) Object.assign(compte, { stats: me.stats, rang: me.rang, badges: me.badges }); return; } // compté par le serveur
  if (!r?.over || !r.inRound || r.won == null) return;
  const p = profil(), s = p.stats, imp = !!r.impostors?.includes(S.me);
  if (p.last === r.id) return; // déjà comptée (page rechargée)
  s.played++; if (r.won) s.won++; if (imp) { s.imp++; if (r.won) s.impWon++; }
  s.points += r.gain[S.me] || 0;
  saveProfil({ stats: s, last: r.id });
  send({ t: 'profile', stats: s });
}

const send = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); else toast('Connexion perdue, on réessaie…'); };
function toast(msg) { $toast.textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $toast.textContent = ''; }, 5000); }

function joinSaved() {
  const mine = tab.get('place:' + code), other = local.get('place:' + code);
  send({ t: 'join', code, token: mine || other, soft: !mine });
}
function connect() {
  ws = new WebSocket((location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws');
  ws.onopen = () => { offline = false; retry = 0; if (code && !needName) joinSaved(); else if (duelCode && !nomDuel && !local_) rejoindreDuel(compte?.pseudo || local.get('pseudo')); else render(); };
  ws.onclose = () => {
    if (leaving) return;
    muet = true; // pas de rafale de sons au retour
    if (voulu) { voulu = false; return connect(); }
    offline = true; render();
    setTimeout(connect, Math.min(8000, 500 * 2 ** retry++));
  };
  ws.onmessage = (e) => receive(JSON.parse(e.data));
}
function receive(m) {
  if (recevoirDuel(m)) return;
  if (m.t === 'joined') {
    code = m.code; needName = false; wordsSent = false; arreterLocal(); D = null; duelCode = ''; recherche = null; fermerFenetres();
    tab.set('place:' + code, m.token); local.set('place:' + code, m.token);
    if (!compte) { const { bio, avatar, stats } = profil(); send({ t: 'profile', bio, avatar, stats }); }
    if (location.pathname !== '/s/' + code) history.pushState(null, '', '/s/' + code);
  } else if (m.t === 'state') {
    if (S && S.soiree?.phase !== m.soiree?.phase) window.scrollTo(0, 0);
    if (compte) { const me = m.players.find((p) => p.id === m.me); if (me?.compte) Object.assign(compte, { stats: me.stats, rang: me.rang, badges: me.badges }); }
    const key = m.round ? m.round.phase + m.round.order.join() : 'lobby';
    const newRound = m.round && (!S?.round || (S.round.over && !m.round.over));
    if (newRound) { opened = false; delete draft.rep; toile.traits = []; delete draft.clue; delete draft.guess; effacer(); }
    if (!S || !!S.round !== !!m.round || newRound) window.scrollTo(0, 0); // nouvel écran : on repart du haut
    pageNeuve = m.round?.phase === 'revele' && m.game === 'telephone' && (S?.round?.livre !== m.round.livre || S.round.page !== m.round.page);
    if (key !== phaseKey) { justRevealed = !!m.round?.over && !!S?.round && !S.round.over; phaseKey = key; }
    if (m.round?.turn !== S?.round?.turn) { delete draft.clue; delete draft.n; delete draft.rep; effacer(); toile.traits = []; }
    Sons.suivre(muet ? null : S, m); muet = false;
    S = m; skew = m.now - Date.now();
    countRound(m.round);
    if (!wordsSent && !m.round) { // renvoie tes questions enregistrées sur ce PC
      wordsSent = true;
      const me = m.players.find((p) => p.id === m.me), q = local.get('questions'); if (q && me && !me.questions) send({ t: 'questions', text: q });
    }
    render();
    if (pageNeuve) { // tout le monde suit la page qui vient d'apparaître
      pageNeuve = false;
      const fin = m.round.page ? document.querySelector('.carnet')?.nextElementSibling : null;
      if (fin) fin.scrollIntoView({ block: 'end', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); else window.scrollTo(0, 0);
    }
  } else if (m.t === 'live') {
    if (S?.round && m.turn === S.round.turn) { vif = m.pts; peindre(); }
  } else if (m.t === 'chats') {
    chats = m.liste; nonLus = 0;
  } else if (m.t === 'chat') {
    chats.push(m.msg); if (chats.length > 60) chats.shift(); if (!chatOuvert && m.msg.id !== S?.me) nonLus++;
    if (S) { render(); }
  } else if (m.t === 'gain') {
    feter(m);
  } else if (m.t === 'err') {
    if (m.kind === 'needname') { needName = true; S = null; }
    if (m.kind === 'noroom') { goHome(); }
    if (m.kind === 'nomduel') nomDuel = true;
    if (m.kind === 'noduel') { D = null; duelCode = ''; nomDuel = false; allerPage('duels', true); }
    if (m.msg) { toast(m.msg); Sons.jouer('erreur'); }
    render();
  } else if (m.t === 'bye') {
    if (m.why === 'other') { leaving = true; S = null; $app.replaceChildren(h('main', { class: 'salon' }, h('div', { class: 'panneau', style: 'max-width:520px;margin:12vh auto;padding:30px' }, h('h2', null, 'Ta place est ouverte dans un autre onglet'), h('button', { class: 'btn', onclick: () => location.reload() }, 'Reprendre ma place ici')))); return; }
    tab.del('place:' + code); local.del('place:' + code); goHome(); render();
    if (m.why === 'kick') toast("L'hôte t'a retiré de la salle.");
  }
}
Sons.regler(Number(local.get('volume') ?? 60));
function goHome() { S = null; code = ''; needName = false; page = 'jouer'; history.replaceState(null, '', '/'); }
window.addEventListener('popstate', () => { if (S || D || needName || /^\/[sd]\//.test(location.pathname)) location.reload(); else allerPage(pageDe(), true); });

/* ---------- Rendu : on garde le champ actif et le curseur ---------- */
function render() {
  const a = document.activeElement, id = a?.id, pos = a && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null;
  const fk = a?.dataset?.fk;
  $app.replaceChildren(...[offline && h('div', { class: 'coupure', role: 'status' }, 'Connexion perdue. On te remet à ta place dès que possible.'), S ? salon() : D ? ecranDuel() : needName || nomDuel ? invitation() : coquille()].flat().filter(Boolean));
  const el = id ? document.getElementById(id) : fk ? [...$app.querySelectorAll('[data-fk]')].find((x) => x.dataset.fk === fk) : null;
  if (el) { el.focus({ preventScroll: true }); if (pos && el.setSelectionRange) try { el.setSelectionRange(...pos); } catch {} }
  justOpened = justRevealed = false;
  const fil = document.querySelector('.fil'); if (fil) fil.scrollTop = fil.scrollHeight;
  for (const c of document.querySelectorAll('.coups .ici')) montrerCoup(c);
  tick();
}
const field = (id, props) => h('input', { type: 'text', id, value: draft[id] ?? '', autocomplete: 'off', oninput: (e) => { draft[id] = e.target.value; }, ...props });
const btn = (label, onclick, cls = '', more) => h('button', { type: 'button', class: 'btn ' + cls, onclick, 'data-fk': label, ...more }, label);

/* ---------- Invitation : on arrive par un lien, il manque juste un pseudo ---------- */
function invitation() {
  draft.pseudo ??= compte?.pseudo || local.get('pseudo') || '';
  const go = (e) => { e.preventDefault(); const n = (draft.pseudo || '').trim(); if (!n) return toast("Écris d'abord ton pseudo."); local.set('pseudo', n); if (nomDuel) { nomDuel = false; rejoindreDuel(n); } else send({ t: 'join', code, name: n }); };
  return [h('header', { class: 'nav' }, h('span', { class: 'nom' }, 'Soul Society'), boutonParam()), h('main', { class: 'page invitation' }, h('h1', null, "On t'attend."), h('p', null, nomDuel ? 'Choisis un pseudo pour jouer ce duel.' : `Choisis un pseudo pour rejoindre la salle ${code}.`),
    h('form', { class: 'capsule', onsubmit: go }, field('pseudo', { maxlength: 16, placeholder: 'Ton pseudo', 'aria-label': 'Ton pseudo' }), h('button', { class: 'btn' }, 'Entrer')), !compte && h('button', { type: 'button', class: 'lien', onclick: () => fenetreCompte('connexion') }, "J'ai déjà un compte"))];
}

/* ---------- Salon ---------- */
const who = (id) => S.players.find((p) => p.id === id);
const nm = (id) => (id === S.me ? 'toi' : who(id)?.name ?? 'quelqu\'un');
const isHost = () => S.hostId === S.me;

function salon() {
  return [h('header', { class: 'nav' }, h('span', { class: 'nom' }, 'Soul Society'),
    h('button', { class: 'lien', onclick: () => { if (!S.round || S.round.over || confirm('Quitter la salle en pleine manche ?')) send({ t: 'leave' }); } }, 'Quitter la salle'),
    h('div', { class: 'invite' }, h('span', { class: 'code' }, S.code), btn("Copier le lien d'invitation", copy, 'calme petit'), compte && btn('Inviter un ami', inviterAmis, 'calme petit'), boutonParam())),
  h('main', { class: 'salon' }, h('div', { class: 'colonnes' }, table(), panneau())), chat()];
}
const copy = () => copierLien(location.origin + '/s/' + S.code);
function inviterAmis() {
  const L = (social.amis || []).filter((a) => a.etat);
  fenetre('Inviter un ami', L.length ? h('div', { class: 'lignes' }, L.map((a) => h('div', { class: 'ligne' }, portrait(a.avatar && '/photo/' + a.avatar, a.pseudo), h('span', { class: 'qui-l' }, h('b', null, a.pseudo), h('span', { class: 'note' }, ETATS[a.etat])), btn('Inviter', (e) => { send({ t: 'inviter', pseudo: a.pseudo }); e.currentTarget.disabled = true; }, 'petit')))) : h('p', { class: 'note' }, 'Aucun de tes amis n\'est connecté. Copie plutôt le lien d\'invitation.'));
}

function table() {
  const r = S.round;
  let seats = S.players;
  // Pendant une manche, les plaquettes se lisent de gauche à droite, dans l'ordre de parole.
  if (r) seats = [...r.order.map(who).filter(Boolean), ...S.players.filter((p) => !r.order.includes(p.id))];
  if (S.soiree && !r) return h('section', { class: 'salle soiree' }, h('div', { class: 'centre' }, entracte()));
  if (r && S.game === 'mots') return h('section', { class: 'salle enjeu mots', 'aria-label': 'Mots secrets' }, motsSecrets());
  return h('section', { class: 'salle ' + S.game + (S.round ? ' enjeu' : ''), 'aria-label': 'Les joueurs' },
    h('div', { class: 'rail' }, seats.map(place)), h('div', { class: 'centre' }, centre()));
}
const NOUVEAUX = { auteur: () => centreAuteur(), telephone: () => centreTelephone(), traitre: () => centreTraitre(), eclair: () => centreEclair(), culture: () => centreCulture() };
// Les plaquettes des jeux où tout le monde joue en même temps.
function placeSimple(p, i) {
  const r = S.round, inR = r.order.includes(p.id), T = S.game === 'traitre', chef = T && r.chef === p.id, moi = p.id === S.me;
  const part = T && !r.over && r.equipe.includes(p.id), choisir = T && r.phase === 'equipe' && r.chef === S.me && inR;
  const attend = r.phase === 'vote' || r.phase === 'ecrire' || r.phase === 'dessiner' || r.phase === 'deviner' || (r.phase === 'mission' && part);
  const ombre = r.over && T && r.impostors.includes(p.id), gagne = r.over && r.gagnants?.includes(p.id);
  let etat = p.gone ? 'Parti' : !p.on ? 'Déconnecté' : !inR ? 'Prochaine partie' : ombre ? 'Quincy infiltré' : r.over && T ? 'Shinigami' : gagne ? 'Gagne' : '';
  if (!etat && attend) etat = r.prets.includes(p.id) ? (r.phase === 'vote' ? 'A voté' : 'Prêt') : { ecrire: 'Écrit…', dessiner: 'Dessine…', deviner: 'Cherche…', vote: 'Réfléchit…', mission: 'En mission…' }[r.phase];
  if (!etat && S.game === 'eclair') etat = r.duel.includes(p.id) ? 'En duel' : r.prets.includes(p.id) ? 'A parié' : '';
  if (!etat && part) etat = 'Dans l\'équipe';
  if (!etat && chef) etat = 'Chef';
  if (!etat && T && opened && r.role?.traitre && r.role.allies.includes(p.id)) etat = 'Infiltré aussi';
  const v = T && r.dernier?.votes && r.phase !== 'vote' && r.dernier.type === 'vote' ? r.dernier.votes[p.id] : null;
  const cls = 'plaque' + (part ? ' choisie' : '') + (gagne ? ' parle' : '') + (ombre ? ' ombre' + (justRevealed ? ' retourne' : '') : '') + (chef && !r.over ? ' chef' : '');
  return h('div', { class: 'place' + (!p.on ? ' absent' : '') },
    h('button', { type: 'button', class: cls, 'data-fk': 's' + p.id, 'aria-pressed': choisir ? String(part) : null, 'aria-label': choisir ? `${part ? 'Retirer' : 'Choisir'} ${p.name}` : `Voir le profil de ${p.name}`, onclick: () => (choisir ? send({ t: 'game', a: 'choisir', id: p.id, turn: r.turn }) : fiche(p.id)) },
      !ombre && p.avatar ? h('span', { class: 'photo' }, h('img', { src: '/photo/' + p.avatar, alt: '' })) : h('span', { class: 'kanji', 'aria-hidden': 'true' }, ombre ? '影' : KANJI[i % 10]),
      h('span', { class: 'nomj', title: p.name }, p.name), h('span', { class: 'etat' }, etat || (moi ? 'Toi' : '\u00a0'))),
    v !== null && v !== undefined && h('div', { class: 'voix' }, v ? 'Pour' : 'Contre'),
    S.game === 'auteur' && r.phase === 'revele' && r.delta[p.id] > 0 && h('div', { class: 'voix gain' }, `+${r.delta[p.id]}`));
}
function place(p, i) {
  if (S.round && NOUVEAUX[S.game]) return placeSimple(p, i);
  const r = S.round, inR = r?.order.includes(p.id), canVote = r?.phase === 'vote' && r.inRound && inR && p.id !== S.me && !p.gone;
  const speaks = r?.phase === 'clues' && r.speaker === p.id, shadow = !!r?.over && r.phase !== 'fin' && r.impostors.includes(p.id);
  let etat = p.gone ? 'Parti' : !p.on ? 'Déconnecté' : '';
  if (!etat && r && !inR) etat = 'Prochaine manche';
  if (!etat && !r) etat = [p.id === S.hostId && 'Hôte', p.rang?.nom].filter(Boolean).join(', ');
  if (!etat && speaks) etat = p.id === S.me ? 'À toi' : S.game === 'dessin' ? 'Dessine…' : 'Écrit…';
  if (!etat && r?.phase === 'vote' && inR) etat = r.voted.includes(p.id) ? 'A voté' : 'Réfléchit';
  if (shadow) etat = 'Imposteur';
  const n = r && r.phase !== 'fin' && (r.phase === 'guess' || r.over) ? Object.values(r.votes).filter((v) => v === p.id).length : 0;
  const clues = r && r.phase !== 'fin' && S.game === 'imposteur' ? r.clues.filter((c) => c.id === p.id) : [];
  const cls = 'plaque' + (speaks || (r?.phase === 'fin' && r.partie.gagnants.includes(p.id)) ? ' parle' : '') + (shadow ? ' ombre' + (justRevealed ? ' retourne' : '') : '') + (r?.myVote === p.id && r.phase === 'vote' ? ' choisie' : '');
  const trait = r && S.game === 'dessin' && inR && h('span', { class: 'trait', style: `background:${TRAITS[r.order.indexOf(p.id) % 10]}`, title: 'Sa couleur' });
  const inner = [!shadow && p.avatar ? h('span', { class: 'photo' }, h('img', { src: '/photo/' + p.avatar, alt: '' }), r && h('span', { class: 'rangj', 'aria-hidden': 'true' }, KANJI[i % 10]))
    : h('span', { class: 'kanji', 'aria-hidden': 'true' }, shadow ? '影' : KANJI[i % 10]), h('span', { class: 'nomj', title: p.name }, p.name), h('span', { class: 'etat' }, etat || (p.id === S.me ? 'Toi' : '\u00a0')), trait];
  return h('div', { class: 'place' + (!p.on ? ' absent' : '') },
    canVote ? h('button', { class: cls, 'data-fk': 'v' + p.id, 'aria-label': `Voter contre ${p.name}`, 'aria-pressed': String(r.myVote === p.id), onclick: () => send({ t: 'game', a: 'vote', id: p.id }) }, inner) : h('button', { class: cls, 'data-fk': 'f' + p.id, 'aria-label': `Voir le profil de ${p.name}`, onclick: () => fiche(p.id) }, inner),
    n > 0 && h('div', { class: 'voix' }, n > 1 ? `${n} voix` : '1 voix'),
    clues.length > 0 && h('div', { class: 'indices' }, clues.map((c) => h('span', { class: c.text ? null : 'vide' }, c.text || 'Rien écrit'))));
}

function carte() {
  const c = S.round.card;
  if (!c) return h('p', null, 'La manche a déjà commencé. Tu joues à la prochaine.');
  const flip = () => { opened = !opened; justOpened = opened; Sons.jouer('page'); render(); };
  if (!opened) return h('button', { class: 'papier', onclick: flip, 'data-fk': 'papier' }, h('strong', null, 'Voir mon mot'), h('span', { class: 'note' }, 'Attention si tu partages ton écran'));
  return h('button', { class: 'papier ouvert' + (justOpened ? ' ouvre' : '') + (c.impostor ? ' imposteur' : ''), onclick: flip, 'data-fk': 'papier', title: 'Cacher le mot' },
    h('strong', null, c.impostor ? "Tu es l'imposteur" : c.word),
    h('span', { class: 'note' }, c.impostor ? (c.theme ? `Thème : ${c.theme}` : 'Écoute bien les indices') : 'Clique pour le cacher'));
}

const boutonVote = () => isHost() && btn('Passer au vote', () => { if (confirm('Passer au vote maintenant ? Les tours restants seront sautés.')) send({ t: 'game', a: 'toVote' }); }, 'calme petit');

function centre() {
  const r = S.round, host = isHost();
  if (!r) {
    const n = S.players.filter((p) => p.on).length, missing = S.min - n;
    const choix = h('div', { class: 'jeux', role: 'group', 'aria-label': 'Choix du jeu' }, Object.entries(JEUX).map(([k, j]) =>
      h('button', { type: 'button', class: k === 'soiree' ? 'grand' : null, 'data-fk': 'g' + k, disabled: !host, 'aria-pressed': String(S.game === k), onclick: () => send({ t: 'choose', game: k }) }, h('b', null, j.nom), h('span', null, j.court))));
    return [choix, S.game === 'mots' && equipes(),
      h('p', null, missing > 0 ? (missing > 1 ? `Il manque encore ${missing} joueurs. Envoie le lien d'invitation.` : "Il manque encore 1 joueur. Envoie le lien d'invitation.") : `Vous êtes ${n} dans la salle.`),
      host ? btn(S.game === 'imposteur' || S.game === 'dessin' ? 'Distribuer les mots' : S.game === 'soiree' ? 'Lancer la soirée' : 'Lancer la partie', () => send({ t: 'start' }), '', { disabled: missing > 0 }) : h('p', null, `${who(S.hostId)?.name} lance la partie.`)];
  }
  if (NOUVEAUX[S.game]) return NOUVEAUX[S.game]();
  if (r.phase === 'fin') return finPartie();
  if (r.phase === 'clues') {
    if (S.game === 'dessin') return centreDessin();
    const me = r.speaker === S.me, sp = who(r.speaker), lap = Math.floor(r.turn / r.order.length) + 1, laps = r.total / r.order.length;
    const go = (e) => { e.preventDefault(); send({ t: 'game', a: 'clue', turn: r.turn, text: draft.clue || '' }); };
    return [carte(), h('h2', null, me ? 'À toi d\'écrire un indice' : `${sp?.name} écrit son indice`),
      h('p', { class: 'note' }, laps > 1 ? `Tour ${lap} sur ${laps}` : 'Un seul tour'),
      r.deadline > 0 && h('div', { class: 'chrono', 'data-end': r.deadline }),
      me && h('form', { onsubmit: go }, field('clue', { maxlength: 40, placeholder: 'Écris ton indice', 'aria-label': 'Ton indice', required: '' }), h('button', { class: 'btn' }, "Envoyer l'indice")),
      h('div', { class: 'rang', style: 'justify-content:center' }, !me && (host || !sp?.on) && btn('Passer son tour', () => send({ t: 'game', a: 'skip', turn: r.turn }), 'calme petit'), boutonVote())];
  }
  if (r.phase === 'vote') return [S.game === 'dessin' ? h('div', { class: 'planche' }, carte(), feuille()) : carte(), h('h2', null, r.count > 1 ? 'Qui sont les imposteurs ?' : "Qui est l'imposteur ?"),
    r.inRound && h('p', null, r.myVote ? `Tu votes contre ${nm(r.myVote)}. Tu peux encore changer.` : 'Discutez en vocal, puis clique sur une plaquette pour voter.'),
    host && btn('Clore le vote', () => { if (confirm("Clore le vote maintenant ? Ceux qui n'ont pas voté ne compteront pas.")) send({ t: 'game', a: 'closeVote' }); }, 'calme petit')];
  if (r.phase === 'guess' && S.game === 'dessin') return devineDessin();
  if (r.phase === 'guess') {
    const me = r.accused === S.me;
    return [S.game === 'dessin' && feuille(), h('h2', null, me ? 'Démasqué !' : `${who(r.accused)?.name} est démasqué !`),
      h('p', null, me ? 'Dernière chance : quel était leur mot ?' : 'Dernière chance : il peut encore deviner votre mot. Ne dites rien.'),
      me && h('form', { onsubmit: (e) => { e.preventDefault(); if (!(draft.guess || '').trim()) return toast('Écris une réponse, même au hasard.'); send({ t: 'game', a: 'guess', text: draft.guess }); } },
        field('guess', { maxlength: 40, placeholder: 'Le mot des autres', 'aria-label': 'Le mot des autres' }), h('button', { class: 'btn' }, 'Valider ma réponse')),
      !me && host && !who(r.accused)?.on && btn('Passer sa réponse', () => send({ t: 'game', a: 'skipGuess' }), 'calme petit')];
  }
  const names = r.impostors.map((id) => who(id)?.name ?? '?').join(' et '), many = r.impostors.length > 1;
  const title = { table: 'Le groupe gagne', vol: 'Mot volé', imposteur: many ? 'Les imposteurs gagnent' : "L'imposteur gagne", annulee: 'Manche annulée' }[r.winner];
  const txt = {
    table: r.guess ? `${who(r.accused)?.name} a tenté « ${r.guess} ». Raté.` : r.near ? `${who(r.accused)?.name} était l'imposteur, sans le savoir.` : `${who(r.accused)?.name} était bien l'imposteur.`,
    vol: S.game === 'dessin' ? `${liste(r.voleurs)} ${r.voleurs.length > 1 ? 'ont' : 'a'} trouvé le mot et rafle${r.voleurs.length > 1 ? 'nt' : ''} les points. Les autres n'ont rien.` : `${who(r.accused)?.name} est démasqué, mais a trouvé le mot.`,
    imposteur: (r.accused ? (r.accused === S.me ? 'Tu as été accusé à tort. ' : `Vous avez accusé ${nm(r.accused)}, à tort. `) : 'Pas de majorité au vote. ') + (many ? `C'étaient ${names}.` : r.impostors[0] === S.me ? "L'imposteur, c'était toi." : `C'était ${names}.`),
    annulee: many ? 'Les imposteurs ont quitté la salle.' : "L'imposteur a quitté la salle.",
  }[r.winner];
  const rates = S.game === 'dessin' && r.devine && Object.entries(r.devine).filter(([id, x]) => x && !r.voleurs?.includes(id));
  const bilan = [h('h2', null, title), h('p', null, txt), rates?.length > 0 && h('p', { class: 'note' }, rates.map(([id, x]) => `${who(id)?.name ?? 'Parti'} a tenté « ${x} ».`).join(' ')),
    h('div', { class: 'papier ouvert' }, h('span', { class: 'note' }, 'Le mot était'), h('strong', null, r.word), r.near && h('span', { class: 'note' }, `L'imposteur avait « ${r.near} »`)),
    r.partie ? boutonsFin(r.partie.n >= r.partie.total ? 'Voir le vainqueur' : 'Manche suivante', r.partie.n >= r.partie.total ? 'Retour au salon' : 'Arrêter la partie') : boutonsFin('Nouvelle manche', 'Changer les réglages')];
  return S.game === 'dessin' ? h('div', { class: 'bilan' }, feuille(), h('div', null, bilan)) : bilan;
}

/* ---------- Le Faux Dessinateur ---------- */
// Après le vote, l'imposteur tente toujours de trouver le mot. S'il y arrive, il prend tous les points.
function devineDessin() {
  const r = S.round, moi = r.suspects.includes(S.me), reste = r.attendus.includes(S.me), envoyer = (text) => send({ t: 'game', a: 'guess', text }), noms = liste(r.suspects), plus = r.suspects.length > 1;
  return [feuille(), h('h2', null, moi ? (r.demasque ? 'Démasqué !' : 'Tu es passé entre les mailles !') : r.demasque ? `${noms} ${plus ? 'sont démasqués' : 'est démasqué'} !` : `Raté, c'était ${noms} !`),
    h('p', null, !moi ? `${noms} ${plus ? 'peuvent' : 'peut'} encore trouver votre mot et rafler tous les points. Ne dites rien.` : (r.mode === 'proche' ? `L'imposteur, c'était toi : ton mot était « ${r.card.word} ». ` : '') + 'Quel était le mot des autres ? Si tu trouves, tu prends les points de la manche et les autres n\'ont rien.'),
    reste && h('form', { onsubmit: (e) => { e.preventDefault(); if (!(draft.guess || '').trim()) return toast('Écris une réponse, même au hasard.'); envoyer(draft.guess); } }, field('guess', { maxlength: 40, placeholder: 'Le mot des autres', 'aria-label': 'Le mot des autres' }), h('button', { class: 'btn' }, 'Valider ma réponse')),
    h('div', { class: 'rang' }, reste && btn('Je ne sais pas', () => envoyer(''), 'calme petit'), isHost() && r.attendus.some((id) => !who(id)?.on) && btn('Passer sa réponse', () => send({ t: 'game', a: 'skipGuess' }), 'calme petit'))];
}
const NS = 'http://www.w3.org/2000/svg', ENCRE = 1500;
const svg = (tag, props, ...kids) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(props)) e.setAttribute(k, v); e.append(...kids); return e; };
let trait = [], vif = [], encre = 0, dessine = false, envoi = 0;
const calques = svg('g', { fill: 'none', 'stroke-width': 7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
const F = svg('svg', { viewBox: '0 0 800 500', class: 'feuille', role: 'img', 'aria-label': 'Le dessin commun' }, calques);
function effacer() { trait = []; vif = []; encre = 0; dessine = false; }
function chemin(p) {
  if (p.length < 4) return `M${p[0]} ${p[1]}h.1`;
  let d = `M${p[0]} ${p[1]}`;
  for (let i = 2; i < p.length - 2; i += 2) d += `Q${p[i]} ${p[i + 1]} ${(p[i] + p[i + 2]) / 2} ${(p[i + 1] + p[i + 3]) / 2}`;
  return d + `L${p[p.length - 2]} ${p[p.length - 1]}`;
}
const aMoi = () => S?.game === 'dessin' && S.round?.phase === 'clues' && S.round.speaker === S.me;
function peindre() {
  const r = S?.round; if (!r || S.game !== 'dessin') return;
  const one = (id, pts) => svg('path', { d: chemin(pts), stroke: TRAITS[r.order.indexOf(id) % 10] });
  const now = aMoi() ? trait : vif;
  calques.replaceChildren(...r.clues.filter((c) => c.pts).map((c) => one(c.id, c.pts)), ...(r.phase === 'clues' && now.length ? [one(r.speaker, now)] : []));
  const j = document.querySelector('.encre i'); if (j) j.style.width = Math.max(0, 100 - (100 * encre) / ENCRE) + '%';
}
function feuille() { F.classList.toggle('active', aMoi() && !trait.length); peindre(); return F; }
function point(e, cible = F) {
  const b = cible.getBoundingClientRect(), lim = (v, m) => Math.round(Math.max(0, Math.min(m, v)));
  return [lim(((e.clientX - b.left) / b.width) * 800, 800), lim(((e.clientY - b.top) / b.height) * 500, 500)];
}
F.addEventListener('pointerdown', (e) => {
  if (!aMoi() || e.button) return;
  if (trait.length) return toast('Un seul trait par tour. Efface-le pour le refaire.');
  e.preventDefault(); dessine = true; trait = point(e); peindre();
});
// Écouté sur toute la fenêtre : le trait continue même si la page se rafraîchit ou si la souris sort de la feuille.
window.addEventListener('pointermove', (e) => {
  if (!dessine) return;
  const [x, y] = point(e), d = Math.hypot(x - trait.at(-2), y - trait.at(-1));
  if (d < 5) return;
  if (encre + d > ENCRE) { toast("Plus d'encre."); return lever(); }
  encre += d; trait.push(x, y); peindre();
  if (Date.now() - envoi > 150) { envoi = Date.now(); send({ t: 'live', pts: trait }); }
});
function lever() { if (!dessine) return; dessine = false; send({ t: 'live', pts: trait }); render(); }
window.addEventListener('pointerup', lever); window.addEventListener('pointercancel', lever);

function centreDessin() {
  const r = S.round, me = r.speaker === S.me, sp = who(r.speaker), laps = r.total / r.order.length, lap = Math.floor(r.turn / r.order.length) + 1;
  return [h('div', { class: 'planche' }, carte(), feuille()),
    h('div', { class: 'sous' }, h('div', null, h('h2', null, me ? 'À toi : un seul trait' : `${sp?.name} dessine`), h('p', { class: 'note' }, laps > 1 ? `Trait ${lap} sur ${laps}` : 'Un seul trait chacun')),
      r.deadline > 0 && h('div', { class: 'chrono', 'data-end': r.deadline }),
      me && h('div', { class: 'encre', title: 'Encre restante' }, h('i', { style: `width:${100 - (100 * encre) / ENCRE}%` })),
      me && h('div', { class: 'rang' }, btn('Effacer', () => { effacer(); send({ t: 'live', pts: [] }); render(); }, 'calme', { disabled: !trait.length }), btn('Valider mon trait', () => send({ t: 'game', a: 'clue', turn: r.turn, pts: trait }), '', { disabled: !trait.length || dessine })),
      h('div', { class: 'rang' }, !me && (isHost() || !sp?.on) && btn('Passer son tour', () => send({ t: 'game', a: 'skip', turn: r.turn }), 'calme petit'), boutonVote()))];
}

/* ---------- Fin d'une partie de L'Imposteur (5, 10 ou 15 manches) ---------- */
const nomPartie = (id) => who(id)?.name ?? S.round.partie.noms[id] ?? 'Parti';
function finPartie() {
  const q = S.round.partie, g = q.gagnants, L = Object.keys(q.points).sort((a, b) => q.points[b] - q.points[a]);
  return [h('p', { class: 'note' }, `Partie terminée, ${q.total} manches`),
    h('h2', { class: 'geant' }, !g.length ? 'Personne ne gagne' : g.length > 1 ? `Égalité : ${g.map(nomPartie).join(' et ')}` : g[0] === S.me ? 'Tu remportes la partie' : `${nomPartie(g[0])} remporte la partie`),
    h('ol', { class: 'podium' }, L.map((id) => h('li', { class: g.includes(id) ? 'or' : null }, h('span', { class: 'qui' }, nomPartie(id), id === S.me && ' (toi)'), h('b', { class: 'pts' }, q.points[id])))),
    isHost() ? h('div', { class: 'rang', style: 'justify-content:center' }, btn('Refaire une partie', () => send({ t: 'start' })), btn('Changer les réglages', () => send({ t: 'lobby' }), 'calme petit')) : h('p', { class: 'note' }, `${who(S.hostId)?.name} choisit la suite.`)];
}

/* ---------- Soirée endiablée ---------- */
// Les boutons de fin de manche : dans une soirée, on enchaîne au lieu de rejouer.
function boutonsFin(encore, changer) {
  if (!isHost()) return h('p', { class: 'note' }, `${who(S.hostId)?.name} lance la suite.`);
  const s = S.soiree;
  return h('div', { class: 'rang', style: 'justify-content:center' }, btn(s ? (s.n >= s.total ? 'Voir le vainqueur' : 'Manche suivante') : encore, () => send({ t: 'start' })), !s && btn(changer, () => { const q = S.round?.partie; if (!q || q.n >= q.total || confirm('Arrêter la partie ici ? Les manches restantes ne seront pas jouées.')) send({ t: 'lobby' }); }, 'calme petit'));
}
const nomSoiree = (id) => who(id)?.name ?? S.soiree.noms[id] ?? 'Parti';
function tableau(grand) {
  const s = S.soiree, L = [...new Set([...S.players.filter((p) => !p.gone).map((p) => p.id), ...Object.keys(s.points)])].sort((a, b) => (s.points[b] || 0) - (s.points[a] || 0));
  return h('ol', { class: grand ? 'podium' : 'scores' }, L.map((id) => h('li', { class: grand && s.gagnants.includes(id) ? 'or' : null }, h('span', { class: 'qui' }, nomSoiree(id), id === S.me && ' (toi)'),
    !grand && S.round?.over && s.gains[id] > 0 && h('span', { class: 'gain' }, `+${s.gains[id]}`), h('b', { class: 'pts' }, s.points[id] || 0))));
}
function entracte() {
  const s = S.soiree;
  if (s.phase === 'fin') {
    const g = s.gagnants;
    return [h('div', { class: 'sceau', 'aria-hidden': 'true' }, '祭'), h('h2', { class: 'geant' }, !g.length ? 'Personne ne gagne' : g.length > 1 ? `Égalité : ${g.map(nomSoiree).join(' et ')}` : g[0] === S.me ? 'Tu remportes la soirée' : `${nomSoiree(g[0])} remporte la soirée`), tableau(true),
      isHost() ? h('div', { class: 'rang' }, btn('Refaire une soirée', () => send({ t: 'start' })), btn('Retour au salon', () => send({ t: 'lobby' }), 'calme petit')) : h('p', { class: 'note' }, `${who(S.hostId)?.name} choisit la suite.`)];
  }
  return [h('p', { class: 'note' }, `Soirée endiablée, manche ${s.n + 1} sur ${s.total}`), h('h2', { class: 'geant' }, JEUX_TOUS[s.jeu].nom), h('p', null, JEUX_TOUS[s.jeu].court),
    isHost() ? btn("C'est parti", () => send({ t: 'start' })) : h('p', { class: 'note' }, `${who(S.hostId)?.name} lance la manche.`), s.n > 0 && tableau(true)];
}

/* ---------- Chat ---------- */
// En bas à droite de la page. Ouvert d'office sur grand écran, réduit sur téléphone.
let chatOuvert = local.get('chat') ? local.get('chat') === '1' : innerWidth > 1080, nonLus = 0;
function chat() {
  const envoyer = (e) => { e.preventDefault(); const text = (draft.chat || '').trim(); if (!text) return; send({ t: 'chat', text }); delete draft.chat; e.target.querySelector('input').value = ''; };
  const basculer = () => { chatOuvert = !chatOuvert; local.set('chat', chatOuvert ? '1' : '0'); nonLus = 0; render(); if (chatOuvert) document.getElementById('chat').focus(); };
  return h('section', { class: 'chat' + (chatOuvert ? '' : ' ferme'), 'aria-label': 'Chat' },
    h('button', { type: 'button', class: 'tete-chat', 'data-fk': 'tchat', 'aria-expanded': String(chatOuvert), onclick: basculer }, h('b', null, 'Chat'), nonLus > 0 && h('span', { class: 'pastille-n', 'aria-label': `${nonLus} messages non lus` }, nonLus), h('span', { class: 'note' }, chatOuvert ? 'Réduire' : 'Ouvrir')),
    chatOuvert && [h('div', { class: 'fil', role: 'log', 'aria-label': 'Messages', tabindex: 0 }, chats.length ? chats.map((c) => h('p', { class: c.id === S.me ? 'moi' : null }, h('b', null, c.nom), ' ', c.text)) : h('p', { class: 'note' }, 'Pour ceux qui n\'ont pas de micro.')),
      h('form', { onsubmit: envoyer }, field('chat', { maxlength: 240, placeholder: 'Ton message', 'aria-label': 'Ton message' }), h('button', { class: 'btn calme petit' }, 'Envoyer'))]);
}

/* ---------- Outils des jeux simultanés ---------- */
const jeu = (a, o) => send({ t: 'game', a, turn: S.round.turn, ...o });
const chrono = () => S.round.deadline > 0 && h('div', { class: 'chrono', 'data-end': S.round.deadline });
const liste = (ids) => ids.map((id) => who(id)?.name ?? 'quelqu\'un').join(' et ');
// Envoie ce que tu as préparé. À la fin du chrono, part tout seul s'il y a quelque chose.
function rendre(auto) {
  const r = S.round, text = (draft.rep || '').trim();
  if (S.game === 'auteur' && r.phase === 'ecrire' && (text || !auto)) jeu('ecrire', { text });
  if (S.game === 'culture' && r.phase === 'question' && (text || !auto)) jeu('repondre', { text });
  if (S.game === 'telephone' && r.phase === 'ecrire' && (text || !auto)) jeu('rendre', { text });
  if (S.game === 'telephone' && r.phase === 'dessiner' && (toile.traits.length || !auto)) jeu('rendre', { dessin: toile.traits });
}
function attente(quoi) {
  const reste = S.round.order.filter((id) => !S.round.prets.includes(id) && who(id)?.on && !who(id)?.gone);
  return h('p', { class: 'note' }, reste.length ? `On attend ${liste(reste)}.` : quoi);
}
const forcer = (label) => isHost() && btn(label, () => { if (confirm(label + ' ? Ce qui n\'est pas validé sera perdu.')) jeu('suite'); }, 'calme petit');
function fin(titre, texte, corps) {
  return [h('h2', null, titre), texte && h('p', null, texte), corps,
    boutonsFin('Rejouer', 'Changer de jeu')];
}
function podium() {
  const r = S.round, L = r.order.filter((id) => r.gain[id]).sort((a, b) => r.gain[b] - r.gain[a]);
  return L.length > 0 && h('ol', { class: 'podium' }, L.map((id) => h('li', { class: r.gagnants.includes(id) ? 'or' : null }, h('span', null, who(id)?.name ?? 'Parti'), h('b', null, r.gain[id]))));
}
const gagneTitre = () => { const g = S.round.gagnants; return S.round.annulee ? 'Partie annulée' : !g.length ? 'Personne ne gagne' : g.length === 1 ? (g[0] === S.me ? 'Tu gagnes' : `${liste(g)} gagne`) : `Égalité : ${liste(g)}`; };

/* ---------- Qui a écrit ça ? ---------- */
function centreAuteur() {
  const r = S.round, pret = r.prets.includes(S.me);
  if (r.over) return fin(gagneTitre(), r.annulee ? 'Il ne reste pas assez de joueurs.' : null, podium());
  const tete = [h('p', { class: 'note' }, `Question ${r.phase === 'revele' ? r.n : r.n + 1} sur ${r.total}`), h('h2', { class: 'question' }, r.question)];
  if (r.phase === 'ecrire') return [tete, chrono(),
    r.inRound && !pret && h('form', { class: 'large', onsubmit: (e) => { e.preventDefault(); rendre(); } }, field('rep', { maxlength: 120, placeholder: 'Ta réponse, anonyme', 'aria-label': 'Ta réponse', required: '' }), h('button', { class: 'btn' }, 'Valider ma réponse')),
    pret && [h('p', { class: 'ma-reponse' }, r.mien), attente('')], !r.inRound && h('p', null, 'Tu joues à la prochaine partie.'),
    h('div', { class: 'rang' }, pret && btn('Modifier ma réponse', () => { draft.rep = r.mien; jeu('modifier'); }, 'calme petit'), isHost() && btn('Autre question', () => { if (confirm('Changer de question pour tout le monde ?')) jeu('autre'); }, 'calme petit'), forcer('Clore les réponses'))];
  if (r.phase === 'deviner') {
    const pris = Object.values(r.choix), autres = r.reponses.filter((a) => !a.mienne);
    return [tete, chrono(), h('p', null, r.inRound ? 'Qui a écrit quoi ? Choisis un nom sous chaque réponse.' : 'Les joueurs cherchent les auteurs.'),
      h('div', { class: 'reponses' }, r.reponses.map((a) => h('div', { class: 'reponse' + (a.mienne ? ' mienne' : '') }, h('p', null, a.text),
        a.mienne ? h('span', { class: 'note' }, 'Ta réponse') : r.inRound && h('div', { class: 'noms', role: 'group', 'aria-label': 'Auteur de cette réponse' }, r.order.filter((id) => id !== S.me).map((id) =>
          h('button', { type: 'button', 'data-fk': a.id + id, disabled: pret, class: pris.includes(id) && r.choix[a.id] !== id ? 'pris' : null, 'aria-pressed': String(r.choix[a.id] === id), onclick: () => jeu('attribue', { r: a.id, id }) }, who(id)?.name ?? 'Parti')))))),
      pret ? attente('') : null,
      h('div', { class: 'rang' }, r.inRound && (pret ? btn('Modifier mes choix', () => jeu('modifier'), 'calme petit') : btn('Valider mes choix', () => { if (pris.length >= autres.length || confirm('Il reste des réponses sans nom. Valider quand même ?')) jeu('pret'); })), forcer('Révéler maintenant'))];
  }
  return [tete, r.reponses.length < 2 && h('p', null, 'Pas assez de réponses pour jouer cette question.'),
    h('div', { class: 'reponses' }, r.reponses.map((a) => {
      const ok = a.choix.filter(([, x]) => x === a.auteur).map(([id]) => id), ko = a.choix.filter(([, x]) => x !== a.auteur);
      return h('div', { class: 'reponse' }, h('p', null, a.text), h('b', { class: 'auteur' }, who(a.auteur)?.name ?? 'Parti'),
        h('span', { class: 'note' }, ok.length ? `Trouvé par ${liste(ok)}.` : ko.length ? 'Personne ne l\'a reconnu : 2 points.' : 'Personne n\'a répondu.', ko.length > 0 && ' ' + ko.map(([id, x]) => `${who(id)?.name} pensait à ${who(x)?.name}.`).join(' ')));
    })),
    isHost() ? btn(r.n >= r.total ? 'Voir le résultat' : 'Question suivante', () => jeu('suite')) : h('p', { class: 'note' }, `${who(S.hostId)?.name} passe à la suite.`)];
}

/* ---------- Le Téléphone Dessiné ---------- */
const ENCRES = ['#12141c', '#d9342b', '#dd7300', '#f2c200', '#16874a', '#2563d9', '#7c3aed', '#8a5a2b', '#f0a6b8', '#ffffff'];
const NOMS_ENCRES = ['Noir', 'Rouge', 'Orange', 'Jaune', 'Vert', 'Bleu', 'Violet', 'Marron', 'Rose', 'Gomme'];
const toile = { traits: [], c: 0, w: 9, actif: false };
const traitSvg = (t) => svg('path', { d: chemin(t.p), stroke: ENCRES[t.c], 'stroke-width': t.w });
const groupe = () => svg('g', { fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
function dessinSvg(traits) { const g = groupe(); g.append(...traits.map(traitSvg)); return svg('svg', { viewBox: '0 0 800 500', class: 'feuille', role: 'img', 'aria-label': 'Dessin' }, g); }
const GT = groupe(), FT = svg('svg', { viewBox: '0 0 800 500', class: 'feuille active', role: 'img', 'aria-label': 'Ta feuille' }, GT);
const toileUi = () => { GT.replaceChildren(...toile.traits.map(traitSvg)); return FT; };
FT.addEventListener('pointerdown', (e) => {
  if (e.button || S?.round?.phase !== 'dessiner' || S.round.prets.includes(S.me)) return;
  if (toile.traits.length >= 600 || toile.traits.reduce((n, t) => n + t.p.length, 0) > 8600) return toast('Ta feuille est pleine. Annule un trait pour continuer.');
  e.preventDefault(); toile.actif = true;
  const t = { c: toile.c, w: toile.w, p: point(e, FT) }; toile.traits.push(t); GT.append(traitSvg(t));
});
window.addEventListener('pointermove', (e) => {
  if (!toile.actif) return;
  const t = toile.traits.at(-1); if (!t) { toile.actif = false; return; }
  const [x, y] = point(e, FT);
  if (Math.hypot(x - t.p.at(-2), y - t.p.at(-1)) < 4) return;
  t.p.push(x, y); GT.lastChild?.setAttribute('d', chemin(t.p));
  if (toile.traits.reduce((n, k) => n + k.p.length, 0) > 8900) { leverToile(); toast('Ta feuille est pleine.'); }
});
function leverToile() { if (toile.actif) { toile.actif = false; render(); } }
window.addEventListener('pointerup', leverToile); window.addEventListener('pointercancel', leverToile);

function outils() {
  return h('div', { class: 'outils' }, h('div', { class: 'encres', role: 'group', 'aria-label': 'Couleur' }, ENCRES.map((c, i) => h('button', { type: 'button', 'data-fk': 'e' + i, style: `background:${c}`, class: i === 9 ? 'gomme' : null, 'aria-label': NOMS_ENCRES[i], title: NOMS_ENCRES[i], 'aria-pressed': String(toile.c === i), onclick: () => { toile.c = i; render(); } }))),
    h('div', { class: 'seg', role: 'group', 'aria-label': 'Épaisseur' }, [[4, 'Fin'], [9, 'Moyen'], [24, 'Gros']].map(([w, l]) => h('button', { type: 'button', 'data-fk': 'w' + w, 'aria-pressed': String(toile.w === w), onclick: () => { toile.w = w; render(); } }, l))),
    btn('Annuler', () => { toile.traits.pop(); render(); }, 'calme petit', { disabled: !toile.traits.length }), btn('Tout effacer', () => { toile.traits = []; render(); }, 'calme petit', { disabled: !toile.traits.length }));
}
function centreTelephone() {
  const r = S.round, pret = r.prets.includes(S.me);
  if (r.over) return fin(gagneTitre(), r.annulee ? 'Il ne reste pas assez de joueurs.' : r.gagnants.length ? 'Le plus de coups de cœur.' : 'Aucun coup de cœur cette fois.', podium());
  if (r.phase === 'revele') {
    const derniere = r.page >= r.etapes - 1, fini = derniere && r.livre >= r.livres - 1;
    return [h('h2', null, `Le carnet de ${who(r.de)?.name ?? 'quelqu\'un'}`), h('p', { class: 'note' }, `Carnet ${r.livre + 1} sur ${r.livres}`),
      h('ol', { class: 'carnet' }, r.pages.map((g, i) => h('li', { class: i === r.page && pageNeuve ? 'neuve' : null }, h('span', { class: 'note' }, `${who(g.id)?.name ?? 'Parti'} ${g.type === 'dessiner' ? 'a dessiné' : i ? 'a vu' : 'a écrit'}`),
        g.v === null ? h('p', { class: 'note' }, 'Page blanche') : g.type === 'dessiner' ? dessinSvg(g.v) : h('p', { class: 'phrase' }, g.v),
        g.v !== null && (g.id === S.me || !r.inRound ? g.coeurs.length > 0 && h('span', { class: 'coeurs' }, `♥ ${g.coeurs.length}`) : h('button', { type: 'button', class: 'coeur', 'data-fk': 'c' + i, 'aria-pressed': String(g.coeurs.includes(S.me)), 'aria-label': `Coup de cœur, ${g.coeurs.length}`, onclick: () => jeu('coeur', { i }) }, '♥ ', g.coeurs.length || ''))))),
      isHost() ? btn(fini ? 'Voir le résultat' : derniere ? 'Carnet suivant' : 'Page suivante', () => jeu('page', { de: r.livre * 100 + r.page })) : h('p', { class: 'note' }, `${who(S.hostId)?.name} tourne les pages.`)];
  }
  const dessine = r.phase === 'dessiner', pas = h('p', { class: 'note' }, `Page ${r.etape + 1} sur ${r.etapes}`);
  if (!r.inRound) return [h('h2', null, 'Les carnets circulent'), pas, h('p', null, 'Tu joues à la prochaine partie.'), forcer('Passer à la page suivante')];
  if (pret) return [h('h2', null, 'C\'est noté'), pas, attente(''), chrono(), dessine ? r.mien && dessinSvg(r.mien) : h('p', { class: 'ma-reponse' }, r.mien),
    h('div', { class: 'rang' }, btn('Modifier', () => { if (dessine) toile.traits = r.mien; else draft.rep = r.mien; jeu('modifier'); }, 'calme petit'), forcer('Passer à la page suivante'))];
  if (dessine) return [h('div', { class: 'consigne' }, h('div', null, pas, h('h2', null, r.avant ?? 'Page blanche : dessine ce que tu veux')), chrono()), toileUi(), outils(),
    h('div', { class: 'rang' }, btn('Valider mon dessin', () => rendre(), '', { disabled: !toile.traits.length }), forcer('Passer à la page suivante'))];
  return [pas, h('h2', null, r.etape ? 'Qu\'est-ce que tu vois ?' : 'Écris une phrase à dessiner'), chrono(), r.etape > 0 && (r.avant ? dessinSvg(r.avant) : h('p', null, 'Page blanche : invente.')),
    h('form', { class: 'large', onsubmit: (e) => { e.preventDefault(); rendre(); } }, field('rep', { maxlength: 100, placeholder: r.etape ? 'Décris le dessin en une phrase' : r.idee, 'aria-label': 'Ta phrase', required: '' }), h('button', { class: 'btn' }, 'Valider ma phrase')),
    h('div', { class: 'rang' }, !r.etape && btn('Utiliser cette idée', () => { draft.rep = r.idee; render(); }, 'calme petit'), !r.etape && btn('Une autre idée', () => { delete draft.rep; jeu('idee'); }, 'calme petit'), forcer('Passer à la page suivante'))];
}

/* ---------- Le Traître ---------- */
function centreTraitre() {
  const r = S.round, chef = r.chef === S.me, taille = r.tailles[r.mission], d = r.dernier, pret = r.prets.includes(S.me);
  const piste = h('ol', { class: 'missions', 'aria-label': 'Missions' }, r.tailles.map((n, i) => { const x = r.resultats[i]; return h('li', { class: x ? (x.ok ? 'ok' : 'ko') : i === r.mission && !r.over ? 'ici' : null, 'aria-label': `Mission ${i + 1}, ${n} joueurs${x ? (x.ok ? ', réussie' : ', échouée') : ''}` }, h('b', null, n), h('span', null, x ? (x.ok ? 'Réussie' : 'Échouée') : i === 3 && r.deux ? '2 sabotages' : `Mission ${i + 1}`)); }));
  if (r.over) return [piste, ...fin(r.camp === null ? 'Partie annulée' : r.camp === 'loyaux' ? 'Les Shinigami gagnent' : 'Les Quincy gagnent',
    { depart: 'Un joueur a quitté la partie.', refus: 'Cinq équipes refusées de suite.', missions: r.camp === 'loyaux' ? 'Trois missions réussies.' : `${r.seuil === 2 ? 'Deux' : 'Trois'} missions sabotées.` }[r.why] + (r.impostors.length > 1 ? ` Les infiltrés : ${liste(r.impostors)}.` : ` L'infiltré : ${liste(r.impostors)}.`))];
  const role = r.role && (() => {
    const flip = () => { opened = !opened; justOpened = opened; Sons.jouer('page'); render(); };
    if (!opened) return h('button', { class: 'papier', onclick: flip, 'data-fk': 'papier' }, h('strong', null, 'Voir mon rôle'), h('span', { class: 'note' }, 'Attention si tu partages ton écran'));
    return h('button', { class: 'papier ouvert' + (justOpened ? ' ouvre' : '') + (r.role.traitre ? ' imposteur' : ''), onclick: flip, 'data-fk': 'papier', title: 'Cacher mon rôle' }, h('strong', null, r.role.traitre ? 'Quincy infiltré' : 'Shinigami'), h('span', { class: 'note' }, r.role.traitre ? `${r.role.allies.length ? `Avec ${liste(r.role.allies)}` : 'Tu es seul'}. Fais échouer ${r.seuil} missions.` : r.nb > 1 ? `${r.nb} infiltrés parmi vous. Trouve-les.` : 'Un infiltré parmi vous. Trouve-le.'));
  })();
  const nouvelle = d && r.phase !== 'vote' && h('p', { class: 'annonce ' + (d.ok ? 'ok' : 'ko'), role: 'status' }, d.type === 'vote' ? `Équipe ${d.ok ? 'acceptée' : 'refusée'}, ${d.pour} pour et ${d.contre} contre.` : d.ok ? (d.sabotages ? 'Mission réussie malgré 1 sabotage.' : 'Mission réussie, aucun sabotage.') : `Mission échouée : ${d.sabotages} sabotage${d.sabotages > 1 ? 's' : ''}.`);
  let corps;
  if (r.phase === 'equipe') corps = [h('h2', null, chef ? `Choisis ${taille} joueurs` : `${who(r.chef)?.name} compose l'équipe`), h('p', null, chef ? 'Clique sur les plaquettes. Tu peux te choisir.' : `${taille} joueurs partiront. Conseillez le chef, ou méfiez-vous.`),
    chef && btn(`Proposer l'équipe (${r.equipe.length} sur ${taille})`, () => jeu('proposer'), '', { disabled: r.equipe.length !== taille, 'data-fk': 'proposer' })];
  else if (r.phase === 'vote') corps = [h('h2', null, 'Cette équipe vous va ?'), h('p', null, `${liste(r.equipe)}, choisis par ${who(r.chef)?.name}.`),
    r.inRound && h('div', { class: 'rang' }, btn('Pour', () => jeu('voter', { oui: true }), r.monVote === true ? '' : 'calme', { 'aria-pressed': String(r.monVote === true) }), btn('Contre', () => jeu('voter', { oui: false }), r.monVote === false ? '' : 'calme', { 'aria-pressed': String(r.monVote === false) })), attente('')];
  else corps = [h('h2', null, r.equipe.includes(S.me) ? (pret ? 'C\'est fait' : 'À toi d\'agir') : 'L\'équipe est en mission'), h('p', null, pret || !r.equipe.includes(S.me) ? 'Personne ne saura qui a fait quoi.' : 'Ton choix reste secret.'),
    r.equipe.includes(S.me) && !pret && h('div', { class: 'rang' }, btn('Réussir la mission', () => jeu('agir', { ok: true })), btn('Saboter', () => (r.role.traitre ? jeu('agir', { ok: false }) : toast('Un Shinigami ne sabote jamais. Le bouton est là pour que personne ne devine ton rôle.')), 'calme'))];
  return [piste, role, nouvelle, ...corps, r.refus > 0 && h('p', { class: 'note' }, `${r.refus} équipe${r.refus > 1 ? 's' : ''} refusée${r.refus > 1 ? 's' : ''} de suite. À ${r.refusMax}, les Quincy gagnent.`)];
}

/* ---------- Mots secrets ---------- */
function equipes() {
  const T = S.teams || {}, libres = S.players.filter((p) => !T[p.id]);
  const moi = T[S.me];
  return h('div', { class: 'equipes' }, [0, 1].map((i) => h('div', { class: 'camp e' + i }, h('h3', null, h('span', { 'aria-hidden': 'true' }, MARQUES[i]), ' ' + CAMPS[i]),
    h('ul', null, S.players.filter((p) => T[p.id]?.side === i).map((p) => h('li', null, p.name, T[p.id].guide && h('span', { class: 'note' }, ' guide')))),
    h('div', { class: 'rang' }, moi?.side !== i && btn('Rejoindre les ' + CAMPS[i], () => send({ t: 'team', side: i, guide: false }), 'calme petit'),
      moi?.side === i && btn(moi.guide ? 'Ne plus être guide' : 'Être le guide', () => send({ t: 'team', side: i, guide: !moi.guide }), 'calme petit')))),
    h('p', { class: 'note' }, libres.length ? `Réparti${libres.length > 1 ? 's' : ''} au hasard au lancement : ${libres.map((p) => p.name).join(', ')}.` : 'Sans guide choisi, il est tiré au sort.', ' ', isHost() && libres.length < S.players.length && h('button', { class: 'lien', onclick: () => send({ t: 'team', a: 'mix' }) }, 'Tout remettre au hasard')));
}
function motsSecrets() {
  const r = S.round, moiJoue = r.mySide === r.side && !r.over, devine = moiJoue && r.phase === 'devine' && !r.isGuide, g = who(r.guides[r.side]);
  const camp = (i) => h('div', { class: `camp e${i}` + (!r.over && r.side === i ? ' actif' : '') },
    h('div', { class: 'reste' }, h('b', null, r.rest[i]), h('span', null, r.rest[i] > 1 ? 'mots' : 'mot')),
    h('div', null, h('h3', null, h('span', { 'aria-hidden': 'true' }, MARQUES[i]), ' ' + CAMPS[i] + (r.mySide === i ? ' (ton équipe)' : '')),
      h('p', { class: 'membres' }, [...r.sides[i]].sort((a, b) => (b === r.guides[i]) - (a === r.guides[i])).map((id) => h('button', { class: 'membre' + (who(id)?.on ? '' : ' absent'), title: 'Voir le profil', onclick: () => fiche(id) }, portrait(who(id)?.avatar && '/photo/' + who(id).avatar, who(id)?.name, 'mini-p'), (who(id)?.name ?? 'Parti') + (id === r.guides[i] ? ', guide' : ''))))));
  const mien = r.points[S.me];
  const noms = ['mot Shinigami', 'mot Quincy', 'neutre', 'mot noir'];
  const grille = h('div', { class: 'grille' }, r.cells.map((c, i) => {
    const pts = Object.entries(r.points).filter(([, x]) => x === i).map(([id]) => who(id)?.name).filter(Boolean);
    return h('button', { type: 'button', class: 'mot' + (c.c != null ? ' c' + c.c : '') + (c.seen ? ' vu' : '') + (mien === i ? ' pointe' : ''), 'data-fk': 'm' + i, disabled: !devine || c.seen, 'aria-pressed': devine ? String(mien === i) : null,
      'aria-label': c.w + (c.c != null ? ', ' + noms[c.c] : '') + (c.seen ? ', révélé' : '') + (pts.length ? ', pointé par ' + pts.join(', ') : ''), onclick: () => send({ t: 'game', a: 'pointe', i, turn: r.turn }) },
    c.c != null && MARQUES[c.c] && h('span', { class: 'marque', 'aria-hidden': 'true' }, MARQUES[c.c]), h('span', null, c.w), pts.length > 0 && h('small', null, pts.join(', ')));
  }));
  let bas;
  if (r.over) bas = [h('div', null, h('h2', null, r.winner == null ? 'Partie annulée' : `Les ${CAMPS[r.winner]} gagnent`), h('p', null, { piege: `Les ${CAMPS[1 - r.winner]} ont révélé le mot noir.`, mots: 'Tous leurs mots sont trouvés.', depart: 'Il manque un guide ou des joueurs dans une équipe.' }[r.why])),
    boutonsFin('Nouvelle manche', 'Changer les réglages')];
  else if (r.phase === 'indice') bas = [h('div', null, h('h2', null, moiJoue && r.isGuide ? 'À toi de guider ton équipe' : `${g?.name} cherche un indice`), h('p', { class: 'note' }, moiJoue && r.isGuide ? 'Un mot, et combien de mots de la grille vont avec. Évite le noir.' : `C'est le tour des ${CAMPS[r.side]}.`)),
    moiJoue && r.isGuide && h('form', { class: 'guide', onsubmit: (e) => { e.preventDefault(); send({ t: 'game', a: 'indice', turn: r.turn, text: draft.clue || '', n: draft.n || 1 }); } },
      field('clue', { maxlength: 30, placeholder: 'Ton indice', 'aria-label': 'Ton indice', required: '' }),
      h('div', { class: 'pas' }, h('button', { type: 'button', 'aria-label': 'Un mot de moins', 'data-fk': 'moins', onclick: () => { draft.n = Math.max(1, (draft.n || 1) - 1); render(); } }, '−'), h('output', { 'aria-label': 'Nombre de mots' }, draft.n || 1), h('button', { type: 'button', 'aria-label': 'Un mot de plus', 'data-fk': 'plus', onclick: () => { draft.n = Math.min(9, (draft.n || 1) + 1); render(); } }, '+')),
      h('button', { class: 'btn' }, "Envoyer l'indice"))];
  else bas = [h('div', null, h('h2', null, `${r.clue.w}, ${r.clue.n}`), h('p', { class: 'note' }, (devine ? 'Pointe un mot, parlez-en, puis révèle-le. ' : `Les ${CAMPS[r.side]} cherchent. `) + (r.left > 1 ? `Encore ${r.left} essais.` : 'Dernier essai.'))),
    devine && h('div', { class: 'rang' }, btn("S'arrêter là", () => send({ t: 'game', a: 'stop', turn: r.turn }), 'calme', { disabled: !r.found }), btn(mien != null ? `Révéler ${r.cells[mien].w}` : 'Révéler', () => send({ t: 'game', a: 'revele', i: mien, turn: r.turn }), '', { disabled: mien == null, 'data-fk': 'revele' }))];
  return [h('div', { class: 'camps' }, camp(0), camp(1)), grille, h('div', { class: 'sous' }, bas, r.deadline > 0 && h('div', { class: 'chrono', 'data-end': r.deadline }),
    isHost() && !r.over && !who(r.guides[r.side])?.on && btn('Passer ce tour', () => send({ t: 'game', a: 'skip', turn: r.turn }), 'calme petit'))];
}
function journal() {
  const L = S.round.log; if (!L.length) return null;
  return h('section', null, h('h3', null, 'Indices donnés'), h('ul', { class: 'scores' }, [...L].reverse().map((l) => h('li', null, h('span', { class: 'marque m' + l.side, title: CAMPS[l.side] }, MARQUES[l.side]), h('span', { class: 'indice' }, h('b', null, `${l.w}, ${l.n}`), l.hits.length > 0 && h('span', { class: 'note' }, l.hits.map((x) => x.w).join(', ')))))));
}

/* ---------- Panneau de droite ---------- */
function panneau() {
  if (S.round || S.soiree) return h('aside', { class: 'panneau' }, S.round && S.game === 'mots' && journal(), S.soiree ? h('section', null, h('h3', null, 'Soirée endiablée'), h('p', { class: 'note', style: 'margin-bottom:6px' }, S.soiree.phase === 'fin' ? 'Terminée' : `Manche ${Math.min(S.soiree.n + (S.round?.over ? 0 : 1), S.soiree.total)} sur ${S.soiree.total}. Victoire : 3 points.`), tableau()) : scores(), S.round && regles(),
    isHost() && (S.soiree ? S.soiree.phase !== 'fin' : !S.round.over) && h('button', { class: 'lien', style: 'justify-self:start', onclick: () => { if (confirm(S.soiree ? 'Arrêter la soirée et revenir au salon ?' : S.round.partie ? 'Arrêter la partie et revenir aux réglages ?' : 'Arrêter la manche et revenir aux réglages ?')) send({ t: 'lobby' }); } }, S.soiree ? 'Arrêter la soirée' : S.round.partie ? 'Arrêter la partie' : 'Arrêter la manche'));
  return h('aside', { class: 'panneau' }, reglages(), ['auteur', 'soiree'].includes(S.game) && questions(), scores(), S.game !== 'soiree' && regles());
}

function scores() {
  const q = S.round?.partie, pts = (p) => (q ? q.points[p.id] || 0 : p.score); // pendant une partie en plusieurs manches, on montre ses points à elle
  const list = [...S.players].sort((a, b) => pts(b) - pts(a)), g = (S.round?.phase !== 'fin' && S.round?.gain) || {};
  return h('section', null, h('h3', null, q ? (S.round.phase === 'fin' ? 'Partie terminée' : `Manche ${Math.min(q.n + (S.round.over && S.round.winner !== 'annulee' ? 0 : 1), q.total)} sur ${q.total}`) : 'Scores de la salle'),
    h('ul', { class: 'scores' }, list.map((p) => h('li', null, h('button', { class: 'qui', 'data-fk': 'q' + p.id, title: 'Voir le profil', onclick: () => fiche(p.id) }, p.name, p.id === S.me && ' (toi)'),
      g[p.id] > 0 && h('span', { class: 'gain' }, `+${g[p.id]}`), h('span', { class: 'pts' }, pts(p)),
      isHost() && p.id !== S.me && !p.gone && h('button', { class: 'lien note', 'aria-label': `Retirer ${p.name} de la salle`, onclick: () => { if (confirm(`Retirer ${p.name} de la salle ?`)) send({ t: 'kick', id: p.id }); } }, 'Retirer')))),
    isHost() && !S.round && list.some((p) => p.score) && h('button', { class: 'lien note', onclick: () => { if (confirm('Remettre tous les scores à zéro ?')) send({ t: 'resetScores' }); } }, 'Remettre à zéro'));
}
const REGLES_GROUPE = {
    imposteur: ["Tout le monde a le même mot, sauf l'imposteur, qui a un mot proche (ou aucun, selon les réglages).", "Chacun son tour, écris un indice en un mot : assez clair pour tes alliés, assez flou pour l'imposteur.", "Avec un mot proche, personne ne sait qui est l'imposteur, même pas lui. Si tes indices détonnent, c'est peut-être toi.", "Discutez en vocal, puis votez. En cas d'égalité, l'imposteur s'en sort.", "Démasqué : 2 points pour chacun des autres. Sinon : 3 points pour lui, 1 pour ceux qui avaient vu juste.", "S'il n'avait aucun mot, il a une dernière chance de deviner le vôtre : 2 points pour lui, 1 pour les autres.", "La partie dure 5, 10 ou 15 manches, au choix de l'hôte. À la fin, le plus de points gagne."],
    dessin: ["Vous dessinez tous le même mot sur la même feuille, sauf l'imposteur.", "Chacun son tour, un seul trait, sans lever le stylo. L'encre est limitée.", "Avec un mot proche, l'imposteur dessine autre chose sans le savoir. Avec « aucun mot », il sait qu'il doit gâcher le dessin sans se faire repérer.", "Chaque joueur a sa couleur. Discutez en vocal, puis votez.", "Démasqué : 2 points pour chacun des autres. Sinon : 3 points pour lui, 1 pour ceux qui avaient vu juste.", "Après le vote, l'imposteur peut toujours tenter de trouver le mot. S'il trouve, il prend 3 points et les autres n'ont rien."],
    mots: ['Deux équipes, les Shinigami et les Quincy, cherchent leurs mots sur la grille. Seuls les guides voient à qui appartient chaque mot.', "Le guide écrit un seul mot et un nombre : combien de mots de la grille vont avec.", "Ses coéquipiers pointent un mot, en parlent, puis le révèlent. Ils ont droit à un essai de plus que le nombre annoncé.", "Un mot neutre ou adverse termine le tour. Le mot noir fait perdre la partie tout de suite.", 'La première équipe qui trouve tous ses mots gagne 2 points par joueur.', 'En vocal, le guide ne dit rien : ni oui, ni non, ni soupir.'],
    auteur: ["Une question s'affiche. Tout le monde répond en secret, en même temps.", "Les réponses apparaissent mélangées, sans nom. Attribue chacune à un joueur.", '1 point pour chaque auteur retrouvé.', "2 points si personne n'a reconnu ta réponse. Écrire comme un autre, ça paie.", 'À la fin, le plus de points gagne.'],
    telephone: ['Chacun écrit une phrase, puis la passe au suivant, qui la dessine.', 'Le suivant ne voit que le dessin et écrit ce qu\'il croit voir, et ainsi de suite.', "Quand les carnets ont fait le tour, l'hôte tourne les pages et on découvre ce qui s'est passé.", 'Donne un coup de cœur aux meilleures pages : 1 point pour leur auteur. Le plus aimé gagne.'],
    traitre: ['La plupart sont des Shinigami. Les autres sont des Quincy infiltrés, et eux se connaissent.', 'À chaque mission, le chef choisit une équipe. Tout le monde vote pour ou contre.', "Si l'équipe est acceptée, ses membres agissent en secret. Un Quincy peut saboter, un Shinigami jamais.", 'Un seul sabotage suffit à faire échouer la mission (deux à la 4e mission, à partir de 7 joueurs).', 'Trois missions réussies : les Shinigami gagnent. Trois échouées, ou cinq équipes refusées de suite : les Quincy gagnent.', "À 4 joueurs, l'infiltré est seul : il gagne dès 2 missions échouées.", '2 points pour chaque joueur du camp gagnant. Discutez, accusez, mentez.'],
    culture: ['Tout le monde répond à la même question en même temps. Chaque question vaut de 1 à 3 points selon sa difficulté.', 'Les réponses ne sont montrées qu\'à la fin : on corrige alors les questions une par une.', 'Le site propose une correction, l\'hôte a le dernier mot : il clique sur une réponse pour l\'accepter ou la refuser.', 'Pour les nombres, le plus proche gagne. Pour les listes, sépare tes réponses par des virgules.', 'Les points restent cachés jusqu\'au classement final.'],
    soiree: ['Les jeux choisis s\'enchaînent au hasard, duels éclair compris.', 'Une victoire vaut 3 points, marquer sans gagner en vaut 1.', 'À la dernière manche, celui qui a le plus de points remporte la soirée.'],
    eclair: ['Deux joueurs tirés au sort s\'affrontent dans un duel très court.', 'Les autres parient sur le gagnant.', 'Le gagnant prend 3 points, un bon pari en vaut 1.'],
};
function regles() {
  const R = REGLES_GROUPE[S.game] || [];
  return h('details', { ontoggle: (e) => { if (e.target.isConnected) rulesOpen = e.target.open; }, open: rulesOpen ? '' : null }, h('summary', { style: 'font-weight:700;cursor:pointer' }, 'Comment on joue'), h('ol', { class: 'regles', style: 'margin-top:9px' }, R.map((x) => h('li', null, x))));
}
function reglages() {
  const s = S.settings, off = !isHost(), set = (o) => send({ t: 'settings', settings: o });
  const seg = (label, key, opts) => h('fieldset', { class: 'choix' }, h('legend', null, label), h('div', { class: 'seg' }, opts.map(([v, l]) => h('button', { type: 'button', 'data-fk': key + v, disabled: off, 'aria-pressed': String(s[key] === v), onclick: () => set({ [key]: v }) }, l))));
  const tete = [h('h3', { style: 'margin:0' }, 'Réglages'), off && h('p', { class: 'note' }, `C'est ${who(S.hostId)?.name} qui règle la partie.`)];
  const bloc = (...k) => h('section', { style: 'display:grid;gap:14px' }, tete, k);
  if (S.game === 'auteur') return bloc(seg('Questions par partie', 'total', [[3, '3'], [5, '5'], [8, '8']]), seg('Temps pour répondre', 'timer', [[0, 'Libre'], [60, '1 min'], [120, '2 min']]),
    h('fieldset', { class: 'choix' }, h('legend', null, 'Questions'), h('div', { class: 'cases' }, S.options.packs.map((k) => h('label', null, h('input', { type: 'checkbox', 'data-fk': 'p' + k.id, disabled: off, checked: s.packs.includes(k.id), onchange: (e) => set({ packs: e.target.checked ? [...s.packs, k.id] : s.packs.filter((x) => x !== k.id) }) }), k.id === 'perso' ? `Vos questions (${S.players.reduce((n, p) => n + p.questions, 0)})` : k.name)))));
  if (S.game === 'soiree') return bloc(seg('Nombre de manches', 'total', [[3, '3'], [5, '5'], [8, '8'], [12, '12']]),
    h('fieldset', { class: 'choix' }, h('legend', null, 'Jeux de la soirée'), h('div', { class: 'cases' }, Object.entries(JEUX_TOUS).filter(([k]) => k !== 'soiree').map(([k, j]) => h('label', null, h('input', { type: 'checkbox', 'data-fk': 'p' + k, disabled: off, checked: s.jeux.includes(k), onchange: (e) => set({ jeux: e.target.checked ? [...s.jeux, k] : s.jeux.filter((x) => x !== k) }) }), j.nom)))),
    h('p', { class: 'note' }, 'Chaque jeu garde ses réglages, sauf « Qui a écrit ça ? », limité à 3 questions, et « Culture G », limité à 5. Une victoire vaut 3 points, marquer sans gagner en vaut 1.'));
  if (S.game === 'culture') return bloc(seg('Nombre de questions', 'total', [[10, '10'], [20, '20'], [30, '30'], [40, '40']]), seg('Temps par question', 'timer', [[15, '15 s'], [30, '30 s'], [45, '45 s'], [60, '1 min']]),
    h('fieldset', { class: 'choix' }, h('legend', null, 'Thèmes'), h('div', { class: 'cases' }, S.options.packs.map((k) => h('label', null, h('input', { type: 'checkbox', 'data-fk': 'p' + k.id, disabled: off, checked: s.packs.includes(k.id), onchange: (e) => set({ packs: e.target.checked ? [...s.packs, k.id] : s.packs.filter((x) => x !== k.id) }) }), k.name)))));
  if (S.game === 'telephone') return bloc(seg('Temps par page', 'timer', [[0, 'Libre'], [60, '1 min'], [90, '1 min 30'], [120, '2 min']]));
  if (S.game === 'traitre') return bloc(h('div', null, seg('Votes', 'votes', [['publics', 'Publics'], ['secrets', 'Secrets']]), h('p', { class: 'note', style: 'margin-top:5px' }, s.votes === 'publics' ? 'Après chaque vote, on voit qui était pour ou contre.' : 'On ne voit que le résultat. Plus dur pour les Shinigami.')));
  if (S.game === 'mots') return h('section', { style: 'display:grid;gap:14px' }, tete, seg('Temps par tour', 'timer', [[0, 'Libre'], [60, '1 min'], [120, '2 min']]));
  return h('section', { style: 'display:grid;gap:14px' }, tete,
    h('div', null, seg("Ce que reçoit l'imposteur", 'mode', [['proche', 'Un mot proche'], ['vide', 'Aucun mot']]),
      h('p', { class: 'note', style: 'margin-top:5px' }, s.mode === 'vide' ? S.game === 'dessin' ? "Il sait qu'il est l'imposteur et doit gâcher le dessin sans se trahir." : "Il sait qu'il est l'imposteur et doit bluffer." : "Il ne sait pas qu'il est l'imposteur. Personne ne sait, en fait.")),
    S.game === 'imposteur' && seg('Nombre de manches', 'manches', [[5, '5'], [10, '10'], [15, '15']]),
    seg('Imposteurs', 'impostors', [[1, '1'], [2, '2 (dès 5 joueurs)']]), seg(S.game === 'dessin' ? 'Traits par joueur' : "Tours d'indices", 'turns', [[1, '1'], [2, '2'], [3, '3']]), seg(S.game === 'dessin' ? 'Temps par trait' : 'Temps par indice', 'timer', [[0, 'Libre'], [30, '30 s'], [60, '1 min']]),
    h('fieldset', { class: 'choix' }, h('legend', null, 'Listes de mots'), h('div', { class: 'cases' },
      S.options.packs.filter((k) => k.id !== 'perso').map((k) => h('label', null, h('input', { type: 'checkbox', 'data-fk': 'p' + k.id, disabled: off, checked: s.packs.includes(k.id), onchange: (e) => set({ packs: e.target.checked ? [...s.packs, k.id] : s.packs.filter((x) => x !== k.id) }) }), k.name)),
      s.mode === 'vide' && h('label', { style: 'margin-top:7px' }, h('input', { type: 'checkbox', 'data-fk': 'theme', disabled: off, checked: s.theme, onchange: (e) => set({ theme: e.target.checked }) }), "Donner le thème à l'imposteur"))));
}
function questions() {
  const me = who(S.me);
  if (!editQuestions) return h('section', null, h('h3', null, 'Vos questions à vous'), h('p', { class: 'note', style: 'margin-bottom:9px' }, me.questions ? `Tu en as ajouté ${me.questions}. Les autres les découvriront en jouant.` : 'Elles se mélangent aux autres dans « Qui a écrit ça ? ».'), btn(me.questions ? 'Modifier mes questions' : 'Ajouter mes questions', () => { draft.questions = local.get('questions') || ''; editQuestions = true; render(); document.getElementById('questions').focus(); }, 'calme petit'));
  return h('section', null, h('label', { class: 'champ' }, 'Vos questions à vous', h('textarea', { id: 'questions', value: draft.questions || '', placeholder: 'Que ferait {J} avec une machine à remonter le temps ?', oninput: (e) => { draft.questions = e.target.value; } })),
    h('p', { class: 'note', style: 'margin:6px 0 9px' }, 'Une par ligne. Écris {J} pour mettre le pseudo d\'un joueur au hasard.'),
    btn('Enregistrer mes questions', () => { local.set('questions', draft.questions || ''); send({ t: 'questions', text: draft.questions || '' }); editQuestions = false; render(); }, 'petit'));
}

function tick() {
  for (const el of document.querySelectorAll('.chrono')) {
    const s = Math.max(0, Math.ceil((+el.dataset.end - Date.now() - skew) / 1000));
    // À la dernière seconde, on envoie ce que tu as commencé à écrire.
    if (s === 0 && S?.round?.speaker === S?.me && (draft.clue || '').trim() && sentLate !== S.round.id + S.round.turn) { sentLate = S.round.id + S.round.turn; send({ t: 'game', a: 'clue', turn: S.round.turn, text: draft.clue }); }
    if (s === 0 && S?.game === 'dessin' && S.round?.speaker === S.me && trait.length && sentLate !== S.round.id + S.round.turn) { sentLate = S.round.id + S.round.turn; send({ t: 'game', a: 'clue', turn: S.round.turn, pts: trait }); }
    if (s === 0 && S?.round && NOUVEAUX[S.game] && S.round.inRound && !S.round.prets.includes(S.me) && sentLate !== S.round.id + S.round.turn) { sentLate = S.round.id + S.round.turn; rendre(true); }
    if (s > 0 && s <= 5 && dernierTic !== el.dataset.end + s) { dernierTic = el.dataset.end + s; Sons.jouer('tic'); }
    el.textContent = s + ' s'; el.classList.toggle('urgent', s <= 10);
  }
}

/* ---------- Paramètres et profils (fenêtres posées au-dessus de la page) ---------- */
function fenetre(titre, ...kids) {
  const d = h('dialog', { 'aria-label': titre, onclose: () => d.remove(), onclick: (e) => { if (e.target === d) d.close(); } },
    h('div', { class: 'fen' }, h('div', { class: 'tete' }, h('h2', null, titre), h('button', { type: 'button', class: 'btn calme petit', onclick: () => d.close() }, 'Fermer')), kids));
  document.body.append(d); d.showModal(); return d;
}
const portrait = (src, name, cls = '') => h('span', { class: 'portrait ' + cls, 'aria-hidden': 'true' }, src ? h('img', { src, alt: '' }) : [...(name || '?')][0].toUpperCase());
function boutonParam() {
  return h('div', { class: 'outils-nav' }, h('button', { type: 'button', class: 'param', 'data-fk': 'param', 'aria-label': 'Mon profil', onclick: () => (S || D || needName || nomDuel ? editerProfil() : allerPage('profil')) }, portrait(profil().avatar, compte?.pseudo || local.get('pseudo')), h('span', null, compte ? compte.pseudo : 'Profil')),
    h('button', { type: 'button', class: 'engrenage', 'data-fk': 'reglages', 'aria-label': 'Paramètres', title: 'Paramètres', onclick: parametres }, (() => { const g = svg('svg', { viewBox: '0 0 24 24' }); g.append(svg('path', { d: 'M4 7h9M19 7h1M4 17h1M11 17h9' }), svg('circle', { cx: 16, cy: 7, r: 2.6 }), svg('circle', { cx: 8, cy: 17, r: 2.6 })); return g; })()));
}
function chiffres(s) {
  s = { ...NOSTATS, ...s };
  const pct = s.played ? Math.round((100 * s.won) / s.played) + ' %' : '0 %';
  return h('dl', { class: 'chiffres' }, [['Victoires', s.won], ['Manches jouées', s.played], ['Taux de victoire', pct], ["Victoires en imposteur ou traître", `${s.impWon} sur ${s.imp}`], ['Meilleure série', s.record ?? null], ['Points gagnés', s.points]].filter(([, v]) => v !== null)
    .map(([k, v]) => h('div', null, h('dt', null, k), h('dd', null, v))));
}
function fiche(id) {
  if (id === S.me) return editerProfil();
  const p = who(id); if (p) p.compte ? voirJoueur(p.name) : ficheDe(p);
}
function ficheDe(p) {
  fenetre(p.name ?? p.pseudo, h('div', { class: 'identite' }, portrait(p.avatar && '/photo/' + p.avatar, p.name ?? p.pseudo, 'grand'), h('p', null, p.bio || 'Pas encore de bio.')), grade(p.rang), chiffres(p.stats), p.badges && badges(p.badges));
}
function grade(r) {
  if (!r) return null;
  const part = r.suite ? (100 * (r.xp - r.depuis)) / (r.suite.xp - r.depuis) : 100;
  return h('div', { class: 'grade' }, h('span', { class: 'sceau', 'aria-hidden': 'true' }, r.kanji), h('div', null, h('b', null, r.nom), h('div', { class: 'jauge' }, h('i', { style: `width:${part}%` })),
    h('span', { class: 'note' }, r.suite ? `${r.suite.xp - r.xp} points avant ${r.suite.nom}. Manche jouée : 1, gagnée : 3. Duel : 1 et 2.` : 'Le plus haut rang. Respect.')));
}
function badges(ids) {
  return h('section', null, h('h3', null, `Badges (${ids.length} sur ${CATALOGUE.badges.length})`), h('ul', { class: 'badges' }, [...CATALOGUE.badges].sort((a, b) => ids.includes(b.id) - ids.includes(a.id)).map((b) =>
    h('li', { class: ids.includes(b.id) ? 'acquis' : null }, h('span', { class: 'sceau', 'aria-hidden': 'true' }, b.kanji), h('div', null, h('b', null, b.nom), h('span', { class: 'note' }, b.desc + (ids.includes(b.id) ? '' : ' (à débloquer)')))))));
}
// Une petite annonce par badge ou par rang gagné, l'une après l'autre.
let fetes = [];
function feter({ badges: ids, rang }) {
  const L = ids.map((id) => CATALOGUE.badges.find((b) => b.id === id)).filter(Boolean).map((b) => ['Badge débloqué', b.kanji, b.nom, b.desc]);
  if (rang) L.push(['Nouveau rang', rang.kanji, rang.nom, 'Ton rang est visible par toute la salle.']);
  const vide = !fetes.length; fetes.push(...L); if (vide && fetes.length) setTimeout(montrer, 2600); // après la révélation de la manche
}
function montrer() {
  if (!fetes.length) return;
  const [quoi, k, nom, desc] = fetes[0], box = document.getElementById('fete');
  box.replaceChildren(h('div', { class: 'annonce-gain' }, h('span', { class: 'sceau', 'aria-hidden': 'true' }, k), h('div', null, h('span', { class: 'note' }, quoi), h('b', null, nom), h('span', { class: 'note' }, desc))));
  Sons.jouer('gain');
  setTimeout(() => { box.replaceChildren(); fetes.shift(); setTimeout(montrer, 250); }, 5000);
}
// Recadre au centre et réduit la photo avant de l'envoyer : elle pèse quelques Ko.
async function reduire(file, W = 224, H = 224, max = 55000) {
  const img = await createImageBitmap(file), c = document.createElement('canvas'), z = Math.max(W / img.width, H / img.height), w = img.width * z, ht = img.height * z;
  c.width = W; c.height = H;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
  g.drawImage(img, (W - w) / 2, (H - ht) / 2, w, ht);
  for (const q of [.85, .7, .5, .35]) { const u = c.toDataURL('image/jpeg', q); if (u.length < max) return u; }
  throw new Error('photo trop lourde');
}
function quitterCompte() { for (const k of ['pseudo', 'profil']) local.del(k); location.reload(); }

const secret = (id, label, neuf) => { const i = h('input', { type: 'password', id, required: '', minlength: neuf ? 8 : null, maxlength: 200, autocomplete: neuf ? 'new-password' : 'current-password' }); return [i, h('label', { class: 'champ' }, label, i)]; };
// Un formulaire dans une fenêtre, avec son message d'erreur et un seul envoi à la fois.
function formulaire(titre, champs, bouton, envoi, ...apres) {
  const info = h('p', { class: 'erreur', role: 'alert' }), b = h('button', { class: 'btn' }, bouton);
  const d = fenetre(titre, h('form', { class: 'profil', onsubmit: async (e) => { e.preventDefault(); if (b.disabled) return; b.disabled = true; info.textContent = ''; try { await envoi(d); } catch (x) { info.textContent = x.message; } b.disabled = false; } }, champs, info, b), apres);
  return d;
}
function fenetreCompte(mode) {
  const nom = h('input', { type: 'text', id: 'c-nom', required: '', minlength: 2, maxlength: 16, autocomplete: 'username', value: (draft.pseudo || local.get('pseudo') || '').trim() });
  const pseudo = h('label', { class: 'champ' }, 'Pseudo', nom), lien = (m, t) => h('button', { type: 'button', class: 'lien', onclick: () => { d.close(); fenetreCompte(m); } }, t);
  let d;
  if (mode === 'inscription') {
    const [mdp, c] = secret('c-mdp', 'Mot de passe (8 caractères ou plus)', true);
    d = formulaire('Créer un compte', [pseudo, c], 'Créer mon compte', async (f) => {
      const { bio, avatar } = profil();
      const o = await api('inscription', { pseudo: nom.value, mdp: mdp.value, bio, photo: avatar });
      entrer(o.compte); local.del('profil'); f.close(); reconnecter(); render(); codeSecours(o.code);
    }, lien('connexion', "J'ai déjà un compte"));
  } else if (mode === 'connexion') {
    const [mdp, c] = secret('c-mdp', 'Mot de passe');
    d = formulaire('Se connecter', [pseudo, c], 'Se connecter', async (f) => {
      const o = await api('connexion', { pseudo: nom.value, mdp: mdp.value });
      entrer(o.compte); f.close(); reconnecter(); render(); toast(`Content de te revoir, ${o.compte.pseudo}.`);
    }, h('div', { class: 'rang' }, lien('inscription', 'Créer un compte'), lien('secours', 'Mot de passe oublié ?')));
  } else {
    const [mdp, c] = secret('c-mdp', 'Nouveau mot de passe (8 caractères ou plus)', true), code = h('input', { type: 'text', id: 'c-code', required: '', autocomplete: 'off', placeholder: 'XXXX-XXXX-XXXX' });
    d = formulaire('Mot de passe oublié', [h('p', null, 'Utilise le code de secours reçu à la création de ton compte.'), pseudo, h('label', { class: 'champ' }, 'Code de secours', code), c], 'Changer mon mot de passe', async (f) => {
      const o = await api('secours', { pseudo: nom.value, code: code.value, mdp: mdp.value });
      entrer(o.compte); f.close(); reconnecter(); render(); toast('Mot de passe changé. Tu es connecté.');
    }, lien('connexion', 'Retour à la connexion'));
  }
}
function codeSecours(code) {
  const d = fenetre('Ton compte est prêt', h('p', null, "Note ce code de secours quelque part. C'est le seul moyen de retrouver ton compte si tu oublies ton mot de passe, et il ne s'affichera plus."),
    h('p', { class: 'secours' }, code), h('div', { class: 'rang' }, btn('Copier le code', async () => { try { await navigator.clipboard.writeText(code); toast('Code copié.'); } catch { toast('Copie impossible ici. Note-le à la main.'); } }, 'calme'), btn("C'est noté", () => d.close())));
}
function supprimerCompte() {
  const [mdp, c] = secret('c-mdp', 'Ton mot de passe');
  formulaire('Supprimer ton compte', [h('p', null, 'Ton profil et tes statistiques seront effacés pour toujours.'), c], 'Supprimer pour toujours', async () => { await api('suppression', { mdp: mdp.value }); quitterCompte(); });
}

