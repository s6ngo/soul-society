// Les questions de Culture G. Une ligne = une question, champs séparés par « | ».
// Le premier champ donne la forme et les points (1 facile, 2 moyen, 3 dur) :
//   q question | réponse ; autres réponses acceptées | précision affichée à la correction
//   c question | bonne réponse / mauvaise / mauvaise / mauvaise | précision
//   v affirmation | Vrai ou Faux | précision
//   e question | émojis | réponse ; autres réponses acceptées
//   l question à lettres mélangées (l'indice) | MOT
//   n question | nombre | unité          (le plus proche gagne)
//   p question | combien il en faut | réponse ; réponse ; …     (petit bac)
//   d drapeau | pays ; autres noms | dessin
const TYPES = { q: 'texte', c: 'choix', v: 'vf', e: 'emoji', l: 'lettres', n: 'nombre', p: 'liste', d: 'drapeau' };
const liste = (s, sep) => s.split(sep).map((x) => x.trim()).filter(Boolean);
function lire(texte) {
  const propre = texte.replace(/« /g, '«\u00a0').replace(/ ([»?!:;])/g, '\u00a0$1'); // pas de retour à la ligne avant la ponctuation
  return liste(propre, '\n').map((l) => {
    const [tete, ...c] = l.split('|').map((x) => x.trim()), type = TYPES[tete[0]], pts = Number(tete[1]), o = { type, pts, q: c[0] };
    if (type === 'texte') return { ...o, rep: liste(c[1], ';'), info: c[2] };
    if (type === 'choix') { const L = liste(c[1], '/'); return { ...o, rep: [L[0]], choix: L, info: c[2] }; }
    if (type === 'vf') return { ...o, rep: [c[1]], info: c[2] };
    if (type === 'emoji') return { ...o, montre: c[1], rep: liste(c[2], ';') };
    if (type === 'lettres') return { ...o, rep: [c[1]] };
    if (type === 'nombre') return { ...o, rep: [c[1]], unite: c[2] };
    if (type === 'liste') return { ...o, combien: Number(c[1]), rep: liste(c[2], ';') };
    return { ...o, q: 'À quel pays appartient ce drapeau ?', rep: liste(c[0], ';'), montre: c[1] };
  });
}
const P = (name, texte) => ({ name, questions: lire(texte) });

module.exports = {
  histoire: P('Histoire et géo', `
q1|En quelle année a eu lieu la prise de la Bastille ?|1789
q1|Quel est le plus long fleuve de France ?|La Loire;Loire
q1|Quelle est la capitale de l'Australie ?|Canberra|Ni Sydney, ni Melbourne.
q1|Quelle est la capitale du Canada ?|Ottawa
q1|Quelle est la capitale du Portugal ?|Lisbonne
q1|Dans quel pays se trouve le Machu Picchu ?|Pérou
q1|Dans quel pays se trouve la ville de Marrakech ?|Maroc
q1|Quel empereur français est mort à Sainte-Hélène ?|Napoléon;Napoléon Bonaparte;Napoléon Ier;Bonaparte
q1|Quel océan sépare l'Europe de l'Amérique ?|Atlantique;Océan Atlantique
q1|Quel est le plus grand pays du monde en superficie ?|Russie
q1|Quelle ville italienne est connue pour ses canaux et ses gondoles ?|Venise
q1|Quel roi de France était surnommé le Roi-Soleil ?|Louis XIV;Louis 14
q1|En quelle année le mur de Berlin est-il tombé ?|1989
q1|Quel navigateur a atteint l'Amérique en 1492 ?|Christophe Colomb;Colomb
q1|Dans quelle ville se trouve le Colisée ?|Rome
q1|Quel volcan a détruit Pompéi ?|Le Vésuve;Vésuve
q2|Quelle est la capitale de la Turquie ?|Ankara|Istanbul est plus peuplée, mais ce n'est pas la capitale.
q2|Quelle est la capitale du Brésil ?|Brasilia
q2|Quelle est la capitale de la Nouvelle-Zélande ?|Wellington
q2|Quelle est la capitale du Maroc ?|Rabat
q2|Quelle est la capitale de la Suisse ?|Berne|Officiellement « ville fédérale ».
q2|Quelle est la plus grande île du monde ?|Groenland|L'Australie est considérée comme un continent.
q2|En quelle année l'Homme a-t-il marché sur la Lune pour la première fois ?|1969
q2|Quel traité a mis fin à la Première Guerre mondiale avec l'Allemagne ?|Traité de Versailles;Versailles
q2|Quelle reine d'Égypte a eu une liaison avec Jules César et Marc Antoine ?|Cléopâtre
q2|Quel détroit sépare l'Espagne du Maroc ?|Gibraltar;Détroit de Gibraltar
q2|Quel est le plus haut sommet d'Afrique ?|Kilimandjaro
q2|Quelle ville s'appelait autrefois Constantinople ?|Istanbul
q2|Qui a été le premier empereur romain ?|Auguste;Octave|Jules César n'a jamais été empereur.
q2|Quel pays a offert la statue de la Liberté aux États-Unis ?|France
q2|Quel président français a fait abolir la peine de mort en 1981 ?|François Mitterrand;Mitterrand
q3|Quelle est la capitale du Kazakhstan ?|Astana
q2|Quelle bataille de 1815 a mis fin au règne de Napoléon ?|Waterloo
q3|En quelle année Charlemagne est-il couronné empereur ?|800
q3|Quelle dynastie régnait en France avant les Bourbons ?|Les Valois;Valois
q3|Quel est le plus petit pays d'Afrique continentale ?|Gambie;La Gambie
q3|Quelle mer borde la ville d'Odessa ?|Mer Noire;La mer Noire;Noire
c1|Quelle chaîne de montagnes sépare la France de l'Espagne ?|Les Pyrénées/Les Alpes/Le Jura/Les Vosges
c2|Lequel de ces pays n'a pas d'accès à la mer ?|Bolivie/Pérou/Équateur/Colombie
c2|Combien de temps a duré la guerre de Cent Ans ?|116 ans/99 ans/100 ans/87 ans|De 1337 à 1453.
c3|Quel pays a le plus de fuseaux horaires, outre-mer compris ?|France/Russie/États-Unis/Royaume-Uni|12 fuseaux grâce à l'outre-mer.
v1|La Grande Muraille de Chine est visible à l'œil nu depuis la Lune.|Faux|Elle est bien trop étroite.
v2|Cléopâtre a vécu plus près de nous que de la construction de la pyramide de Khéops.|Vrai|Environ 2 500 ans après la pyramide, 2 000 ans avant nous.
v2|Le Vatican est le plus petit pays du monde.|Vrai|Environ 0,44 km².
v1|L'Islande est recouverte de glace, et le Groenland est surtout vert.|Faux|C'est plutôt l'inverse.
n1|Quelle est la hauteur de la tour Eiffel, antennes comprises ?|330|mètres
n2|En quelle année a commencé la construction de la tour Eiffel ?|1887|
n2|Combien de kilomètres y a-t-il entre Paris et New York, à vol d'oiseau ?|5840|km
n2|En quelle année le Titanic a-t-il coulé ?|1912|
p1|Cite 3 pays qui ont une frontière terrestre avec la France métropolitaine.|3|Belgique;Luxembourg;Allemagne;Suisse;Italie;Monaco;Espagne;Andorre
p2|Cite 3 des sept merveilles du monde antique.|3|Pyramide de Khéops;Jardins suspendus;Jardins suspendus de Babylone;Phare d'Alexandrie;Colosse de Rhodes;Temple d'Artémis;Statue de Zeus;Mausolée d'Halicarnasse
p2|Cite 4 capitales d'Amérique du Sud.|4|Buenos Aires;Brasilia;Santiago;Lima;Bogota;Quito;Caracas;Montevideo;Asuncion;La Paz;Sucre;Georgetown;Paramaribo
p1|Cite 3 prénoms de rois de France, à part Louis.|3|Charles;François;Henri;Philippe;Jean;Hugues Capet;Robert;Clovis;Charlemagne;Dagobert;Pépin le Bref;Clotaire;Childéric
l1|Capitale européenne|MADRID
l2|Pays d'Asie|VIETNAM
l2|Métier du Moyen Âge|FORGERON
e1|Quel pays ?|🍁🏒🐻|Canada
e1|Quelle ville ?|🗼🥐🥖|Paris
e2|Quel pays ?|🐫🏜️🔺|Égypte`),
  sciences: P('Sciences et nature', `
q1|Quelle planète est la plus proche du Soleil ?|Mercure
q1|Quelle est la plus grande planète du système solaire ?|Jupiter
q1|Quelle planète est surnommée la planète rouge ?|Mars
q1|Quel gaz les plantes absorbent-elles pour la photosynthèse ?|Dioxyde de carbone;CO2;Gaz carbonique
q1|Quel est le symbole chimique de l'or ?|Au|Du latin « aurum ».
q1|Quel est l'animal terrestre le plus rapide ?|Guépard;Le guépard
q1|Quel est le plus grand animal du monde ?|Baleine bleue;La baleine bleue;Rorqual bleu
q1|Combien de pattes a une araignée ?|8;Huit
q1|Quel organe pompe le sang dans le corps ?|Cœur;Le cœur
q1|Quel scientifique a formulé la loi de la gravitation, dit-on grâce à une pomme ?|Isaac Newton;Newton
q1|Quel est l'animal terrestre le plus grand en hauteur ?|Girafe;La girafe
q1|Comment appelle-t-on un animal qui ne mange que des plantes ?|Herbivore
q2|Combien de dents a un adulte, dents de sagesse comprises ?|32;Trente-deux
q2|Quel savant a énoncé la théorie de la relativité ?|Albert Einstein;Einstein
q2|Quel est l'os le plus long du corps humain ?|Fémur;Le fémur
q2|Quelle scientifique a reçu deux prix Nobel, en physique puis en chimie ?|Marie Curie;Curie
q2|Quel est le métal liquide à température ambiante ?|Mercure
q2|Quel est le gaz le plus présent dans l'air ?|Azote;Diazote;N2|Environ 78 %, contre 21 % d'oxygène.
q2|Comment s'appelle le petit du sanglier ?|Marcassin
q2|Comment s'appelle la femelle du cheval ?|Jument
q1|Quel oiseau rose dort souvent sur une patte ?|Flamant rose;Le flamant rose;Flamant
q2|Quel scientifique anglais a écrit « L'Origine des espèces » ?|Charles Darwin;Darwin
q2|Quel est le seul mammifère capable de vraiment voler ?|Chauve-souris;La chauve-souris
q2|Quel est le plus grand organe du corps humain ?|Peau;La peau
q3|Quel est le symbole chimique du potassium ?|K
q3|Combien de cœurs a une pieuvre ?|3;Trois
q3|Comment appelle-t-on la peur des araignées ?|Arachnophobie
q3|Quelle est la plus grande lune de Saturne ?|Titan
q3|Quel est l'élément chimique numéro 1 du tableau périodique ?|Hydrogène;H
q3|Comment s'appelle le petit du lièvre ?|Levraut
c1|À quelle température l'eau bout-elle au niveau de la mer ?|100 °C/90 °C/120 °C/80 °C
c1|Quel animal fabrique du miel ?|L'abeille/La guêpe/Le bourdon/La fourmi
c2|De quoi est surtout faite la mine d'un crayon à papier ?|Graphite/Plomb/Charbon de bois/Ardoise|Malgré l'expression « mine de plomb ».
c2|Combien d'os compte environ le squelette d'un adulte ?|206/106/306/406
c2|Quel sang est le donneur universel ?|O négatif/AB positif/A positif/B négatif
c3|Quelle est la vitesse de la lumière dans le vide ?|300 000 km par seconde/30 000 km par seconde/3 000 km par seconde/3 millions de km par seconde
v1|Les chauves-souris sont aveugles.|Faux|Elles voient, et beaucoup utilisent en plus l'écholocalisation.
v1|Le son se propage plus vite que la lumière.|Faux
v2|La tomate est un fruit, du point de vue botanique.|Vrai
v2|Les crottes du wombat sont cubiques.|Vrai
v2|Un jour sur Vénus dure plus longtemps qu'une année sur Vénus.|Vrai|243 jours terrestres pour tourner sur elle-même, 225 pour faire le tour du Soleil.
v2|On n'utilise que 10 % de notre cerveau.|Faux|C'est un mythe : on s'en sert en entier.
v2|Les requins existaient avant les arbres.|Vrai|Environ 450 millions d'années contre 390.
v1|La foudre ne tombe jamais deux fois au même endroit.|Faux|La tour Eiffel est touchée plusieurs fois par an.
v2|Le diamant est fait de carbone.|Vrai
n1|Combien de kilomètres par heure peut atteindre un guépard en pointe ?|110|km/h
n2|Combien de jours dure la gestation d'une éléphante ?|660|jours
n2|Quelle est la distance moyenne entre la Terre et la Lune ?|384400|km
n2|Combien de temps la lumière du Soleil met-elle pour arriver jusqu'à nous ?|8|minutes
n3|Combien pèse environ le cerveau d'un adulte ?|1400|grammes
p1|Cite 4 planètes du système solaire, sans la Terre.|4|Mercure;Vénus;Mars;Jupiter;Saturne;Uranus;Neptune
p1|Cite 4 félins.|4|Lion;Tigre;Guépard;Léopard;Panthère;Jaguar;Puma;Lynx;Chat;Ocelot;Serval;Caracal;Once
p2|Cite 4 os du corps humain.|4|Fémur;Tibia;Péroné;Fibula;Humérus;Radius;Cubitus;Ulna;Clavicule;Omoplate;Scapula;Crâne;Côte;Sternum;Rotule;Patella;Bassin;Sacrum;Coccyx;Mandibule;Vertèbre;Phalange
l1|Animal marin|MEDUSE
l2|Phénomène météo|TORNADE
l2|Reptile|CAMELEON
e1|Quel animal ?|⚫⚪🎋🐻|Panda
e2|Quelle expression ?|🐔🦷|Quand les poules auront des dents;Les poules auront des dents`),
  ecran: P('Ciné, séries et musique', `
q1|Quel film de James Cameron raconte le naufrage d'un paquebot ?|Titanic
q1|Comment s'appelle l'école de sorcellerie de Harry Potter ?|Poudlard
q1|Qui est le père de Luke Skywalker ?|Dark Vador;Dark Vader;Anakin Skywalker;Anakin;Vador
q1|Dans « Le Roi lion », comment s'appelle le père de Simba ?|Mufasa
q1|Quel est le prénom du héros de « Matrix » ?|Neo;Thomas;Thomas Anderson
q1|Dans « Shrek », quel animal bavard accompagne l'ogre ?|L'âne;Âne
q1|Quel super-héros est le milliardaire Bruce Wayne ?|Batman
q1|Dans quelle ville se passe la série « Friends » ?|New York;Manhattan
q1|Quelle famille jaune habite à Springfield ?|Les Simpson;Simpson
q1|Dans « Retour vers le futur », quelle machine sert à voyager dans le temps ?|DeLorean;La DeLorean;Une voiture
q1|Qui chante « Billie Jean » et « Thriller » ?|Michael Jackson
q1|Quel groupe a chanté « Bohemian Rhapsody » ?|Queen
q1|De quel instrument jouait Jimi Hendrix ?|Guitare;Guitare électrique
q2|Quel réalisateur a tourné « Pulp Fiction » et « Kill Bill » ?|Quentin Tarantino;Tarantino
q2|Dans « Breaking Bad », quel pseudonyme utilise Walter White ?|Heisenberg
q2|Quel réalisateur a fait « Inception » et « Interstellar » ?|Christopher Nolan;Nolan
q2|Quelle actrice joue Hermione Granger au cinéma ?|Emma Watson
q2|Dans « Le Seigneur des anneaux », quel personnage appelle l'anneau « mon précieux » ?|Gollum;Sméagol
q2|Dans quel film un requin terrorise-t-il la plage d'Amity ?|Les Dents de la mer;Jaws
q2|Quel film français de 2011 raconte l'amitié entre un tétraplégique et son aide à domicile ?|Intouchables
q2|De quelle ville anglaise viennent les Beatles ?|Liverpool
q2|Quel rappeur s'appelle Marshall Mathers ?|Eminem
q2|Quel duo français casqué a sorti « Get Lucky » ?|Daft Punk
q2|Dans « Game of Thrones », quelle maison a pour devise « L'hiver vient » ?|Stark;Les Stark;Maison Stark
q2|Dans « Stranger Things », quel est le nom de la fille aux pouvoirs, en français ?|Onze;Eleven;11
q2|Quelle chanteuse a interprété « La Vie en rose » ?|Édith Piaf;Piaf
q3|Qui a composé la musique de « Star Wars » et d'« Indiana Jones » ?|John Williams
q3|Quel film a gagné l'Oscar du meilleur film en 2020 ?|Parasite|Le premier film en langue étrangère à l'emporter.
q3|Quel acteur joue le Joker dans « The Dark Knight » ?|Heath Ledger
q3|Quel compositeur allemand est devenu sourd et a écrit la Neuvième Symphonie ?|Beethoven;Ludwig van Beethoven
q3|Quel est le vrai prénom de la chanteuse Lady Gaga ?|Stefani;Stefani Germanotta
q3|Dans « Kaamelott », qui joue le roi Arthur ?|Alexandre Astier;Astier
c1|Combien de nains accompagnent Blanche-Neige ?|7/6/8/9
c1|Quel instrument a 88 touches ?|Piano/Orgue/Accordéon/Clavecin
c2|Combien de films compte la saga « Harry Potter » ?|8/7/9/6|Le dernier livre a été coupé en deux films.
c2|Dans « Fight Club », quelle est la première règle ?|Ne pas parler du Fight Club/Se battre torse nu/Un combat à la fois/Toujours gagner
c3|Quel film a remporté 11 Oscars, comme « Titanic » et « Ben-Hur » ?|Le Retour du roi/Gladiator/Avatar/La Liste de Schindler
v1|Dark Vador dit exactement « Luke, je suis ton père ».|Faux|La réplique commence par « Non » : le « Luke » est un faux souvenir.
v2|Mozart a composé ses premières œuvres avant l'âge de 10 ans.|Vrai|Dès 5 ans environ.
v2|La série « Squid Game » vient du Japon.|Faux|Elle est coréenne.
v1|Walt Disney a prêté sa voix à Mickey.|Vrai|Pendant environ vingt ans.
n2|En quelle année est sorti le premier film « Star Wars » ?|1977|
n2|En quelle année est sorti « Toy Story », premier long métrage en images de synthèse ?|1995|
n2|Combien d'épisodes compte la série « Friends » ?|236|épisodes
n3|Combien de minutes dure « Titanic », de James Cameron ?|194|minutes
p1|Cite 3 films ou héros de l'univers Marvel.|3|Iron Man;Thor;Hulk;Captain America;Black Widow;Spider-Man;Black Panther;Doctor Strange;Ant-Man;Deadpool;Wolverine;Avengers;Les Gardiens de la Galaxie;X-Men;Eternals;Captain Marvel;Daredevil;Venom;Hawkeye;Œil de faucon;Les Quatre Fantastiques;Logan;Magneto;Blade;Shang-Chi
p2|Cite 4 des sept nains.|4|Prof;Grincheux;Simplet;Joyeux;Atchoum;Dormeur;Timide
p2|Cite 3 acteurs qui ont joué James Bond au cinéma.|3|Sean Connery;Roger Moore;Pierce Brosnan;Daniel Craig;Timothy Dalton;George Lazenby;David Niven;Connery;Moore;Brosnan;Craig;Dalton;Lazenby
p1|Cite 4 instruments à vent.|4|Flûte;Trompette;Saxophone;Clarinette;Trombone;Hautbois;Cor;Tuba;Basson;Harmonica;Cornemuse;Ocarina;Clairon;Flûte de pan;Flûte traversière
e1|Quel film ?|🚢🧊💔|Titanic
e1|Quel film ?|🦁👑|Le Roi lion
e1|Quel film ?|👻🚫|SOS Fantômes;Ghostbusters
e1|Quel film ?|🐀👨‍🍳🍲|Ratatouille
e1|Quel film ?|🦖🏝️🚙|Jurassic Park;Jurassic World
e1|Quel film ?|🐠🔍🌊|Le Monde de Nemo;Nemo
e2|Quel film ?|👴🎈🏠|Là-haut
e2|Quel film ?|🍫🏭🎫|Charlie et la chocolaterie
e2|Quel film ?|🤖🌱🗑️|WALL-E
e1|Quel film ?|🕷️🧑|Spider-Man
e1|Quel film ?|⚡👓🧹🦉|Harry Potter
e3|Quel film ?|🐑🤫|Le Silence des agneaux
e3|Quel film ?|🍊🕰️|Orange mécanique
e2|Quelle série ?|👑⚔️🐉❄️|Game of Thrones;House of the Dragon
e2|Quelle série ?|🦑🎮|Squid Game
e2|Quelle série ?|🧟🚶|The Walking Dead`),
  jeux: P('Jeux vidéo et internet', `
q1|Quel plombier moustachu saute sur des Goombas ?|Mario;Super Mario
q1|Quel jeu de construction est fait de blocs et de Creepers ?|Minecraft
q1|Comment s'appelle la princesse que Link sauve souvent ?|Zelda
q1|Quel est le Pokémon numéro 25, mascotte de la série ?|Pikachu
q1|Dans « Pac-Man », qui poursuit le héros ?|Des fantômes;Fantômes
q1|Quelle entreprise fabrique la PlayStation ?|Sony
q1|Quelle entreprise fabrique la Xbox ?|Microsoft
q1|Quel hérisson bleu court très vite ?|Sonic
q1|Quel jeu de Riot Games oppose deux équipes de 5 sur la Faille de l'invocateur ?|League of Legends;LoL
q1|Dans « Among Us », comment appelle-t-on le traître ?|L'imposteur;Imposteur;Impostor
q2|Dans « Valorant », comment s'appelle la bombe à poser ?|Le spike;Spike
q2|Quel studio a créé la série « Grand Theft Auto » ?|Rockstar;Rockstar Games
q2|Quel studio japonais a créé « Elden Ring » et « Dark Souls » ?|FromSoftware;From Software
q2|Dans « The Legend of Zelda: Breath of the Wild », comment s'appelle le royaume ?|Hyrule
q2|Comment s'appelle le frère de Mario ?|Luigi
q2|Dans quel jeu incarne-t-on Geralt de Riv ?|The Witcher
q2|Dans « Portal », quel dessert est promis à la joueuse ?|Un gâteau;Gâteau;Cake
q2|Quelle est la plateforme de jeux PC de Valve ?|Steam
q2|Que veut dire « GG » ?|Good game;Bon jeu;Bien joué
q2|Que veut dire « AFK » ?|Away from keyboard;Loin du clavier;Pas devant son clavier;Absent
q2|Dans « Mario Kart », quelle carapace vise le premier ?|La bleue;Bleue;Carapace bleue
q2|Qui a fondé Facebook ?|Mark Zuckerberg;Zuckerberg
q2|Dans « God of War », comment s'appelle le héros ?|Kratos
q3|Quel jeu de 1972, avec deux raquettes et une balle, a lancé Atari ?|Pong
q3|Qui a créé Mario et Zelda ?|Shigeru Miyamoto;Miyamoto
q2|Quel est le nouveau nom de Twitter depuis 2023 ?|X
q3|Dans « Final Fantasy VII », comment s'appelle le grand méchant aux cheveux argentés ?|Sephiroth
q3|Que signifient les lettres « www » ?|World Wide Web
q3|Dans « Metal Gear Solid », quel est le nom de code du héros ?|Snake;Solid Snake
c1|Combien de joueurs compte une équipe à « Valorant » ?|5/4/6/3
c1|Combien de joueurs s'affrontent au départ d'une partie classique de « Fortnite » ?|100/50/60/150
c2|Quelle console est la plus vendue de ces quatre ?|PlayStation 2/Wii/Xbox 360/PlayStation 5
c2|Dans « Minecraft », que faut-il pour fabriquer le portail du Nether ?|De l'obsidienne/Du diamant/De la pierre lumineuse/De l'or
c2|Quel type de Pokémon est super efficace contre le type Eau ?|Plante/Feu/Roche/Sol
c2|Dans « League of Legends », que faut-il détruire pour gagner ?|Le Nexus/Le Baron/La Faille/Le Dragon
v1|« Tetris » a été créé en Russie, alors en URSS.|Vrai|Par Alekseï Pajitnov, en 1984.
v2|Dans « Minecraft », le Creeper est né d'un modèle de cochon raté.|Vrai
v2|Nintendo fabriquait des cartes à jouer avant les jeux vidéo.|Vrai|Dès 1889.
v1|Mario apparaît pour la première fois dans « Super Mario Bros. ».|Faux|C'est dans « Donkey Kong », en 1981.
v2|YouTube a été créé par Google.|Faux|Google l'a racheté en 2006.
n2|En quelle année est sortie la première PlayStation au Japon ?|1994|
n2|Combien de Pokémon compte la toute première génération ?|151|Pokémon
n2|En quelle année est sorti « GTA V » ?|2013|
n3|En quelle année YouTube a-t-il été lancé ?|2005|
p1|Cite 4 personnages jouables de « Mario Kart ».|4|Mario;Luigi;Peach;Yoshi;Bowser;Toad;Donkey Kong;Wario;Waluigi;Daisy;Harmonie;Koopa;Maskass;Bébé Mario;Toadette;Roi Boo;Link;Bowser Jr;Birdo;Lakitu;Diddy Kong;Skelerex
p1|Cite 4 réseaux sociaux ou messageries.|4|Instagram;Snapchat;TikTok;Facebook;Twitter;X;WhatsApp;Discord;Telegram;Reddit;LinkedIn;Pinterest;Threads;BeReal;Bluesky;Messenger;YouTube;Twitch;Signal
p2|Cite 5 Pokémon de la première génération.|5|Pikachu;Bulbizarre;Herbizarre;Florizarre;Salamèche;Reptincel;Dracaufeu;Carapuce;Carabaffe;Tortank;Évoli;Rondoudou;Miaouss;Mewtwo;Mew;Ronflex;Magicarpe;Léviator;Psykokwak;Abra;Kadabra;Alakazam;Onix;Ectoplasma;Spectrum;Fantominus;Raichu;Dracolosse;Minidraco;Draco;Artikodin;Électhor;Sulfura;Roucool;Rattata;Nosferapti;Métamorph;Lokhlass;Machoc;Mackogneur;Arcanin;Caninos;Goupix;Feunard;Taupiqueur;Rhinocorne;Osselait;Voltali;Pyroli;Aquali;Mélofée;Leveinard;Porygon;Magmar;Kangourex
p2|Cite 4 agents de « Valorant ».|4|Jett;Reyna;Sage;Phoenix;Raze;Sova;Omen;Viper;Cypher;Brimstone;Breach;Killjoy;Skye;Yoru;Astra;KAYO;Chamber;Neon;Fade;Harbor;Gekko;Deadlock;Iso;Clove;Vyse;Tejo;Waylay
l1|Objet du gamer|MANETTE
l2|Jeu vidéo célèbre|FORTNITE
e1|Quel jeu ?|⛏️🧱🐷🟩|Minecraft
e2|Quel jeu ?|🚗⚽🚀|Rocket League
e2|Quel jeu ?|🐦😡🐷|Angry Birds
e2|Quel jeu ?|🍬💥|Candy Crush
e2|Quel jeu ?|🚗🔫💰🌆|GTA;Grand Theft Auto;GTA V;GTA 5`),
  anime: P('Bleach, anime et manga', `
q1|Dans « Bleach », comment s'appelle le héros aux cheveux orange ?|Ichigo;Ichigo Kurosaki;Kurosaki
q1|Dans « Bleach », quel est le nom du sabre d'un Shinigami ?|Zanpakuto
q1|Dans « Naruto », quel démon est enfermé dans le héros ?|Kyubi;Kurama;Le renard à neuf queues;Renard à neuf queues;Kyuubi
q1|Dans « One Piece », quel fruit a mangé Luffy, dans les premiers épisodes ?|Gomu Gomu;Gum Gum;Fruit du Gum Gum;Gomu Gomu no Mi|On apprend bien plus tard son vrai nom.
q1|Dans « Dragon Ball », combien faut-il de boules de cristal pour invoquer le dragon ?|7;Sept
q1|Dans « Death Note », quel fruit adore le dieu de la mort Ryuk ?|La pomme;Pomme;Les pommes
q1|Dans « L'Attaque des Titans », comment s'appelle le héros ?|Eren;Eren Jäger;Eren Yeager
q1|Dans « One Piece », que rêve de devenir Luffy ?|Roi des pirates;Le roi des pirates
q1|Dans « Demon Slayer », comment s'appelle la sœur de Tanjiro ?|Nezuko
q2|Dans « Bleach », qui apporte à Ichigo ses pouvoirs de Shinigami ?|Rukia;Rukia Kuchiki
q2|Dans « Bleach », comment s'appelle le sabre d'Ichigo ?|Zangetsu
q2|Dans « Bleach », quel capitaine trahit la Soul Society avec Gin et Tosen ?|Aizen;Sosuke Aizen
q2|Dans « Bleach », quel capitaine porte un cache-œil qui absorbe son énergie ?|Kenpachi;Kenpachi Zaraki;Zaraki
q2|Dans « Bleach », à quelle famille d'archers appartient Uryu Ishida ?|Quincy;Les Quincy
q2|Dans « Bleach », comment appelle-t-on la libération finale d'un sabre ?|Bankai
q2|Qui est l'auteur de « One Piece » ?|Eiichiro Oda;Oda
q2|Qui est l'auteur de « Dragon Ball » ?|Akira Toriyama;Toriyama
q2|Dans « Fullmetal Alchemist », quel est le prénom du petit frère enfermé dans une armure ?|Alphonse;Al
q2|Dans « Jujutsu Kaisen », qui est le professeur aux yeux bandés ?|Gojo;Satoru Gojo
q2|Dans « Hunter x Hunter », quel est le prénom du meilleur ami de Gon ?|Kirua;Killua
q2|Quel film du studio Ghibli suit Chihiro dans un monde d'esprits ?|Le Voyage de Chihiro
q2|Quel est l'animal géant et gris que rencontrent Satsuki et Mei dans un film de Ghibli ?|Totoro;Mon voisin Totoro
q2|Dans « One Punch Man », comment s'appelle le héros chauve ?|Saitama
q3|Qui est l'auteur de « Bleach » ?|Tite Kubo;Kubo
q3|Dans « Bleach », comment s'appelle le monde des Hollows ?|Hueco Mundo
q3|Dans « Bleach », qui est le capitaine de la 10e division, au sabre de glace ?|Hitsugaya;Toshiro Hitsugaya;Toshiro
q3|Dans « Bleach », quel est le nom du sabre de Byakuya Kuchiki ?|Senbonzakura
q3|Dans « Bleach », qui tient une petite boutique et a été capitaine de la 12e division ?|Urahara;Kisuke Urahara;Kisuke
q3|Dans « Bleach », qui est le chef des Quincy dans la dernière guerre ?|Yhwach;Juhabach;Ywach
q3|Qui est l'auteur de « Naruto » ?|Masashi Kishimoto;Kishimoto
q3|Dans « Cowboy Bebop », comment s'appelle le héros ?|Spike;Spike Spiegel
c1|Dans « Bleach », en quel animal se transforme Yoruichi ?|Un chat noir/Un corbeau/Un renard/Un loup
c2|Combien y a-t-il de divisions dans l'armée de la Soul Society ?|13/12/10/7
c2|Dans « Naruto », de quel village vient le héros ?|Konoha/Suna/Kiri/Kumo
c2|Dans « Death Note », quel surnom porte l'enquêteur principal ?|L/K/M/Z
c3|Dans « Bleach », quel numéro d'Espada porte Ulquiorra ?|4/1/6/10
c3|Dans « Bleach », quel numéro d'Espada porte Grimmjow ?|6/4/5/8
v1|Un manga se lit de droite à gauche.|Vrai
v2|« Pokémon » vient des mots anglais « pocket » et « monster ».|Vrai
v2|Dans « One Piece », Zoro se bat avec trois sabres.|Vrai|Dont un entre les dents.
v2|Ichigo veut aussi dire « fraise » en japonais.|Vrai
n2|En quelle année le manga « One Piece » a-t-il commencé ?|1997|
n3|Combien de tomes compte le manga « Bleach » ?|74|tomes
n3|Combien d'épisodes compte le premier anime « Naruto », sans Shippuden ?|220|épisodes
p1|Cite 4 mangas ou animes, à part Bleach.|4|Naruto;One Piece;Dragon Ball;Death Note;Demon Slayer;Jujutsu Kaisen;L'Attaque des Titans;Attack on Titan;Hunter x Hunter;My Hero Academia;Fullmetal Alchemist;One Punch Man;Tokyo Ghoul;Fairy Tail;Black Clover;Chainsaw Man;Haikyu;Blue Lock;Pokémon;Sailor Moon;Spy x Family;Dr. Stone;Berserk;Vinland Saga;Code Geass;Olive et Tom;Captain Tsubasa;JoJo's Bizarre Adventure;JoJo;Frieren;Solo Leveling;Dandadan;Nicky Larson;City Hunter;Ken le Survivant;Saint Seiya;Les Chevaliers du Zodiaque;Yu-Gi-Oh;Steins Gate;Evangelion;Monster;Vagabond;Slam Dunk;GTO;Akira;Sword Art Online
p2|Cite 4 membres de l'équipage de Luffy.|4|Zoro;Nami;Usopp;Sanji;Chopper;Robin;Nico Robin;Franky;Brook;Jinbe
p3|Cite 4 capitaines de la Soul Society, anciens ou actuels.|4|Aizen;Byakuya;Kuchiki;Kenpachi;Zaraki;Hitsugaya;Toshiro;Yamamoto;Unohana;Ukitake;Kyoraku;Shunsui;Soi Fon;Soifon;Gin;Ichimaru;Tosen;Komamura;Mayuri;Kurotsuchi;Urahara;Yoruichi;Shinji;Hirako;Rukia;Renji;Kensei;Rose;Isane;Iba;Love
l2|Vu dans « Bleach »|SHINIGAMI
l2|Arme japonaise|KATANA
e1|Quel anime ?|🏴‍☠️👒🍖|One Piece
e1|Quel anime ?|🦊🍥🌀|Naruto
e2|Quel anime ?|📓💀🍎|Death Note
e2|Quel anime ?|🐉🔮7️⃣|Dragon Ball;Dragon Ball Z;DBZ
e3|Quel anime ?|🕵️👨‍👩‍👧🔫🥜|Spy x Family`),
  sport: P('Sport', `
q1|Combien de joueurs une équipe de foot aligne-t-elle sur le terrain ?|11;Onze
q1|Dans quel sport s'illustre Rafael Nadal ?|Tennis
q1|Quel pays a gagné la Coupe du monde de foot 2018 ?|France
q1|Quel pays a gagné la Coupe du monde de foot 2022 ?|Argentine
q1|Combien d'anneaux compte le drapeau olympique ?|5;Cinq
q1|Quelle est la couleur du maillot du leader du Tour de France ?|Jaune
q1|Dans quel sport réalise-t-on un « strike » en renversant dix quilles ?|Bowling
q1|Dans quel sport Teddy Riner est-il champion olympique ?|Judo
q1|Quel sport se joue en patins, avec une crosse et un palet ?|Hockey;Hockey sur glace
q2|Quel Jamaïcain détient le record du monde du 100 mètres ?|Usain Bolt;Bolt
q2|Quelle ville a accueilli les Jeux olympiques d'été de 2024 ?|Paris
q2|Quelle ville a accueilli les Jeux olympiques d'été de 2012 ?|Londres
q2|Quel footballeur a mis un coup de tête à Materazzi en 2006 ?|Zinédine Zidane;Zidane
q2|Dans quel sport gagne-t-on le Super Bowl ?|Football américain;Foot américain
q2|Quel tournoi de tennis se joue sur herbe à Londres ?|Wimbledon
q2|Combien de points vaut un essai au rugby à XV, sans la transformation ?|5;Cinq
q2|Quel club de foot joue au Parc des Princes ?|PSG;Paris Saint-Germain
q2|Quel club espagnol joue au Camp Nou ?|FC Barcelone;Barcelone;Barça
q2|Quel nageur américain a gagné 28 médailles olympiques ?|Michael Phelps;Phelps
q1|Quel sport pratiquait Mohamed Ali ?|Boxe;La boxe
q3|Quel basketteur est surnommé « Greek Freak » ?|Giannis Antetokounmpo;Giannis;Antetokounmpo
q3|Dans quelle ville se court la plus célèbre épreuve de 24 heures automobile ?|Le Mans
q3|Quel pays a gagné le plus de Coupes du monde de foot masculines ?|Brésil|Cinq titres.
c1|Combien de temps dure un match de foot, hors prolongation ?|90 minutes/80 minutes/100 minutes/60 minutes
c2|Combien de joueurs compte une équipe de handball sur le terrain ?|7/6/5/8
c2|Quelle distance fait un marathon ?|42,195 km/40 km/45,5 km/38,195 km
c2|Combien de points vaut le centre de la cible aux fléchettes ?|50/25/100/60
c1|Dans quel pays est né le judo ?|Japon/Chine/Corée/Mongolie
v1|Au tennis, « zéro » se dit « love » en anglais.|Vrai
v2|Une balle de golf a des creux pour voler plus loin.|Vrai
v2|Michael Jordan a aussi joué au baseball chez les professionnels.|Vrai|En 1994, en ligue mineure.
v2|Le badminton est plus vieux que les Jeux olympiques antiques.|Faux
n2|Quel est le record du monde du 100 mètres masculin, en secondes ?|9.58|secondes
n2|Quelle est la hauteur d'un panier de basket, en centimètres ?|305|cm
n3|En quelle année ont eu lieu les premiers Jeux olympiques modernes ?|1896|
p1|Cite 4 sports qui se jouent avec une balle ou un ballon.|4|Foot;Football;Basket;Tennis;Rugby;Handball;Volley;Volley-ball;Golf;Baseball;Ping-pong;Tennis de table;Water-polo;Squash;Football américain;Polo;Cricket;Padel;Beach-volley;Futsal;Pelote basque;Bowling;Hockey sur gazon
p2|Cite 4 pays qui ont déjà gagné la Coupe du monde de foot masculine.|4|Brésil;Allemagne;Italie;Argentine;France;Uruguay;Angleterre;Espagne
p2|Cite 4 épreuves d'athlétisme.|4|100 mètres;200 mètres;400 mètres;800 mètres;1500 mètres;Marathon;Saut en hauteur;Saut en longueur;Triple saut;Saut à la perche;Perche;Javelot;Lancer du javelot;Disque;Lancer du disque;Poids;Lancer du poids;Marteau;Lancer du marteau;Relais;110 mètres haies;Haies;Décathlon;Heptathlon;Marche;Steeple;Sprint
l1|Sport de raquette|BADMINTON
l2|Sport de combat|KARATE
e1|Quel sport ?|🏊🚴🏃|Triathlon
e2|Quel sport ?|🧊🧹🪨|Curling`),
  quotidien: P('Bouffe et quotidien', `
q1|Quel fromage râpé met-on dans un croque-monsieur ?|Gruyère;Emmental;Comté
q1|Quel est l'ingrédient principal du guacamole ?|Avocat;L'avocat
q1|De quel pays vient la pizza ?|Italie
q1|De quel pays viennent les sushis ?|Japon
q1|Avec quel fruit fait-on du cidre ?|La pomme;Pomme
q1|Avec quoi fait-on les frites ?|Des pommes de terre;Pommes de terre;Pomme de terre;Patate
q1|Quelle céréale sert à faire le pop-corn ?|Maïs
q1|Quel légume fait pleurer quand on le coupe ?|Oignon;L'oignon
q1|Combien d'œufs y a-t-il dans une douzaine ?|12;Douze
q2|Quelle épice, tirée d'une fleur, est la plus chère du monde ?|Safran
q2|De quel pays vient la feta ?|Grèce
q2|Quel est l'ingrédient principal du houmous ?|Pois chiches;Pois chiche
q2|Quelle ville est connue pour sa moutarde ?|Dijon
q2|Quelle spécialité bretonne est une crêpe à la farine de sarrasin ?|Galette;Une galette;Galette bretonne
q2|Quel alcool est à la base du mojito ?|Rhum;Rhum blanc
q2|Quelle monnaie utilise-t-on au Japon ?|Yen
q2|Quel jour fête-t-on la Saint-Valentin ?|14 février;Le 14 février
q2|Quel est le numéro d'urgence européen ?|112
q2|Quel fruit sec est au cœur d'un Ferrero Rocher ?|Noisette;Une noisette
q3|Quel fruit donne le pruneau une fois séché ?|La prune;Prune
q3|Dans quelle région fabrique-t-on le vrai reblochon ?|Savoie;Haute-Savoie
q3|Quel ingrédient, avec le jaune d'œuf et l'huile, trouve-t-on dans une mayonnaise classique ?|Moutarde;La moutarde
c1|Que met-on dans une vraie carbonara italienne, à la place de la crème ?|Des œufs/Du lait/Du beurre/De la mozzarella
c1|Quel fromage a de gros trous ?|L'emmental/Le camembert/La mozzarella/Le roquefort
c3|De quel pays vient le kipferl, ancêtre du croissant ?|Autriche/France/Turquie/Belgique
c2|Avec quel lait fait-on le roquefort ?|Brebis/Vache/Chèvre/Bufflonne
c2|Qu'est-ce que le tofu ?|Du lait de soja caillé/Un champignon/Du riz fermenté/Un fromage de chèvre
c3|Quel pays produit le plus de café au monde ?|Brésil/Colombie/Vietnam/Éthiopie
v3|Les petits grains à la surface d'une fraise sont ses vrais fruits.|Vrai|On les appelle des akènes.
v2|Le miel se conserve presque indéfiniment.|Vrai
v2|Les frites ont été inventées à Francfort.|Faux|Belges et Français se disputent l'honneur.
v2|La pizza hawaïenne a été inventée à Hawaï.|Faux|Elle vient du Canada.
v2|La banane est, pour les botanistes, une baie.|Vrai|Et pas la fraise.
n1|Combien de cartes y a-t-il dans un jeu classique, sans les jokers ?|52|cartes
n2|Combien mesure une feuille A4 en hauteur, en millimètres ?|297|mm
n2|Combien de grammes pèse environ une baguette de tradition ?|250|grammes
n2|Combien de touches blanches compte un piano ?|52|touches
p1|Cite 5 fromages.|5|Camembert;Brie;Comté;Roquefort;Emmental;Gruyère;Reblochon;Mozzarella;Parmesan;Cheddar;Raclette;Chèvre;Feta;Munster;Maroilles;Cantal;Morbier;Saint-Nectaire;Beaufort;Gouda;Mimolette;Bleu;Gorgonzola;Boursin;Époisses;Livarot;Pont-l'Évêque;Ricotta;Mascarpone;Burrata;Kiri;Babybel;Tomme;Crottin de Chavignol
p1|Cite 4 sortes de pâtes.|4|Spaghetti;Penne;Coquillettes;Tagliatelles;Macaroni;Farfalle;Lasagnes;Ravioli;Fusilli;Linguine;Tortellini;Gnocchi;Rigatoni;Cannelloni;Vermicelles;Torsades;Capellini;Conchiglie;Orecchiette
p2|Cite 4 cocktails.|4|Mojito;Margarita;Cosmopolitan;Pina colada;Spritz;Martini;Bloody Mary;Daïquiri;Caïpirinha;Moscow Mule;Cuba libre;Sex on the Beach;Negroni;Old Fashioned;Mai Tai;Tequila Sunrise;Gin tonic;Blue Lagoon;Long Island;Punch;Whisky sour;Irish coffee;Virgin mojito
l1|Dessert|TIRAMISU
l1|Ça se boit|LIMONADE
l2|Dans la cuisine|CASSEROLE
e1|Quel plat ?|🥔🧀🥓🧅🏔️|Tartiflette
e2|Quelle expression ?|🍒🎂|La cerise sur le gâteau;C'est la cerise sur le gâteau`),
  langue: P('Mots et logique', `
q1|Quel est le contraire de « horizontal » ?|Vertical
q1|Quel est le féminin de « bouc » ?|Chèvre;La chèvre
q1|Comment appelle-t-on un mot qui se lit dans les deux sens, comme « kayak » ?|Palindrome;Un palindrome
q1|Qu'est-ce qui a des dents mais ne mord pas et sert le matin ?|Un peigne;Peigne;Une brosse à dents
q1|Comment dit-on « merci » en japonais ?|Arigato;Arigatou;Arigato gozaimasu
q1|Combien font 7 × 8 ?|56
q1|Combien de côtés a un hexagone ?|6;Six
q1|Quel nombre suit : 2, 4, 8, 16… ?|32
q2|Quel nombre suit : 1, 1, 2, 3, 5, 8… ?|13|La suite de Fibonacci : on additionne les deux derniers.
q2|Quel nombre suit : 1, 4, 9, 16, 25… ?|36|Les carrés.
q2|Qui a écrit « Les Misérables » ?|Victor Hugo;Hugo
q2|Qui a écrit « Le Petit Prince » ?|Antoine de Saint-Exupéry;Saint-Exupéry
q2|Qui a écrit « L'Étranger » ?|Albert Camus;Camus
q2|Qui a écrit « Roméo et Juliette » ?|William Shakespeare;Shakespeare
q3|Quel était le vrai nom de famille de Voltaire ?|Arouet;François-Marie Arouet
q2|Plus j'ai de gardiens, moins je suis gardé. Qui suis-je ?|Un secret;Secret;Le secret
q2|Plus je sèche, plus je suis mouillée. Qui suis-je ?|Une serviette;Serviette;La serviette
q1|Le père de Toto a trois fils : Pif, Paf et… ?|Toto
q2|Quel mois compte 28 jours ?|Tous;Tous les mois;Février|Tous en ont au moins 28, mais on accepte février.
q2|Un escargot monte de 3 m le jour et glisse de 2 m la nuit. Combien de jours pour sortir d'un puits de 10 m ?|8;Huit|Le 8e jour, il atteint le bord avant de glisser.
q3|Une batte et une balle coûtent 1,10 €. La batte coûte 1 € de plus que la balle. Combien coûte la balle, en centimes ?|5;5 centimes;0,05;Cinq
q3|Quel est le seul mot français où « ù » est utilisé ?|Où
q3|Comment appelle-t-on une phrase qui contient toutes les lettres de l'alphabet ?|Pangramme;Un pangramme
q3|Si 5 machines font 5 objets en 5 minutes, combien de minutes faut-il à 100 machines pour 100 objets ?|5;Cinq;5 minutes
q3|Quel auteur a créé Sherlock Holmes ?|Arthur Conan Doyle;Conan Doyle;Doyle
c1|Quelle est la bonne orthographe ?|Parmi/Parmis/Parmit/Parmie
c1|Quelle est la bonne orthographe ?|Malgré/Malgrés/Malgrès/Malgret
c2|Quelle est la bonne orthographe ?|Accueil/Acceuil/Acueil/Accueuil
c2|Que veut dire « procrastiner » ?|Remettre à plus tard/Parler pour ne rien dire/Dormir trop/Se plaindre
c2|Que veut dire « être à l'ouest » ?|Être étourdi/Être en retard/Être riche/Être amoureux
c3|Quel mot est un oxymore ?|Un silence assourdissant/Un bruit fort/Une neige blanche/Un vieil ami
v1|« Un après-midi » et « une après-midi » sont tous les deux corrects.|Vrai
v2|Le mot « oiseau » contient les voyelles a, e, i, o et u.|Vrai|Les cinq, en seulement six lettres.
n1|Combien y a-t-il de cases sur un échiquier ?|64|cases
n2|Combien de secondes y a-t-il dans une heure ?|3600|secondes
n2|Combien de lettres compte le mot « anticonstitutionnellement » ?|25|lettres
p1|Cite 4 signes du zodiaque.|4|Bélier;Taureau;Gémeaux;Cancer;Lion;Vierge;Balance;Scorpion;Sagittaire;Capricorne;Verseau;Poissons
p2|Cite 3 fables de La Fontaine.|3|La Cigale et la Fourmi;Le Corbeau et le Renard;Le Lièvre et la Tortue;Le Loup et l'Agneau;Le Lion et le Rat;La Laitière et le Pot au lait;Le Renard et la Cigogne;Le Chêne et le Roseau;La Poule aux œufs d'or;Le Laboureur et ses Enfants;Le Rat de ville et le Rat des champs
p2|Cite 4 mots qui riment avec « bateau ».|4|Gâteau;Château;Marteau;Râteau;Chapeau;Cadeau;Couteau;Manteau;Plateau;Oiseau;Drapeau;Poteau;Rideau;Bureau;Tableau;Cerveau;Niveau;Veau;Eau;Beau;Seau;Peau;Anneau;Agneau;Pinceau;Morceau;Moto;Photo;Vélo;Piano;Métro;Auto
l2|Sentiment|JALOUSIE
l3|Objet scientifique|MICROSCOPE
e2|Quelle expression ?|🐱👅🎁|Donner sa langue au chat;Langue au chat
e2|Quelle expression ?|🥶🦆|Un froid de canard;Froid de canard;Il fait un froid de canard
e2|Quelle expression ?|🌙🍯|Lune de miel;La lune de miel`),
  drapeaux: P('Drapeaux', `
d1|France|v #0b3a9e #ffffff #e1232e
d1|Italie|v #0b9148 #ffffff #cf2b37
d1|Belgique|v #111111 #fcd93a #ee2f3b
d1|Allemagne|h #111111 #dd1f1f #ffcf17
d1|Japon|r #ffffff #bd1034
d1|Suisse|s #da291c #ffffff
d1|Espagne|b #ab1a23 #f2c01c #ab1a23 / 1 2 1
d1|Pays-Bas;Hollande|h #ae1f2b #ffffff #224a8b
d1|Russie|h #ffffff #1039a8 #d42d1f
d1|Ukraine|h #0d5bbb #ffd800
d1|Pologne|h #ffffff #dc1a3c
d1|Suède|n #0a6aa7 #fecc02
d2|Irlande|v #1a9b62 #ffffff #ff8a3e
d2|Côte d'Ivoire|v #f77f0a #ffffff #059e61
d2|Roumanie;Tchad|v #0a2c7f #fcd118 #ce1226
d2|Danemark|n #c8142f #ffffff
d2|Finlande|n #ffffff #0c357f
d2|Norvège|n #ba0c2f #ffffff #00205b
d2|Islande|n #02529c #ffffff #dc1e35
d2|Autriche|h #ed2939 #ffffff #ed2939
d2|Hongrie|h #cd2a3e #ffffff #436f4d
d2|Pérou|v #d91023 #ffffff #d91023
d2|Nigeria|v #088751 #ffffff #088751
d2|Cameroun|v #077a5e #ce1126 #fcd116 / * 1 #fcd116
d2|Sénégal|v #07853f #fdef42 #e31b23 / * 1 #07853f
d2|Vietnam|h #da251d / * 0 #ffff00 large
d2|Colombie|b #fcd116 #0a3893 #ce1126 / 2 1 1
d2|Ghana|h #ce1126 #fcd116 #066b3f / * 1 #111111
d2|République tchèque;Tchéquie|t #ffffff #d7141a #11457e
d3|Mali|v #14b53a #fcd116 #ce1126
d3|Guinée|v #ce1126 #fcd116 #069460
d3|Bulgarie|h #ffffff #07966e #d62612
d3|Estonie|h #0a72ce #111111 #ffffff
d3|Lituanie|h #fdb913 #056a44 #c1272d
d3|Arménie|h #d90012 #0433a0 #f2a800
d3|Gabon|h #0a9e60 #fcd116 #3a75c4
d3|Lettonie|b #9e3039 #ffffff #9e3039 / 2 1 2
d3|Thaïlande|b #a51931 #f4f5f8 #2d2a4a #f4f5f8 #a51931 / 1 1 2 1 1
d3|Costa Rica|b #0a2b7f #ffffff #ce1126 #ffffff #0a2b7f / 1 1 2 1 1
d3|Somalie|h #4189dd / * 0 #ffffff
d3|Bangladesh|r #066a4e #f42a41 gauche`),
};
