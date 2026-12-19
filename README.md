# Soul Society

Des mini-jeux entre amis, dans le navigateur. Six jeux : L'Imposteur, Le Faux Dessinateur, Qui a écrit ça ?, Le Téléphone Dessiné (3 à 10 joueurs), Mots secrets (4 à 10) et Le Traître (4 à 10). Le mode Soirée endiablée les enchaîne au hasard.
Huit duels à deux, avec Elo, recherche d'adversaire et entraînement : échecs, Puissance 4, Morpion géant, Bataille navale, Pierre-feuille-ciseaux, Dames, Memory et Réflexes.

## L'essayer sur ton PC

1. Installe Node.js (version LTS) : https://nodejs.org
2. Windows : double-clique sur `LANCER-Windows.bat`. Mac ou Linux : ouvre un terminal dans ce dossier et tape `npm start`.
3. Ouvre http://localhost:3000

Pour tester seul, ouvre la salle dans 3 onglets avec 3 pseudos différents.
L'adresse `localhost` ne marche que sur ton PC : pour tes amis, il faut une des deux solutions suivantes.

## Jouer ce soir avec tes amis (lien temporaire, ton PC reste allumé)

Windows : double-clique sur `JOUER-AVEC-MES-AMIS.bat`. La première fois, il installe `cloudflared`, l'outil gratuit de Cloudflare qui crée le lien.
Une adresse en `trycloudflare.com` s'affiche : ouvre-la toi-même, crée la salle, puis envoie le lien d'invitation.

Sans le fichier .bat : lance le jeu avec `npm start`, puis dans un second terminal `cloudflared tunnel --url http://localhost:3000`.
L'adresse change à chaque lancement. Les comptes, eux, restent : ils sont sur ton PC, dans le dossier `donnees`.

## Mettre le site en ligne (gratuit, sans ton PC)

Il faut trois comptes gratuits : GitHub (le code), Neon (les profils), Render (le site).

1. GitHub : crée un dépôt **privé**, puis « uploading an existing file ». Glisse tout le contenu du dossier **sauf `node_modules` et `donnees`**.
2. Neon (https://neon.com) : crée un projet, région Europe (Francfort). Clique sur « Connect » et copie l'adresse qui commence par `postgresql://`. Elle contient un mot de passe : ne l'envoie à personne et ne la mets pas sur GitHub.
   Pour garder les comptes créés sur ton PC, copie ton dossier `donnees` ici et lance `TRANSFERER-LES-COMPTES.bat` **avant** l'étape 3.
3. Render (https://render.com) : « New », puis « Blueprint », et choisis ton dépôt. Le fichier `render.yaml` règle tout. Quand Render demande `DATABASE_URL`, colle l'adresse de Neon.
4. Au bout de quelques minutes, Render donne une adresse en `onrender.com`. C'est celle à envoyer à tes amis, elle ne change plus.

À savoir : l'offre gratuite de Render s'endort après 15 minutes sans visite et met environ une minute à se réveiller.
N'utilise pas la base gratuite de Render pour les profils : elle est supprimée au bout d'un mois environ.
Les salles ouvertes sont en mémoire : un redémarrage les ferme. Les comptes et les statistiques restent.
Garde une seule instance du serveur.

## Comptes

- Mots de passe : seule une empreinte est enregistrée (scrypt), personne ne peut les relire.
- Pas d'adresse mail, donc pas de mail de récupération : chacun reçoit un code de secours à l'inscription.
- Sur ton PC, les comptes sont dans `donnees/comptes.json`. Garde ce dossier quand tu installes une nouvelle version.
- Les comptes créés sur ton PC ne passent pas tout seuls sur le site en ligne : utilise `TRANSFERER-LES-COMPTES.bat`.

## Où changer quoi

- `games/imposteur-mots.js`, `games/dessin-mots.js`, `games/mots-liste.js` : les mots de chaque jeu
- `games/manche-imposteur.js` : les règles de L'Imposteur et du Faux Dessinateur
- `games/mots.js`, `games/auteur.js`, `games/telephone.js`, `games/traitre.js` : les règles des autres jeux
- `games/auteur-questions.js` et `games/telephone-idees.js` : les questions et les idées de phrases
- `comptes.js` et `api.js` : les comptes et les profils
- `duels.js` : les duels en ligne ; `public/duels/` : leurs règles, leurs plateaux et les pièces d'échecs
- `games/culture.js` : le quiz Culture G ; `games/culture-questions.js` : ses questions (le mode d'emploi pour en ajouter est en haut du fichier)
- `mot.js` : le mot du jour ; `mot-liste.js` : ses mots ; `public/mot.js` : sa page
- `social.js` : les amis et qui est connecté
- `public/pages.js` : les pages Jouer, Duels, Classement, Amis et Profil
- `salons.js` : les salons, communs à tous les jeux
- `public/` : l'apparence (les couleurs sombres et claires sont en haut de `style.css`)
- Le nom du site : cherche « Soul Society » dans `public/index.html` et `public/app.js`
- `games/soiree.js` : la Soirée endiablée
- `badges.js` : les badges et les rangs
- `public/sons.js` : les sons
- `npm test` : les parties simulées

## Logiciels utilisés

- Stockfish (`public/moteur`), moteur d'échecs, licence GPL 3. Code source : https://github.com/nmrugg/stockfish.js
- Dictionnaire de `mot-liste.js` : tiré de « an-array-of-french-words », (c) 2016 Zeke Sikelianos, licence MIT.
- chess.js (`public/duels/chess-lib.js`), règles des échecs, licence BSD 2.
