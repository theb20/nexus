# Nexus
Assistant IA de candidature pour Windows 10/11 : un navigateur intégré avec un panneau IA qui aide à remplir les formulaires de candidature à partir de votre profil, CV et notes — avec confirmation explicite avant tout envoi.

## Développement

```bash
npm install
npm run dev
```

## Build

```bash
npm run build        # build de production (main + preload + renderer)
npm run build:win     # build + installeur Windows (NSIS + portable)
```

Les exécutables Windows sont générés dans `dist/` (`Nexus Setup <version>.exe` et `Nexus <version>.exe` portable).

## Configuration

Au premier lancement, ouvrez le panneau **Paramètres** pour choisir un fournisseur IA (Claude, GPT ou Gemini) et renseigner votre clé API. Renseignez ensuite votre profil dans l'onglet **Profil** (coordonnées, expériences, CV, notes).

Les clés API et les données de profil sont chiffrées au repos via `safeStorage` d'Electron (DPAPI sur Windows) et ne quittent jamais votre machine, hormis les appels directs vers l'API du fournisseur IA choisi.


cd /Users/frederickahobaut/App/nexus
git add -A
git commit -m "v1.0.1"
git push
GH_TOKEN=$(gh auth token) npm run release:win
