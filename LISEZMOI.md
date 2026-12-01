# Ascension Quotidienne : version téléphone

Application web installable (PWA). Elle fonctionne hors connexion, et ta progression reste enregistrée sur ton téléphone.

## Mettre en ligne (gratuit, une seule fois)
1. Va sur https://app.netlify.com/drop et crée un compte gratuit.
2. Glisse le dossier `ascension-app` entier sur la page.
3. Netlify te donne une adresse en https, par exemple `https://ascension-xxxx.netlify.app`.

Autre solution : GitHub Pages, en envoyant ces fichiers dans un dépôt public et en activant Pages.

## Installer sur le téléphone
- iPhone : ouvre l'adresse dans Safari, appuie sur Partager, puis sur « Sur l'écran d'accueil ».
- Android : ouvre l'adresse dans Chrome, appuie sur le menu ⋮, puis sur « Installer l'application ».

## Fichiers
- `index.html` : l'application
- `manifest.webmanifest` : nom, icône, mode plein écran
- `sw.js` : fonctionnement hors connexion
- `icons/` : icônes de l'écran d'accueil

## Version Android (APK)
- Télécharge `Ascension.apk` : https://creator-lost2.github.io/ascension/Ascension.apk
- Ouvre-le sur ton téléphone. Android demande d'autoriser l'installation depuis ton navigateur ou ton gestionnaire de fichiers.
- L'app embarque toute la page : elle marche sans Internet. Elle envoie un rappel vers 20 h si tu as fait moins de 3 quêtes.
- Code source : dossier `android/`. Pour recompiler : `ANDROID_HOME=... KS=ta-cle.jks KS_PASS=... android/build.sh`.
  Garde ta clé de signature (`ascension-release.jks`) : sans elle, une mise à jour ne pourra pas s'installer par-dessus l'ancienne version.

## Version 1.3
- Mode convalescence : rien d'obligatoire, pénalités et rappels suspendus, série protégée.
  Programme adapté par défaut : dos 2 fois (Back / biceps, Back / triceps) et jambes 1 fois (Legs).
- Date de départ réglable (« Jour 1 de l'Ascension »), avec prélude si la date est dans le futur.

## Version 1.4
- Navigation par onglets sur téléphone (Quêtes, Statut, Programme, Réglages) et accueil au premier lancement.
- Sauvegarde : exporter / importer un fichier ou un code (Réglages). Fais-en une de temps en temps.
- Heure du rappel réglable (ou désactivée).
- Icône adaptative Android (dont icône à thème) et polices embarquées (fonctionne entièrement hors ligne).

## Version 1.5
- Fenêtre Système « Quête quotidienne » à la première ouverture de chaque jour (rouvrable depuis le bandeau).
- App Android : adresse locale sécurisée pour la sauvegarde, avec récupération automatique de la progression des versions précédentes.
