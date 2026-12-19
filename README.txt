FIT QUEST — version personnelle 1.0

CONTENU
- index.html : interface
- app.js : logique, sauvegarde locale, statistiques et gamification
- manifest.json / sw.js / icon.svg : installation PWA de base

UTILISATION RAPIDE
1. Pour tester localement, ouvrez index.html dans un navigateur moderne.
2. Les données sont sauvegardées dans le stockage local du navigateur.
3. Exportez régulièrement une sauvegarde depuis Réglages.
4. Pour installer sur iPhone comme une app, hébergez le dossier sur un hébergement HTTPS statique gratuit (par exemple GitHub Pages), puis ouvrez l'adresse dans Safari > Partager > Sur l'écran d'accueil.

LIMITES IMPORTANTES
- Les données restent sur l'appareil et dans le navigateur utilisé. Export/import permet de les transférer.
- Cette première version ne synchronise pas automatiquement plusieurs appareils.
- Les notifications web push à heure fixe lorsque l'app est fermée ne sont pas incluses. Le bouton d'autorisation demande le droit d'afficher des notifications, mais ne constitue pas un planificateur fiable en arrière-plan.
- Pour des rappels fiables, utilisez l'export .ics et importez les événements dans Calendrier Apple.
- La version est un prototype fonctionnel à tester ; elle n'a pas encore été auditée pour la production.

AUCUN COMPTE, ABONNEMENT, PUBLICITÉ OU SERVICE PAYANT N'EST REQUIS POUR UTILISER LES FONCTIONS LOCALES.
