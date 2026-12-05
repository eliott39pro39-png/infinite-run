# INFINITE RUN
Jeu de course infinie, rendu Canvas 2D en perspective pseudo-3D, graphismes vectoriels originaux. Aucun paquet npm externe. Node.js 22.13+ (SQLite intégré).

## Ubuntu
Installe Node.js 22 ou plus récent depuis https://nodejs.org/ si `node -v` indique une version ancienne. Décompresse l'archive, ouvre un terminal dans le dossier `infinite-run` et lance `npm start`. Ouvre http://localhost:3000. `npm test` lance les tests API.

## Jouer
Flèches gauche/droite : voie ; haut/espace : saut ; bas : glissade. Sur téléphone : balayage ou boutons. Les pièces, records, skins, missions quotidiennes UTC et succès sont conservés localement et synchronisés lorsqu'un compte est connecté. En mode invité, le classement en ligne n'est pas alimenté. Une inscription crée un nouveau profil. En multijoueur, crée un salon, partage son code, puis lance la course. Tous les joueurs partagent la graine du parcours et voient leurs scores en direct (actualisation 400 ms). Il s'agit de courses parallèles, sans collision ni avatar distant. Les salons sont temporaires.

## Internet
Sur un VPS Linux avec Node.js 22+, copie ce dossier, lance `npm start` et configure un reverse proxy HTTPS (par exemple Caddy : `jeu.example.com { reverse_proxy 127.0.0.1:3000 }`). Utilise systemd ou Docker pour redémarrer automatiquement. Avec Docker : `docker build -t infinite-run .` puis `docker run -d --restart unless-stopped --name infinite-run -p 127.0.0.1:3000:3000 -v infinite-run-data:/data infinite-run`. Configure ton DNS vers le VPS et Caddy avec ton vrai domaine. Les joueurs ouvrent la même URL. Conserve et sauvegarde le volume SQLite. Pour un test sur ton réseau local, ouvre http://IP-DE-TON-PC:3000 sur le téléphone, autorise le port 3000 dans le pare-feu local si nécessaire.

## Limites avant ouverture publique
Le serveur vérifie la cohérence temporelle du score mais ne rejoue pas les entrées : classement et monnaie restent manipulables par un client modifié. Ajouter validation serveur des courses, limitation de débit et des tentatives de connexion, quotas, modération, suppression de comptes et politique de confidentialité avant une ouverture publique. Le stockage de session est localStorage ; HTTPS obligatoire en ligne. Un seul serveur est prévu, les salons sont en mémoire et ne survivent pas au redémarrage. Pas de service externe ni de domaine déjà configuré. Graphismes pseudo-3D, pas de moteur 3D ni de modèles animés importés. Pas de paiement réel.
