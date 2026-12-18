'use strict';
// Le moteur d'échecs (Stockfish) tourne dans le navigateur, à part, pour ne jamais ralentir la page. Il n'est chargé qu'à l'entraînement et à l'analyse.
const Moteur = (() => {
  let w = null, pret = null, file = Promise.resolve(), ecoute = null;
  function lancer() {
    return pret ??= new Promise((ok, non) => {
      try { w = new Worker('/moteur/stockfish-19-lite-single.js'); } catch (e) { return non(e); }
      const t = setTimeout(() => non(new Error('moteur')), 25000);
      w.onerror = () => { clearTimeout(t); non(new Error('moteur')); };
      w.onmessage = (e) => { const l = String(e.data); if (l === 'uciok') w.postMessage('isready'); else if (l === 'readyok') { clearTimeout(t); ok(); } ecoute?.(l); };
      w.postMessage('uci');
    }).catch((e) => { pret = null; throw e; });
  }
  // Une question à la fois : { coup, cp } du point de vue de celui qui doit jouer. Un mat vaut ±10000.
  function demander(fen, { prof, ms, force = 20, elo } = {}) {
    const job = file.then(async () => {
      await lancer();
      return new Promise((ok) => {
        let cp = 0, mat = null;
        ecoute = (l) => {
          const s = /score (cp|mate) (-?\d+)/.exec(l); if (s) { if (s[1] === 'cp') { cp = +s[2]; mat = null; } else { mat = +s[2]; cp = mat > 0 ? 10000 - mat : -10000 - mat; } }
          const b = /^bestmove (\S+)/.exec(l); if (b) { ecoute = null; ok({ coup: b[1] === '(none)' ? null : b[1], cp, mat }); }
        };
        w.postMessage('setoption name UCI_LimitStrength value ' + !!elo); if (elo) w.postMessage('setoption name UCI_Elo value ' + elo);
        w.postMessage('setoption name Skill Level value ' + force); w.postMessage('position fen ' + fen);
        w.postMessage('go' + (prof ? ' depth ' + prof : '') + (ms ? ' movetime ' + ms : ''));
      });
    });
    file = job.catch(() => {}); return job;
  }
  // Huit niveaux. Les premiers jouent parfois un coup au hasard, sinon même « facile » serait trop dur.
  const NIVEAUX = [[.55, 1, 0], [.3, 1, 0], [.12, 2, 1], [0, 3, 3], [0, 5, 6], [0, 8, 10], [0, 11, 15], [0, 15, 20]];
  async function coup(chess, niveau) {
    const [hasard, prof, force] = NIVEAUX[niveau - 1];
    if (Math.random() < hasard) { const L = chess.moves({ verbose: true }), m = L[Math.floor(Math.random() * L.length)]; return m.from + m.to + (m.promotion || ''); }
    return (await demander(chess.fen(), { prof, force, ms: 1500 })).coup;
  }
  return { demander, coup, lancer };
})();
