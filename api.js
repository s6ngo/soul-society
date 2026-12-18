// Les adresses /api/… : inscription, connexion, profil. Le jeu lui-même passe par /ws.
const { catalogue } = require('./badges');
const { Refus, DUREE, sha } = require('./comptes');
const { MotDuJour } = require('./mot');

const lireJeton = (req) => /(?:^|;\s*)session=([\w-]{20,100})/.exec(req.headers.cookie || '')?.[1];
const securise = (req) => (req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
const biscuit = (req, v, s) => `session=${v}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${s}${securise(req) ? '; Secure' : ''}`;
// Refuse les requêtes envoyées par un autre site au nom du joueur.
function memeSite(req) { try { return !req.headers.origin || new URL(req.headers.origin).host === req.headers.host; } catch { return false; } }

function corps(req) {
  return new Promise((ok, non) => {
    let n = 0; const parts = [];
    req.on('data', (d) => { n += d.length; if (n > 320000) { non(new Refus('Envoi trop lourd.')); req.destroy(); } else parts.push(d); });
    req.on('end', () => { try { const v = JSON.parse(Buffer.concat(parts) || '{}'); ok(v && typeof v === 'object' ? v : {}); } catch { non(new Refus('Demande illisible.')); } });
    req.on('error', non);
  });
}

function creerApi(comptes, salons, GAMES, maintenant) {
  const motDuJour = new MotDuJour(comptes, maintenant);
  let creations = []; // au plus 40 inscriptions par heure, tous joueurs confondus
  const actions = {
    async inscription(m, req, res) {
      creations = creations.filter((t) => t > Date.now() - 3600000);
      if (creations.length >= 40) throw new Refus('Trop d\'inscriptions d\'un coup. Réessaie dans une heure.');
      const { compte, code } = await comptes.inscrire(m); creations.push(Date.now());
      res.setHeader('Set-Cookie', biscuit(req, await comptes.ouvrirSession(compte), DUREE / 1000));
      return { compte: comptes.public(compte), code };
    },
    async connexion(m, req, res) {
      const c = await comptes.connecter(m);
      res.setHeader('Set-Cookie', biscuit(req, await comptes.ouvrirSession(c), DUREE / 1000));
      return { compte: comptes.public(c) };
    },
    async secours(m, req, res) {
      const c = await comptes.recuperer(m);
      res.setHeader('Set-Cookie', biscuit(req, await comptes.ouvrirSession(c), DUREE / 1000));
      return { compte: comptes.public(c) };
    },
    async deconnexion(m, req, res) {
      const j = lireJeton(req); if (j) await comptes.fermerSession(sha(j));
      res.setHeader('Set-Cookie', biscuit(req, '', 0)); return {};
    },
    async profil(m, req) {
      const c = await comptes.modifier(moi(req), { pseudo: m.pseudo, bio: m.bio, photo: m.photo, banniere: m.banniere, teinte: m.teinte });
      return { compte: comptes.public(c), note: salons.actualiser(c) };
    },
    mot: (m, req) => motDuJour.jouer(comptes.deJeton(lireJeton(req)), m), // un essai au mot du jour
    async suppression(m, req, res) {
      const c = moi(req); await comptes.supprimer(c, m.mdp); salons.detacher(c); for (const w of salons.clients?.() || []) if (w.compte === c) w.close();
      res.setHeader('Set-Cookie', biscuit(req, '', 0)); return {};
    },
  };
  function moi(req) { const c = comptes.deJeton(lireJeton(req)); if (!c) throw new Refus('Tu n\'es plus connecté. Reconnecte-toi.'); return c; }

  return async function api(nom, req, res) {
    const repondre = (code, o) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' }); res.end(JSON.stringify(o)); };
    try {
      if (nom === 'moi' && req.method === 'GET') { const c = comptes.deJeton(lireJeton(req)); return repondre(200, { compte: c ? comptes.public(c) : null, ...catalogue }); }
      if (nom === 'mot' && req.method === 'GET') return repondre(200, motDuJour.voir(comptes.deJeton(lireJeton(req))));
      if (nom === 'classement' && req.method === 'GET') { const q = new URL(req.url, 'http://x').searchParams, d = q.get('duel'); if (d) return repondre(200, { liste: comptes.classementDuel(d) }); const j = q.get('jeu'); return repondre(200, { liste: comptes.classement(Object.hasOwn(GAMES, j ?? '') ? j : null) }); }
      if (nom === 'joueur' && req.method === 'GET') { const c = comptes.parPseudo(new URL(req.url, 'http://x').searchParams.get('pseudo')); if (!c) throw new Refus('Ce joueur n\'existe plus.'); return repondre(200, { joueur: { ...comptes.public(c), histo: c.histo, mot: motDuJour.statsDe(c) } }); }
      if (!Object.hasOwn(actions, nom) || req.method !== 'POST') return repondre(404, { erreur: 'Adresse inconnue.' });
      if (!memeSite(req) || !/^application\/json/.test(req.headers['content-type'] || '')) return repondre(403, { erreur: 'Demande refusée.' });
      repondre(200, await actions[nom](await corps(req), req, res));
    } catch (e) {
      if (e instanceof Refus) return repondre(400, { erreur: e.message });
      console.error('Erreur', nom, e.message); repondre(500, { erreur: 'Le site n\'a pas pu enregistrer. Réessaie dans un instant.' });
    }
  };
}
module.exports = { creerApi, lireJeton, memeSite };
