'use strict';
// Chargé en dernier : tout est prêt, on lance le site.
setInterval(tick, 250);
// Évite que l'hébergeur endorme le site pendant une longue discussion.
setInterval(() => { if (ws?.readyState === 1) ws.send('{"t":"ping"}'); }, 4 * 60000);
render();
// On regarde d'abord si tu es connecté, pour entrer dans la salle ou le duel avec ton compte.
api('moi').then((o) => { CATALOGUE = o; entrer(o.compte); }).catch(() => {}).finally(() => { if (!code && !duelCode) allerPage(pageDe(), true); else render(); connect(); });
