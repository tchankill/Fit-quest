FIT QUEST 1.2

MISE A JOUR
- Remplace les fichiers du depot GitHub par ceux de cette archive.
- Ne supprime pas le depot et ne change pas son URL.
- Les donnees restent dans le stockage local du navigateur (meme cle de stockage que la v1.1).
- Fais une sauvegarde JSON depuis Reglages avant la mise a jour.

RAPPELS IPHONE
- Dans une seance, indique une date, une heure et le delai de rappel souhaite.
- Dans Reglages, touche « Preparer les seances et rappels (.ics) ». Sur iPhone, la feuille de partage iOS s’ouvre : choisis « Enregistrer dans Fichiers ».
- Ouvre ensuite le fichier .ics depuis l’app Fichiers et suis la proposition d’ajout à Calendrier. Selon la version d’iOS, l’écran d’import peut varier. Vérifie qu’une alerte est bien présente sur une séance test.
- Le fichier inclut une alerte VALARM pour chaque seance dont le rappel est different de « Pas de rappel ».
- Seules les seances futures non terminees avec une heure definie sont exportees.
- Calendrier Apple doit accepter/conserver les alertes lors de l'import. Fais un essai sur une seance avant de compter dessus. Le parcours d'import varie selon iOS.
- L'export est une copie : si tu modifies une seance dans Fit Quest, re-exporte le calendrier et evite de conserver les anciens evenements en double.

LIMITES
- Ce mecanisme n'est pas une notification native envoyee par Fit Quest. C'est Calendrier Apple qui gere les alertes apres import.
- Aucune synchronisation cloud. Export JSON regulier recommande.
- Application personnelle, non auditee pour un usage critique.
