// Une partie entre deux joueurs (0 et 1) : manches, pendules, abandon, nulle. Sert en ligne et à l'entraînement.
// Le côté 0 commence toujours ; d'une manche à l'autre, les joueurs changent de côté.
(function () {
  'use strict';
  const PREMIER = 30000; // aux échecs, 30 s pour jouer son premier coup, sinon la partie est annulée
  class Partie {
    constructor(J, { temps = 0, inc = 0, manches = J.manches, premier = 0, limite = J.limite, seul = false } = {}, now = Date.now()) {
      Object.assign(this, { J, temps, inc, manches, limite: seul ? 0 : limite, seul, decal: premier, score: [0, 0], n: 1, nulle: null, refus: [0, 0], fin: null, pause: 0, finManche: null, total: 0 });
      this.manche(now);
    }
    manche(now) { this.e = this.J.creer(); this.horloge = [this.temps, this.temps]; this.coups = 0; this.depuis = now; this.pause = 0; this.finManche = null; this.nulle = null; }
    cote(p) { return p < 0 ? -1 : (p + this.decal) % 2; }
    joueur(c) { return c === null || c < 0 || c > 1 ? c : (c + this.decal) % 2; }
    trait() { return this.fin || this.pause ? -1 : this.joueur(this.J.trait(this.e)); }
    get enRoute() { return this.temps > 0 && this.coups >= 2; } // la pendule part après un coup de chaque côté

    agir(p, m, now = Date.now()) {
      if (this.fin || (p !== 0 && p !== 1)) return false;
      if (m.a === 'abandon') { this.terminer(this.J.id === 'echecs' && this.coups < 2 ? { g: null, why: 'annulee' } : { g: 1 - p, why: 'abandon' }); return true; }
      if (this.pause) return false;
      if (m.a === 'nulle') {
        if (!['echecs', 'dames'].includes(this.J.id) || this.coups < 2) return false;
        if (this.nulle === 1 - p) { this.terminer({ g: null, why: 'accord' }); return true; }
        if (this.nulle === p || this.coups < this.refus[p]) return false;
        this.nulle = p; this.refus[p] = this.coups + 10; return true; // une proposition tous les 10 coups au plus
      }
      if (m.a === 'refus') { if (this.nulle !== 1 - p) return false; this.nulle = null; return true; }
      if (m.a !== 'coup') return false;
      const t = this.trait(); if (t !== p && t !== 2) return this.J.id === 'reflexes' ? false : false;
      if (this.enRoute && this.horloge[this.cote(p)] <= now - this.depuis) { this.tic(now); return true; }
      const c = this.cote(p), r = this.J.jouer(this.e, c, m.c, now);
      if (r !== true) return r;
      if (this.temps) { if (this.enRoute) this.horloge[c] = Math.max(0, this.horloge[c] - (now - this.depuis)) + this.inc; this.depuis = now; }
      this.coups++; this.total++; if (this.nulle === 1 - p) this.nulle = null;
      if (this.trait() !== p || t === 2) this.depuis = now; else if (!this.temps) this.depuis = now;
      this.verifier(now); return true;
    }
    verifier(now) {
      const f = this.e.fin; if (!f || this.fin || this.pause) return;
      const g = this.joueur(f.g); if (g !== null) this.score[g]++;
      this.finManche = { g, why: f.why };
      if (this.manches === 1 || (g !== null && this.score[g] >= this.manches) || this.n >= this.manches * 2 + 1) { const [a, b] = this.score; return this.terminer({ g: this.manches === 1 ? g : a === b ? null : a > b ? 0 : 1, why: f.why }); }
      this.pause = now + 4000;
    }
    terminer(f) { this.fin = f; this.pause = 0; this.nulle = null; }
    // Heure du prochain événement automatique (0 : aucun).
    prochain() {
      if (this.fin) return 0; if (this.pause) return this.pause;
      const L = [], r = this.J.reveil?.(this.e) || 0; if (r) L.push(r);
      if (this.enRoute) L.push(this.depuis + this.horloge[this.J.trait(this.e)]); else if (this.temps && !this.seul) L.push(this.depuis + PREMIER);
      else if (this.limite && this.trait() >= 0) L.push(this.depuis + this.limite * 1000);
      return L.length ? Math.min(...L) : 0;
    }
    tic(now = Date.now()) {
      if (this.fin) return false;
      if (this.pause) { if (now < this.pause) return false; this.decal = 1 - this.decal; this.n++; this.manche(now); return true; }
      const r = this.J.reveil?.(this.e) || 0;
      if (r && now >= r) { this.J.tic(this.e, now); this.depuis = now; this.verifier(now); return true; }
      const c = this.J.trait(this.e);
      if (this.enRoute) { if (now < this.depuis + this.horloge[c]) return false; this.horloge[c] = 0; this.terminer(this.J.peutMater(this.e, 1 - c) ? { g: this.joueur(1 - c), why: 'temps' } : { g: null, why: 'temps-materiel' }); return true; }
      if (this.temps && !this.seul) { if (now < this.depuis + PREMIER) return false; this.terminer({ g: null, why: 'annulee' }); return true; }
      const t = this.trait();
      if (this.limite && t >= 0 && now >= this.depuis + this.limite * 1000) { this.terminer(t === 2 ? { g: null, why: 'annulee' } : { g: 1 - t, why: 'temps' }); return true; }
      return false;
    }
    vue(p, now = Date.now()) {
      const c = this.J.trait(this.e), h = [...this.horloge]; if (this.enRoute && !this.fin) h[c] = Math.max(0, h[c] - (now - this.depuis));
      return { cote: this.cote(p), decal: this.decal, trait: this.trait(), n: this.n, manches: this.manches, score: this.score, coups: this.coups, temps: this.temps, inc: this.inc, horloge: [h[this.cote(0)], h[this.cote(1)]], tourne: this.enRoute && !this.fin,
        limite: !this.fin && !this.pause && this.limite && !this.temps && this.trait() >= 0 ? this.depuis + this.limite * 1000 : 0, nulle: this.nulle, fin: this.fin, finManche: this.finManche, pause: this.pause, jeu: this.J.vue(this.e, this.cote(p)) };
    }
  }
  if (typeof module !== 'undefined') module.exports = { Partie }; else globalThis.Partie = Partie;
})();
