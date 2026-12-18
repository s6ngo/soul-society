// Les mots de la grille. Les meilleurs ont plusieurs sens : ils donnent des indices à double tranchant.
module.exports = `
Aiguille Aile Aimant Air Alarme Ampoule Ancre Ange Anneau Araignée Arbre Arc Argent Armure As Assiette Atlas Avocat
Bague Baguette Balance Baleine Balle Ballon Banc Bande Banque Bar Barbe Barrage Bateau Bâton Batterie Bec Berger Bête Bombe Bouchon Bouclier Bougie Boussole Bouteille Bouton Branche Bras Brique Brosse Bulle Bureau
Cabane Cadre Café Cage Caisse Camp Canal Canard Canne Canon Capitaine Carreau Carte Cascade Casque Cave Ceinture Cellule Cercle Chaîne Champ Champignon Chapeau Charbon Charme Chasse Château Chemise Chevalier Chute Ciel Cirque Clé Cloche Clou Club Code Coeur Coffre Col Colle Colonne Comète Coq Corde Corne Côte Couloir Coupe Couronne Course Couteau Crâne Crochet Croix Cuisine
Dé Dent Désert Dinosaure Disque Dragon Droit Duel
Éclair École Écran Église Encre Épée Époque Équipe Espion Esprit Essence Étoile Étude Éventail
Fantôme Fer Ferme Fête Feu Feuille Ficelle Figure Fil Filet Flèche Fleur Flûte Forêt Formule Fort Foudre Fourchette Français Frein Front Fruit Fusée
Gant Gâteau Gaz Géant Gel Génie Glace Gorge Goutte Grain Griffe Grue Guide
Herbe Héros Heure Hiver Horloge Hôtel Huile
Île Incendie Infirmière
Jambe Jardin Jeu Jour Journal Juge Jumeaux Jungle
Kangourou
Labyrinthe Laine Laser Lentille Lettre Licorne Ligne Lion Lit Livre Loupe Loup Lumière Lune Lunettes Luxe
Machine Main Manche Marche Marin Marque Marron Masque Match Mémoire Menu Microscope Millionnaire Mine Miroir Mode Molière Monnaie Mort Mouche Moule Mousse Moustache Mur Musée
Nain Navet Neige Ninja Noeud Note Noyau Nuit
Oeil Oiseau Ombre Opéra Opération Or Orange Ordre Oreille Organe Orgue Ours
Page Paille Palais Palme Panier Papillon Parachute Parc Partie Passe Patron Pêche Peinture Pendule Perle Perroquet Pharaon Phare Phoque Piano Pièce Pied Pierre Pigeon Pile Pilote Pingouin Pirate Piste Place Plage Plan Planche Planète Plante Plat Plateau Plume Poêle Point Poire Poison Police Pomme Pompe Pont Port Poste Pouce Poupée Prêt Prince Prise Puce Pyramide
Quartier Queue
Radio Raie Rame Rayon Recette Réglisse Reine Renard Requin Ressort Rideau Robe Robot Roi Rose Roue Rouleau Route
Sable Sabre Sac Sardine Satellite Savant Scène Scorpion Sens Serpent Serveur Siège Singe Sirène Soldat Sorcière Souris Squelette Station Sueur
Table Tableau Talon Tambour Tank Taupe Télescope Temple Temps Tennis Tête Théâtre Tigre Timbre Tissu Toile Tour Trait Tresse Triangle Trompe Trou Tube Tuile
Vague Vague Vaisseau Vase Vent Ver Verre Vers Vie Vin Virus Visage Voile Vol Volant Volcan Voleur
Zéro`.split(/\s+/).filter((w, i, a) => w && a.indexOf(w) === i).map((w) => w.replace('oeu', 'œu').replace('Oei', 'Œi'));
