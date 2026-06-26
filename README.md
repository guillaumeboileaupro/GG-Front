# Personal Cloud Front

Portail web Angular (standalone) pour la plateforme Personal Cloud.

## Prérequis
- Node.js ≥ 18.13
- npm

## Installation
```bash
npm install
```

## Démarrage
```bash
npm start
```
Application: `http://localhost:4200`

## /etc/hosts (dev)
```
127.0.0.1 app.localhost
127.0.0.1 api.localhost
```

## Fonctionnalités
- Auth JWT + refresh, interceptors, guards, rôle admin.
- Dashboard, Drive (dossiers/fichiers, upload/download/restauration, recherche), Photos, Albums, Shares (liens publics + viewer), Calendar, Mail (liste/lecture), CV/Portfolio (privé + public), Admin (users/groups/acl).
- Layout sidebar + topbar, PWA (service worker, manifest).
- Les modules affichent “Non disponible” si l’API renvoie une erreur.

## API
- Base dev: `http://api.localhost` (modifiez `src/environments/environment.ts`).
- DTO/types: dépendance git `personal-cloud-shared`.

## Tester la PWA
```bash
npm run build
npx http-server -p 8080 -c-1 dist/personal-cloud-front
```
Ouvrez `http://localhost:8080` puis installez l’application depuis le navigateur.

## Tests
```bash
npm run test -- --watch=false --browsers=ChromeHeadlessNoSandbox
npm run test:cov -- --watch=false --browsers=ChromeHeadlessNoSandbox
```
Le script détecte automatiquement `chromium` ou `google-chrome` si `CHROME_BIN` n'est pas déjà défini.
Le launcher Karma `ChromeHeadlessNoSandbox` est configuré pour rester exécutable dans les environnements sandboxés et CI locaux.
