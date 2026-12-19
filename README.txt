FIT QUEST — VERSION 1.3

Mise à jour
- Remplacer les fichiers existants à la racine du dépôt GitHub par ceux de cette archive.
- Ne pas supprimer les données du navigateur ni réinitialiser Fit Quest.
- Les données restent dans localStorage avec la même clé fitquest_v1.
- Faire une sauvegarde JSON avant toute mise à jour importante.

Nouveautés V1.3 — Gamification
- Jauge d'énergie calculée sur les 14 derniers jours.
- Les séances intenses consomment davantage d'énergie ; mobilité et marche en consomment peu.
- Les jours sans entraînement permettent de récupérer.
- La course distingue endurance facile, modérée/tempo et intense/fractionné.
- Les XP gagnés sont modulés par l'énergie disponible : une récupération insuffisante réduit le gain.
- Système de régularité : après quatre semaines de référence, une baisse durable de fréquence entraîne une petite pénalité d'XP ; une longue période sans séance entraîne aussi une pénalité progressive, plafonnée.
- À partir du niveau 2, choix entre deux évolutions cosmétiques du personnage à chaque niveau.
- Les choix de personnage et les paramètres de gamification sont inclus dans les sauvegardes JSON.

Principes de calcul (première version, ajustable après quelques semaines de test)
- Énergie initiale de calcul : 75/100, avec récupération quotidienne et bonus les jours sans séance.
- Charge indicative : Hyrox et course intense élevées ; CrossFit intermédiaire-haute ; renforcement/course modérée intermédiaire ; mobilité et marche faibles.
- XP : multiplicateur de 100 %, 90 %, 75 %, 55 % ou 35 % selon la jauge d'énergie.
- Régularité : comparaison aux quatre semaines précédentes ; pénalité modérée si la fréquence descend sous 70 % de la moyenne. Après 14 jours sans séance, pénalité supplémentaire progressive, limitée à 25 XP.
- Les évolutions de personnage sont uniquement visuelles et n'ajoutent pas de bonus caché.

Compatibilité
- Compatible avec les données V1.0, V1.1, V1.2 et V1.2.1.
- Conservation de la clé de stockage locale fitquest_v1.
- Export/import JSON conservé et étendu pour les nouvelles données.
- Les rappels calendrier restent basés sur l'export .ics ; cette version ne résout pas encore l'import iOS.
