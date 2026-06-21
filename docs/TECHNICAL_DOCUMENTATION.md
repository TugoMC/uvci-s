# Documentation technique

Résumé:
- Application web full-stack (React + Express).
- Backend Node.js/Express avec deux modes : SQLite intégré (`server.ts`) et MySQL (`server_mysql.ts`).
- Frontend : Vite + React (TypeScript).

Architecture:
- Frontend : `src/` (vues, composants, context). Point d'entrée : `src/main.tsx` et `src/App.tsx`.
- Backend : `server.ts` (mode SQLite) et `server_mysql.ts` (mode MySQL). Les API exposent les routes sous `/api/*`.
- Base de données : fichiers SQL dans `database/` pour MySQL; SQLite DB locale `uvci_management.db` créée automatiquement.

Principales routes API (sélection) :
- `POST /api/auth/login` — authentification
- `POST /api/auth/signup` — création de compte
- `GET /api/auth/me` — profil connecté
- `GET/POST/PATCH/DELETE /api/users` — gestion utilisateurs (admin)
- `GET/POST/PATCH/DELETE /api/teachers` — enseignants
- `GET/POST/PATCH/DELETE /api/courses` — cours
- `GET/POST/PATCH/DELETE /api/resources` — ressources
- `GET/POST/PATCH/DELETE /api/activities` — activités (saisie et validation)
- `GET /api/statistics/*` — statistiques et dashboard

Dépendances clés:
- Backend: `express`, `better-sqlite3`, `mysql2`, `bcryptjs`, `jsonwebtoken`, `cors`, `dotenv`
- Frontend: `react`, `react-dom`, `vite`, `recharts`, `tailwindcss`

Configuration & déploiement:
- Variables d'environnement importantes: `JWT_SECRET`, `GEMINI_API_KEY` (optionnel).
- Mode développement local (SQLite): `npm run dev`.
- Mode MySQL: importer `database/mysql_schema_fixed.sql` puis `npm run dev:mysql`.

Base de données:
- MySQL: `database/mysql_schema_fixed.sql` contient la création des tables et des données seed.
- SQLite: le schéma est initialisé automatiquement par `server.ts` au premier démarrage.

Sécurité et production:
- Remplacer la valeur par défaut `JWT_SECRET` en production.
- Utiliser des mots de passe forts et stocker les secrets via un gestionnaire (Vault, variables d'environnement).
- Configurer HTTPS et reverse-proxy (nginx) en environnement production.

Tests & validation:
- Aucun framework de tests automatique n'est inclus. Pour valider, exécutez le serveur et utilisez l'interface ou des requêtes `curl`/Postman sur les endpoints listés.

Emplacement des sources:
- Frontend : `src/`
- Backend : `server.ts`, `server_mysql.ts`
- Schémas de base : `database/`

Contact (dev): voir l'historique des commits dans le dépôt pour plus de détails.
