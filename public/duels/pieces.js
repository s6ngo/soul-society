'use strict';
// Les pièces d'échecs, dessinées pour ce site : Shinigami en kimono noir, Quincy en uniforme blanc, et un jeu classique.
// Chaque pièce garde le signe de sa pièce d'origine (créneaux, cheval, pointe, couronne) pour se lire d'un coup d'œil.
const Pieces = (() => {
  const C = {
    b: { robe: '#1c1f2c', bord: '#06070c', col: '#ffffff', acc: '#d8324f', cheveu: '#3b4058', peau: '#f3cfac', fer: '#e7b93c' },
    w: { robe: '#fbfcff', bord: '#1d2130', col: '#3f55d6', acc: '#3f55d6', cheveu: '#8a5a36', peau: '#f7d9bb', fer: '#e7b93c' },
  };
  const P = (d, f, b, w = 3, x = '') => `<path d="${d}" fill="${f}" stroke="${b}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round" ${x}/>`;
  const O = (x, y, r, f, b, w = 3) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="${b}" stroke-width="${w}"/>`;
  const T = (d, c, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const socle = (c, l = 30) => P(`M${50 - l} 92q0-8 8-8h${2 * l - 16}q8 0 8 8Z`, c.robe, c.bord);
  // Le corps : kimono croisé et ceinture blanche, ou manteau droit à boutons et col haut.
  const corps = (k, c, l, y) => {
    const g = 50 - l, d = 50 + l, e = l * .62;
    const robe = P(`M${50 - e} ${y}Q50 ${y - 5} ${50 + e} ${y}Q${d - 1} ${y + 8} ${d} 85H${g}Q${g + 1} ${y + 8} ${50 - e} ${y}Z`, c.robe, c.bord);
    return k === 'b'
      ? robe + T(`M${50 - e * .55} ${y - 1}L52 ${y + 15}L${50 + e * .55} ${y - 1}`, c.col, 4.5) + T(`M52 ${y + 15}L47 ${y + 20}`, c.col, 4.5) + `<path d="M${g + 2.5} 72.500H${d - 2.500}V78H${g + 2}Z" fill="${c.col}"/>`
      : robe + P(`M${50 - e * .62} ${y - 2}Q50 ${y + 4} ${50 + e * .62} ${y - 2}L${50 + e * .5} ${y + 6}Q50 ${y + 11} ${50 - e * .5} ${y + 6}Z`, c.col, c.bord, 2) + T(`M50 ${y + 11}V82`, c.col, 3) + [y + 16, y + 25].filter((v) => v < 80).map((v) => `<circle cx="${50 - 6}" cy="${v}" r="1.900" fill="${c.col}"/><circle cx="${50 + 6}" cy="${v}" r="1.900" fill="${c.col}"/>`).join('');
  };
  const tete = (c, y, r) => O(50, y, r, c.peau, c.bord) + `<circle cx="${50 - r * .38}" cy="${y + 1.500}" r="1.800" fill="#1d2130"/><circle cx="${50 + r * .38}" cy="${y + 1.500}" r="1.800" fill="#1d2130"/>`;

  const perso = {
    p: (k, c) => corps(k, c, 18, 55) + tete(c, 43, 11.500) + (k === 'b'
      ? P('M38.500 42Q37 29 50 29.500Q63 29 61.500 42L57 37L54 40L50 36L45 40L43 37Z', c.cheveu, c.bord, 2.500)
      : P('M37.500 39Q38 28 50 28Q62 28 62.500 39Q50 34 37.500 39Z', c.robe, c.bord, 2.500) + T('M39 38.500Q50 33.500 61 38.500', c.acc, 3)) + socle(c, 23),
    r: (k, c) => corps(k, c, 25, 50) + tete(c, 38, 12.500) + P('M33 34V15H41V21H46V15H54V21H59V15H67V34Q50 28 33 34Z', k === 'b' ? c.robe : c.robe, c.bord) + T('M35.500 28Q50 23 64.500 28', c.acc, 3.500) + socle(c),
    n: (k, c) => P('M30 85Q28 66 40 54Q31 57 24 53Q19 49 23 43L38 25Q40 17 46 12L50 20Q72 22 74 50Q75 70 72 85Z', c.robe, c.bord)
      + P('M50 20Q72 22 74 50Q75 70 72 85H64Q68 60 60 44Q55 32 46 27Z', k === 'b' ? c.col : c.acc, c.bord, 2.500) + `<circle cx="41" cy="35" r="2.800" fill="${k === 'b' ? c.col : c.bord}"/>` + T('M27 47L31 48', k === 'b' ? c.col : c.bord, 2.500) + T('M36 50Q46 46 50 38', k === 'b' ? c.acc : c.acc, 3) + socle(c),
    b: (k, c) => corps(k, c, 22, 53) + tete(c, 42, 12) + (k === 'b'
      ? P('M24 41Q38 30 50 9Q62 30 76 41Q50 33 24 41Z', '#d9b777', c.bord) + T('M50 14V33M41 27L34 36M59 27L66 36', '#a8854a', 2) + T('M33 40L41 53M67 40L59 53', c.acc, 2)
      : P('M34 48Q33 26 50 8Q67 26 66 48Q62 34 50 33Q38 34 34 48Z', c.robe, c.bord) + T('M50 14V27', c.acc, 3.500)) + socle(c, 27),
    q: (k, c) => P('M36 34Q27 52 30 70L40 62V36ZM64 34Q73 52 70 70L60 62V36Z', k === 'b' ? '#8c3a4f' : '#e6c15a', c.bord, 2.500) + corps(k, c, 24, 51) + tete(c, 39, 12.500)
      + P('M37 38Q37 26 50 27Q63 26 63 38Q56 31 50 33Q44 31 37 38Z', k === 'b' ? '#8c3a4f' : '#e6c15a', c.bord, 2.500)
      + P('M35 28L30 12L41 19L50 7L59 19L70 12L65 28Q50 22 35 28Z', c.fer, c.bord, 2.500) + [[30, 11], [50, 6.500], [70, 11]].map(([x, y]) => O(x, y, 3, c.acc, c.bord, 1.800)).join('') + socle(c),
    k: (k, c) => P('M28 56Q50 42 72 56L78 85H22Z', k === 'b' ? '#a3233d' : c.acc, c.bord) + corps(k, c, 20, 53) + tete(c, 41, 13)
      + P('M39 44Q41 58 50 58Q59 58 61 44Q55 50 50 48Q45 50 39 44Z', k === 'b' ? '#b9bfd0' : '#8a5a36', c.bord, 2)
      + P('M35 34L33 18Q50 24 67 18L65 34Q50 28 35 34Z', c.fer, c.bord) + T('M37 29Q50 24 63 29', c.acc, 3)
      + (k === 'b' ? O(50, 12, 6.500, c.acc, c.bord, 2.500) : P('M50 3L57 12L50 21L43 12Z', c.acc, c.bord, 2.500)) + socle(c, 32),
  };
  // Le jeu classique : silhouettes simples, pour ceux qui préfèrent.
  const cl = (k) => (k === 'w' ? ['#ffffff', '#1d2130'] : ['#20232f', '#eef0f8']);
  const classique = {
    p: (f, b) => P('M36 82Q38 62 45 55H55Q62 62 64 82Z', f, b) + O(50, 42, 13, f, b) + P('M30 91V84H70V91Z', f, b),
    r: (f, b) => P('M35 80L38 42H62L65 80Z', f, b) + P('M30 42V22H39V29H46V22H54V29H61V22H70V42Z', f, b) + P('M26 91V81H74V91Z', f, b),
    n: (f, b) => P('M32 81Q32 64 44 54Q33 58 25 53Q20 48 25 42L40 25Q42 18 47 13L51 21Q73 24 73 52Q74 68 71 81Z', f, b) + `<circle cx="43" cy="35" r="3" fill="${b}"/>` + P('M26 91V82H74V91Z', f, b),
    b: (f, b) => P('M38 80Q42 66 39 58H61Q58 66 62 80Z', f, b) + P('M50 19Q70 36 63 57H37Q30 36 50 19Z', f, b) + T('M50 31V47M43 39H57', b, 3.500) + O(50, 15, 5, f, b) + P('M27 91V81H73V91Z', f, b),
    q: (f, b) => P('M32 80L24 34L38 52L41 26L50 50L59 26L62 52L76 34L68 80Z', f, b) + [[24, 30], [41, 22], [59, 22], [76, 30]].map(([x, y]) => O(x, y, 5, f, b)).join('') + P('M27 91V81H73V91Z', f, b),
    k: (f, b) => P('M34 80Q18 58 30 44Q42 36 50 50Q58 36 70 44Q82 58 66 80Z', f, b) + P('M50 38L60 22L50 10L40 22Z', f, b) + T('M36 70Q50 64 64 70', b, 3) + P('M27 91V81H73V91Z', f, b),
  };
  const dessin = (type, camp, jeu) => (jeu === 'classique' ? classique[type](...cl(camp)) : perso[type](camp, C[camp]));
  const svg = (type, camp, jeu) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${dessin(type, camp, jeu)}</svg>`;
  const memo = new Map();
  const uri = (type, camp, jeu = 'persos') => { const k = type + camp + jeu; if (!memo.has(k)) memo.set(k, 'data:image/svg+xml,' + encodeURIComponent(svg(type, camp, jeu))); return memo.get(k); };
  return { svg, uri, NOMS: { p: 'Pion', r: 'Tour', n: 'Cavalier', b: 'Fou', q: 'Dame', k: 'Roi' } };
})();
