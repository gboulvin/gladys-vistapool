# Vistapool

Surveillez et pilotez vos contrôleurs de piscine Vistapool (Sugar Valley / Hayward) depuis Gladys, via le cloud Vistapool.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Vistapool** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

Ouvrez l'onglet **Configuration** et saisissez l'**e-mail** et le **mot de passe** de votre compte de l'application Vistapool. Vous pouvez aussi régler la plage de pH (minimum et maximum, utilisée par le déclencheur de scène) et l'intervalle de rafraîchissement (60 s minimum, 300 s par défaut). Enregistrez : l'intégration se connecte et affiche son état. Un mot de passe erroné y est signalé.

## Utilisation

Ouvrez **Découverte** : chaque piscine du compte est listée. Chaque piscine est un appareil avec : température de l'eau, pH et redox (si le contrôleur a le module), filtration, relais 1 à 4 et boost d'électrolyse (interrupteurs, si présents). Les valeurs sont lues dans le cloud à l'intervalle choisi ; un interrupteur agit sur le contrôleur via le cloud.

## Scènes et tableaux de bord

**Déclencheur** _pH hors plage_ : émis quand le pH d'une piscine passe sous le minimum ou au-dessus du maximum (une fois par franchissement). Variables : `ph`, `direction` (low/high).

**Actions** : _Piloter la filtration_ (marche/arrêt) et _Rafraîchir une piscine_ (sorties : température, pH, redox).

**Widget** _État de la piscine_ : température, pH et redox en direct, et un bouton pour inverser la filtration.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez un ticket sur le [dépôt GitHub](https://github.com/gboulvin/gladys-vistapool/issues). Cette intégration n'est affiliée ni à Vistapool, ni à Sugar Valley, ni à Hayward.
