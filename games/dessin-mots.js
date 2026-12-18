// Des paires faciles à dessiner, dont les silhouettes se ressemblent : c'est là que ça devient drôle.
const p = (s) => s.trim().split('\n').map((l) => l.split('/').map((w) => w.trim()));

module.exports = {
  objets: { name: 'Objets', words: p(`
Bouteille / Canette
Parapluie / Champignon
Lunettes / Vélo
Téléphone / Télécommande
Chaise / Tabouret
Lampe / Parasol
Guitare / Violon
Ciseaux / Pince
Montre / Boussole
Clé / Épée
Casquette / Casque
Chaussette / Botte
Valise / Cartable
Échelle / Rails
Marteau / Hache
Ampoule / Montgolfière
Couronne / Gâteau
Manette / Papillon
Enveloppe / Drapeau
Ancre / Parachute`) },
  animaux: { name: 'Animaux', words: p(`
Chat / Renard
Chien / Loup
Lapin / Kangourou
Girafe / Autruche
Serpent / Ver de terre
Poisson / Baleine
Tortue / Escargot
Éléphant / Mammouth
Canard / Cygne
Chauve-souris / Papillon
Araignée / Crabe
Hérisson / Cactus
Pingouin / Hibou
Dragon / Dinosaure
Cheval / Licorne
Cochon / Vache
Pieuvre / Méduse
Souris / Éléphant
Ours / Panda
Coq / Paon`) },
  bouffe: { name: 'Bouffe', words: p(`
Pizza / Camembert
Burger / Tambour
Cornet de glace / Cupcake
Banane / Croissant
Pomme / Cerise
Carotte / Piment
Ananas / Grenade
Sucette / Raquette
Œuf au plat / Marguerite
Tasse / Casserole
Hot-dog / Sous-marin
Pastèque / Citron
Frites / Crayons
Fromage / Éponge
Brochette / Flèche
Donut / Bouée
Sushi / Savon
Poire / Ampoule`) },
  decor: { name: 'Lieux et décors', words: p(`
Maison / Château
Tour Eiffel / Fusée
Volcan / Montagne
Île déserte / Oasis
Voiture / Camion
Avion / Oiseau
Bateau / Baignoire
Train / Chenille
Soleil / Tournesol
Arbre / Brocoli
Igloo / Tente
Phare / Bougie
Pont / Arc-en-ciel
Robot / Micro-ondes
Fantôme / Bonhomme de neige
Moulin / Ventilateur
Nuage / Mouton
Pirate / Père Noël
Pyramide / Sapin de Noël
Terrain de foot / Table de ping-pong`) },
};
