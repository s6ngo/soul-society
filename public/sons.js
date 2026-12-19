'use strict';
// Tous les sons du site, fabriqués à la volée : bois, cordes pincées, cloches et papier. Aucun fichier audio.
const Sons = (() => {
  const NOTE = { re3: 146.8, la3: 220, do4: 261.6, re4: 293.7, mi4: 329.6, sol4: 392, la4: 440, do5: 523.3, re5: 587.3, mi5: 659.3, sol5: 784, la5: 880 };
  let ctx = null, maitre = null, volume = 60, dernier = {}, actuel = null;

  const env = (c, sortie, t, pic, duree, attaque = .004) => {
    const g = c.createGain();
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(pic, t + attaque); g.gain.exponentialRampToValueAtTime(.0001, t + duree);
    g.connect(sortie); return g;
  };
  const osc = (c, sortie, type, f, t, pic, duree, attaque, f2) => {
    const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + duree);
    o.connect(env(c, sortie, t, pic, duree, attaque)); o.start(t); o.stop(t + duree + .02);
  };
  const bruit = (c, sortie, t, pic, duree, f, q, attaque, f2) => {
    const n = Math.ceil(c.sampleRate * duree), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(), p = c.createBiquadFilter(); s.buffer = b; p.type = 'bandpass'; p.Q.value = q; p.frequency.setValueAtTime(f, t);
    if (f2) p.frequency.exponentialRampToValueAtTime(f2, t + duree);
    s.connect(p).connect(env(c, sortie, t, pic, duree, attaque)); s.start(t);
  };
  // Les quatre instruments
  const bois = (c, s, t, v = 1, f = 1150) => { osc(c, s, 'triangle', f, t, .34 * v, .07, .001, f * .8); osc(c, s, 'sine', f * 2.4, t, .1 * v, .035, .001); bruit(c, s, t, .3 * v, .03, 2600, 1.2, .001); };
  const corde = (c, s, t, f, v = 1, d = .9) => { osc(c, s, 'triangle', f, t, .3 * v, d, .003); osc(c, s, 'sine', f * 2, t, .12 * v, d * .6, .003); osc(c, s, 'sine', f * 3.01, t, .05 * v, d * .3, .002); };
  const cloche = (c, s, t, f, v = 1, d = 2) => { for (const [k, a, l] of [[1, .24, 1], [2.02, .12, .7], [2.76, .08, .5], [5.4, .03, .25]]) osc(c, s, 'sine', f * k, t, a * v, d * l, .004); };
  const papier = (c, s, t, v = 1) => bruit(c, s, t, .3 * v, .22, 1400, .7, .05, 4200);

  const N = NOTE, SONS = {
    arrivee: (c, s, t) => { corde(c, s, t, N.la4, .6, .5); corde(c, s, t + .09, N.re5, .6, .6); },
    depart: (c, s, t) => { corde(c, s, t, N.re5, .5, .5); corde(c, s, t + .09, N.la4, .5, .6); },
    debut: (c, s, t) => { bois(c, s, t, .9); bois(c, s, t + .26, .9); bois(c, s, t + .44, .9); bois(c, s, t + .56, 1.1); },
    monTour: (c, s, t) => { corde(c, s, t, N.re4, .9); corde(c, s, t + .1, N.la4, .9); corde(c, s, t + .2, N.re5, 1, 1.2); },
    valide: (c, s, t) => bois(c, s, t, .55, 900),
    etape: (c, s, t) => { corde(c, s, t, N.la4, .6); corde(c, s, t + .12, N.mi5, .6); },
    vote: (c, s, t) => cloche(c, s, t, N.la4, 1, 1.8),
    revele: (c, s, t) => { papier(c, s, t, .8); cloche(c, s, t + .15, N.re5, .8, 1.4); },
    juste: (c, s, t) => { corde(c, s, t, N.sol4, .8, .5); corde(c, s, t + .08, N.re5, .9, .8); },
    faux: (c, s, t) => { corde(c, s, t, N.do4, .9, .4); corde(c, s, t + .13, N.la3, .9, .6); },
    noir: (c, s, t) => { cloche(c, s, t, 73.4, 1.7, 3.2); osc(c, s, 'sawtooth', 110, t, .07, 1.1, .01, 52); bruit(c, s, t, .3, .5, 180, .8, .005); },
    victoire: (c, s, t) => { [N.re4, N.sol4, N.la4, N.re5, N.sol5].forEach((f, i) => corde(c, s, t + i * .1, f, .85, 1.3)); cloche(c, s, t + .5, N.re5, .6, 2); },
    defaite: (c, s, t) => [N.la4, N.sol4, N.mi4, N.re3].forEach((f, i) => corde(c, s, t + i * .17, f, .8, 1.1)),
    neutre: (c, s, t) => cloche(c, s, t, N.re4, .9, 2),
    page: (c, s, t) => papier(c, s, t, 1.1),
    gain: (c, s, t) => { [N.re5, N.la5].forEach((f, i) => cloche(c, s, t + i * .14, f, .6, 1.6)); corde(c, s, t + .28, 1174.7, .6, 1.2); },
    coeur: (c, s, t) => { corde(c, s, t, N.mi5, .5, .3); corde(c, s, t + .06, N.la5, .5, .4); },
    tic: (c, s, t) => bois(c, s, t, .6, 1500),
    erreur: (c, s, t) => { osc(c, s, 'triangle', 185, t, .22, .12); osc(c, s, 'triangle', 165, t + .11, .22, .16); },
  };

  function reveiller() { // les navigateurs n'autorisent le son qu'après un premier clic
    if (!ctx) {
      const C = window.AudioContext || window.webkitAudioContext; if (!C) return;
      try { ctx = new C(); } catch { return; }
      maitre = ctx.createGain(); const frein = ctx.createDynamicsCompressor(); maitre.connect(frein).connect(ctx.destination); regler(volume);
    }
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  }
  function regler(v) { volume = Math.max(0, Math.min(100, v)); if (maitre) maitre.gain.value = (volume / 100) ** 1.6 * 1.3; }
  function jouer(nom) {
    if (!volume || !SONS[nom]) return;
    const now = Date.now();
    if (now - (dernier[nom] || 0) < 70) return; // pas deux fois le même son d'un coup
    dernier[nom] = now;
    window.journalSons?.push(nom);
    if (ctx?.state === 'running') SONS[nom](ctx, maitre, ctx.currentTime + .01);
  }
  for (const e of ['pointerdown', 'keydown']) window.addEventListener(e, reveiller, { capture: true });

  /* ---------- Quel son pour quel changement ? On compare l'état d'avant et celui d'après. ---------- */
  function aToi(S) {
    const r = S?.round; if (!r || r.over || !r.inRound) return null;
    switch (S.game) {
      case 'imposteur': case 'dessin': return r.phase === 'clues' && r.speaker === S.me ? 't' + r.turn : r.phase === 'guess' && (r.attendus ? r.attendus.includes(S.me) : r.accused === S.me) ? 'g' : null;
      case 'mots': return r.side === r.mySide && (r.phase === 'indice') === r.isGuide ? 'm' + r.side + r.phase + (r.phase === 'indice' ? r.turn : r.log.length) : null;
      case 'traitre': return r.phase === 'equipe' && r.chef === S.me ? 'c' + r.mission + '.' + r.refus : r.phase === 'mission' && r.equipe.includes(S.me) && !r.prets.includes(S.me) ? 'a' + r.mission : null;
    }
    return null;
  }
  // On n'entend que ses propres validations, pas celles des autres.
  const faits = (S) => { const r = S.round; return (r.clues?.filter((c) => c.id === S.me).length || 0) + +!!r.voted?.includes(S.me) + +!!r.prets?.includes(S.me); };
  const fin = (r) => (r.won === true ? 'victoire' : r.won === false ? 'defaite' : 'neutre');
  function choisir(A, B) {
    const a = A?.round, b = B.round;
    if (!A) return null; // on vient d'arriver ou de se reconnecter
    if (b && (!a || a.id !== b.id)) return aToi(B) ? ['debut', 'monTour', 750] : ['debut'];
    if (B.soiree && B.soiree.phase !== A.soiree?.phase) { if (B.soiree.phase === 'annonce') return ['vote']; if (B.soiree.phase === 'fin') return [B.soiree.gagnants.includes(B.me) ? 'victoire' : 'neutre']; }
    if (!b) { const n = (S) => S.players.filter((p) => p.on).length; return a ? null : n(B) > n(A) ? ['arrivee'] : n(B) < n(A) ? ['depart'] : null; }
    if (b.over && !a.over) {
      if (b.why === 'piege') return ['noir', fin(b), 1500];
      return B.game === 'auteur' || B.game === 'telephone' ? [fin(b)] : ['revele', fin(b), 750];
    }
    if (b.over) return null;
    const moi = aToi(B), tour = moi && moi !== aToi(A);
    if (B.game === 'mots') {
      const vus = (r) => r.cells.filter((c) => c.seen).length;
      if (vus(b) > vus(a)) { const i = b.cells.findIndex((c, k) => c.seen && !a.cells[k].seen), bien = b.cells[i].c === a.side; return tour ? [bien ? 'juste' : 'faux', 'monTour', 650] : [bien ? 'juste' : 'faux']; }
      if (tour) return ['monTour'];
      return null;
    }
    if (B.game === 'telephone' && b.phase === 'revele') {
      if (a.phase !== 'revele') return ['revele'];
      if (a.livre !== b.livre || a.page !== b.page) return ['page'];
      const c = (r) => r.pages.reduce((n, p) => n + p.coeurs.length, 0); return c(b) > c(a) ? ['coeur'] : null;
    }
    if (B.game === 'auteur' && b.phase === 'revele' && a.phase !== 'revele') return ['revele'];
    if (B.game === 'traitre' && b.turn !== a.turn) {
      if (a.phase === 'mission') return tour ? [b.dernier.ok ? 'juste' : 'noir', 'monTour', b.dernier.ok ? 700 : 1500] : [b.dernier.ok ? 'juste' : 'noir'];
      if (a.phase === 'vote') return tour ? [b.dernier.ok ? 'juste' : 'faux', 'monTour', 650] : [b.dernier.ok ? 'juste' : 'faux'];
      return ['vote'];
    }
    if (b.phase === 'vote' && a.phase !== 'vote') return ['vote'];
    if (tour) return ['monTour'];
    if (b.phase !== a.phase || (b.prets && b.turn !== a.turn)) return ['etape'];
    return faits(B) > faits(A) ? ['valide'] : null;
  }
  function suivre(A, B) {
    actuel = B;
    const c = choisir(A, B); if (!c) return;
    jouer(c[0]);
    // Entre-temps la partie a pu avancer : on n'annonce pas un tour déjà passé.
    if (c[1]) setTimeout(() => { if (c[1] !== 'monTour' || aToi(actuel)) jouer(c[1]); }, c[2]);
  }
  return { jouer, suivre, regler, get volume() { return volume; }, SONS };
})();
