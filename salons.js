// Le socle commun à tous les jeux : salons, pseudos, hôte, reconnexion, scores.
// Un jeu ne s'occupe que de ses règles (voir le dossier games).
const crypto = require('crypto');
const GAMES = { imposteur: require('./games/imposteur'), dessin: require('./games/dessin'), mots: require('./games/mots'), auteur: require('./games/auteur'), telephone: require('./games/telephone'), traitre: require('./games/traitre'), culture: require('./games/culture'), eclair: require('./games/eclair') };
const soiree = require('./games/soiree')({ ...GAMES });
GAMES.soiree = soiree;
const { parseWords } = require('./games/commun');

const MAX = 10;
const LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ';
const HOST_GRACE = 15000;      // l'hôte a 15 s pour revenir avant de passer la main
const LOBBY_GRACE = 60000;     // une place libre est effacée du salon après 1 min
const EMPTY_GRACE = 15 * 60000; // un salon vide est gardé 15 min

const clean = (s, n) => String(s ?? '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
const later = (fn, ms) => { const t = setTimeout(fn, ms); t.unref?.(); return t; };

class Salons {
  constructor(comptes) { this.comptes = comptes; this.rooms = new Map(); this.avatars = new Map(); }

  close() { for (const r of this.rooms.values()) { clearTimeout(r.turnTimer); clearTimeout(r.emptyTimer); } this.rooms.clear(); }

  handle(ws, m) {
    if (m.t === 'create') return this.create(ws, m);
    if (m.t === 'join') return this.join(ws, m);
    const { room, player } = ws;
    if (!room || !player) return;
    if (m.t === 'leave' || m.t === 'kick') setTimeout(() => this.social?.(), 0);
    const host = room.hostId === player.id;
    const game = GAMES[room.jeu], libre = !room.round && !room.soiree; // libre : on est dans le salon, entre deux parties
    switch (m.t) {
      case 'leave': return this.remove(room, player, 'leave');
      case 'kick': {
        const p = room.players.find((x) => x.id === m.id);
        if (host && p && p !== player) this.remove(room, p, 'kick');
        return;
      }
      case 'choose': // l'hôte change de jeu, les réglages de chaque jeu sont gardés
        if (host && libre && Object.hasOwn(GAMES, m.game) && !GAMES[m.game].cache) { room.gameId = m.game; this.push(room); }
        return;
      case 'team':
        if (libre && game.team?.(room, player, m, host)) this.push(room);
        return;
      case 'live': {
        const data = room.round && game.live?.(room, player, m);
        if (data) for (const p of room.players) if (p !== player) send(p.ws, { t: 'live', ...data });
        return;
      }
      case 'settings':
        if (host && libre) { room.config[room.gameId] = game.settings({ ...room.settings, ...m.settings }); this.push(room); }
        return;
      case 'words':
        if (libre) { player.words = parseWords(String(m.text ?? '')); this.push(room); }
        return;
      case 'questions':
        if (libre) { player.questions = [...new Set(String(m.text ?? '').split('\n').map((l) => clean(l, 140)).filter((l) => l.length > 2))].slice(0, 100); this.push(room); }
        return;
      case 'chat': {
        const text = clean(m.text, 240), now = Date.now();
        if (!text || now - (player.parle || 0) < 400) return;
        player.parle = now;
        const msg = { id: player.id, nom: player.name, text };
        room.chat.push(msg); if (room.chat.length > 60) room.chat.shift();
        for (const p of room.players) send(p.ws, { t: 'chat', msg });
        return;
      }
      case 'start': {
        if (!host || (room.round && !room.round.over)) return;
        this.sweep(room);
        const s = room.soiree;
        // Dans une soirée, le même bouton lance la manche annoncée ou passe à la suivante.
        const err = room.gameId !== 'soiree' ? game.start(room) : !s || s.phase === 'fin' ? soiree.commencer(room) : s.phase === 'annonce' ? soiree.lancer(room) : soiree.suite(room);
        if (room.soiree?.phase === 'fin') this.finSoiree(room);
        if (err) send(ws, { t: 'err', msg: err });
        return this.push(room);
      }
      case 'lobby':
        if (host && !libre) { room.round = null; room.soiree = null; clearTimeout(room.turnTimer); this.sweep(room); this.push(room); }
        return;
      case 'resetScores':
        if (host && libre) { for (const p of room.players) p.score = 0; this.push(room); }
        return;
      case 'game':
        {
          if (!room.round) return;
          const done = game.action(room, player, m, host); // vrai, faux, ou un message d'erreur
          if (typeof done === 'string') send(ws, { t: 'err', msg: done });
          else if (done) this.push(room);
        }
        return;
      case 'profile': return this.profile(ws, room, player, m);
    }
  }

  // Photo, bio et statistiques viennent du navigateur du joueur : on vérifie tout avant de les montrer aux autres.
  profile(ws, room, p, m) {
    if (p.compte) return; // son profil vient de son compte, pas du navigateur
    if (m.name !== undefined) {
      const name = clean(m.name, 16);
      if (name && name !== p.name) {
        if (room.players.some((x) => x !== p && !x.gone && x.name.toLowerCase() === name.toLowerCase())) send(ws, { t: 'err', kind: 'name', msg: `« ${name} » est déjà pris dans cette salle. Tu gardes « ${p.name} » ici.` });
        else p.name = name;
      }
    }
    if (m.bio !== undefined) p.bio = clean(m.bio, 140);
    if (m.stats && typeof m.stats === 'object') {
      const n = (k) => Math.max(0, Math.min(999999, Math.floor(Number(m.stats[k])) || 0));
      p.stats = { played: n('played'), won: n('won'), imp: n('imp'), impWon: n('impWon'), points: n('points') };
    }
    if (m.avatar !== undefined) {
      this.dropAvatar(p);
      const b64 = /^data:image\/jpeg;base64,([A-Za-z0-9+/=]+)$/.exec(String(m.avatar ?? ''))?.[1];
      const buf = b64 && Buffer.from(b64, 'base64');
      if (buf && buf.length < 45000 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
        p.avatar = crypto.randomBytes(12).toString('hex');
        this.avatars.set(p.avatar, buf);
      }
    }
    this.push(room);
  }

  // Relie une place au compte connecté. Un compte n'occupe qu'une place par salle.
  relier(ws, room, p) {
    const c = ws.compte;
    if (!c) { p.compte = null; return; }
    if (room.players.some((x) => x !== p && !x.gone && x.compte === c)) return;
    const nouveau = p.compte !== c;
    this.dropAvatar(p); p.compte = c; this.copier(p);
    if (nouveau && !room.players.some((x) => x !== p && !x.gone && x.name.toLowerCase() === c.pseudo.toLowerCase())) p.name = c.pseudo;
  }
  copier(p) { const { bio, avatar, stats, badges, rang } = this.comptes.public(p.compte); Object.assign(p, { bio, avatar, stats, badges, rang }); }

  // Après une modification du profil : met à jour les salles où ce joueur est assis.
  actualiser(c) {
    let note = null;
    for (const room of this.rooms.values()) for (const p of room.players) if (p.compte === c && !p.gone) {
      this.copier(p);
      if (room.players.some((x) => x !== p && !x.gone && x.name.toLowerCase() === c.pseudo.toLowerCase())) note = `« ${c.pseudo} » est déjà pris dans cette salle. Tu y gardes « ${p.name} ».`;
      else p.name = c.pseudo;
      this.push(room);
    }
    return note;
  }
  detacher(c) { for (const room of this.rooms.values()) for (const p of room.players) if (p.compte === c) { p.compte = null; p.avatar = null; p.bio = ''; p.stats = null; p.badges = p.rang = null; this.push(room); } }

  // À la fin d'une manche, le serveur compte lui-même les victoires : impossible de les inventer.
  bilan(room) {
    const r = room.round;
    if (!r?.over || r.counted) return;
    r.counted = true;
    if (room.soiree) soiree.compter(room);
    if (!r.won) return;
    for (const p of room.players) if (p.compte && r.order.includes(p.id)) {
      const faits = GAMES[room.jeu].faits?.(r, p.id);
      const autres = r.order.filter((id) => id !== p.id).map((id) => room.players.find((x) => x.id === id)?.name).filter(Boolean);
      this.feliciter(p, this.comptes.compter(p.compte, { jeu: room.jeu, contre: autres, won: r.won.includes(p.id), imp: !!r.impostors?.includes(p.id), points: r.gain[p.id], faits }));
    }
  }
  finSoiree(room) {
    const s = room.soiree;
    if (s.counted) return;
    s.counted = true;
    for (const p of room.players) if (p.compte && p.id in s.points) this.feliciter(p, this.comptes.compter(p.compte, { jeu: 'soiree', won: s.gagnants.includes(p.id), general: false }));
  }
  feliciter(p, gain) {
    this.copier(p);
    if (gain.badges.length || gain.rang) send(p.ws, { t: 'gain', ...gain });
  }

  dropAvatar(p) { if (p.avatar) this.avatars.delete(p.avatar); p.avatar = null; }

  create(ws, m) {
    const name = clean(m.name, 16);
    if (!name) return send(ws, { t: 'err', msg: 'Choisis un pseudo pour ouvrir une salle.' });
    if (this.rooms.size > 2000) return send(ws, { t: 'err', msg: 'Trop de salles ouvertes en ce moment. Réessaie dans quelques minutes.' });
    let code;
    do { code = Array.from({ length: 4 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join(''); } while (this.rooms.has(code));
    const room = { code, gameId: Object.hasOwn(GAMES, m.game ?? '') && !GAMES[m.game].cache ? m.game : 'imposteur', config: Object.fromEntries(Object.entries(GAMES).map(([k, g]) => [k, g.settings({})])), soiree: null, chat: [],
      get jeu() { return this.soiree?.jeu || this.gameId; }, // le jeu en cours, même pendant une soirée
      get settings() { const c = this.config[this.jeu]; return !this.soiree ? c : this.jeu === 'auteur' ? { ...c, total: 3 } : this.jeu === 'culture' ? { ...c, total: 5 } : c; }, teams: {}, players: [], hostId: null, round: null, used: new Set(), colors: 0 };
    room.update = () => this.push(room);
    this.rooms.set(code, room);
    this.seat(ws, room, name);
  }

  join(ws, m) {
    const room = this.rooms.get(String(m.code ?? '').toUpperCase());
    if (!room) return send(ws, { t: 'err', kind: 'noroom', msg: "Cette salle n'existe pas ou plus. Vérifie le code, ou ouvre une nouvelle salle." });
    // Retour d'un joueur connecté depuis un autre appareil : il retrouve sa place si elle est libre.
    const sienne = ws.compte && room.players.find((p) => p.compte === ws.compte && !p.gone && !p.ws);
    const back = typeof m.token === 'string' && room.players.find((p) => p.token === m.token && !p.gone);
    // "soft" : jeton retrouvé depuis un autre onglet, on ne vole pas une place occupée.
    if (back && !(m.soft && back.ws)) {
      if (back.ws && back.ws !== ws) { const old = back.ws; old.room = old.player = null; send(old, { t: 'bye', why: 'other' }); old.close(); }
      return this.attach(ws, room, back);
    }
    if (sienne) return this.attach(ws, room, sienne);
    const name = clean(m.name, 16);
    if (!name) return send(ws, { t: 'err', kind: 'needname', msg: '' });
    if (room.players.filter((p) => !p.gone).length >= MAX) return send(ws, { t: 'err', msg: `Cette salle est complète (${MAX} joueurs).` });
    if (room.players.some((p) => !p.gone && p.name.toLowerCase() === name.toLowerCase())) return send(ws, { t: 'err', msg: `« ${name} » est déjà pris dans cette salle. Choisis un autre pseudo.` });
    this.seat(ws, room, name);
  }

  seat(ws, room, name) {
    const taken = new Set(room.players.map((p) => p.color));
    let color = 0; while (taken.has(color)) color++;
    const p = { id: crypto.randomBytes(5).toString('hex'), token: crypto.randomBytes(18).toString('hex'), name, color, score: 0, words: [], questions: [], bio: '', badges: null, rang: null, stats: null, avatar: null, compte: null, ws: null, gone: false };
    room.players.push(p);
    if (!room.hostId) room.hostId = p.id;
    this.attach(ws, room, p);
  }

  attach(ws, room, p) {
    if (ws.player && ws.player !== p) this.disconnect(ws);
    p.ws = ws; ws.room = room; ws.player = p; this.social?.();
    this.relier(ws, room, p);
    clearTimeout(p.timer); clearTimeout(room.emptyTimer);
    const h = room.players.find((x) => x.id === room.hostId);
    if (!h || h.gone) room.hostId = p.id;
    send(ws, { t: 'joined', code: room.code, token: p.token, id: p.id });
    send(ws, { t: 'chats', liste: room.chat });
    this.push(room);
  }

  disconnect(ws) {
    const { room, player: p } = ws;
    if (!room || !p || p.ws !== ws) return;
    p.ws = null; ws.room = ws.player = null;
    clearTimeout(p.timer);
    p.timer = later(() => {
      if (p.ws || p.gone) return;
      if (room.hostId === p.id) { this.newHost(room); this.push(room); }
      p.timer = later(() => { if (!p.ws && !room.round && !room.soiree) this.remove(room, p, 'lost'); }, LOBBY_GRACE - HOST_GRACE);
    }, HOST_GRACE);
    if (room.round) GAMES[room.jeu].presence(room);
    this.checkEmpty(room);
    this.push(room);
  }

  remove(room, p, why) {
    const ws = p.ws;
    p.ws = null; p.gone = true; clearTimeout(p.timer);
    if (ws) { ws.room = ws.player = null; send(ws, { t: 'bye', why }); }
    if (room.hostId === p.id) this.newHost(room);
    // En pleine manche, la place reste visible jusqu'à la fin.
    if (room.round) GAMES[room.jeu].presence(room); else this.sweep(room);
    this.checkEmpty(room);
    this.push(room);
  }

  sweep(room) { for (const p of room.players) if (p.gone) this.dropAvatar(p); room.players = room.players.filter((p) => !p.gone); }

  newHost(room) {
    const next = room.players.find((p) => p.ws && !p.gone);
    if (next) room.hostId = next.id;
  }

  checkEmpty(room) {
    if (room.players.some((p) => p.ws)) return;
    clearTimeout(room.emptyTimer);
    room.emptyTimer = later(() => { clearTimeout(room.turnTimer); for (const p of room.players) this.dropAvatar(p); this.rooms.delete(room.code); }, EMPTY_GRACE);
  }

  // Chaque joueur reçoit SA version de la partie : les secrets des autres ne quittent jamais le serveur.
  push(room) {
    this.bilan(room);
    const game = GAMES[room.jeu];
    const players = room.players.map((p) => ({ id: p.id, name: p.name, color: p.color, score: p.score, on: !!p.ws, gone: p.gone, words: p.words.length, bio: p.bio, stats: p.stats, avatar: p.avatar, compte: !!p.compte, badges: p.badges, rang: p.rang, questions: p.questions.length }));
    for (const p of room.players) {
      if (!p.ws) continue;
      send(p.ws, {
        t: 'state', now: Date.now(), code: room.code, me: p.id, hostId: room.hostId, players,
        game: room.jeu, soiree: room.soiree && soiree.view(room), min: game.min, settings: room.settings, options: game.options, teams: room.teams,
        round: room.round ? game.view(room, p) : null,
      });
    }
  }
}

module.exports = { Salons, GAMES };
