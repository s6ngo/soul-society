'use strict';
/* ---------- Culture G : tout le monde répond, puis on corrige ensemble ---------- */
// Un drapeau se décrit en une ligne : forme, couleurs, puis proportions ou étoile (voir games/culture-questions.js).
function drapeauSvg(code) {
  const [base, plus = ''] = code.split(' / '), [f, ...c] = base.split(' '), o = plus.split(' '), W = 300, H = 200, rect = (x, y, w, h2, fill) => svg('rect', { x, y, width: w, height: h2, fill }), K = [];
  const etoile = (x, y, r, fill) => svg('polygon', { fill, points: Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.382 : r; return `${(x + q * Math.cos(a)).toFixed(1)},${(y + q * Math.sin(a)).toFixed(1)}`; }).join(' ') });
  if (f === 'v') c.forEach((x, i) => K.push(rect((W * i) / c.length, 0, W / c.length + 1, H, x)));
  if (f === 'h') c.forEach((x, i) => K.push(rect(0, (H * i) / c.length, W, H / c.length + 1, x)));
  if (f === 'b') { const t = o.map(Number), s = t.reduce((a, b) => a + b, 0); let y = 0; c.forEach((x, i) => { const h2 = (H * t[i]) / s; K.push(rect(0, y, W, h2 + 1, x)); y += h2; }); }
  if (f === 'n') { K.push(rect(0, 0, W, H, c[0]), rect(84, 0, 44, H, c[1]), rect(0, 78, W, 44, c[1])); if (c[2]) K.push(rect(95, 0, 22, H, c[2]), rect(0, 89, W, 22, c[2])); }
  if (f === 'r') K.push(rect(0, 0, W, H, c[0]), svg('circle', { cx: c[2] ? 135 : 150, cy: 100, r: 60, fill: c[1] }));
  if (f === 's') K.push(rect(0, 0, W, H, c[0]), rect(131, 38, 38, 124, c[1]), rect(88, 81, 124, 38, c[1]));
  if (f === 't') K.push(rect(0, 0, W, H / 2, c[0]), rect(0, H / 2, W, H / 2, c[1]), svg('polygon', { points: '0,0 150,100 0,200', fill: c[2] }));
  if (o[0] === '*') K.push(etoile(150, o[3] ? 106 : 103, o[3] ? 62 : 32, o[2]));
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, class: 'drapeau-q', role: 'img', 'aria-label': 'Drapeau à reconnaître' }, ...K);
}
const CONSIGNES = { lettres: 'Remets les lettres dans l\'ordre.', nombre: 'Le plus proche gagne.', liste: 'Sépare tes réponses par des virgules.', emoji: 'Devine ce que racontent les émojis.' };
function enonce(q) {
  return [h('h2', { class: 'question' }, q.type === 'lettres' ? `Lettres mélangées : ${q.q}` : q.q),
    q.type === 'emoji' && h('div', { class: 'emojis-q' }, q.montre), q.type === 'drapeau' && drapeauSvg(q.montre),
    q.type === 'lettres' && h('div', { class: 'lettres-q', role: 'img', 'aria-label': 'Lettres : ' + [...q.montre].join(', ') }, [...q.montre].map((l) => h('i', null, l)))];
}
function centreCulture() {
  const r = S.round;
  if (r.over) return fin(gagneTitre(), r.annulee ? 'Il ne reste pas assez de joueurs.' : null, podium());
  const q = r.question, pret = r.prets.includes(S.me), host = isHost();
  const tete = h('div', { class: 'entete-q' }, h('span', { class: 'note' }, `${r.phase === 'correction' ? 'Correction' : 'Question'} ${r.n + 1} sur ${r.total}, ${q.theme}`), h('span', { class: 'points-q p' + q.pts }, q.pts > 1 ? `${q.pts} points` : '1 point'));
  if (r.phase === 'question') {
    const repondre = (text) => jeu('repondre', { text }), boutons = q.type === 'vf' ? ['Vrai', 'Faux'] : q.choix;
    // Le curseur est déjà dans la case à chaque nouvelle question, sans voler celui du chat.
    if (r.inRound && !pret && !boutons && innerWidth > 800) setTimeout(() => { const a = document.activeElement; if ((!a || a === document.body) && !document.querySelector('dialog[open]')) document.getElementById('rep')?.focus(); }, 0);
    return [tete, enonce(q), chrono(), !r.inRound ? h('p', null, 'Tu joues à la prochaine partie.')
      : pret ? [r.mien ? h('p', { class: 'ma-reponse' }, r.mien) : h('p', null, 'Tu as passé cette question.'), attente('')]
        : boutons ? h('div', { class: 'choix-q' }, boutons.map((x) => h('button', { type: 'button', 'data-fk': 'cx' + x, onclick: () => repondre(x) }, x)))
          : h('form', { class: 'large', onsubmit: (e) => { e.preventDefault(); rendre(); } }, field('rep', { maxlength: 120, placeholder: q.type === 'nombre' ? (q.unite ? `Un nombre (${q.unite})` : 'Un nombre') : q.type === 'liste' ? `${q.combien} réponses` : 'Ta réponse', 'aria-label': 'Ta réponse', inputmode: q.type === 'nombre' ? 'decimal' : 'text', required: '' }), h('button', { class: 'btn' }, 'Valider')),
      !pret && CONSIGNES[q.type] && h('p', { class: 'note' }, CONSIGNES[q.type]),
      h('div', { class: 'rang' }, r.inRound && (pret ? btn('Modifier ma réponse', () => { draft.rep = r.mien || ''; jeu('modifier'); }, 'calme petit') : btn('Je ne sais pas', () => jeu('passer'), 'calme petit')), forcer('Question suivante'))];
  }
  const copie = (c) => {
    const corps = [h('span', null, h('span', { class: 'note' }, who(c.id)?.name ?? 'Parti', c.id === S.me && ' (toi)'), h('b', null, c.text ?? 'Pas de réponse')), c.text !== null && h('em', null, c.ok ? `Juste, +${q.pts}` : 'Faux')];
    return host && c.text !== null ? h('button', { type: 'button', class: 'copie' + (c.ok ? ' ok' : ''), 'data-fk': 'ju' + c.id, 'aria-pressed': String(c.ok), title: c.ok ? 'Cliquer pour refuser' : 'Cliquer pour accepter', onclick: () => jeu('juger', { id: c.id }) }, corps) : h('div', { class: 'copie' + (c.ok ? ' ok' : '') }, corps);
  };
  return [tete, enonce(q), h('div', { class: 'bonne-rep' }, h('span', null, q.type === 'liste' ? 'Par exemple' : 'La réponse'), h('strong', null, q.type === 'nombre' ? `${Number(r.reponse).toLocaleString('fr-FR', { useGrouping: Number(r.reponse) > 9999 })} ${q.unite || ''}` : r.reponse)), r.info && h('p', { class: 'note' }, r.info),
    h('div', { class: 'copies' }, r.copies.map(copie)), h('p', { class: 'note' }, host ? 'Clique sur une réponse pour l\'accepter ou la refuser.' : `${who(S.hostId)?.name} corrige et passe à la suite.`),
    host && h('div', { class: 'rang' }, btn('Précédente', () => jeu('avant'), 'calme', { disabled: !r.n }), btn(r.n + 1 >= r.total ? 'Voir le classement' : 'Correction suivante', () => jeu('suite')))];
}
