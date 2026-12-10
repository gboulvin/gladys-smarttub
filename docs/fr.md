# SmartTub

Pilotez et surveillez vos spas SmartTub depuis Gladys : température de l'eau, consigne, jets, éclairage, filtration et chauffe. Le spa est joint via le cloud SmartTub (accès internet nécessaire).

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **SmartTub** et cliquez sur **Installer**.
3. Attendez que le conteneur démarre : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez l'**e-mail** et le **mot de passe** de votre compte SmartTub (ceux de l'application mobile SmartTub). Le mot de passe est stocké comme un secret. Cliquez sur **Tester la connexion** pour les vérifier, puis ouvrez l'onglet **Découverte** : chaque spa du compte est proposé, ajoutez ceux que vous voulez. L'_intervalle de rafraîchissement_ (120 s par défaut, une minute minimum) règle la fréquence de lecture du spa.

## Appareils et fonctions

Chaque spa devient un appareil Gladys avec :

- la température de l'eau et la température ambiante (lecture seule) ;
- la température visée (réglable de 10 à 40 °C) ;
- les indicateurs chauffe, filtration et en ligne (lecture seule) ;
- un interrupteur par pompe de jets, bulleur ou pompe de circulation (marche / arrêt) ;
- pour chaque zone d'éclairage, un interrupteur et une luminosité (la dernière couleur est conservée).

## Scènes et tableaux de bord

**Déclencheurs** : _Erreur du spa_ (code, titre et description de la nouvelle erreur), _Spa hors ligne_, _Spa de nouveau en ligne_. Chacun peut être filtré par spa.

**Actions** : _Régler la température du spa_, _Choisir le mode de chauffe_ (économie, jour, auto, prêt, repos) et _Actualiser le spa_, qui renvoie la température de l'eau.

**Widget** _État du spa_ : température de l'eau et visée en direct, connexion, chauffe, filtration, mode de chauffe et jets actifs, avec des boutons pour changer le mode de chauffe et actualiser. Choisissez le spa dans les réglages du widget.

## Aide

Une question ou un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-smarttub/issues). Inspirée de l'intégration [SmartTub](https://www.home-assistant.io/integrations/smarttub/) de Home Assistant.
