FIT QUEST — VERSION 1.4

MISE À JOUR (important)
1. Dans l'app (Réglages) : télécharge une sauvegarde JSON AVANT de mettre à jour.
   (Dans la V1.3 ce bouton était cassé : la V1.4 le répare.)
2. Remplace TOUS les fichiers à la racine du dépôt GitHub par ceux de cette archive :
   index.html, app.js, sw.js, manifest.json, icon.svg, icon-192.png, icon-512.png,
   apple-touch-icon.png, README.txt
3. Ne supprime pas les données du navigateur. La clé de stockage reste fitquest_v1.
4. Après la mise en ligne, ferme complètement l'app puis rouvre-la (deux fois si besoin)
   pour que le nouveau service worker prenne la main. Sur iPhone, pour récupérer la
   nouvelle icône, retire l'app de l'écran d'accueil et ajoute-la à nouveau
   (tes données ne sont pas perdues si tu gardes la même adresse).

CORRECTIFS
- Sauvegarde JSON : la fonction d'export manquait. Désormais via la feuille de partage
  (Enregistrer dans Fichiers) ou téléchargement classique.
- Bonus de semaine : ne se redéclenche plus à chaque séance ajoutée ; une fois par
  semaine, retiré automatiquement si l'objectif n'est plus atteint (annulation,
  suppression, modification de date).
- Statut « non réalisée » (bouton ✗) : le taux de réalisation est maintenant réel.
  Une séance passée non validée compte comme non réalisée.
- La modification d'une séance validée conserve ses XP et son statut.
- Possibilité de supprimer une séance (depuis la modification).
- L'énergie utilisée pour les XP est celle du jour de la séance, plus celle d'aujourd'hui.
- Impossible de valider une séance future.
- Lecture sécurisée : si les données sont illisibles, une copie du contenu est conservée
  au lieu d'être écrasée, et l'app tente de restaurer la copie interne.
- Import : les identifiants sont assainis (plus de risque d'injection via un fichier).
- Bouton ✓ / ✎ / ↶ : libellés pour l'accessibilité ; plus de onclick inline.

GAMIFICATION
- Objectif hebdomadaire fixe (Réglages) : 4 séances dont 2 salle + 2 maison par défaut.
  +100 XP si l'objectif est atteint, +40 XP si la répartition salle/maison l'est aussi.
- « Semaines réussies » = semaines où l'objectif est atteint.
- Forme du personnage (ex-énergie) adoucie : les XP ne descendent jamais sous 60 %.
  Le ressenti (facile / normal / dur / très dur) ajuste la fatigue. Un jour de repos
  noté accélère la récupération.
- Les pénalités de régularité sont supprimées (on ne perd plus d'XP, le niveau ne baisse
  plus). Elles sont remplacées par un bonus de reprise de +25 XP après 7 jours sans séance.
  Conséquence : ton XP affiché peut légèrement augmenter par rapport à la V1.3.
- Personnage visuel (SVG) qui évolue avec tes choix de niveau, affiché dans l'en-tête
  et dans Récompenses. Choix purement cosmétiques.
- Nouveaux badges : objectif atteint, 4 objectifs, salle + maison, premier record.

NOUVEAUTÉS
- Copier la semaine précédente, enregistrer / appliquer une semaine type
  (une suggestion 2 salle + 2 maison est proposée si aucune semaine type n'existe).
- « Déjà faite » : enregistre une séance réalisée en quelques secondes.
- Validation par fenêtre (durée + ressenti) au lieu de la boîte de dialogue du navigateur.
- Onglet Records : temps (mm:ss), charges, répétitions, distances. Battre un record : +25 XP.
- Graphique des 8 dernières semaines (séances, minutes, objectif) et répartition salle/maison.
- Mode hors ligne (service worker avec cache versionné) et icônes PNG pour iPhone/Android.
- Stockage : copie de secours interne (IndexedDB), demande de stockage persistant,
  schemaVersion pour les migrations futures.
- Export .ics : lignes repliées selon la norme ; enregistrement dans Fichiers recommandé.

COMPATIBILITÉ
- Compatible avec les données V1.0 à V1.3 (migration automatique à l'ouverture).
- Les sauvegardes JSON des versions précédentes restent importables.
- Les semaines déjà validées avec l'ancien bonus ne sont pas recalculées.

LIMITES CONNUES
- L'import d'un fichier .ics reste géré par iOS : le parcours peut varier. Les
  notifications push locales programmées ne sont pas possibles dans une PWA.
- Le stockage reste local : seul le fichier .json protège d'une perte complète
  (changement de téléphone, suppression de l'app, données de Safari effacées).
