// Les règles des duels rapides. Chaque jeu est une petite boîte sans réseau ni affichage :
//   creer() -> état ; trait(e) -> 0, 1, 2 (les deux) ou -1 (personne) ; jouer(e, côté, coup, maintenant) -> vrai, faux ou un message
//   vue(e, côté) -> ce que ce côté a le droit de voir (-1 : un spectateur) ; robot(e, côté, niveau 1 à 3) -> coup
//   reveil(e) -> heure du prochain changement automatique, et tic(e, maintenant) ; e.fin = { g: gagnant ou null, why }
// Le même fichier sert au serveur (parties en ligne) et au navigateur (entraînement).
(function () {
  'use strict';
  const alea = (n) => Math.floor(Math.random() * n), choix = (t) => t[alea(t.length)];
  const melange = (t) => { t = [...t]; for (let i = t.length - 1; i > 0; i--) { const j = alea(i + 1); [t[i], t[j]] = [t[j], t[i]]; } return t; };
  const entier = (v, n) => Number.isInteger(v) && v >= 0 && v < n;

  /* ---------- Puissance 4 : 7 colonnes, 6 lignes ---------- */
  const P4L = []; // toutes les lignes de 4 cases
  for (let l = 0; l < 6; l++) for (let c = 0; c < 7; c++) for (const [dl, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const t = [0, 1, 2, 3].map((k) => [l + dl * k, c + dc * k]); if (t.every(([a, b]) => a < 6 && b >= 0 && b < 7)) P4L.push(t.map(([a, b]) => a * 7 + b));
  }
  const p4Gagne = (g, v) => P4L.find((t) => t.every((i) => g[i] === v));
  const p4Case = (g, c) => { for (let l = 5; l >= 0; l--) if (g[l * 7 + c] === -1) return l * 7 + c; return -1; };
  const puissance4 = {
    id: 'puissance4', manches: 2, limite: 60,
    creer: () => ({ g: Array(42).fill(-1), t: 0, dernier: null, ligne: null, fin: null }),
    trait: (e) => e.t,
    jouer(e, s, m) {
      const i = entier(m?.c, 7) ? p4Case(e.g, m.c) : -1; if (i < 0) return false;
      e.g[i] = s; e.dernier = i; e.ligne = p4Gagne(e.g, s) || null;
      if (e.ligne) e.fin = { g: s, why: 'ligne' }; else if (!e.g.includes(-1)) e.fin = { g: null, why: 'plein' }; else e.t = 1 - s;
      return true;
    },
    vue: (e) => ({ g: e.g, dernier: e.dernier, ligne: e.ligne }),
    robot(e, s, niv) {
      const prof = [1, 3, 6][niv - 1], g = [...e.g], ordre = [3, 2, 4, 1, 5, 0, 6];
      const note = () => { let n = 0; for (const t of P4L) { let a = 0, b = 0; for (const i of t) { if (g[i] === s) a++; else if (g[i] !== -1) b++; } if (!b) n += [0, 1, 6, 30, 0][a]; else if (!a) n -= [0, 1, 6, 34, 0][b]; } return n; };
      const cherche = (p, v, al, be) => {
        if (!p) return v === s ? note() : -note();
        let best = -1e9, joue = false;
        for (const c of ordre) { const i = p4Case(g, c); if (i < 0) continue; joue = true; g[i] = v; const x = p4Gagne(g, v) ? 10000 + p : -cherche(p - 1, 1 - v, -be, -al); g[i] = -1; if (x > best) best = x; if (best > al) al = best; if (al >= be) break; }
        return joue ? best : 0;
      };
      let best = -1e9, L = [];
      for (const c of ordre) { const i = p4Case(g, c); if (i < 0) continue; g[i] = s; const x = p4Gagne(g, s) ? 1e6 : -cherche(prof - 1, 1 - s, -1e9, 1e9); g[i] = -1; if (x > best) { best = x; L = [c]; } else if (x === best) L.push(c); }
      return { c: niv === 1 && Math.random() < .35 ? choix(ordre.filter((c) => p4Case(g, c) >= 0)) : choix(L) };
    },
  };

  /* ---------- Morpion géant : 9 morpions dans un morpion ---------- */
  const TROIS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
  const mGagne = (g, o, v) => TROIS.some((t) => t.every((i) => g[o + i] === v));
  const mCoups = (e) => { const L = []; for (let b = 0; b < 9; b++) if (e.grand[b] === -1 && (e.ou === -1 || e.ou === b)) for (let k = 0; k < 9; k++) if (e.g[b * 9 + k] === -1) L.push(b * 9 + k); return L; };
  function mPoser(e, i) { // e.grand : -1 ouvert, 0 ou 1 gagné, 2 plein sans gagnant
    const s = e.t, b = Math.floor(i / 9), k = i % 9; e.g[i] = s;
    if (mGagne(e.g, b * 9, s)) e.grand[b] = s; else { let plein = true; for (let x = 0; x < 9; x++) if (e.g[b * 9 + x] === -1) { plein = false; break; } if (plein) e.grand[b] = 2; }
    if (mGagne(e.grand, 0, s)) return s;
    if (!e.grand.includes(-1)) return 2;
    e.ou = e.grand[k] === -1 ? k : -1; e.t = 1 - s; return -1;
  }
  const morpion = {
    id: 'morpion', manches: 1, limite: 60,
    creer: () => ({ g: Array(81).fill(-1), grand: Array(9).fill(-1), ou: -1, t: 0, dernier: null, fin: null }),
    trait: (e) => e.t,
    jouer(e, s, m) {
      if (!entier(m?.i, 81) || !mCoups(e).includes(m.i)) return false;
      const r = mPoser(e, m.i); e.dernier = m.i;
      if (r !== -1) { e.ou = -2; e.fin = { g: r === 2 ? null : r, why: r === 2 ? 'plein' : 'ligne' }; }
      return true;
    },
    vue: (e) => ({ g: e.g, grand: e.grand, ou: e.ou, dernier: e.dernier }),
    robot(e, s, niv) {
      const L = mCoups(e); if (niv === 1 && Math.random() < .5) return { i: choix(L) };
      // Monte-Carlo : on joue plein de parties au hasard depuis chaque coup, et on garde le meilleur.
      const n = L.map(() => 0), w = L.map(() => 0), fin = Date.now() + [40, 150, 450][niv - 1];
      const copie = () => ({ g: [...e.g], grand: [...e.grand], ou: e.ou, t: e.t });
      for (let tot = 1; Date.now() < fin && tot < 60000; tot++) {
        let k = 0, mx = -1; for (let i = 0; i < L.length; i++) { const u = n[i] ? w[i] / n[i] + 1.2 * Math.sqrt(Math.log(tot) / n[i]) : 1e6 + Math.random(); if (u > mx) { mx = u; k = i; } }
        const c = copie(); let r = mPoser(c, L[k]), suite = r === -1 && mCoups(c);
        // le coup d'après compte le plus : si l'adversaire peut finir tout de suite, il le fait
        while (r === -1) { r = mPoser(c, choix(suite)); if (r === -1) suite = mCoups(c); }
        n[k]++; w[k] += r === s ? 1 : r === 2 ? .5 : 0;
      }
      return { i: L[n.indexOf(Math.max(...n))] };
    },
  };

  /* ---------- Bataille navale ---------- */
  const FLOTTE = [5, 4, 3, 3, 2];
  const cases = (b, t) => { if (!b || !entier(b.l, 10) || !entier(b.c, 10)) return null; const L = []; for (let k = 0; k < t; k++) { const l = b.l + (b.v ? k : 0), c = b.c + (b.v ? 0 : k); if (l > 9 || c > 9) return null; L.push(l * 10 + c); } return L; };
  function flotteValide(F) { if (!Array.isArray(F) || F.length !== FLOTTE.length) return null; const vues = new Set(), out = []; for (let i = 0; i < F.length; i++) { const L = cases(F[i], FLOTTE[i]); if (!L || L.some((x) => vues.has(x))) return null; L.forEach((x) => vues.add(x)); out.push(L); } return out; }
  function flotteAuHasard() { for (;;) { const F = FLOTTE.map(() => ({ l: alea(10), c: alea(10), v: Math.random() < .5 })); if (flotteValide(F)) return F; } }
  const coules = (e, s) => e.flottes[s] ? e.flottes[s].filter((n) => n.every((x) => e.tirs[1 - s][x] === 1)) : [];
  const bataille = {
    id: 'bataille', manches: 1, limite: 60, FLOTTE, flotteAuHasard, flotteValide, // tirs[s] : les tirs du côté s, 0 à l'eau, 1 touché
    creer: () => ({ flottes: [null, null], tirs: [{}, {}], t: 2, dernier: null, fin: null }),
    trait: (e) => (e.t === 2 ? (e.flottes[0] ? 1 : e.flottes[1] ? 0 : 2) : e.t),
    jouer(e, s, m) {
      if (e.t === 2) { const F = !e.flottes[s] && flotteValide(m?.flotte); if (!F) return e.flottes[s] ? false : 'Tes navires se chevauchent ou dépassent.'; e.flottes[s] = F; if (e.flottes[1 - s]) e.t = 0; return true; }
      if (!entier(m?.i, 100) || m.i in e.tirs[s]) return false;
      const touche = e.flottes[1 - s].some((n) => n.includes(m.i)); e.tirs[s][m.i] = +touche; e.dernier = { s, i: m.i };
      if (coules(e, 1 - s).length === FLOTTE.length) e.fin = { g: s, why: 'flotte' }; else if (!touche) e.t = 1 - s; // touché : on rejoue
      return true;
    },
    vue(e, s) {
      const camp = (k) => ({ tirs: e.tirs[1 - k], navires: e.fin || k === s ? e.flottes[k] : null, coules: coules(e, k), prete: !!e.flottes[k] });
      return { pose: e.t === 2, camps: [camp(0), camp(1)], dernier: e.dernier };
    },
    robot(e, s, niv) {
      if (e.t === 2) return { flotte: flotteAuHasard() };
      const T = e.tirs[s], finis = new Set(coules(e, 1 - s).flat()), reste = FLOTTE.slice(); for (const n of coules(e, 1 - s)) reste.splice(reste.indexOf(n.length), 1);
      const touches = Object.keys(T).map(Number).filter((i) => T[i] === 1 && !finis.has(i)), libres = []; for (let i = 0; i < 100; i++) if (!(i in T)) libres.push(i);
      if (niv === 1 && Math.random() < .5) return { i: choix(libres) };
      const poids = Array(100).fill(0); // en combien de façons un navire restant peut passer par chaque case
      for (const t of reste) for (let l = 0; l < 10; l++) for (let c = 0; c < 10; c++) for (const v of [0, 1]) { const L = cases({ l, c, v }, t); if (!L || L.some((x) => T[x] === 0 || finis.has(x))) continue; const k = L.filter((x) => touches.includes(x)).length; if (touches.length && !k) continue; for (const x of L) if (!(x in T)) poids[x] += 1 + k * k * (niv > 1 ? 12 : 3); }
      const mx = Math.max(...libres.map((i) => poids[i])); return { i: choix(libres.filter((i) => poids[i] >= mx * (niv === 3 ? 1 : .8))) };
    },
  };

  /* ---------- Pierre-feuille-ciseaux, premier à 5 ---------- */
  const pfc = { // 0 pierre, 1 feuille, 2 ciseaux
    id: 'pfc', manches: 1, limite: 30,
    creer: () => ({ pts: [0, 0], choix: [null, null], avant: null, pause: 0, histo: [[], []], fin: null }),
    trait: (e) => (e.pause ? -1 : e.choix[0] === null ? (e.choix[1] === null ? 2 : 0) : 1),
    jouer(e, s, m, now) {
      if (e.pause || e.choix[s] !== null || !entier(m?.x, 3)) return false;
      e.choix[s] = m.x; const [a, b] = e.choix; if (a === null || b === null) return true;
      const g = a === b ? null : (a - b + 3) % 3 === 1 ? 0 : 1; if (g !== null) e.pts[g]++;
      e.avant = { c: [a, b], g }; e.histo[0].push(a); e.histo[1].push(b); e.pause = now + 2200;
      if (g !== null && e.pts[g] >= 5) e.fin = { g, why: 'points' };
      return true;
    },
    reveil: (e) => e.pause, tic(e) { e.pause = 0; e.choix = [null, null]; },
    vue: (e, s) => ({ pts: e.pts, pret: e.choix.map((x) => x !== null), mien: s >= 0 ? e.choix[s] : null, avant: e.avant, montre: !!e.pause }),
    robot(e, s, niv) { const H = e.histo[1 - s]; if (niv > 1 && H.length > 1 && Math.random() < (niv === 3 ? .6 : .3)) { const n = [0, 0, 0]; H.slice(-5).forEach((x) => n[x]++); return { x: (n.indexOf(Math.max(...n)) + 1) % 3 }; } return { x: alea(3) }; },
  };

  /* ---------- Dames internationales : 10 x 10, prise maximale obligatoire, dames volantes ---------- */
  const DIAG = [[-1, -1], [-1, 1], [1, -1], [1, 1]], dans = (l, c) => l >= 0 && l < 10 && c >= 0 && c < 10;
  // Cases : 0 vide, 1 pion et 2 dame du côté 0 (en bas, monte), -1 et -2 du côté 1.
  function dPrises(g, i, p, pris, route, out) {
    const s = Math.sign(p), l = Math.floor(i / 10), c = i % 10; let suite = false;
    for (const [dl, dc] of DIAG) {
      let a = l + dl, b = c + dc;
      if (Math.abs(p) === 2) while (dans(a, b) && !g[a * 10 + b]) { a += dl; b += dc; }
      if (!dans(a, b)) continue; const v = a * 10 + b;
      if (Math.sign(g[v]) !== -s || pris.includes(v)) continue;
      a += dl; b += dc;
      while (dans(a, b) && !g[a * 10 + b]) { suite = true; dPrises(g, a * 10 + b, p, [...pris, v], [...route, a * 10 + b], out); if (Math.abs(p) === 1) break; a += dl; b += dc; }
    }
    if (!suite && pris.length) out.push({ r: route, pris });
  }
  function dCoups(g, s) {
    const v = s ? -1 : 1, prises = [];
    for (let i = 0; i < 100; i++) if (Math.sign(g[i]) === v) { const p = g[i]; g[i] = 0; dPrises(g, i, p, [], [i], prises); g[i] = p; }
    if (prises.length) { const mx = Math.max(...prises.map((x) => x.pris.length)); return prises.filter((x) => x.pris.length === mx); }
    const L = [];
    for (let i = 0; i < 100; i++) if (Math.sign(g[i]) === v) { const l = Math.floor(i / 10), c = i % 10; for (const [dl, dc] of DIAG) { if (Math.abs(g[i]) === 1 && dl !== -v) continue; let a = l + dl, b = c + dc; while (dans(a, b) && !g[a * 10 + b]) { L.push({ r: [i, a * 10 + b], pris: [] }); if (Math.abs(g[i]) === 1) break; a += dl; b += dc; } } }
    return L;
  }
  function dJoue(g, m) { const h = [...g], de = m.r[0], vers = m.r.at(-1); let p = h[de]; h[de] = 0; for (const x of m.pris) h[x] = 0; if (p === 1 && vers < 10) p = 2; if (p === -1 && vers >= 90) p = -2; h[vers] = p; return h; }
  const dames = {
    id: 'dames', manches: 1, limite: 90, coups: dCoups,
    creer() { const g = Array(100).fill(0); for (let i = 0; i < 100; i++) if ((Math.floor(i / 10) + i) % 2) g[i] = i < 40 ? -1 : i >= 60 ? 1 : 0; return { g, t: 0, dernier: null, calme: 0, vus: {}, fin: null }; },
    trait: (e) => e.t,
    jouer(e, s, m) {
      if (!Array.isArray(m?.r) || m.r.length > 25) return false;
      const c = dCoups(e.g, s).find((x) => x.r.length === m.r.length && x.r.every((v, i) => v === m.r[i])); if (!c) return false;
      const pion = Math.abs(e.g[c.r[0]]) === 1; e.g = dJoue(e.g, c); e.dernier = c; e.t = 1 - s; e.calme = pion || c.pris.length ? 0 : e.calme + 1;
      const k = e.g.join() + e.t; e.vus[k] = (e.vus[k] || 0) + 1;
      if (!dCoups(e.g, e.t).length) e.fin = { g: s, why: 'bloque' }; else if (e.calme >= 50) e.fin = { g: null, why: 'calme' }; else if (e.vus[k] >= 3) e.fin = { g: null, why: 'repetition' };
      return true;
    },
    vue: (e) => ({ g: e.g, dernier: e.dernier }),
    robot(e, s, niv) {
      const note = (g) => { let n = 0; for (let i = 0; i < 100; i++) { const p = g[i]; if (p === 1) n += 100 + (9 - Math.floor(i / 10)) * 2; else if (p === -1) n -= 100 + Math.floor(i / 10) * 2; else if (p) n += Math.sign(p) * 320; } return n; };
      const fin = Date.now() + 900;
      const cherche = (g, t, p, a, b) => { const L = dCoups(g, t); if (!L.length) return -100000 - p; if ((p <= 0 && !L[0].pris.length) || Date.now() > fin) return note(g) * (t ? -1 : 1); for (const m of L) { const x = -cherche(dJoue(g, m), 1 - t, p - 1, -b, -a); if (x > a) a = x; if (a >= b) break; } return a; };
      const L = melange(dCoups(e.g, s)); if (niv === 1 && Math.random() < .3) return { r: choix(L).r };
      let best = -1e9, m = L[0]; for (const c of L) { const x = -cherche(dJoue(e.g, c), 1 - s, [0, 2, 5][niv - 1], -1e9, -best); if (x > best) { best = x; m = c; } }
      return { r: m.r };
    },
  };

  /* ---------- Memory : 36 cartes ---------- */
  const SYMBOLES = [...'影初百連炎仮眼黒筆霧心刀弓山祭魂刃総'];
  const memory = {
    id: 'memory', manches: 1, limite: 45,
    creer: () => ({ c: melange([...SYMBOLES, ...SYMBOLES]), a: Array(36).fill(-1), vue: [], t: 0, pts: [0, 0], pause: 0, su: {}, n: 0, fin: null }),
    trait: (e) => (e.pause ? -1 : e.t),
    jouer(e, s, m, now) {
      if (!entier(m?.i, 36) || e.a[m.i] !== -1 || e.vue.includes(m.i)) return false;
      e.vue.push(m.i); e.su[m.i] = ++e.n; if (e.vue.length < 2) return true;
      const [x, y] = e.vue;
      if (e.c[x] === e.c[y]) { e.a[x] = e.a[y] = s; e.pts[s]++; e.vue = []; if (e.pts[0] + e.pts[1] === 18) e.fin = { g: e.pts[0] === e.pts[1] ? null : e.pts[0] > e.pts[1] ? 0 : 1, why: 'points' }; } // paire : on rejoue
      else e.pause = now + 1400;
      return true;
    },
    reveil: (e) => e.pause, tic(e) { e.pause = 0; e.vue = []; e.t = 1 - e.t; },
    vue: (e) => ({ c: e.c.map((x, i) => (e.a[i] !== -1 || e.vue.includes(i) || e.fin ? x : null)), a: e.a, vue: e.vue, pts: e.pts }),
    robot(e, s, niv) { // se souvient d'une partie des cartes déjà vues, les plus récentes d'abord
      const portee = [5, 12, 30][niv - 1], connu = (i) => e.su[i] && e.n - e.su[i] < portee && e.a[i] === -1, L = [...Array(36).keys()].filter((i) => e.a[i] === -1 && !e.vue.includes(i));
      const paire = (i) => L.find((j) => j !== i && connu(j) && e.c[j] === e.c[i]);
      if (e.vue.length) { const j = paire(e.vue[0]); return { i: j ?? choix(L.filter((i) => !connu(i)).length ? L.filter((i) => !connu(i)) : L) }; }
      const d = L.find((i) => connu(i) && paire(i) !== undefined); const n = L.filter((i) => !connu(i)); return { i: d ?? choix(n.length ? n : L) };
    },
  };

  /* ---------- Réflexes, premier à 5 ---------- */
  const reflexes = {
    id: 'reflexes', manches: 1, limite: 0,
    creer: () => ({ pts: [0, 0], phase: 'debut', quand: 0, temps: [null, null], avant: null, fin: null }),
    trait: (e) => (e.phase === 'bilan' || e.phase === 'debut' ? -1 : e.temps[0] !== null ? 1 : e.temps[1] !== null ? 0 : 2),
    point(e, g, why, now) { if (g !== null) e.pts[g]++; e.avant = { g, why, temps: e.temps }; e.phase = 'bilan'; e.quand = now + 2300; if (g !== null && e.pts[g] >= 5) e.fin = { g, why: 'points' }; },
    jouer(e, s, m, now) {
      if (e.phase === 'attente') { this.point(e, 1 - s, 'tot', now); e.avant.qui = s; return true; }
      if (e.phase !== 'go' || e.temps[s] !== null) return false;
      const ms = Math.round(Number(m?.ms)), ecoule = now - e.depart; // temps mesuré chez le joueur, pour ne pas pénaliser une connexion lente
      e.temps[s] = ms >= 80 && ms <= ecoule + 60 ? ms : Math.max(80, ecoule);
      if (e.temps[1 - s] !== null) this.juger(e, now); else e.quand = Math.min(e.quand, now + 700);
      return true;
    },
    juger(e, now) { const [a, b] = e.temps; this.point(e, a === b ? null : b === null || (a !== null && a < b) ? 0 : 1, a === null && b === null ? 'dort' : 'temps', now); },
    reveil: (e) => e.quand || 1,
    tic(e, now) {
      if (e.phase === 'debut' || e.phase === 'bilan') { e.phase = 'attente'; e.temps = [null, null]; e.quand = now + 1800 + Math.random() * 3800; }
      else if (e.phase === 'attente') { e.phase = 'go'; e.depart = now; e.quand = now + 3000; }
      else this.juger(e, now);
    },
    vue: (e, s) => ({ pts: e.pts, phase: e.phase, avant: e.avant, fait: s >= 0 && e.temps[s] !== null }),
    robot: (e, s, niv) => ({ ms: Math.round([420, 320, 250][niv - 1] + (Math.random() - .5) * 130) }),
  };

  const JEUX2 = { puissance4, morpion, bataille, pfc, dames, memory, reflexes };
  if (typeof module !== 'undefined') module.exports = JEUX2; else globalThis.REGLES = JEUX2;
})();
