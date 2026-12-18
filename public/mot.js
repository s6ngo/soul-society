'use strict';
/* ---------- Le mot du jour : un jeu solo, le même mot pour tout le monde, jusqu'à minuit ---------- */
let mj = null, saisieMot = '', motEnvoi = false, motAnime = -1, motFin = 0, motErreur = '', motRefus = false, reglesMot = false;
const COULEURS_MOT = ['absente', 'ailleurs', 'bien placée'], CLAVIER_MOT = ['azertyuiop', 'qsdfghjklm', 'wxcvbn'];

// Sans compte, les essais du jour restent dans ce navigateur.
const motInvite = () => { try { const o = JSON.parse(local.get('mot')); return o && Array.isArray(o.essais) ? o : null; } catch { return null; } };
function recevoirMot(o) {
  if (!compte) {
    const g = motInvite();
    if (!o.essais.length && g?.num === o.num) o = { ...o, essais: g.essais, fini: g.fini, gagne: g.gagne, mot: g.mot };
    else if (o.essais.length) local.set('mot', JSON.stringify({ num: o.num, essais: o.essais, fini: o.fini, gagne: o.gagne, mot: o.mot }));
  }
  mj = o; motFin = Date.now() + o.reste * 1000; motErreur = '';
}
async function chargerMot() {
  try { recevoirMot(await api('mot')); } catch (x) { motErreur = x.message; }
  if ((page === 'mot' || page === 'jouer') && !S && !D && !needName && !nomDuel) render();
}
async function validerMot() {
  if (!mj || mj.fini || motEnvoi) return;
  if (saisieMot.length < 5) return refuserMot('Il manque des lettres.');
  motEnvoi = true;
  try {
    recevoirMot(await api('mot', { num: mj.num, mot: saisieMot, essais: compte ? undefined : mj.essais.map((e) => e.mot) }));
    saisieMot = ''; motAnime = mj.essais.length - 1;
    if (mj.fini) Sons.jouer(mj.gagne ? 'victoire' : 'defaite'); else Sons.jouer('valide');
    if (page === 'mot' && !S && !D) render();
    motAnime = -1;
  } catch (x) { refuserMot(x.message); } finally { motEnvoi = false; }
}
function refuserMot(m) { toast(m); motRefus = true; render(); motRefus = false; }
function toucheMot(k) {
  if (!mj || mj.fini || motEnvoi) return;
  if (k === 'ok') return validerMot();
  if (k === 'effacer') saisieMot = saisieMot.slice(0, -1); else if (saisieMot.length < 5) saisieMot += k; else return;
  render();
}
window.addEventListener('keydown', (e) => {
  if (page !== 'mot' || S || D || needName || nomDuel || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
  const a = document.activeElement;
  if (a && /^(INPUT|TEXTAREA)$/.test(a.tagName)) return;
  if (e.key === 'Enter') { if (a?.closest?.('button, a, summary')) return; e.preventDefault(); return toucheMot('ok'); } // Entrée sur un bouton garde son rôle normal
  if (e.key === 'Backspace') { e.preventDefault(); return toucheMot('effacer'); }
  const l = e.key.length === 1 ? e.key.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase() : '';
  if (/^[a-z]$/.test(l)) toucheMot(l);
});

const casesMot = (c, cls = '') => h('span', { class: 'mini-mot ' + cls, 'aria-hidden': 'true' }, c.map((x) => h('i', { class: 'm' + x })));
function etatMot() {
  if (!mj) return 'Un nouveau mot à trouver chaque jour.';
  if (mj.gagne) return `Trouvé en ${mj.essais.length} essai${mj.essais.length > 1 ? 's' : ''}. Le prochain arrive à minuit.`;
  if (mj.fini) return 'Raté pour aujourd\'hui. Le prochain arrive à minuit.';
  return mj.essais.length ? `En cours, il te reste ${6 - mj.essais.length} essai${mj.essais.length < 5 ? 's' : ''}.` : 'Le mot d\'aujourd\'hui t\'attend.';
}
const carteMot = () => h('button', { type: 'button', class: 'carte-jeu mot-jour', 'data-fk': 'motjour', onclick: () => allerPage('mot') }, casesMot(mj?.essais.length ? mj.essais.at(-1).c : [2, 0, 1, 0, 2]), h('span', null, h('b', null, 'Mot du jour'), h('span', null, etatMot())));

function pageMot() {
  const tete = h('div', { class: 'titre-page' }, h('h1', null, 'Mot du jour'), h('p', null, mj ? `N° ${mj.num}, le même pour tout le monde` : ''));
  if (!mj) return [tete, h('p', { class: motErreur ? 'erreur' : 'note' }, motErreur || 'Chargement…'), motErreur && btn('Réessayer', chargerMot, 'calme')];
  const lettres = {};
  for (const e of mj.essais) [...e.mot].forEach((l, i) => { lettres[l] = Math.max(lettres[l] ?? 0, e.c[i]); });
  const rangee = (i) => {
    const e = mj.essais[i], ici = i === mj.essais.length && !mj.fini, mot = e ? e.mot : ici ? saisieMot : '';
    return h('div', { class: 'rangee-mot' + (i === motAnime ? ' devoile' : '') + (ici && motRefus ? ' refus' : ''), role: 'img', 'aria-label': e ? `Essai ${i + 1} : ` + [...e.mot].map((l, k) => `${l.toUpperCase()} ${COULEURS_MOT[e.c[k]]}`).join(', ') : ici && mot ? `En cours : ${mot.toUpperCase()}` : `Essai ${i + 1}, vide` },
      [0, 1, 2, 3, 4].map((k) => h('span', { class: (e ? 'm' + e.c[k] : mot[k] ? 'plein' : '') + (ici && k === mot.length - 1 ? ' frappe' : ''), style: i === motAnime ? `--k:${k}` : null }, (mot[k] || '').toUpperCase())));
  };
  const touche = (k, nom, cls = '') => h('button', { type: 'button', class: cls + (lettres[k] === undefined ? '' : ' m' + lettres[k]), 'data-fk': 'kb' + k, 'aria-label': nom + (lettres[k] === undefined ? '' : ', ' + COULEURS_MOT[lettres[k]]), onpointerdown: (e) => e.preventDefault(), onclick: (e) => { if (e.detail) e.currentTarget.blur(); toucheMot(k); } }, k === 'ok' ? 'Valider' : k === 'effacer' ? 'Effacer' : k.toUpperCase());
  const clavier = h('div', { class: 'clavier-mot', role: 'group', 'aria-label': 'Clavier' }, CLAVIER_MOT.map((L, i) => h('div', null, i === 2 && touche('effacer', 'Effacer', 'longue'), [...L].map((l) => touche(l, l.toUpperCase())), i === 2 && touche('ok', 'Valider', 'longue ok'))));
  const s = mj.stats, max = s && Math.max(1, ...s.rep);
  return [tete, h('div', { class: 'jeu-mot' },
    h('div', { class: 'grille-mot' }, [0, 1, 2, 3, 4, 5].map(rangee)),
    mj.fini ? h('div', { class: 'fin-mot', role: 'status' }, h('h2', null, mj.gagne ? ['Du premier coup !', 'Incroyable', 'Très fort', 'Bien joué', 'Pas mal', 'De justesse'][mj.essais.length - 1] : 'Raté'), h('p', null, 'Le mot était ', h('b', null, mj.mot.toUpperCase()), '.'),
      h('p', { class: 'note' }, 'Prochain mot dans ', h('span', { class: 'compte-mot' }, attenteMot())), btn('Copier mon résultat', partagerMot)) : clavier),
    s ? h('section', null, h('h2', null, 'Tes statistiques'), statsMot(s, max, mj.gagne ? mj.essais.length : 0)) : h('p', { class: 'note invite-mot' }, 'Tu joues sans compte : ta série de jours n\'est pas gardée. ', h('button', { type: 'button', class: 'lien', onclick: () => fenetreCompte('inscription') }, 'Créer un compte')),
    mj.joueurs.length > 0 && h('section', null, h('h2', null, 'Aujourd\'hui'), h('div', { class: 'lignes' }, mj.joueurs.map((j) => h('div', { class: 'ligne' }, h('button', { type: 'button', class: 'joueur-l', onclick: () => voirJoueur(j.pseudo) }, portrait(j.avatar && '/photo/' + j.avatar, j.pseudo), h('span', null, h('b', null, j.pseudo), h('span', { class: 'note' }, j.gagne ? `Trouvé en ${j.n}` : 'Pas trouvé'))), j.c && h('span', { class: 'motif-mot' }, j.c.map((c) => casesMot(c, 'petit'))))))),
    h('details', { class: 'regles-mot', open: reglesMot ? '' : null, ontoggle: (e) => { if (e.target.isConnected) reglesMot = e.target.open; } }, h('summary', null, 'Comment on joue'), h('ol', { class: 'regles' }, ['Trouve le mot de 5 lettres en 6 essais. Il change tous les jours à minuit, heure de Paris.', 'Vert : la lettre est bien placée. Jaune : elle est dans le mot, mais ailleurs. Gris : elle n\'y est pas.', 'Les accents ne comptent pas : « forêt » s\'écrit FORET.', 'Le mot à trouver est toujours un mot courant, jamais un nom propre.'].map((x) => h('li', null, x))))];
}
function statsMot(s, max = Math.max(1, ...s.rep), n = 0) {
  const bloc = (x, t) => h('div', { class: 'chiffre' }, h('b', null, x), h('span', null, t));
  return h('div', { class: 'pile' }, h('div', { class: 'chiffres-g' }, bloc(s.joue, s.joue > 1 ? 'mots joués' : 'mot joué'), bloc(s.joue ? Math.round((100 * s.gagnes) / s.joue) + ' %' : '–', 'trouvés'), bloc(s.serie, s.serie > 1 ? 'jours de suite' : 'jour de suite'), bloc(s.record, 'meilleure série')),
    s.gagnes > 0 && h('div', { class: 'rep-mot', role: 'img', 'aria-label': 'Nombre d\'essais : ' + s.rep.map((x, i) => `en ${i + 1}, ${x} fois`).join(', ') }, s.rep.map((x, i) => h('div', null, h('span', null, i + 1), h('i', { class: n === i + 1 ? 'ici' : null, style: `width:${Math.max(7, (100 * x) / max)}%` }, x)))));
}
function partagerMot() {
  const t = `Soul Society, mot du jour n° ${mj.num} : ${mj.gagne ? mj.essais.length : 'X'}/6\n` + mj.essais.map((e) => e.c.map((x) => ['⬛', '🟨', '🟩'][x]).join('')).join('\n');
  navigator.clipboard.writeText(t).then(() => toast('Résultat copié, sans dévoiler le mot.'), () => fenetre('Ton résultat', h('textarea', { readonly: '', value: t, rows: 8, 'aria-label': 'Ton résultat' })));
}
function attenteMot() { const s = Math.max(0, Math.ceil((motFin - Date.now()) / 1000)), d = (x) => String(x).padStart(2, '0'); return `${Math.floor(s / 3600)} h ${d(Math.floor(s / 60) % 60)} min ${d(s % 60)} s`; }
// À minuit, le nouveau mot arrive tout seul, même si la page est restée ouverte.
setInterval(() => {
  const el = document.querySelector('.compte-mot'); if (el) el.textContent = attenteMot();
  if (mj && Date.now() > motFin + 1500) { motFin = Date.now() + 60000; saisieMot = ''; chargerMot(); }
}, 1000);
