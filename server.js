// Point d'entrée : sert les pages et relie chaque joueur à son salon.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const { Salons, GAMES } = require('./salons');
const { Comptes } = require('./comptes');
const { Duels } = require('./duels');
const { Social } = require('./social');
const { creerApi, lireJeton, memeSite } = require('./api');

const PUBLIC = path.join(__dirname, 'public');
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.woff2': 'font/woff2', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.txt': 'text/plain; charset=utf-8' };

// Liste fermée des fichiers servis : rien d'autre n'est accessible depuis l'extérieur.
const FILES = new Map();
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else FILES.set('/' + path.relative(PUBLIC, p).split(path.sep).join('/'), p);
  }
})(PUBLIC);

function createServer(comptes, { antispam = true, maintenant = Date.now } = {}) {
  const server = http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url === '/sante') return res.end('ok');
    if (url.startsWith('/api/')) return api(url.slice(5), req, res);
    if (url.startsWith('/photo/')) {
      const photo = salons.avatars.get(url.slice(7)) || comptes.photos.get(url.slice(7));
      if (!photo) { res.writeHead(404); return res.end(); }
      res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=86400', 'X-Content-Type-Options': 'nosniff' });
      return res.end(photo);
    }
    const file = url === '/' || /^\/(s\/[A-Za-z]{4}|d\/[A-Za-z]{5}|duels|classement|amis|profil|mot)$/.test(url) ? FILES.get('/index.html') : FILES.get(url);
    if (!file) { res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Page introuvable'); }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream',
      'Cache-Control': /\.(woff2|wasm)$/.test(file) ? 'max-age=604800' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    });
    fs.createReadStream(file).pipe(res);
  });

  const salons = new Salons(comptes), duels = new Duels(comptes), api = creerApi(comptes, salons, GAMES, maintenant);
  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 72 * 1024, verifyClient: ({ req }) => memeSite(req) });
  const social = new Social(comptes, salons, duels, () => wss.clients); salons.social = () => social.annoncer(); salons.clients = () => wss.clients;
  wss.on('connection', (ws, req) => {
    ws.compte = comptes.deJeton(lireJeton(req));
    ws.alive = true;
    ws.budget = 40; // anti-spam : 40 messages d'avance, 10 de plus par seconde
    ws.last = Date.now();
    ws.on('pong', () => { ws.alive = true; });
    ws.on('error', () => {});
    ws.on('message', (raw) => {
      const now = Date.now();
      ws.budget = Math.min(40, ws.budget + (now - ws.last) / 100);
      ws.last = now;
      if (--ws.budget < 0 && antispam) return;
      let m;
      try { m = JSON.parse(raw); } catch { return; }
      if (!m || typeof m !== 'object') return;
      const t = String(m.t);
      if ((t === 'create' || t === 'join') && ws.duel) duels.partir(ws);
      if (t === 'create' || t === 'join') duels.sortirFile(ws);
      try { (t.startsWith('d.') ? duels : t === 'ami' || t === 'inviter' ? social : salons).handle(ws, m); } catch (e) { console.error('Erreur sur', m.t, e); }
    });
    ws.on('close', () => { salons.disconnect(ws); duels.deconnecter(ws); social.annoncer(); });
    social.annoncer();
  });
  // Garde les connexions ouvertes et repère celles qui sont mortes.
  const beat = setInterval(() => {
    for (const ws of wss.clients) {
      if (!ws.alive) { ws.terminate(); continue; }
      ws.alive = false; ws.ping();
    }
  }, 25000);
  server.on('close', () => { clearInterval(beat); salons.close(); duels.close(); social.fermer(); });
  server.stop = () => { for (const c of wss.clients) c.terminate(); wss.close(); server.close(); };
  return server;
}

module.exports = { createServer };

if (require.main === module) {
  const port = process.env.PORT || 3000;
  // Si la base ne répond pas, on s'arrête : mieux vaut un site fermé qu'un site qui croit que personne n'a de compte.
  new Comptes().ouvrir().then((comptes) => {
    const server = createServer(comptes);
    server.listen(port, () => console.log(`Soul Society est ouvert : http://localhost:${port} (${comptes.parId.size} compte${comptes.parId.size > 1 ? 's' : ''})`));
    for (const sig of ['SIGTERM', 'SIGINT']) process.once(sig, async () => { server.stop(); await comptes.fermer().catch(() => {}); process.exit(0); });
  }).catch((e) => { console.error('Impossible d\'ouvrir les comptes :', e.message); process.exit(1); });
}
