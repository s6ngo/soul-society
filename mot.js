// Le mot du jour : un mot de 5 lettres, le même pour tout le monde, 6 essais. Il change à minuit, heure de Paris.
// Le serveur compare lui-même les lettres : le mot ne part dans le navigateur qu'une fois la partie finie.
const { A, B } = require('./mot-liste');
const { Refus } = require('./comptes');
const ESSAIS = 6, DEBUT = Date.UTC(2026, 11, 18);

const normal = (s) => String(s ?? '').slice(0, 20).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/œ/g, 'oe').replace(/æ/g, 'ae').trim();

// Numéro du jour et secondes restantes, à l'heure de Paris.
const horloge = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Paris', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
function jour(ms) {
  const p = Object.fromEntries(horloge.formatToParts(ms).map((x) => [x.type, Number(x.value)]));
  return { num: Math.floor((Date.UTC(p.year, p.month - 1, p.day) - DEBUT) / 86400000) + 1, reste: 86400 - p.hour * 3600 - p.minute * 60 - p.second };
}

// Tous les mots passent une fois, dans un ordre mélangé, avant de recommencer dans un autre ordre.
const ordres = new Map();
function solution(num) {
  const i = Math.max(0, num - 1), tour = Math.floor(i / A.length);
  if (!ordres.has(tour)) {
    let g = 918273 + tour * 7919;
    const alea = () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const L = [...A];
    for (let k = L.length - 1; k > 0; k--) { const j = Math.floor(alea() * (k + 1)); [L[k], L[j]] = [L[j], L[k]]; }
    ordres.set(tour, L);
  }
  return ordres.get(tour)[i % A.length];
}

// 2 : bien placée, 1 : dans le mot mais ailleurs, 0 : absente. Une lettre n'est pas comptée plus de fois qu'elle n'existe.
function comparer(essai, mot) {
  const c = [0, 0, 0, 0, 0], reste = {};
  for (let i = 0; i < 5; i++) if (essai[i] === mot[i]) c[i] = 2; else reste[mot[i]] = (reste[mot[i]] || 0) + 1;
  for (let i = 0; i < 5; i++) if (c[i] === 0 && reste[essai[i]] > 0) { c[i] = 1; reste[essai[i]]--; }
  return c;
}

class MotDuJour {
  constructor(comptes, maintenant = Date.now) { this.comptes = comptes; this.maintenant = maintenant; }

  etat(essais, num, reste) {
    const mot = solution(num), gagne = essais.includes(mot), fini = gagne || essais.length >= ESSAIS;
    return { num, reste, essais: essais.map((m) => ({ mot: m, c: comparer(m, mot) })), fini, gagne, mot: fini ? mot : null };
  }
  // Ce que voit un joueur. c : son compte, ou null pour un invité.
  voir(c, precedents = []) {
    const { num, reste } = jour(this.maintenant());
    const essais = c ? (c.mot?.jour === num ? c.mot.essais : []) : precedents, e = this.etat(essais, num, reste);
    return { ...e, stats: c ? this.stats(c, num) : null, joueurs: this.joueurs(num, e.fini) };
  }
  statsDe(c) { return this.stats(c, jour(this.maintenant()).num); }
  stats(c, num) {
    const m = c.mot || {};
    return { joue: m.joue || 0, gagnes: m.gagnes || 0, serie: m.dernier >= num - 1 ? m.serie : 0, record: m.record || 0, rep: m.rep || [0, 0, 0, 0, 0, 0] };
  }
  // Les résultats du jour des joueurs qui ont un compte. Les couleurs ne sont montrées qu'à ceux qui ont fini.
  joueurs(num, fini) {
    const mot = solution(num);
    return [...this.comptes.parId.values()].filter((c) => c.mot?.jour === num && c.mot.fini)
      .map((c) => ({ pseudo: c.pseudo, avatar: c.photo?.id ?? null, gagne: c.mot.gagne, n: c.mot.essais.length, c: fini ? c.mot.essais.map((m) => comparer(m, mot)) : null }))
      .sort((a, b) => b.gagne - a.gagne || a.n - b.n).slice(0, 30);
  }
  async jouer(c, m) {
    const { num } = jour(this.maintenant());
    if (m.num !== num) throw new Refus('Un nouveau mot est arrivé. Recharge la page pour le découvrir.');
    const avant = c ? (c.mot?.jour === num ? c.mot.essais : []) : (Array.isArray(m.essais) ? m.essais : []).slice(0, ESSAIS).map(normal).filter((x) => B.has(x));
    if (this.etat(avant, num, 0).fini) throw new Refus('Tu as déjà fini le mot du jour. Le prochain arrive à minuit.');
    const mot = normal(m.mot);
    if (!/^[a-z]{5}$/.test(mot)) throw new Refus('Il faut un mot de 5 lettres.');
    if (avant.includes(mot)) throw new Refus('Tu as déjà essayé ce mot.');
    if (!B.has(mot)) throw new Refus('Ce mot n\'est pas dans la liste. Essaie un autre mot.');
    const essais = [...avant, mot];
    if (c) {
      const e = this.etat(essais, num, 0), s = { joue: 0, gagnes: 0, serie: 0, record: 0, dernier: 0, rep: [0, 0, 0, 0, 0, 0], ...c.mot, jour: num, essais, fini: e.fini, gagne: e.gagne };
      if (e.fini) {
        s.joue++;
        if (e.gagne) { s.serie = s.dernier === num - 1 ? s.serie + 1 : 1; s.dernier = num; s.gagnes++; s.record = Math.max(s.record, s.serie); s.rep = s.rep.map((x, i) => x + (i === essais.length - 1)); } else s.serie = 0;
      }
      c.mot = s;
      await this.comptes.sauver(c);
    }
    return this.voir(c, essais);
  }
}
module.exports = { MotDuJour, jour, solution, comparer, normal };
