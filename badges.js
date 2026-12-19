// Les badges et les rangs. Ils se calculent à la fin de chaque manche, à partir des statistiques du compte.
// s = statistiques, f = ce qui s'est passé dans cette manche (voir « faits » dans chaque jeu).
const jeu = (s, k) => s.jeux[k] || { played: 0, won: 0, imp: 0, impWon: 0 };
const BADGES = [
  { id: 'premier', kanji: '初', nom: 'Premier sang', desc: 'Gagner une première manche', ok: (s) => s.won >= 1 },
  { id: 'dix', kanji: '十', nom: 'Habitué', desc: 'Gagner 10 manches', ok: (s) => s.won >= 10 },
  { id: 'cent', kanji: '百', nom: 'Légende', desc: 'Gagner 100 manches', ok: (s) => s.won >= 100 },
  { id: 'montagne', kanji: '山', nom: 'Increvable', desc: 'Jouer 100 manches', ok: (s) => s.played >= 100 },
  { id: 'serie3', kanji: '連', nom: 'En feu', desc: 'Gagner 3 manches de suite', ok: (s) => s.record >= 3 },
  { id: 'serie6', kanji: '炎', nom: 'Inarrêtable', desc: 'Gagner 6 manches de suite', ok: (s) => s.record >= 6 },
  { id: 'six', kanji: '六', nom: 'Touche-à-tout', desc: 'Jouer à six jeux de groupe différents', ok: (s) => ['imposteur', 'dessin', 'mots', 'auteur', 'telephone', 'traitre', 'culture'].filter((k) => jeu(s, k).played).length >= 6 },
  { id: 'savant', kanji: '学', nom: 'Le savant', desc: 'Gagner 5 parties de Culture G', ok: (s) => jeu(s, 'culture').won >= 5 },
  { id: 'masque', kanji: '仮', nom: 'Le masque', desc: "Gagner 5 fois en imposteur", ok: (s) => jeu(s, 'imposteur').impWon + jeu(s, 'dessin').impWon >= 5 },
  { id: 'ombre', kanji: '影', nom: "Maître de l'ombre", desc: "Gagner 20 fois en imposteur", ok: (s) => jeu(s, 'imposteur').impWon + jeu(s, 'dessin').impWon >= 20 },
  { id: 'limier', kanji: '眼', nom: 'Fin limier', desc: "Démasquer 15 fois l'imposteur", ok: (s) => ['imposteur', 'dessin'].reduce((n, k) => n + jeu(s, k).won - jeu(s, k).impWon, 0) >= 15 },
  { id: 'saboteur', kanji: '絵', nom: 'Vandale', desc: 'Gagner en imposteur au Faux Dessinateur', ok: (s) => jeu(s, 'dessin').impWon >= 1 },
  { id: 'mots', kanji: '言', nom: 'Télépathe', desc: 'Gagner 5 parties de Mots secrets', ok: (s) => jeu(s, 'mots').won >= 5 },
  { id: 'noir', kanji: '黒', nom: 'Main maudite', desc: 'Révéler le mot noir', ok: (s, f) => !!f.noir },
  { id: 'plume', kanji: '筆', nom: 'Plume acérée', desc: 'Marquer 12 points dans une partie de Qui a écrit ça ?', ok: (s, f) => f.auteur >= 12 },
  { id: 'brume', kanji: '霧', nom: 'Insaisissable', desc: "Écrire 3 réponses que personne n'attribue bien, en une partie", ok: (s, f) => f.introuvable >= 3 },
  { id: 'coeur', kanji: '心', nom: 'Coqueluche', desc: 'Recevoir 5 coups de cœur dans une partie', ok: (s, f) => f.coeurs >= 5 },
  { id: 'sabre', kanji: '刀', nom: 'Loyal', desc: 'Gagner 3 fois au Traître côté Shinigami', ok: (s) => jeu(s, 'traitre').won - jeu(s, 'traitre').impWon >= 3 },
  { id: 'arc', kanji: '弓', nom: 'Infiltré', desc: 'Gagner 3 fois au Traître côté Quincy', ok: (s) => jeu(s, 'traitre').impWon >= 3 },
  { id: 'duel', kanji: '闘', nom: 'Premier duel', desc: 'Gagner un duel', ok: (s) => s.duels.won >= 1 },
  { id: 'duel25', kanji: '武', nom: 'Bretteur', desc: 'Gagner 25 duels', ok: (s) => s.duels.won >= 25 },
  { id: 'serieduel', kanji: '無', nom: 'Invaincu', desc: 'Gagner 5 duels de suite', ok: (s) => s.duels.record >= 5 },
  { id: 'mat', kanji: '王', nom: 'Régicide', desc: 'Gagner une partie d\'échecs par mat', ok: (s, f) => !!f.mat },
  { id: 'elo', kanji: '星', nom: 'Stratège', desc: 'Atteindre 1300 Elo aux échecs', ok: (s, f) => f.eloEchecs >= 1300 },
  { id: 'eclair', kanji: '速', nom: 'Pas éclair', desc: 'Gagner un duel de réflexes 5 à 0', ok: (s, f) => !!f.parfait },
  { id: 'huit', kanji: '八', nom: 'Maître d\'armes', desc: 'Gagner aux huit duels', ok: (s) => ['echecs', 'puissance4', 'morpion', 'bataille', 'pfc', 'dames', 'memory', 'reflexes'].every((k) => jeu(s, k).won) },
  { id: 'fete', kanji: '祭', nom: 'Endiablé', desc: 'Remporter une Soirée endiablée', ok: (s) => jeu(s, 'soiree').won >= 1 },
];
// Une manche jouée = 1 point d'expérience, gagnée = 3. Un duel, plus court : 1 joué, 2 gagné.
const RANGS = [[0, '魂', 'Âme errante'], [5, '学', "Élève de l'Académie"], [20, '刃', 'Shinigami'], [60, '士', 'Officier'], [130, '副', 'Vice-capitaine'], [250, '隊', 'Capitaine'], [500, '総', 'Capitaine-commandant']].map(([xp, kanji, nom]) => ({ xp, kanji, nom }));
const xp = (s) => s.played + 2 * s.won + s.duels.played + s.duels.won;
function rang(s) {
  const x = xp(s), i = RANGS.findLastIndex((r) => x >= r.xp), suite = RANGS[i + 1];
  return { i, nom: RANGS[i].nom, kanji: RANGS[i].kanji, xp: x, depuis: RANGS[i].xp, suite: suite ? { nom: suite.nom, xp: suite.xp } : null };
}
const gagnes = (s, f, deja) => BADGES.filter((b) => !deja[b.id] && b.ok(s, f)).map((b) => b.id);
module.exports = { gagnes, rang, catalogue: { badges: BADGES.map(({ id, kanji, nom, desc }) => ({ id, kanji, nom, desc })), rangs: RANGS } };
