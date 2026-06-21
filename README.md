<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://github.com/user-attachments/assets/0aa67016-6eaf-458a-adb2-6e31a0763ed6" />
</div>


## Exécution locale

**Prérequis:** Node.js (>=16), `npm`

Installation et démarrage (SQLite - configuration par défaut) :

1. Installer les dépendances:

   `npm install`

2. Lancer le serveur de développement (utilise SQLite intégré):

   `npm run dev`

Démarrage avec MySQL (si vous préférez MySQL comme SGBD) :

1. Importer le schéma MySQL fourni : see [database/mysql_schema_fixed.sql](database/mysql_schema_fixed.sql)
2. Démarrer le serveur en mode MySQL :

   `npm run dev:mysql`

Configuration & variables d'environnement:

- `JWT_SECRET` : secret pour les tokens JWT (optionnel, valeur par défaut fournie pour dev)
- `GEMINI_API_KEY` : (optionnel) clé si vous utilisez l'intégration Gemini

Fichiers importants:

- Schéma MySQL : [database/mysql_schema_fixed.sql](database/mysql_schema_fixed.sql)
- Schéma SQLite utilisé en local : initialisé automatiquement par `server.ts`
- Code serveur / API : `server.ts` (SQLite) et `server_mysql.ts` (MySQL)
- Frontend React : dossier `src/`

Pour la documentation technique et le guide utilisateur, voir le dossier `docs/`.
