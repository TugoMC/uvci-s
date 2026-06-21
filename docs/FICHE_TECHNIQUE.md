# Fiche technique — GestionHeures UVCI

Résumé rapide
- Produit : application web de gestion et suivi des heures (enseignants, activités, cours, ressources).
- Stack : Frontend React (Vite, TypeScript) + Backend Node.js (Express). DB : SQLite local ou MySQL.

Points clés
- Entrées/Sorties : interface web (SPA) + API REST JSON exposée sous `/api/*`.
- Authentification : JWT, endpoints `POST /api/auth/login`, `POST /api/auth/signup`, `GET /api/auth/me`.
- Comptes seed : `admin@uvci.edu.ci`, `secretaire@uvci.edu.ci`, `enseignant@uvci.edu.ci` (mot de passe initial : Password123) — changés au hash dans la DB.

Fichiers importants
- Code serveur (mode SQLite) : `server.ts`
- Code serveur (mode MySQL) : `server_mysql.ts`
- Frontend : dossier `src/`
- Schémas SQL MySQL : `database/mysql_schema_fixed.sql`
- Documentation technique : `docs/TECHNICAL_DOCUMENTATION.md`
- Guide utilisateur : `docs/USER_GUIDE.md`

Variables d'environnement
- `JWT_SECRET` : secret pour signer les tokens JWT (changer en production).
- `GEMINI_API_KEY` : optionnelle si intégration Gemini requise.
- Charger via un fichier `.env` ou variables d'environnement système.

Commandes utiles
- Installer dépendances :

  `npm install`

- Lancer en mode SQLite (développement) :

  `npm run dev`

- Lancer en mode MySQL :

  1. Importer le schéma :

     `mysql -u <user> -p gestionheures_uvci < database/mysql_schema_fixed.sql`

  2. Démarrer :

     `npm run dev:mysql`

Notes base de données
- SQLite (local) : fichier `uvci_management.db` créé automatiquement par `server.ts` et seed initial effectué.
- MySQL : `database/mysql_schema_fixed.sql` crée la base `gestionheures_uvci`, les tables et insère des données de test.

Endpoints API (sélection rapide)
- Auth : `POST /api/auth/login`, `POST /api/auth/signup`, `GET /api/auth/me`
- Users (admin) : `GET/POST/PATCH/DELETE /api/users`
- Teachers : `GET/POST/PATCH/DELETE /api/teachers`
- Courses : `GET/POST/PATCH/DELETE /api/courses`
- Resources : `GET/POST/PATCH/DELETE /api/resources`
- Activities : `GET/POST/PATCH/DELETE /api/activities`
- Statistics / Dashboard : `GET /api/statistics/*`

Livrable package
- ZIP de livraison créé : `release/gestionheures-uvci-package.zip` (exclut `node_modules` et DB locales).

Sécurité & déploiement
- Remplacer `JWT_SECRET` en production et sécuriser les accès.
- Configurer HTTPS / reverse proxy (nginx) et mécanismes de sauvegarde de la base.

Support et prochaines actions recommandées
- Valider localement : `npm run dev` et tester les endpoints avec Postman.
- Optionnel : ajouter tests automatisés (Jest / Playwright) et scripts de migration (Flyway / Knex).

Contact technique : voir les commits du dépôt pour historique et auteur.
