// Les échecs : les règles viennent de la bibliothèque chess.js, le temps est géré par partie.js.
(function () {
  'use strict';
  const serveur = typeof module !== 'undefined', { Chess } = serveur ? require('chess.js') : ChessLib;
  const CAMP = ['w', 'b'];
  const echecs = {
    id: 'echecs', manches: 1, limite: 0,
    creer: () => ({ c: new Chess(), coups: [], fin: null }),
    trait: (e) => (e.c.turn() === 'w' ? 0 : 1),
    jouer(e, s, m) {
      if (typeof m?.de !== 'string' || typeof m?.vers !== 'string') return false;
      let r; try { r = e.c.move({ from: m.de, to: m.vers, promotion: 'qrbn'.includes(m.promo || 'x') ? m.promo : 'q' }); } catch { return false; } // coup illégal : la pièce revient à sa place
      e.coups.push({ san: r.san, u: r.from + r.to + (r.promotion || ''), x: r.captured || null });
      const c = e.c;
      if (c.isCheckmate()) e.fin = { g: s, why: 'mat' };
      else if (c.isStalemate()) e.fin = { g: null, why: 'pat' };
      else if (c.isInsufficientMaterial()) e.fin = { g: null, why: 'materiel' };
      else if (c.isThreefoldRepetition()) e.fin = { g: null, why: 'repetition' };
      else if (c.isDrawByFiftyMoves()) e.fin = { g: null, why: 'cinquante' };
      return true;
    },
    vue: (e) => ({ fen: e.c.fen(), coups: e.coups, echec: e.c.isCheck() }),
    // À la pendule : pas de victoire si l'adversaire n'a plus de quoi mater.
    peutMater(e, s) { const P = e.c.board().flat().filter((p) => p && p.color === CAMP[s] && p.type !== 'k').map((p) => p.type); return !(P.length === 0 || (P.length === 1 && 'nb'.includes(P[0]))); },
  };
  if (serveur) module.exports = echecs; else globalThis.REGLES.echecs = echecs;
})();
