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
Moustique / Guêpe
Serviette / Peignoir
Savon / Shampoing
Dentifrice / Bain de bouche
Fourchette / Cuillère
Assiette / Bol
Casserole / Poêle
Micro-ondes / Four
Lave-linge / Lave-vaisselle
Rideau / Volet
Tapis / Moquette
Chaise / Tabouret
Table / Bureau
Armoire / Commode
Stylo / Crayon
Ciseaux / Couteau
Colle / Scotch
Marteau / Tournevis
Échelle / Escabeau
Casquette / Bonnet
Écharpe / Cravate
Baskets / Tongs
Pyjama / Jogging
Ceinture / Bretelles
Bague / Bracelet
Parfum / Déodorant
Porte-monnaie / Carte bancaire
Voiture / Camion
Moto / Scooter
Avion / Hélicoptère
Ceinture de sécurité / Casque
Embouteillage / File d'attente
Lettre / Colis
Agenda / Calendrier
Interphone / Sonnette
Cheminée / Radiateur
Ventilateur / Sèche-cheveux
Mouchoir / Papier toilette
Pansement / Plâtre`) },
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
Bûche de Noël / Galette des rois
Spaghetti / Ramen
Lasagnes / Gratin
Riz / Semoule
Pomme / Poire
Fraise / Framboise
Citron / Pamplemousse
Banane / Ananas
Carotte / Radis
Tomate / Poivron
Courgette / Aubergine
Petits pois / Lentilles
Brocoli / Chou-fleur
Saucisson / Jambon
Steak / Côtelette
Nuggets / Cordon bleu
Saumon / Thon
Crevette / Homard
Soupe / Purée
Beurre / Margarine
Sucre / Sel
Lait / Crème
Baguette / Brioche
Donut / Beignet
Cookie / Madeleine
Tiramisu / Mousse au chocolat
Macaron / Meringue
Chewing-gum / Bonbon
Chocolat chaud / Cappuccino
Limonade / Soda
Bière / Vin
Vodka / Rhum
Smoothie / Milkshake
Céréales / Muesli
Omelette / Œufs brouillés
Galette de riz / Biscotte`) },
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
Casque VR / Lunettes 3D
Call of Duty / Battlefield
Overwatch / Apex Legends
Elden Ring / Dark Souls
Assassin's Creed / Hitman
Resident Evil / Silent Hill
Sonic / Crash Bandicoot
Street Fighter / Tekken
Super Smash Bros / Mortal Kombat
Roblox / Garry's Mod
Fall Guys / Takeshi's Castle
Dofus / World of Warcraft
Hollow Knight / Cuphead
Portal / Half-Life
God of War / Hades
Red Dead Redemption / Far West
Genshin Impact / Honkai Star Rail
Clash of Clans / Clash Royale
Pong / Casse-briques
PlayStation / Xbox
Nintendo Switch / Steam Deck
Souris / Pavé tactile
Écran / Télévision
Micro / Casque audio
Streamer / Youtubeur
Modérateur / Administrateur
Abonné / Follower
Snapchat / WhatsApp
Netflix / Disney+
Google / Wikipédia
Wikipédia / ChatGPT
Mot de passe / Code PIN
Virus / Spam
Podcast / Radio
GIF / Sticker
Hashtag / Arobase
Campeur / Sniper
Sauvegarde / Checkpoint
Rage quit / Déconnexion
Potion / Trousse de soins
Donjon / Raid`) },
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
Doublage / Sous-titres
Spider-Man / Ant-Man
Superman / Captain America
Le Joker / Harley Quinn
Pirates des Caraïbes / Peter Pan
Indiana Jones / Tomb Raider
Retour vers le futur / Doctor Who
Gladiator / Troie
Rocky / Creed
Fast and Furious / Taxi
Mission Impossible / Ocean's Eleven
Le Roi lion / Le Livre de la jungle
La Reine des neiges / Raiponce
Ratatouille / Le Monde de Nemo
Les Minions / Les Schtroumpfs
Bob l'éponge / Patrick l'étoile
Tom et Jerry / Titi et Grosminet
Scooby-Doo / SOS Fantômes
Tintin / Spirou
Peaky Blinders / Le Parrain
La Casa de Papel / Lupin
The Walking Dead / The Last of Us
Friends / How I Met Your Mother
Grey's Anatomy / Dr House
The Office / Brooklyn Nine-Nine
Intouchables / Bienvenue chez les Ch'tis
Le Dîner de cons / Le Père Noël est une ordure
Titeuf / Le Petit Nicolas
Questions pour un champion / Qui veut gagner des millions
Fantôme / Démon
Sorcier / Magicien
Loup-garou / Yéti
Robot / Androïde
Rap / Slam
Rock / Métal
Guitare / Violon
Piano / Accordéon
Batterie / Tambour
Bande-annonce / Générique`) },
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
Supermarché / Épicerie
Salle de sport / Vestiaire
Forêt / Jungle
Lac / Rivière
Île / Phare
Grotte / Tunnel
Pont / Passerelle
Immeuble / Maison
Ferme / Écurie
Hôpital / Pharmacie
École / Université
Cantine / Restaurant
Bar / Café
Casino / Salle d'arcade
Stade / Gymnase
Piscine / Toboggan aquatique
Patinoire / Piste de danse
Croisière / Ferry
Safari / Zoo
Randonnée / Pèlerinage
Escalade / Accrobranche
Parachute / Saut à l'élastique
Plongée / Apnée
Pêche / Chasse
Basket / Handball
Golf / Croquet
Boxe / Judo
Pétanque / Fléchettes
Festival / Rave party
Mariage / Baptême
Noël / Nouvel An
Espagne / Italie
Belgique / Suisse
New York / Los Angeles
Égypte / Maroc
Brésil / Mexique
Marseille / Nice
Lyon / Bordeaux
Station-service / Aire d'autoroute
Commissariat / Prison
Cimetière / Église
Auberge de jeunesse / Colonie de vacances`) },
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
Secte / Club de sport
Gastro / Trac
Haleine du matin / Camembert
Pet / Alarme incendie
Morve / Colle
Toilettes publiques / Scène de crime
Rendez-vous Tinder / Entretien d'embauche
Ghosting / Panne de réseau
Texto à son ex / Accident de voiture
Réveillon en famille / Procès
Oncle bourré / Animateur de soirée
Tonton gênant / Supporter de foot
Voisin bruyant / Marteau-piqueur
Stagiaire / Plante verte
Patron / Gardien de prison
Open space / Poulailler
Lundi matin / Enterrement
Coupe au bol / Casque de moto
Calvitie / Piste d'atterrissage
Poils de nez / Mauvaises herbes
Pieds qui puent / Poubelle en été
Dernier métro / Film d'horreur
Influenceur / Vendeur de tapis
Gourou / Coach de vie
Vendeur de voitures / Politicien
Horoscope / Météo
Dentier / Castagnettes
Sieste au bureau / Coma
Tente Quechua / Origami
Meuble en kit / Puzzle
Banane dans le sac / Scène d'horreur
Chihuahua / Alarme de voiture
Pigeon de parking / Dealer
Mamie au volant / Grand Theft Auto
Slip kangourou / Parachute
Douche froide / Rupture
Karaoké bourré / Chat qu'on écrase
Compte en banque / Désert
Excuse de retard / Scénario de film`) },
  anime: { name: 'Bleach, anime et manga', words: p(`
Bleach / Jujutsu Kaisen
Shinigami / Fantôme
Zanpakuto / Sabre laser
Bankai / Super Saiyan
Hollow / Titan
Quincy / Archer
Hueco Mundo / Enfer
Soul Society / Konoha
Ichigo / Naruto
Aizen / Light Yagami
Kenpachi / Zoro
Kon / Pikachu
Ninja / Samouraï
Katana / Kunaï
Attaque des Titans / Tokyo Ghoul
Demon Slayer / Fire Force
My Hero Academia / One Punch Man
Hunter x Hunter / Yu Yu Hakusho
Fullmetal Alchemist / Black Butler
Death Note / Code Geass
Chainsaw Man / Hellsing
Haikyu / Kuroko's Basket
Blue Lock / Captain Tsubasa
JoJo's Bizarre Adventure / Ken le Survivant
Sailor Moon / Cardcaptor Sakura
Pokémon / Yu-Gi-Oh
Fairy Tail / Black Clover
Dr. Stone / Minecraft
Spy x Family / Les Indestructibles
Sword Art Online / Matrix
Le Voyage de Chihiro / Mon voisin Totoro
Sangoku / Luffy
Vegeta / Sasuke
Fruit du démon / Pouvoir de super-héros
Sharingan / Rayon laser
Kaméhaméha / Boule de feu
Manga / Bande dessinée
Opening / Générique
Filler / Publicité
Cosplay / Déguisement
Épisode flashback / Rêve
Tournoi d'arts martiaux / Jeux olympiques
Pouvoir de l'amitié / Dopage
Méchant qui devient gentil / Traître
Otaku / Geek
Sensei / Entraîneur
Capitaine de division / Général
Masque de Hollow / Masque de carnaval
Kimono / Peignoir
Mecha / Transformers`) },
  gens: { name: 'Métiers, gens et animaux', words: p(`
Médecin / Vétérinaire
Pompier / Ambulancier
Avocat / Juge
Boulanger / Pâtissier
Serveur / Barman
Facteur / Livreur
Plombier / Électricien
Professeur / Surveillant
Directeur / Maire
Pilote / Hôtesse de l'air
Astronaute / Plongeur
Journaliste / Détective
Acteur / Cascadeur
Photographe / Peintre
Chanteur / Humoriste
DJ / Chef d'orchestre
Coiffeur / Tatoueur
Vigile / Videur
Jardinier / Agriculteur
Pirate / Viking
Roi / Président
Chevalier / Gladiateur
Arbitre / Commentateur
Notaire / Banquier
Psychologue / Voyante
Baby-sitter / Grand-mère
Jumeaux / Sosies
Cousin / Meilleur ami
Mari / Colocataire
Touriste / Explorateur
Père Noël / Petite souris
Chien / Loup
Lion / Tigre
Léopard / Guépard
Cheval / Âne
Vache / Chèvre
Mouton / Lama
Lapin / Hamster
Écureuil / Hérisson
Crocodile / Lézard
Serpent / Ver de terre
Grenouille / Caméléon
Requin / Dauphin
Baleine / Éléphant
Pingouin / Mouette
Aigle / Hibou
Perroquet / Corbeau
Poule / Canard
Abeille / Papillon
Araignée / Scorpion
Fourmi / Cafard
Dinosaure / Dragon
Gorille / Ours
Méduse / Pieuvre`) },
};
