# Préproduction HTTPS privée

Le serveur Node.js sert le fichier du studio en HTTPS et exige une authentification HTTP. Il écoute sur la boucle locale. Démarrer depuis la racine du dépôt après avoir défini les variables suivantes dans un environnement local protégé.

- LOTUS_ORIGIN et LOTUS_PORT pour l’origine exacte et le port d’écoute.
- LOTUS_TLS_CERT et LOTUS_TLS_KEY pour le certificat et sa clé.
- LOTUS_STAGE_USER et LOTUS_STAGE_PASSWORD pour l’accès de recette, avec un mot de passe aléatoire d’au moins 20 caractères.

Lancer `node preproduction/start.mjs`. Pour iPhone ou iPad, configurer sur un hôte interne autorisé un nom DNS joignable depuis les appareils et un certificat reconnu par Safari. Exposer l’origine via un proxy privé qui conserve l’en-tête Host, avec accès par réseau de recette ou VPN. L’authentification doit aussi protéger l’URL du proxy. Utiliser des données d’essai et transmettre les accès séparément. Aucun certificat ni mot de passe ne doit être ajouté à Git.

## Recette depuis iPhone et iPad

Sur un hôte déjà disponible et autorisé, un proxy privé comme Tailscale Serve peut fournir une URL HTTPS au sein d’un réseau d’appareils autorisés. Réserver un nom d’hôte distinct à chaque studio. Sur l’hôte LOTUS, définir LOTUS_TLS_TERMINATED_PROXY=1 et LOTUS_ORIGIN sur l’origine HTTPS définitive. Le service Node reste en HTTP sur la boucle locale, le proxy termine TLS et doit préserver l’en-tête Host. L’authentification de recette reste obligatoire. Vérifier l’absence d’accès hors VPN, la reconnaissance du certificat par Safari et la demande d’authentification avant de transmettre le lien.

- [Accès privé avec Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve)

Sur iPhone et iPad, la solution VPN peut utiliser un hôte Linux déjà disponible. Le Mac utilisé pour les builds iOS peut rester un runner GitHub hébergé. Si un domaine et un compte Cloudflare sont déjà disponibles, une autre configuration possible est Cloudflare Tunnel avec deux applications Cloudflare Access et deux origines distinctes. Créer et vérifier les règles d’accès nominatives avant de raccorder les origines, puis confirmer le refus depuis une session sans accès. Le test public d’une URL ne remplace pas cette vérification privée.

- [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/)
- [Cloudflare Access](https://developers.cloudflare.com/cloudflare-one/access-controls/)

## Relais privé LOTUS IA

Le relais est désactivé par défaut. Le studio servi par ce serveur ne transmet alors aucune requête IA. Après validation du budget et du fournisseur, injecter LOTUS_AI_RELAY=1 et LOTUS_AI_TOKEN dans l’environnement privé du serveur. Le point de terminaison historique est fixe. Le serveur exige l’accès de préproduction et une requête provenant de l’origine LOTUS. Il plafonne les requêtes à six par minute et soixante par jour par processus et limite les tailles et délais. Le plafond technique est remis à zéro au redémarrage et ne remplace pas un budget chez le prestataire. Le navigateur reçoit le texte de réponse uniquement. N’utiliser que des données fictives pour la recette.

- [Recette iPhone et iPad](../mobile/recette-iphone-ipad.md)

Les ambiances Zen sont issues de l’archive historique `LOTUS-IA-nouvelle-interface.zip`. Les six pistes sont embarquées en AAC 16 kbit/s pour rester hors ligne dans le fichier HTML. L’archive historique est conservée sans modification. La piste ne démarre que sur action et s’arrête lorsqu’on quitte Zen.

- [Procédure de déblocage](../mobile/deblocage-lotus-kis.md)
