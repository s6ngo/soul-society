// Les duels en ligne : recherche d'adversaire, défis, liens, spectateurs, Elo. Les règles sont dans public/duels.
const crypto = require('crypto');
const REGLES = { echecs: require('./public/duels/echecs'), ...require('./public/duels/regles') };
const { Partie } = require('./public/duels/partie');

const LETTRES = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const CADENCES = ['1+0', '2+1', '3+0', '3+2', '5+0', '5+3', '10+0', '15+10', '0+0']; // minutes + secondes ajoutées, 0+0 : illimité
const ABSENCE = 60000; // un joueur déconnecté a une minute pour revenir
const clean = (s, n) => String(s ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
const jeton = (n = 12) => crypto.randomBytes(n).toString('hex');

class Duels {
  constructor(comptes) { this.comptes = comptes; this.matchs = new Map(); this.file = []; this.defis = new Map(); this.social = () => {}; }
  close() { for (const m of this.matchs.values()) { clearTimeout(m.minuteur); clearTimeout(m.menage); } for (const d of this.defis.values()) clearTimeout(d.fin); }

  options(jeu, o) {
    if (!Object.hasOwn(REGLES, jeu)) return null;
    if (jeu !== 'echecs') return { jeu, cadence: null, temps: 0, inc: 0 };
    const cadence = CADENCES.includes(o) ? o : '10+0', [m, s] = cadence.split('+').map(Number);
    return { jeu, cadence, temps: m * 60000, inc: s * 1000 };
  }
  occupe(ws) { // une seule chose à la fois : ni salle, ni autre duel en cours
    if (ws.player) return 'Quitte d\'abord ta salle.';
    const m = ws.duel; if (m && ws.siege >= 0 && m.partie && !m.partie.fin) return 'Termine d\'abord ta partie en cours.';
    return null;
  }

  handle(ws, m) {
    const refuse = (msg, kind) => send(ws, { t: 'err', msg, kind });
    switch (m.t) {
      case 'd.chercher': {
        const o = this.options(m.jeu, m.cadence), non = this.occupe(ws); if (!o) return; if (non) return refuse(non);
        const nom = ws.compte?.pseudo || clean(m.nom, 16); if (!nom) return refuse('Choisis un pseudo pour jouer.');
        this.sortirFile(ws); this.partir(ws);
        const i = this.file.findIndex((f) => f.o.jeu === o.jeu && f.o.cadence === o.cadence && f.ws.readyState === 1 && !(ws.compte && f.ws.compte === ws.compte));
        if (i < 0) { this.file.push({ ws, o, nom }); send(ws, { t: 'recherche', jeu: o.jeu, cadence: o.cadence }); return this.social(); }
        const [a] = this.file.splice(i, 1), x = this.creer(o); this.asseoir(x, a.ws, a.nom); this.asseoir(x, ws, nom); return this.social();
      }
      case 'd.annuler': this.sortirFile(ws); send(ws, { t: 'recherche', jeu: null }); return this.social();
      case 'd.creer': {
        const o = this.options(m.jeu, m.cadence), non = this.occupe(ws); if (!o) return; if (non) return refuse(non);
        const nom = ws.compte?.pseudo || clean(m.nom, 16); if (!nom) return refuse('Choisis un pseudo pour jouer.');
        if (this.matchs.size > 2000) return refuse('Trop de duels en cours. Réessaie dans quelques minutes.');
        this.sortirFile(ws); this.partir(ws); return void this.asseoir(this.creer(o), ws, nom);
      }
      case 'd.rejoindre': {
        const x = this.matchs.get(String(m.code ?? '').toUpperCase()); if (!x) return refuse('Ce duel n\'existe pas ou plus.', 'noduel');
        if (ws.player) return refuse('Quitte d\'abord ta salle.');
        if (ws.duel !== x) { const non = this.occupe(ws); if (non) return refuse(non); this.partir(ws); }
        this.sortirFile(ws);
        const s = x.joueurs.findIndex((j) => (typeof m.token === 'string' && j.token === m.token) || (j.compte && j.compte === ws.compte));
        if (s >= 0) return this.revenir(x, s, ws);
        if (x.joueurs.length < 2 && !m.regarder) { const nom = ws.compte?.pseudo || clean(m.nom, 16); if (!nom) return send(ws, { t: 'err', kind: 'nomduel', msg: '' }); this.asseoir(x, ws, nom); return this.social(); }
        ws.duel = x; ws.siege = -1; x.spect.add(ws); this.pousser(x); return this.social();
      }
      case 'd.quitter': { this.partir(ws); return this.social(); }
      case 'd.agir': {
        const x = ws.duel; if (!x?.partie || !(ws.siege >= 0)) return;
        if (m.n !== x.partie.n) return; // coup d'une manche déjà finie
        const r = x.partie.agir(ws.siege, { a: m.a, c: m.c });
        if (typeof r === 'string') return refuse(r);
        if (r === true) return this.apres(x);
        return send(ws, this.etat(x, ws.siege)); // coup refusé : on remet le plateau d'équerre
      }
      case 'd.revanche': {
        const x = ws.duel; if (!x?.partie?.fin || !(ws.siege >= 0) || x.joueurs.some((j) => j.parti)) return;
        x.revanche[ws.siege] = !x.revanche[ws.siege];
        if (x.revanche.every(Boolean)) { x.premier = 1 - x.premier; this.demarrer(x); } else this.pousser(x);
        return;
      }
      case 'd.defier': {
        const c = this.comptes.parPseudo(m.pseudo), o = this.options(m.jeu, m.cadence), non = this.occupe(ws);
        if (!ws.compte) return refuse('Connecte-toi pour défier quelqu\'un.'); if (!o || !c || c === ws.compte) return; if (non) return refuse(non);
        const cibles = this.connexions(c); if (!cibles.length) return refuse(`${c.pseudo} n'est plus connecté.`);
        if ([...this.defis.values()].filter((d) => d.ws === ws).length >= 3) return refuse('Attends une réponse à tes défis avant d\'en lancer d\'autres.');
        const id = jeton(6), d = { ws, de: ws.compte, a: c, o, fin: setTimeout(() => { this.defis.delete(id); send(ws, { t: 'defi-fin', id, msg: `${c.pseudo} n'a pas répondu.` }); for (const w of this.connexions(c)) send(w, { t: 'defi-fin', id }); }, 60000) };
        d.fin.unref?.(); this.defis.set(id, d);
        for (const w of cibles) send(w, { t: 'defi', id, de: ws.compte.pseudo, avatar: ws.compte.photo?.id ?? null, jeu: o.jeu, cadence: o.cadence });
        return send(ws, { t: 'defi-envoye', id, a: c.pseudo, jeu: o.jeu });
      }
      case 'd.repondre': {
        const d = this.defis.get(m.id); if (!d || (ws.compte !== d.a && ws !== d.ws)) return;
        const fermer = () => { clearTimeout(d.fin); this.defis.delete(m.id); for (const w of this.connexions(d.a)) send(w, { t: 'defi-fin', id: m.id }); };
        if (ws === d.ws) { fermer(); return; }
        if (!m.oui) { fermer(); return send(d.ws, { t: 'defi-fin', id: m.id, msg: `${d.a.pseudo} a refusé ton défi.` }); }
        const non = this.occupe(ws); if (non) return refuse(non);
        fermer();
        if (d.ws.readyState !== 1 || this.occupe(d.ws)) return refuse(`${d.de.pseudo} n'est plus disponible.`);
        const x = this.creer(d.o); for (const w of [d.ws, ws]) { this.sortirFile(w); this.partir(w); }
        send(d.ws, { t: 'defi-fin', id: m.id }); this.asseoir(x, d.ws, d.de.pseudo); this.asseoir(x, ws, d.a.pseudo); return this.social();
      }
    }
  }

  creer(o) {
    let code; do { code = Array.from({ length: 5 }, () => LETTRES[crypto.randomInt(LETTRES.length)]).join(''); } while (this.matchs.has(code));
    const x = { code, o, joueurs: [], partie: null, spect: new Set(), revanche: [false, false], premier: crypto.randomInt(2), elo: null, minuteur: null, menage: null };
    this.matchs.set(code, x); return x;
  }
  asseoir(x, ws, nom) {
    if (x.joueurs.some((j) => j.nom.toLowerCase() === nom.toLowerCase())) nom = nom.slice(0, 14) + ' 2';
    x.joueurs.push({ ws, nom, compte: ws.compte || null, token: jeton(), parti: false, vu: Date.now() });
    ws.duel = x; ws.siege = x.joueurs.length - 1;
    send(ws, { t: 'duel-ok', code: x.code, token: x.joueurs[ws.siege].token });
    if (x.joueurs.length === 2) this.demarrer(x); else this.pousser(x);
  }
  revenir(x, s, ws) {
    const j = x.joueurs[s]; if (j.parti) { ws.duel = x; ws.siege = -1; x.spect.add(ws); return this.pousser(x); }
    if (j.ws && j.ws !== ws) { const v = j.ws; v.duel = null; send(v, { t: 'bye', why: 'other' }); v.close(); }
    j.ws = ws; ws.duel = x; ws.siege = s; clearTimeout(x.menage); x.menage = null;
    send(ws, { t: 'duel-ok', code: x.code, token: j.token }); this.armer(x); this.pousser(x);
  }
  demarrer(x) {
    const { temps, inc, jeu } = x.o; x.revanche = [false, false]; x.elo = null; x.compte = false;
    x.partie = new Partie(REGLES[jeu], { temps, inc, premier: x.premier }); this.apres(x); this.social();
  }
  // Après chaque changement : enregistre la fin, prépare le prochain réveil et prévient tout le monde.
  apres(x) { this.finir(x); this.armer(x); this.pousser(x); }
  armer(x) {
    clearTimeout(x.minuteur); const P = x.partie; if (!P || P.fin) return;
    const L = [P.prochain(), ...x.joueurs.filter((j) => !j.ws).map((j) => j.vu + ABSENCE)].filter(Boolean); if (!L.length) return;
    x.minuteur = setTimeout(() => {
      if (x.partie !== P || P.fin) return;
      const now = Date.now(), k = x.joueurs.findIndex((j) => !j.ws && now >= j.vu + ABSENCE);
      if (k >= 0) P.agir(k, { a: 'abandon' }), P.fin.why = P.fin.why === 'annulee' ? 'annulee' : 'absent'; else P.tic(now);
      this.apres(x);
    }, Math.min(2 ** 31 - 1, Math.max(1, Math.min(...L) - Date.now()) + 2));
    x.minuteur.unref?.();
  }
  finir(x) {
    const P = x.partie; if (!P?.fin || x.compte) return; x.compte = true;
    clearTimeout(x.minuteur); this.social();
    const [a, b] = x.joueurs.map((j) => j.compte); if (P.fin.why === 'annulee') return;
    const coups = x.o.jeu === 'echecs' ? P.e.coups.map((c) => c.u).join(' ') : undefined, r = P.fin.g;
    if (a && b && a !== b) x.elo = this.comptes.compterDuel(a, b, x.o.jeu, r, { coups, cadence: x.o.cadence, blanc: P.joueur(0), mat: x.o.jeu === 'echecs' && P.fin.why === 'mat', parfait: x.o.jeu === 'reflexes' && Math.min(...P.e.pts) === 0 });
    x.joueurs.forEach((j, k) => { const g = x.elo?.gains[k]; if (g && (g.badges.length || g.rang)) send(j.ws, { t: 'gain', ...g }); });
  }
  partir(ws) {
    const x = ws.duel; if (!x) return; const s = ws.siege; ws.duel = null; ws.siege = undefined; x.spect.delete(ws);
    if (s >= 0 && x.joueurs[s].ws === ws) {
      x.joueurs[s].ws = null; x.joueurs[s].parti = true;
      if (!x.partie) { this.matchs.delete(x.code); for (const w of x.spect) { w.duel = null; send(w, { t: 'err', kind: 'noduel', msg: 'Ce duel a été annulé.' }); } return; }
      if (!x.partie.fin) { x.partie.agir(s, { a: 'abandon' }); return void (this.apres(x), this.ranger(x)); }
    }
    this.pousser(x); this.ranger(x);
  }
  deconnecter(ws) {
    this.sortirFile(ws); for (const [id, d] of this.defis) if (d.ws === ws) { clearTimeout(d.fin); this.defis.delete(id); for (const w of this.connexions(d.a)) send(w, { t: 'defi-fin', id }); }
    const x = ws.duel; if (!x) return; ws.duel = null; x.spect.delete(ws);
    const j = x.joueurs.find((k) => k.ws === ws); if (j) { j.ws = null; j.vu = Date.now(); this.armer(x); }
    this.pousser(x); this.ranger(x);
  }
  ranger(x) { // un duel sans personne est effacé après un moment
    if (x.joueurs.some((j) => j.ws) || x.spect.size || x.menage) return;
    x.menage = setTimeout(() => { clearTimeout(x.minuteur); this.matchs.delete(x.code); }, x.partie?.fin ? 60000 : 5 * 60000); x.menage.unref?.();
  }
  sortirFile(ws) { this.file = this.file.filter((f) => f.ws !== ws); }

  etat(x, s) {
    const P = x.partie;
    return { t: 'duel', now: Date.now(), code: x.code, jeu: x.o.jeu, cadence: x.o.cadence, moi: s, spect: x.spect.size, revanche: x.revanche, vue: P && P.vue(s), elo: P?.fin && x.elo ? x.elo.delta : null,
      joueurs: x.joueurs.map((j) => ({ nom: j.nom, on: !!j.ws, parti: j.parti, avatar: j.compte?.photo?.id ?? null, compte: j.compte?.pseudo ?? null, elo: j.compte ? this.comptes.elo(j.compte, x.o.jeu) : null })) };
  }
  pousser(x) { x.joueurs.forEach((j, s) => j.ws && send(j.ws, this.etat(x, s))); for (const w of x.spect) send(w, this.etat(x, -1)); }
  // Les duels à regarder, et les recherches en cours.
  direct() {
    const L = []; for (const x of this.matchs.values()) if (x.partie && !x.partie.fin && L.length < 20) L.push({ code: x.code, jeu: x.o.jeu, cadence: x.o.cadence, noms: x.joueurs.map((j) => j.nom), spect: x.spect.size });
    return { duels: L, attente: this.file.map((f) => ({ jeu: f.o.jeu, cadence: f.o.cadence })) };
  }
}
module.exports = { Duels, REGLES };
