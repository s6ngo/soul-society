// Qui est connecté, les amis, les invitations. Chaque joueur connecté reçoit une liste à jour.
const send = (ws, m) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
class Social {
  constructor(comptes, salons, duels, clients) {
    Object.assign(this, { comptes, salons, duels, clients, prevu: null });
    duels.connexions = (c) => [...clients()].filter((w) => w.compte === c && w.readyState === 1);
    duels.social = () => this.annoncer();
  }
  // Plusieurs changements rapprochés ne font qu'un envoi.
  annoncer() { if (this.prevu) return; this.prevu = setTimeout(() => { this.prevu = null; this.envoyer(); }, 250); this.prevu.unref?.(); }
  fermer() { clearTimeout(this.prevu); }
  activite(c) {
    const L = this.duels.connexions(c); if (!L.length) return null;
    if (L.some((w) => w.player)) return 'salle';
    const d = L.find((w) => w.duel?.partie && !w.duel.partie.fin); return d ? (d.siege >= 0 ? 'duel' : 'regarde') : 'libre';
  }
  carte(c) { const { pseudo, avatar, rang } = this.comptes.public(c); return { pseudo, avatar, rang: rang.nom, etat: this.activite(c) }; }
  envoyer() {
    const ws = [...this.clients()].filter((w) => w.readyState === 1), en = [...new Set(ws.map((w) => w.compte).filter(Boolean))], cartes = new Map(en.slice(0, 60).map((c) => [c, this.carte(c)])), direct = this.duels.direct();
    for (const w of ws) {
      const c = w.compte, m = { t: 'social', total: ws.length, enLigne: [...cartes].filter(([k]) => k !== c).map(([, v]) => v), ...direct };
      if (c) { m.amis = []; m.recues = []; m.envoyees = []; for (const [id, e] of Object.entries(c.amis)) { const a = this.comptes.parId.get(id); if (a) ({ ami: m.amis, recu: m.recues, envoye: m.envoyees })[e].push(cartes.get(a) || this.carte(a)); } m.amis.sort((a, b) => !!b.etat - !!a.etat || a.pseudo.localeCompare(b.pseudo)); }
      send(w, m);
    }
  }
  handle(ws, m) {
    const c = ws.compte, a = this.comptes.parPseudo(m.pseudo), dire = (msg) => send(ws, { t: 'err', msg });
    if (!c) return dire('Connecte-toi pour avoir des amis.');
    if (!a) return dire('Personne n\'a ce pseudo. Vérifie l\'orthographe.');
    if (a === c) return dire('Tu ne peux pas t\'ajouter toi-même.');
    if (m.t === 'inviter') {
      const r = ws.player && ws.room; if (!r || c.amis[a.id] !== 'ami' || Date.now() - (ws.invite || 0) < 1500) return;
      ws.invite = Date.now(); const L = this.duels.connexions(a); if (!L.length) return dire(`${a.pseudo} n'est pas connecté.`);
      for (const w of L) send(w, { t: 'invitation', de: c.pseudo, avatar: c.photo?.id ?? null, code: r.code }); return send(ws, { t: 'info', msg: `Invitation envoyée à ${a.pseudo}.` });
    }
    const avant = c.amis[a.id];
    if (m.a === 'ajouter') {
      if (avant === 'ami' || avant === 'envoye') return;
      if (avant === 'recu') { c.amis[a.id] = 'ami'; a.amis[c.id] = 'ami'; for (const w of this.duels.connexions(a)) send(w, { t: 'info', msg: `${c.pseudo} a accepté ta demande d'ami.` }); }
      else { if (Object.keys(c.amis).length >= 200) return dire('Ta liste d\'amis est pleine.'); c.amis[a.id] = 'envoye'; a.amis[c.id] = 'recu'; for (const w of this.duels.connexions(a)) send(w, { t: 'info', msg: `${c.pseudo} t'a envoyé une demande d'ami.` }); }
    } else if (m.a === 'retirer') { if (!avant) return; delete c.amis[a.id]; delete a.amis[c.id]; } else return;
    for (const x of [c, a]) this.comptes.sauver(x).catch(() => {});
    this.envoyer();
  }
}
module.exports = { Social };
