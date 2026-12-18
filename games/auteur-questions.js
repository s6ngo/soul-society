// {J} est remplacé par le pseudo d'un joueur de la salle, tiré au sort.
const q = (s) => s.trim().split('\n');
module.exports = {
  soft: { name: 'Soft', questions: q(`
Le superpouvoir le plus inutile ?
Tu deviens président pour une heure. Ta seule loi ?
Le titre de ton autobiographie ?
Le pire cadeau qu'on puisse offrir ?
Que dirait ton animal de compagnie s'il parlait ?
Le plat que tu rates à chaque fois ?
Une excuse crédible pour arriver avec trois heures de retard ?
Le nom de ton futur restaurant, et son plat signature ?
Tu trouves 10 000 euros dans la rue. Premier achat ?
La chanson qui te fait honte mais que tu connais par cœur ?
Une règle absurde que tout le monde devrait suivre ?
Le métier que tu ferais le plus mal ?
Un objet que tu emmènerais sur une île déserte, sauf un bateau ?
La phrase que tes parents répétaient tout le temps ?
Ton talent caché qui ne sert à rien ?
Comment survivre à une attaque de zombies avec ce qu'il y a sur ton bureau ?
Le pire slogan pour une marque de dentifrice ?
Ta peur la plus ridicule ?
Le personnage d'anime avec qui tu partirais en vacances ?
Invente une fête nationale. On fête quoi ?
Que ferais-tu si tu étais invisible dix minutes ?
Le truc que tu ne comprendras jamais chez les adultes ?
Le pire endroit pour s'endormir ?
Décris ta journée parfaite en cinq mots.
Quel jeu vidéo décrit le mieux ta vie ?`) },
  potes: { name: 'Entre potes', questions: q(`
Que fait {J} quand personne ne regarde ?
Pourquoi {J} pourrait finir en prison ?
Le plus gros mensonge de {J} ?
{J} devient célèbre. Pour quelle raison ?
Le contenu de l'historique de recherche de {J} ?
La dernière phrase de {J} avant une catastrophe ?
Si {J} était un plat, lequel, et pourquoi ?
{J} écrit un livre de développement personnel. Son titre ?
Le métier secret de {J} ?
Ce que {J} crie en perdant une partie ?
Décris {J} à un extraterrestre.
Dans quoi {J} dépense vraiment son argent ?
Le super-vilain que {J} serait, et son plan ?
Que trouverait-on sous le lit de {J} ?
Quel Bankai irait à {J}, et quel serait son effet ?
{J} doit faire un discours de mariage. Première phrase ?
Le surnom que {J} mérite vraiment ?
Comment {J} gère une araignée dans sa chambre ?
L'excuse préférée de {J} pour ne pas venir ?
Si {J} avait une émission de télé, ce serait quoi ?
Qu'est-ce que {J} ferait avec un million d'euros en une journée ?
Pourquoi {J} a été banni d'un magasin ?
Le message vocal typique de {J} ?
Dans un film d'horreur, comment {J} meurt en premier ?
Le conseil que {J} donnerait, et qu'il ne faut surtout pas suivre ?`) },
  cash: { name: 'Sans filtre', questions: q(`
Le pire truc que {J} ait fait bourré, ou aurait pu faire ?
Pourquoi {J} est encore célibataire, ou va bientôt l'être ?
L'odeur de la chambre de {J}, en une phrase ?
Quel crime {J} a commis, et où est le corps ?
{J} meurt demain. Que trouve-t-on dans son téléphone ?
La vraie raison pour laquelle on garde {J} dans la bande ?
Ta pire honte aux toilettes ?
Le pire truc à crier en plein enterrement ?
Que dit l'ex de {J} à ses copines ?
Le message le plus gênant que {J} a envoyé à 3 h du matin ?
Décris le physique de {J} comme une annonce Le Bon Coin.
Le pire surnom à donner à {J} devant ses beaux-parents ?
La chose la plus dégueulasse que tu aies mangée ou bue ?
Le pire râteau de ta vie ?
Qui de la bande finirait en secte, et laquelle ?
Le truc que tu fais quand tu es seul et que tu n'avoueras jamais ?
{J} passe en garde à vue. Pour quoi, cette fois ?
Le bruit que fait {J} en mangeant, décris-le.
La pire façon de larguer quelqu'un ?
Le secret que {J} emportera dans sa tombe ?
Combien tu demandes pour embrasser {J}, et pourquoi si cher ?
Ta pire humiliation devant quelqu'un qui te plaisait ?
Qu'est-ce que {J} ne devrait plus jamais porter ?
Le pire commentaire à laisser sous une photo de {J} ?
Si {J} était une maladie, quels seraient les symptômes ?
Le truc le plus illégal que tu ferais si c'était légal un jour ?
La pire insulte polie ?
Ton crush le plus inavouable, même fictif ?
Que fait vraiment {J} quand il dit « je dors » ?
Le message vocal de rupture de {J}, en une phrase ?
Vous êtes coincés sur une île. Qui mange-t-on en premier, et avec quelle sauce ?
L'épitaphe de {J} ?
Le talent de {J} qui devrait inquiéter la police ?
Le pire conseil amoureux de {J} ?
Un mensonge que tu racontes depuis des années ?
Qu'est-ce qui pue le plus chez {J} : les pieds, l'haleine ou les excuses ?
La photo de {J} qui ne doit jamais sortir : on y voit quoi ?
Tu dois vendre un ami contre un million. Lequel, et ton argumentaire ?
Le plus long que tu aies passé sans te laver ?
Le casier judiciaire de {J} dans dix ans ?`) },
};
