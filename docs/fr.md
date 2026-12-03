# AUX (climatiseurs)

Pilotez vos climatiseurs AUX (application **AC Freedom**) depuis Gladys, via le cloud AUX.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **AUX (climatiseurs)** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Vos climatiseurs doivent déjà être appairés dans l'application AC Freedom. Ensuite, dans l'onglet **Configuration** :

- **E-mail AC Freedom** et **Mot de passe** : ceux de votre compte AC Freedom. Ils restent dans le conteneur de l'intégration et ne sont envoyés qu'au cloud AUX.
- **Région du serveur** : Europe, États-Unis, Chine ou Russie, celle où votre compte a été créé.
- **Intervalle de rafraîchissement** : fréquence de lecture des climatiseurs dans le cloud (120 s par défaut, une minute minimum).

Enregistrez, puis utilisez **Tester la connexion** : elle indique combien de climatiseurs ont été trouvés. L'état de la connexion s'affiche aussi en haut de l'intégration.

## Utilisation

Ouvrez l'onglet **Découverte** et ajoutez vos climatiseurs. Chacun reçoit : marche/arrêt, mode (auto, froid, chaud, déshumidification, ventilation), température cible, température de la pièce, vitesse du ventilateur et oscillation verticale / horizontale. Ce qu'un modèle ne signale pas reste simplement vide.

L'intégration lit les climatiseurs via le cloud : un changement fait avec la télécommande ou l'application apparaît au prochain rafraîchissement. Les commandes, elles, sont immédiates.

## Scènes et tableaux de bord

**Déclencheurs**

- **Erreur d'un climatiseur** : un climatiseur signale un nouveau code d'erreur (variable : code d'erreur).
- **Connexion d'un climatiseur modifiée** : un climatiseur passe hors ligne ou revient en ligne (variable : en ligne ou non).

**Actions**

- **Régler un climatiseur** : marche/arrêt, mode et température cible en une seule commande (sortie : réglages appliqués).
- **Rafraîchir les climatiseurs** : relit tous les climatiseurs tout de suite (sortie : nombre de climatiseurs rafraîchis).

**Widget**

- **Climatiseurs** : l'état, le mode et les températures de chaque climatiseur, avec un bouton de rafraîchissement.

## Bon à savoir

- AUX ne publie pas d'API officielle : l'intégration parle le même protocole que l'application AC Freedom, qu'AUX peut modifier.
- Seul le cloud AUX est utilisé, pas de connexion locale.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-aux-climatiseurs/issues).
