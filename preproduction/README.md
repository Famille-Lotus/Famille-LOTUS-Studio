# Préproduction HTTPS privée

Le serveur Node.js sert le fichier du studio en HTTPS et exige une authentification HTTP. Il écoute sur la boucle locale. Démarrer depuis la racine du dépôt après avoir défini les variables suivantes dans un environnement local protégé.

- LOTUS_ORIGIN et LOTUS_PORT pour l’origine exacte et le port d’écoute.
- LOTUS_TLS_CERT et LOTUS_TLS_KEY pour le certificat et sa clé.
- LOTUS_STAGE_USER et LOTUS_STAGE_PASSWORD pour l’accès de recette, avec un mot de passe aléatoire d’au moins 20 caractères.

Lancer `node preproduction/start.mjs`. Pour iPhone ou iPad, configurer sur un hôte interne autorisé un nom DNS joignable depuis les appareils et un certificat reconnu par Safari. Exposer l’origine via un proxy privé qui conserve l’en-tête Host, avec accès par réseau de recette ou VPN. L’authentification doit aussi protéger l’URL du proxy. Utiliser des données d’essai et transmettre les accès séparément. Aucun certificat ni mot de passe ne doit être ajouté à Git.
