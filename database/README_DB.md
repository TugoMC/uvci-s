# Base de données — Instructions

Fichiers SQL fournis:
- `mysql_schema_fixed.sql` : schéma MySQL complet + données seed.
- `mysql_schema.sql` : version initiale (à comparer si besoin).

Importer le schéma MySQL:

1. Créer la base de données (optionnel) :

   ```sql
   CREATE DATABASE IF NOT EXISTS gestionheures_uvci CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. Importer le fichier :

   ```bash
   mysql -u <user> -p gestionheures_uvci < database/mysql_schema_fixed.sql
   ```

Utilisation locale (SQLite):
- Aucun import nécessaire; `server.ts` crée `uvci_management.db` et effectue un seed initial au premier démarrage.

Notes:
- Les mots de passe seed pour les comptes par défaut sont `Password123` (hachés dans la DB). Changez-les en production.
