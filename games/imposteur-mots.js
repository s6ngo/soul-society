// Chaque paire contient deux mots proches. En mode « aucun mot », un seul des deux est tiré.
// Pour ajouter un mot : ajoute une paire à la liste de ton choix.
const p = (s) => s.trim().split('\n').map((l) => l.split('/').map((w) => w.trim()));

module.exports = {
  quotidien: { name: 'Quotidien', words: p(`
Bouteille / Canette
Parapluie / Parasol
Canapé / Lit
Douche / Piscine
Réveil / Montre
Clé / Mot de passe
Miroir / Photo
Brosse à dents / Peigne
Ascenseur / Escalator
Oreiller / Couette
Valise / Sac à dos
Lunettes / Lentilles
Vélo / Trottinette
Aspirateur / Balai
Bougie / Lampe
Poubelle / Recyclage
Chaussettes / Gants
Facture / Amende
Frigo / Climatisation
Sieste / Grasse matinée
Voisin / Colocataire
Permis de conduire / Baccalauréat
Dentiste / Coiffeur
Métro / Bus
Chat / Chien
Moustique / Guêpe`) },
  bouffe: { name: 'Bouffe', words: p(`
Raclette / Fondue
Kebab / Tacos
Crêpe / Gaufre
Pizza / Quiche
Sushi / Huître
Croissant / Pain au chocolat
Café / Thé
Ketchup / Mayonnaise
Burger / Hot-dog
Frites / Chips
Nutella / Confiture
Camembert / Roquefort
Pastèque / Melon
Champagne / Cidre
Glace / Yaourt
Ail / Oignon
Popcorn / Barbe à papa
Couscous / Paella
Miel / Sirop d'érable
Cantine / Fast-food
Barbecue / Pique-nique
Piment / Moutarde
Avocat / Concombre
Œuf / Poulet
Bûche de Noël / Galette des rois`) },
  jeux: { name: 'Jeux vidéo et internet', words: p(`
Minecraft / Terraria
Fortnite / PUBG
Mario Kart / Trackmania
League of Legends / Dota
Valorant / Counter-Strike
Pokémon / Digimon
Les Sims / Animal Crossing
GTA / Cyberpunk 2077
Among Us / Loup-garou
Rocket League / FIFA
Tetris / Candy Crush
Zelda / Skyrim
Pac-Man / Snake
Manette / Clavier
Discord / TeamSpeak
Twitch / YouTube
TikTok / Instagram
Lag / Bug
Speedrun / Marathon
Boss final / Mini-boss
Tricheur / Smurf
Skin / Emote
Wi-Fi / Bluetooth
Mème / Emoji
Casque VR / Lunettes 3D`) },
  ecran: { name: 'Films, séries et pop', words: p(`
Star Wars / Star Trek
Harry Potter / Le Seigneur des anneaux
Batman / Iron Man
Titanic / Avatar
Shrek / Moi, moche et méchant
Naruto / One Piece
Dragon Ball / Saint Seiya
Les Simpson / Family Guy
Breaking Bad / Narcos
Game of Thrones / Vikings
Squid Game / Hunger Games
Jurassic Park / King Kong
Matrix / Inception
Koh-Lanta / Pékin Express
Top Chef / Le Meilleur Pâtissier
Astérix / Lucky Luke
James Bond / OSS 117
Eurovision / The Voice
Zombie / Vampire
Sherlock Holmes / Hercule Poirot
Godzilla / Alien
Kaamelott / Les Visiteurs
Toy Story / Cars
Stranger Things / Black Mirror
Doublage / Sous-titres`) },
  dehors: { name: 'Lieux et sorties', words: p(`
Plage / Désert
Cinéma / Théâtre
Paris / Londres
Tour Eiffel / Statue de la Liberté
Camping / Hôtel
Boîte de nuit / Concert
Zoo / Aquarium
Ski / Surf
Bowling / Billard
Karting / Auto-tamponneuses
Escape game / Labyrinthe
Aéroport / Gare
Bibliothèque / Musée
Château / Cathédrale
Montagne / Volcan
Parc d'attractions / Fête foraine
Mariage / Anniversaire
Halloween / Carnaval
Feu d'artifice / Orage
Japon / Corée
Bretagne / Normandie
Football / Rugby
Tennis / Ping-pong
Supermarché / Marché
Salle de sport / Vestiaire`) },
  tordu: { name: 'Un peu tordu', words: p(`
Gueule de bois / Grippe
Ronflement / Tronçonneuse
Slip / Maillot de bain
Selfie / Photo d'identité
Belle-mère / Prof de maths
Râteau / Entretien raté
Pigeon / Rat
Rot / Éternuement
Contrôleur / Policier
Ex / Colocataire
Réunion / Salle d'attente
Régime / Abonnement à la salle
Tatouage / Coup de soleil
Karaoké / Douche
Perruque / Serpillière
Clown / Maire
Bébé / Réveil
Sauna / Métro en août
Chaussettes sales / Fromage
Mensonge / Excuse
Crush / Serveur
Banquier / Voleur
Moustache / Balayette
Caleçon / Drapeau
Secte / Club de sport`) },
};
