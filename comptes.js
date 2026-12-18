// Les comptes : pseudo, mot de passe, photo, bio, statistiques.
// Enregistrés dans une base PostgreSQL si DATABASE_URL existe (site en ligne), sinon dans donnees/comptes.json (sur ton PC).
// Tout est chargé en mémoire au démarrage et chaque changement est aussitôt enregistré. Il faut donc un seul serveur à la fois.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { promisify } = require('util');
const scrypt = promisify(crypto.scrypt);

const DUREE = 365 * 24 * 3600 * 1000; // on reste connecté un an
const MAX_COMPTES = 2000;
const { gagnes, rang } = require('./badges');
const ZERO = { played: 0, won: 0, imp: 0, impWon: 0, points: 0, serie: 0, record: 0 };
const JEU = { played: 0, won: 0, imp: 0, impWon: 0 };
const ELO = 1200, DUEL = { played: 0, won: 0, nuls: 0, serie: 0, record: 0 };
const cle = (pseudo) => pseudo.normalize('NFKC').toLowerCase();
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const propre = (s, n) => String(s ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const simplifier = (code) => String(code ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '');

async function hacher(secret) {
  const sel = crypto.randomBytes(16);
  return sel.toString('hex') + ':' + (await scrypt(secret, sel, 32)).toString('hex');
}
async function verifier(secret, trace) {
  const [sel, h] = (trace || '00:' + '0'.repeat(64)).split(':'); // même durée si le compte n'existe pas
  const ok = crypto.timingSafeEqual(await scrypt(String(secret ?? '').slice(0, 200), Buffer.from(sel, 'hex'), 32), Buffer.from(h, 'hex'));
  return ok && !!trace;
}

/* ---------- Où c'est rangé ---------- */
class Fichier {
  constructor(file) { this.file = file; this.data = { comptes: {}, sessions: {} }; }
  async ouvrir() {
    if (fs.existsSync(this.file)) this.data = JSON.parse(fs.readFileSync(this.file, 'utf8'));
    return { comptes: Object.values(this.data.comptes), sessions: Object.entries(this.data.sessions).map(([h, s]) => ({ h, ...s })) };
  }
  async ecrire() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file + '.tmp', JSON.stringify(this.data), { mode: 0o600 });
    fs.renameSync(this.file + '.tmp', this.file); // jamais de fichier à moitié écrit
  }
  async compte(c) { this.data.comptes[c.id] = c; return this.ecrire(); }
  async oublier(id) { delete this.data.comptes[id]; return this.ecrire(); }
  async session(h, s) { if (s) this.data.sessions[h] = s; else delete this.data.sessions[h]; return this.ecrire(); }
  async fermer() {}
}
class Postgres {
  constructor(url) {
    const { Pool } = require('pg');
    this.pool = new Pool({ connectionString: url, max: 2, idleTimeoutMillis: 10000, connectionTimeoutMillis: 20000 });
    this.pool.on('error', (e) => console.error('Base de données :', e.message));
  }
  async ouvrir() {
    await this.pool.query('CREATE TABLE IF NOT EXISTS comptes (id text PRIMARY KEY, cle text UNIQUE NOT NULL, data jsonb NOT NULL)');
    await this.pool.query('CREATE TABLE IF NOT EXISTS sessions (h text PRIMARY KEY, compte text NOT NULL REFERENCES comptes(id) ON DELETE CASCADE, fin bigint NOT NULL)');
    await this.pool.query('DELETE FROM sessions WHERE fin < $1', [Date.now()]);
    const a = await this.pool.query('SELECT data FROM comptes'), b = await this.pool.query('SELECT h, compte, fin FROM sessions');
    return { comptes: a.rows.map((r) => r.data), sessions: b.rows.map((r) => ({ ...r, fin: Number(r.fin) })) };
  }
  async compte(c) { await this.pool.query('INSERT INTO comptes (id, cle, data) VALUES ($1,$2,$3) ON CONFLICT (id) DO UPDATE SET cle = $2, data = $3', [c.id, cle(c.pseudo), JSON.stringify(c)]); }
  async oublier(id) { await this.pool.query('DELETE FROM comptes WHERE id = $1', [id]); }
  async session(h, s) {
    if (s) await this.pool.query('INSERT INTO sessions (h, compte, fin) VALUES ($1,$2,$3)', [h, s.compte, s.fin]);
    else await this.pool.query('DELETE FROM sessions WHERE h = $1', [h]);
  }
  async fermer() { await this.pool.end(); }
}

class Refus extends Error {}

class Comptes {
  constructor({ url = process.env.DATABASE_URL, fichier = path.join(__dirname, 'donnees', 'comptes.json') } = {}) {
    this.stock = url ? new Postgres(url) : new Fichier(fichier);
    this.parId = new Map(); this.parCle = new Map(); this.sessions = new Map(); this.photos = new Map(); this.essais = new Map();
    this.file = Promise.resolve();
  }
  async ouvrir() {
    const { comptes, sessions } = await this.stock.ouvrir();
    for (const c of comptes) this.ranger(c);
    for (const s of sessions) if (s.fin > Date.now() && this.parId.has(s.compte)) this.sessions.set(s.h, { compte: s.compte, fin: s.fin });
    return this;
  }
  async fermer() { await this.file.catch(() => {}); await this.stock.fermer(); }

  ranger(c) {
    c.stats = { ...ZERO, ...c.stats, jeux: c.stats.jeux || {}, duels: { ...DUEL, ...c.stats.duels } }; c.badges ||= {}; c.amis ||= {}; c.elo ||= {}; c.histo ||= []; // complète les anciens comptes
    this.parId.set(c.id, c); this.parCle.set(cle(c.pseudo), c.id);
    for (const k of ['photo', 'banniere']) if (c[k]) this.photos.set(c[k].id, Buffer.from(c[k].b64, 'base64'));
  }
  parPseudo(p) { return this.parId.get(this.parCle.get(cle(propre(p, 16)))); }
  // Les écritures passent une par une, dans l'ordre. Une coupure passagère est réessayée.
  garder(fn) {
    const job = this.file.then(async () => {
      for (let i = 0; ; i++) {
        try { return await fn(); } catch (e) {
          if (i >= 4 || /^23/.test(e.code || '')) { console.error('Enregistrement impossible :', e.message); throw e; }
          await new Promise((r) => setTimeout(r, 400 * 2 ** i));
        }
      }
    });
    this.file = job.catch(() => {});
    return job;
  }
  sauver(c) { const copie = structuredClone(c); return this.garder(() => this.stock.compte(copie)); }

  /* Essais ratés : 8 par pseudo, puis 10 minutes d'attente. */
  freiner(k) {
    const e = this.essais.get(k), now = Date.now();
    if (e && now < e.fin && e.n >= 8) throw new Refus('Trop d\'essais. Réessaie dans 10 minutes.');
    if (this.essais.size > 5000) this.essais.clear();
  }
  rater(k) { const now = Date.now(), e = this.essais.get(k); this.essais.set(k, e && now < e.fin ? { n: e.n + 1, fin: e.fin } : { n: 1, fin: now + 600000 }); }

  pseudo(brut, soi) {
    const p = propre(brut, 16);
    if (p.length < 2) throw new Refus('Ton pseudo doit faire au moins 2 caractères.');
    const pris = this.parCle.get(cle(p));
    if (pris && pris !== soi) throw new Refus(`Le pseudo « ${p} » est déjà pris.`);
    return p;
  }
  motDePasse(m) {
    if (typeof m !== 'string' || m.length < 8) throw new Refus('Choisis un mot de passe d\'au moins 8 caractères.');
    if (m.length > 200) throw new Refus('Ce mot de passe est trop long.');
    return m;
  }
  photo(v, max = 45000) {
    const b64 = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(v ?? ''))?.[1], buf = b64 && Buffer.from(b64, 'base64');
    if (!buf || buf.length > max || buf[0] !== 0xff || buf[1] !== 0xd8 || buf[2] !== 0xff) return null;
    return { id: 'c' + crypto.randomBytes(12).toString('hex'), b64 };
  }

  async inscrire({ pseudo, mdp, bio, photo }) {
    this.motDePasse(mdp); this.pseudo(pseudo);
    if (this.parId.size >= MAX_COMPTES) throw new Refus('Le site ne prend plus de nouveaux comptes pour le moment.');
    const code = [...crypto.randomBytes(12)].map((b) => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[b % 31]).join('').replace(/(.{4})(?=.)/g, '$1-');
    const [trace, traceCode] = await Promise.all([hacher(mdp), hacher(simplifier(code))]);
    const c = { id: crypto.randomBytes(8).toString('hex'), pseudo: this.pseudo(pseudo), trace, traceCode, bio: propre(bio, 140), photo: photo ? this.photo(photo) : null, stats: { ...ZERO, jeux: {} }, badges: {}, cree: Date.now() };
    this.ranger(c); // réserve le pseudo pendant l'enregistrement
    try { await this.sauver(c); } catch (e) { this.retirer(c); throw e; }
    return { compte: c, code };
  }
  async connecter({ pseudo, mdp }) {
    const k = cle(propre(pseudo, 16)), c = this.parId.get(this.parCle.get(k));
    this.freiner(k);
    if (!(await verifier(mdp, c?.trace))) { this.rater(k); throw new Refus('Pseudo ou mot de passe incorrect.'); }
    this.essais.delete(k);
    return c;
  }
  async recuperer({ pseudo, code, mdp }) {
    const k = cle(propre(pseudo, 16)), c = this.parId.get(this.parCle.get(k));
    this.motDePasse(mdp); this.freiner(k);
    if (!(await verifier(simplifier(code), c?.traceCode))) { this.rater(k); throw new Refus('Pseudo ou code de secours incorrect.'); }
    c.trace = await hacher(mdp); await this.sauver(c);
    for (const [h, s] of this.sessions) if (s.compte === c.id) await this.fermerSession(h);
    this.essais.delete(k);
    return c;
  }
  async modifier(c, m) {
    const suite = { ...c };
    if (m.pseudo !== undefined) suite.pseudo = this.pseudo(m.pseudo, c.id);
    if (m.bio !== undefined) suite.bio = propre(m.bio, 140);
    if (m.photo === null) suite.photo = null;
    else if (m.photo !== undefined && !(suite.photo = this.photo(m.photo))) throw new Refus('Cette photo ne convient pas.');
    if (m.banniere === null) suite.banniere = null;
    else if (m.banniere !== undefined && !(suite.banniere = this.photo(m.banniere, 170000))) throw new Refus('Cette bannière ne convient pas.');
    if (Number.isInteger(m.teinte) && m.teinte >= 0 && m.teinte < 8) suite.teinte = m.teinte;
    const avant = { ...c };
    this.retirer(c); Object.assign(c, suite); this.ranger(c);
    try { await this.sauver(c); } catch (e) { this.retirer(c); Object.assign(c, avant); this.ranger(c); throw e; }
    return c;
  }
  retirer(c) { this.parId.delete(c.id); this.parCle.delete(cle(c.pseudo)); for (const k of ['photo', 'banniere']) if (c[k]) this.photos.delete(c[k].id); }
  async supprimer(c, mdp) {
    const k = cle(c.pseudo); this.freiner(k);
    if (!(await verifier(mdp, c.trace))) { this.rater(k); throw new Refus('Mot de passe incorrect.'); }
    for (const [h, s] of this.sessions) if (s.compte === c.id) await this.fermerSession(h);
    await this.garder(() => this.stock.oublier(c.id));
    this.retirer(c);
    for (const a of Object.keys(c.amis)) { const x = this.parId.get(a); if (x) { delete x.amis[c.id]; this.sauver(x).catch(() => {}); } }
  }
  // Enregistre une manche et renvoie ce qu'elle débloque. « general: false » : ne compte que dans le classement du jeu.
  noter(c, h) { c.histo.unshift({ quand: Date.now(), ...h }); c.histo.length = Math.min(c.histo.length, 20); }
  compter(c, { jeu, won, contre, imp = false, points = 0, faits = {}, general = true }) {
    const s = c.stats, g = (s.jeux[jeu] ??= { ...JEU }), avant = rang(s);
    for (const x of general ? [s, g] : [g]) { x.played++; if (won) x.won++; if (imp) { x.imp++; if (won) x.impWon++; } }
    if (general) { s.points += points; s.serie = won ? s.serie + 1 : 0; s.record = Math.max(s.record, s.serie); }
    this.noter(c, { jeu, r: won ? 1 : 0, contre: contre?.slice(0, 9) });
    const badges = gagnes(s, faits, c.badges);
    for (const b of badges) c.badges[b] = Date.now();
    this.sauver(c).catch(() => {});
    const apres = rang(s);
    return { badges, rang: apres.i > avant.i ? apres : null };
  }
  elo(c, jeu) { return Math.round(c.elo[jeu]?.r ?? ELO); }
  // Fin d'un duel entre deux comptes. r : 0 ou 1 pour le gagnant, null pour une nulle.
  compterDuel(a, b, jeu, r, { coups, cadence, blanc, mat, parfait } = {}) {
    const C = [a, b], E = C.map((c) => (c.elo[jeu] ??= { r: ELO, n: 0, g: 0, p: 0, d: 0, max: ELO })), avant = E.map((e) => e.r), attendu = 1 / (1 + 10 ** ((avant[1] - avant[0]) / 400));
    const delta = [], gains = [];
    C.forEach((c, k) => {
      const e = E[k], s = c.stats, pts = r === null ? .5 : r === k ? 1 : 0, K = e.n < 10 ? 40 : 20, rg = rang(s);
      e.r = Math.max(100, e.r + K * (pts - (k ? 1 - attendu : attendu))); e.n++; e[r === null ? 'd' : r === k ? 'g' : 'p']++; e.max = Math.max(e.max, Math.round(e.r));
      delta.push(Math.round(e.r) - Math.round(avant[k]));
      const d = s.duels, g = (s.jeux[jeu] ??= { ...JEU }); d.played++; g.played++; if (r === null) d.nuls++; else if (r === k) { d.won++; g.won++; d.serie++; d.record = Math.max(d.record, d.serie); } else d.serie = 0;
      this.noter(c, { jeu, r: pts, contre: [C[1 - k].pseudo], elo: delta[k], cadence, coups, blanc: blanc === undefined ? undefined : blanc === k });
      const badges = gagnes(s, { mat: mat && r === k, parfait: parfait && r === k, eloEchecs: c.elo.echecs?.r || 0 }, c.badges); for (const x of badges) c.badges[x] = Date.now();
      const apres = rang(s); gains.push({ badges, rang: apres.i > rg.i ? apres : null }); this.sauver(c).catch(() => {});
    });
    return { delta, gains };
  }
  // Classement d'un duel : par Elo. Le win rate compte une nulle pour une demi-victoire.
  classementDuel(jeu) {
    const L = [...this.parId.values()].filter((c) => c.elo[jeu]?.n > 0).sort((x, y) => y.elo[jeu].r - x.elo[jeu].r).slice(0, 50);
    return L.map((c, i) => { const e = c.elo[jeu]; return { place: i + 1, elo: Math.round(e.r), n: e.n, taux: Math.round((100 * (e.g + e.d / 2)) / e.n), ...this.public(c) }; });
  }
  // Classement par victoires, puis par taux de victoire.
  classement(jeu) {
    const de = (c) => (jeu ? c.stats.jeux[jeu] : c.stats);
    const L = [...this.parId.values()].filter((c) => de(c)?.played > 0).map((c) => ({ c, w: de(c).won, n: de(c).played }));
    L.sort((a, b) => b.w - a.w || a.n - b.n || a.c.cree - b.c.cree);
    let place = 0;
    return L.slice(0, 50).map((x, i) => { if (!i || x.w !== L[i - 1].w || x.n !== L[i - 1].n) place = i + 1; return { place, won: x.w, played: x.n, ...this.public(x.c) }; });
  }

  async ouvrirSession(c) {
    const jeton = crypto.randomBytes(32).toString('base64url'), h = sha(jeton), s = { compte: c.id, fin: Date.now() + DUREE };
    await this.garder(() => this.stock.session(h, s)); // seule l'empreinte du jeton est enregistrée
    this.sessions.set(h, s);
    return jeton;
  }
  async fermerSession(h) { this.sessions.delete(h); await this.garder(() => this.stock.session(h, null)); }
  deJeton(jeton) {
    const s = jeton && this.sessions.get(sha(jeton));
    return s && s.fin > Date.now() ? this.parId.get(s.compte) || null : null;
  }
  public(c) { return { pseudo: c.pseudo, bio: c.bio, avatar: c.photo?.id ?? null, banniere: c.banniere?.id ?? null, teinte: c.teinte || 0, stats: structuredClone(c.stats), elos: Object.fromEntries(Object.entries(c.elo).map(([k, e]) => [k, { ...e, r: Math.round(e.r) }])), badges: Object.keys(c.badges), rang: rang(c.stats) }; }
}
module.exports = { Comptes, Refus, DUREE, sha };
