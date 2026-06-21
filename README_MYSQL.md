# Configuration MySQL pour le Projet de Gestion des Heures UVCI

## 📋 Vue d'ensemble

Le projet supporte maintenant deux bases de données :
- **SQLite** (par défaut) : pour le développement rapide et local
- **MySQL** : pour la production et les environnements robustes

## 🚀 Installation et Configuration

### 1. Prérequis

- Node.js installé
- MySQL Server installé et en cours d'exécution
- Accès à une base de données MySQL

### 2. Configuration MySQL

1. **Créer la base de données MySQL :**
   ```sql
   CREATE DATABASE gestionheures_uvci CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

2. **Importer le schéma :**
   ```bash
   mysql -u root -p gestionheures_uvci < database/mysql_schema.sql
   ```

3. **Configurer les variables d'environnement :**
   ```bash
   # Copier le fichier d'exemple
   cp env.mysql.example .env
   
   # Éditer le fichier .env avec vos informations MySQL
   ```

### 3. Variables d'environnement

```env
DB_TYPE=mysql
MYSQL_HOST=localhost
MYSQL_PORT=3306
MYSQL_USER=votre_utilisateur_mysql
MYSQL_PASSWORD=votre_mot_de_passe_mysql
MYSQL_DATABASE=gestionheures_uvci
JWT_SECRET=super-secret-key-uvci-2026
NODE_ENV=development
```

## 🏃‍♂️ Lancement du serveur

### Avec MySQL
```bash
npm run dev:mysql
```

### Avec SQLite (par défaut)
```bash
npm run dev
```

## 📁 Structure des fichiers

- `server.ts` - Serveur original avec SQLite
- `server_mysql.ts` - Serveur avec support MySQL
- `src/lib/database.ts` - Gestionnaire de base de données abstrait
- `database/mysql_schema.sql` - Schéma MySQL complet
- `env.mysql.example` - Exemple de configuration MySQL

## 🔐 Comptes par défaut

Les mêmes comptes fonctionnent avec les deux bases de données :

| Email | Mot de passe | Rôle |
|-------|-------------|------|
| admin@uvci.edu.ci | Password123 | Admin |
| secretaire@uvci.edu.ci | Password123 | Secrétaire |
| enseignant@uvci.edu.ci | Password123 | Enseignant |

## 🔄 Migration de SQLite vers MySQL

Le système inclut un support pour la migration :

1. Lancez le serveur MySQL une première fois pour créer le schéma
2. Les comptes par défaut seront automatiquement créés
3. Les données existantes dans SQLite devront être migrées manuellement ou via un script de migration

## 🛠️ API Endpoints

Tous les endpoints de l'API fonctionnent de manière identique avec les deux bases de données :

- `POST /api/auth/login` - Authentification
- `POST /api/auth/signup` - Création de compte
- `GET /api/teachers` - Liste des enseignants
- `GET /api/courses` - Liste des cours
- `GET /api/activities` - Liste des activités
- `GET /api/resources` - Liste des ressources

## 🔍 Débogage

Pour vérifier que MySQL fonctionne correctement :

1. Vérifiez le démarrage du serveur - il affichera le type de base de données
2. Testez avec : `curl http://localhost:3000/api/health`
3. Vérifiez les logs du serveur pour les messages de connexion MySQL

##  Notes importantes

- Le projet original avec SQLite reste entièrement fonctionnel
- Les deux versions peuvent coexister sans conflit
- Le code frontend ne nécessite aucune modification
- Les mots de passe sont hashés avec bcrypt dans les deux bases de données


# Structure complète du projet 


gestionheures-uvci/
├── 📄 Fichiers principaux
│   ├── index.html                    # Page d'entrée HTML
│   ├── package.json                  # Dépendances npm
│   ├── package-lock.json             # Lock des dépendances
│   ├── tsconfig.json                 # Configuration TypeScript
│   ├── vite.config.ts               # Configuration Vite
│   ├── server.ts                     # Serveur backend SQLite
│   ├── server_mysql.ts              # Serveur backend MySQL
│   ├── README.md                    # Documentation principale
│   ├── README_MYSQL.md              # Documentation MySQL
│   └── .env.example                 # Variables d'environnement
│
├── 🗄️ Base de données
│   └── database/
│       ├── mysql_schema.sql         # Schéma MySQL
│       └── mysql_schema_fixed.sql    # Schéma MySQL corrigé
│
├── 🔧 Configuration
│   ├── firebase-applet-config.json   # Config Firebase
│   ├── firebase-blueprint.json      # Blueprint Firebase
│   ├── firestore.rules              # Règles Firestore
│   ├── env.mysql.example            # Env MySQL exemple
│   ├── metadata.json                # Métadonnées
│   └── security_spec.md             # Spécifications sécurité
│
├── 📁 src/ (Source frontend)
│   ├── App.tsx                      # Composant principal React
│   ├── main.tsx                     # Point d'entrée React
│   ├── index.css                    # Styles globaux
│   └── types.ts                     # Types TypeScript
│
│   ├── 📁 components/
│   │   ├── layout/
│   │   │   └── DashboardLayout.tsx  # Layout du dashboard
│   │   └── views/
│   │       ├── Dashboard.tsx        # Vue tableau de bord
│   │       ├── Teachers.tsx         # Vue enseignants
│   │       ├── Courses.tsx          # Vue cours
│   │       ├── Activities.tsx       # Vue activités
│   │       └── Resources.tsx        # Vue ressources
│
│   ├── 📁 context/
│   │   └── AuthContext.tsx          # Contexte authentification
│
│   └── 📁 lib/
│       ├── api.ts                   # Client API
│       ├── export.ts                # Fonctions export PDF/Excel
│       ├── database.ts              # Connexion base de données
│       ├── calculations.ts          # Calculs heures
│       ├── firebase.ts              # Config Firebase
│       └── utils.ts                 # Utilitaires
│
└── 📁 node_modules/                 # Dépendances npm




# Technologies Utilisées


Frontend :

⚛️ React avec TypeScript
🎨 Vite comme bundler
📱 Lucide React pour les icônes
🎯 TailwindCSS pour le styling

Backend :

🟢 Node.js avec Express.js
🗄️ SQLite (par défaut) / MySQL (optionnel)
🔐 JWT pour l'authentification
🛡️ bcrypt pour le hashage mots de passe

Exportations :

📄 jsPDF + jspdf-autotable pour PDF
📊 xlsx pour Excel
🔐 Comptes par défaut
Admin : admin@uvci.edu.ci / Password123
Secrétaire : secretaire@uvci.edu.ci / Password123
Enseignant : enseignant@uvci.edu.ci / Password123



# Lancer le projet

URL : http://localhost:3000

Hot Reload : ✅ Actif et fonctionnel

Statut : ✅ Projet intact et fonctionnel





# Accès des comptes
📋 Ce que chaque rôle VOIT et ne voit PAS
🟢 ADMIN (AD) - Accès COMPLET
✅ VOIT tout :

📊 Tableau de bord - Statistiques globales
👥 Enseignants - Liste complète + CRUD (Créer/Modifier/Supprimer)
📚 Cours - Catalogue complet + CRUD
⚡ Activités - Toutes les activités + Validation
📁 Ressources - Toutes les ressources + CRUD
🔧 Boutons disponibles :

✅ Nouveau dans toutes les sections
✅ Modifier/Supprimer partout
✅ Valider/Rejeter les activités
✅ Export PDF/Excel pour tout
🟡 SECRÉTAIRE (SE) - Accès ÉTENDU
✅ VOIT :

📊 Tableau de bord - Statistiques globales
👥 Enseignants - Liste complète + CRUD
📚 Cours - Catalogue complet + CRUD
⚡ Activités - Toutes les activités + Validation
📁 Ressources - Toutes les ressources + CRUD
🔧 Boutons disponibles :

✅ Nouveau dans toutes les sections
✅ Modifier/Supprimer partout
✅ Valider/Rejeter les activités
✅ Export PDF/Excel pour tout
🔵 ENSEIGNANT (EN) - Accès LIMITÉ
✅ VOIT :

📊 Tableau de bord - Statistiques personnelles
👥 Enseignants - Liste complète (consultation seule)
📚 Cours - Catalogue complet (consultation seule)
⚡ Activités - SEULEMENT ses activités
📁 Ressources - Catalogue complet (consultation seule)
❌ NE VOIT PAS :

❌ Activités des autres enseignants
❌ Boutons Modifier/Supprimer sur Cours/Ressources
❌ Boutons Valider/Rejeter (réservé Admin/Secrétaire)
🔧 Boutons disponibles :

✅ Déclarer une activité (pour lui-même)
✅ Export PDF/Excel (données complètes)
❌ CRUD sur Enseignants/Cours/Ressources




