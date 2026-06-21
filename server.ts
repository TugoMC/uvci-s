import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import cors from "cors";
import "dotenv/config";
import { calculateHours } from "./src/lib/calculations.js";
import { DEFAULT_DEPARTMENTS } from "./src/lib/defaultDepartments.js";

// Initialisation de la base de donnÃ©es
const db = new Database("uvci_management.db");

// Initialisation du schÃ©ma
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE,
    password TEXT,
    name TEXT,
    role TEXT,
    teacherId TEXT
  );

  CREATE TABLE IF NOT EXISTS teachers (
    id TEXT PRIMARY KEY,
    firstName TEXT,
    lastName TEXT,
    grade TEXT DEFAULT 'assistant',
    department TEXT DEFAULT 'Informatique',
    email TEXT UNIQUE,
    phone TEXT,
    status TEXT,
    hourlyRate REAL
  );

  CREATE TABLE IF NOT EXISTS departments (
    id TEXT PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY,
    title TEXT,
    department TEXT,
    level TEXT,
    semester INTEGER,
    plannedHours REAL,
    credits INTEGER
  );

  CREATE TABLE IF NOT EXISTS sequences (
    id TEXT PRIMARY KEY,
    courseId TEXT,
    title TEXT,
    description TEXT,
    orderIndex INTEGER,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS resources (
    id TEXT PRIMARY KEY,
    courseId TEXT,
    sequenceId TEXT,
    title TEXT,
    type TEXT,
    complexity TEXT
  );

  CREATE TABLE IF NOT EXISTS activities (
    id TEXT PRIMARY KEY,
    teacherId TEXT,
    resourceId TEXT,
    courseId TEXT,
    type TEXT,
    complexity TEXT,
    hours REAL,
    date TEXT,
    status TEXT,
    createdAt TEXT DEFAULT CURRENT_TIMESTAMP,
    validatedAt TEXT,
    rejectedReason TEXT,
    validatorId TEXT
  );

  CREATE TABLE IF NOT EXISTS activity_status_history (
    id TEXT PRIMARY KEY,
    activityId TEXT NOT NULL,
    previousStatus TEXT,
    newStatus TEXT NOT NULL,
    reason TEXT,
    changedBy TEXT,
    changedAt TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    userId TEXT NOT NULL,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    relatedActivityId TEXT,
    isRead INTEGER DEFAULT 0,
    createdAt TEXT DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS academic_years (
    id TEXT PRIMARY KEY,
    label TEXT NOT NULL,
    startDate TEXT NOT NULL,
    endDate TEXT NOT NULL,
    isActive INTEGER DEFAULT 0
  );
`);

// Migration lÃ©gÃ¨re pour les bases SQLite dÃ©jÃ  crÃ©Ã©es avant l'ajout des sÃ©quences
const resourcesColumns = db.prepare("PRAGMA table_info(resources)").all() as any[];
const hasResourceSequenceId = resourcesColumns.some((column) => column.name === "sequenceId");
if (!hasResourceSequenceId) {
  db.prepare("ALTER TABLE resources ADD COLUMN sequenceId TEXT").run();
}

const teacherColumns = db.prepare("PRAGMA table_info(teachers)").all() as any[];
const teacherColumnNames = teacherColumns.map((column) => column.name);
if (!teacherColumnNames.includes("grade")) {
  db.prepare("ALTER TABLE teachers ADD COLUMN grade TEXT DEFAULT 'assistant'").run();
}
if (!teacherColumnNames.includes("department")) {
  db.prepare("ALTER TABLE teachers ADD COLUMN department TEXT DEFAULT 'Informatique'").run();
}

db.prepare(`
  CREATE TABLE IF NOT EXISTS departments (
    id TEXT PRIMARY KEY,
    name TEXT UNIQUE NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP
  )
`).run();

const departmentsCount = db.prepare("SELECT COUNT(*) as count FROM departments").get() as any;
if ((departmentsCount?.count || 0) === 0) {
  DEFAULT_DEPARTMENTS.forEach((name) => {
    const id = "D-" + Math.random().toString(36).substring(2, 7).toUpperCase();
    db.prepare("INSERT OR IGNORE INTO departments (id, name) VALUES (?, ?)").run(id, name);
  });
}

const activitiesColumns = db.prepare("PRAGMA table_info(activities)").all() as any[];
const activityColumnNames = activitiesColumns.map((column) => column.name);
const activityMigrationColumns = [
  { name: 'createdAt', sql: 'ALTER TABLE activities ADD COLUMN createdAt TEXT' },
  { name: 'validatedAt', sql: 'ALTER TABLE activities ADD COLUMN validatedAt TEXT' },
  { name: 'rejectedReason', sql: 'ALTER TABLE activities ADD COLUMN rejectedReason TEXT' },
  { name: 'validatorId', sql: 'ALTER TABLE activities ADD COLUMN validatorId TEXT' },
];
for (const column of activityMigrationColumns) {
  if (!activityColumnNames.includes(column.name)) {
    try {
      db.prepare(column.sql).run();
    } catch (err) {
      console.warn(`Activity migration skipped for ${column.name}:`, err);
    }
  }
}

try {
  db.prepare(`
    CREATE TABLE IF NOT EXISTS activity_status_history (
      id TEXT PRIMARY KEY,
      activityId TEXT NOT NULL,
      previousStatus TEXT,
      newStatus TEXT NOT NULL,
      reason TEXT,
      changedBy TEXT,
      changedAt TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
} catch (err) {
  console.warn('Could not ensure activity_status_history table:', err);
}

try {
  db.prepare(`
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      relatedActivityId TEXT,
      isRead INTEGER DEFAULT 0,
      createdAt TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `).run();
} catch (err) {
  console.warn('Could not ensure notifications table:', err);
}

// Initialisation ou mise Ã  jour des comptes principaux avec mot de passe
const coreAccounts = [
  { email: "admin@uvci.edu.ci", name: "Admin UVCI", role: "admin", id: "U-ADMIN" },
  { email: "secretaire@uvci.edu.ci", name: "SecrÃ©taire UVCI", role: "secretary", id: "U-SEC" },
  { email: "enseignant@uvci.edu.ci", name: "Enseignant UVCI", role: "teacher", id: "U-TCH", teacherId: "T-001" }
];

const hashedPasswordCore = bcrypt.hashSync("Password123", 10);

db.transaction(() => {
  coreAccounts.forEach(account => {
    const normalizedEmail = account.email.toLowerCase();
    const existingUser = db.prepare("SELECT id FROM users WHERE email = ?").get(normalizedEmail) as any;
    
    if (!existingUser) {
      db.prepare("INSERT INTO users (id, email, password, name, role, teacherId) VALUES (?, ?, ?, ?, ?, ?)")
        .run(account.id, normalizedEmail, hashedPasswordCore, account.name, account.role, (account as any).teacherId || null);
      console.log(`Created core account: ${normalizedEmail}`);
    } else {
      // Force update everything to ensure the correct Password123 is set
      db.prepare("UPDATE users SET password = ?, name = ?, role = ?, teacherId = ? WHERE email = ?")
        .run(hashedPasswordCore, account.name, account.role, (account as any).teacherId || null, normalizedEmail);
      console.log(`Reset/Updated core account: ${normalizedEmail}`);
    }
  });
})();

// Seed other data if first time
const usersCount = db.prepare("SELECT COUNT(*) as count FROM users").get() as any;
if (usersCount.count <= 3) {
  try {
    // CrÃ©ation des enseignants
    const existingTeacher = db.prepare("SELECT id FROM teachers WHERE id = ?").get("T-001");
    if (!existingTeacher) {
      db.prepare("INSERT INTO teachers (id, firstName, lastName, grade, department, email, phone, status, hourlyRate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run("T-001", "GÃ©dÃ©on", "Kokola", "professeur", "Informatique", "enseignant@uvci.edu.ci", "0707070707", "permanent", 7500);
    }

    // CrÃ©ation des cours
    db.prepare("INSERT OR IGNORE INTO courses (id, title, department, level, semester, plannedHours, credits) VALUES (?, ?, ?, ?, ?, ?, ?)")
      .run("C-001", "Base de donnÃ©es", "Informatique", "L2", 1, 30, 5);

    db.prepare("INSERT OR IGNORE INTO sequences (id, courseId, title, description, orderIndex) VALUES (?, ?, ?, ?, ?)")
      .run("S-001", "C-001", "Introduction aux bases de donnÃ©es", "PrÃ©sentation des concepts fondamentaux du module.", 1);
    
    // CrÃ©ation des ressources
    db.prepare("INSERT OR IGNORE INTO resources (id, courseId, sequenceId, title, type, complexity) VALUES (?, ?, ?, ?, ?, ?)")
      .run("R-001", "C-001", "S-001", "Introduction SQL", "text", "low");
    db.prepare("UPDATE resources SET sequenceId = ? WHERE id = ?").run("S-001", "R-001");

    // CrÃ©ation des activitÃ©s pour l'enseignant (pour tester)
    const existingActivities = db.prepare("SELECT COUNT(*) as count FROM activities").get() as any;
    if (existingActivities.count === 0) {
      // ActivitÃ© validÃ©e de 2.5h
      db.prepare("INSERT INTO activities (id, teacherId, resourceId, courseId, type, complexity, hours, status, date, createdAt, validatedAt, rejectedReason, validatorId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run("A-001", "T-001", "R-001", "C-001", "creation", "low", 2.5, "validated", "2025-01-15", "2025-01-10T10:00:00Z", "2025-01-11T14:00:00Z", null, "U-SEC");
      db.prepare("INSERT INTO activity_status_history (id, activityId, previousStatus, newStatus, reason, changedBy, changedAt) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run("H-001", "A-001", null, "pending", null, "U-TCH", "2025-01-10T10:00:00Z");
      db.prepare("INSERT INTO activity_status_history (id, activityId, previousStatus, newStatus, reason, changedBy, changedAt) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run("H-002", "A-001", "pending", "validated", null, "U-SEC", "2025-01-11T14:00:00Z");
      // ActivitÃ© en attente de 1.5h
      db.prepare("INSERT INTO activities (id, teacherId, resourceId, courseId, type, complexity, hours, status, date, createdAt, validatedAt, rejectedReason, validatorId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run("A-002", "T-001", "R-001", "C-001", "update", "medium", 1.5, "pending", "2025-02-20", "2025-02-18T09:30:00Z", null, null, null);
      db.prepare("INSERT INTO activity_status_history (id, activityId, previousStatus, newStatus, reason, changedBy, changedAt) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run("H-003", "A-002", null, "pending", null, "U-TCH", "2025-02-18T09:30:00Z");
    }
  } catch (e) {
    console.error("Seeding error:", e);
  }
}

const JWT_SECRET = process.env.JWT_SECRET || "super-secret-key-uvci-2026";

function makeId(prefix: string) {
  return `${prefix}${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
}

function getTeacherUserIdByTeacherId(teacherId: string) {
  const user = db.prepare("SELECT id FROM users WHERE teacherId = ? LIMIT 1").get(teacherId) as any;
  return user?.id || null;
}

function getUserIdsByRoles(roles: string[]) {
  const placeholders = roles.map(() => '?').join(',');
  const users = db.prepare(`SELECT id FROM users WHERE role IN (${placeholders})`).all(...roles) as any[];
  return users.map((user) => user.id);
}

function createNotification(userId: string, type: string, title: string, message: string, relatedActivityId?: string | null) {
  db.prepare(
    "INSERT INTO notifications (id, userId, type, title, message, relatedActivityId, isRead, createdAt) VALUES (?, ?, ?, ?, ?, ?, 0, ?)"
  ).run(makeId('N-'), userId, type, title, message, relatedActivityId || null, new Date().toISOString());
}

function notifyRoles(roles: string[], type: string, title: string, message: string, relatedActivityId?: string | null) {
  const userIds = getUserIdsByRoles(roles);
  userIds.forEach((userId) => createNotification(userId, type, title, message, relatedActivityId));
}

function notifyTeacher(teacherId: string, type: string, title: string, message: string, relatedActivityId?: string | null) {
  const userId = getTeacherUserIdByTeacherId(teacherId);
  if (userId) {
    createNotification(userId, type, title, message, relatedActivityId);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: new Date().toISOString() });
  });

  // --- API ROUTES ---

  // Auth Middleware
  const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
      if (err) return res.sendStatus(403);
      req.user = user;
      next();
    });
  };

  // Login
  app.post("/api/auth/login", (req, res) => {
    const { email, password } = req.body;
    const normalizedEmail = email ? email.trim().toLowerCase() : "";
    console.log(`Tentative de connexion pour : ${normalizedEmail}`);

    try {
      const user = db.prepare("SELECT * FROM users WHERE email = ?").get(normalizedEmail) as any;

      if (user) {
        console.log(`Utilisateur trouvÃ© : ${user.email}`);
        const isMatch = bcrypt.compareSync(password, user.password);
        console.log(`Correspondance MDP : ${isMatch}`);
        
        if (isMatch) {
          const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, JWT_SECRET, { expiresIn: '8h' });
          return res.json({ 
            token, 
            user: { 
              uid: user.id, 
              email: user.email, 
              name: user.name, 
              role: user.role, 
              teacherId: user.teacherId 
            } 
          });
        }
      } else {
        console.log(`Utilisateur non trouvÃ© pour : ${normalizedEmail}`);
      }
      
      res.status(401).json({ message: "Identifiants invalides" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // Signup
  app.post("/api/auth/signup", (req, res) => {
    const { email, password, name, role } = req.body;
    
    if (!email || !password || !name || !role) {
      return res.status(400).json({ message: "Tous les champs sont obligatoires." });
    }

    try {
      // Check if user already exists
      const existingUser = db.prepare("SELECT id FROM users WHERE email = ?").get(email);
      if (existingUser) {
        return res.status(409).json({ message: "Cet email est dÃ©jÃ  utilisÃ©." });
      }

      const id = "U-" + Math.random().toString(36).substring(2, 7).toUpperCase();
      const hashedPassword = bcrypt.hashSync(password, 10);

      let teacherId = null;

      // If user is a teacher, handle teacher record
      if (role === 'teacher') {
        const teacher = db.prepare("SELECT id FROM teachers WHERE email = ?").get(email) as any;
        if (teacher) {
          teacherId = teacher.id;
        } else {
          // Create a basic teacher record if it doesn't exist
          teacherId = "T-" + Math.random().toString(36).substring(2, 7).toUpperCase();
          const nameParts = name.split(' ');
          const firstName = nameParts[0] || "PrÃ©nom";
          const lastName = nameParts.slice(1).join(' ') || "Nom";
          
          db.prepare("INSERT INTO teachers (id, firstName, lastName, grade, department, email, phone, status, hourlyRate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
            .run(teacherId, firstName, lastName, "assistant", "Informatique", email, "", "permanent", 5000);
        }
      }

      db.prepare("INSERT INTO users (id, email, password, name, role, teacherId) VALUES (?, ?, ?, ?, ?, ?)")
        .run(id, email, hashedPassword, name, role, teacherId);
      
      const token = jwt.sign({ id, email, role }, JWT_SECRET, { expiresIn: '8h' });
      res.json({ 
        token, 
        user: { 
          uid: id, 
          email, 
          name, 
          role, 
          teacherId 
        } 
      });
    } catch (err: any) {
      console.error("Signup error:", err);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation du compte. Veuillez rÃ©essayer." });
    }
  });

  // Me
  app.get("/api/auth/me", authenticateToken, (req: any, res) => {
    try {
      const user = db.prepare("SELECT id, email, name, role, teacherId FROM users WHERE id = ?").get(req.user.id) as any;
      if (!user) return res.status(404).json({ message: "Utilisateur non trouvÃ©" });
      
      res.json({
        ...user,
        uid: user.id
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // =============================
  // Users - Admin en ligne
  // =============================

  app.get("/api/users", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      const users = db.prepare("SELECT id, email, name, role, teacherId FROM users").all();
      const usersWithUid = users.map((u: any) => ({ ...u, uid: u.id }));
      res.json(usersWithUid);
    } catch (err: any) {
      console.error("Erreur liste utilisateurs:", err.message);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.post("/api/users", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      const { email, name, role, teacherId } = req.body;
      // Mot de passe temporaire par dÃ©faut si non fourni
      const password = req.body.password || "Password123";

      if (!email || !name || !role) {
        return res.status(400).json({ message: "Champs manquants : email, nom et rÃ´le sont obligatoires" });
      }

      // VÃ©rifier email dÃ©jÃ  utilisÃ©
      const existingUser = db.prepare("SELECT id FROM users WHERE email = ?").get(email.toLowerCase()) as any;
      if (existingUser) {
        return res.status(400).json({ message: "Cet email est dÃ©jÃ  utilisÃ©" });
      }

      // Si rÃ´le teacher, vÃ©rifier que le teacherId existe
      if (role === 'teacher' && teacherId) {
        const teacher = db.prepare("SELECT id FROM teachers WHERE id = ?").get(teacherId) as any;
        if (!teacher) {
          return res.status(400).json({ message: "L'enseignant liÃ© est introuvable" });
        }
      }

      const hashedPassword = bcrypt.hashSync(password, 10);
      const id = "U-" + Math.random().toString(36).substring(2, 7).toUpperCase();

      db.prepare(
        "INSERT INTO users (id, email, password, name, role, teacherId) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(
        id,
        email.toLowerCase(),
        hashedPassword,
        name,
        role,
        role === 'teacher' ? (teacherId || null) : null
      );

      const newUser = db.prepare(
        "SELECT id, email, name, role, teacherId FROM users WHERE id = ?"
      ).get(id) as any;

      res.json({ ...newUser, uid: newUser.id });
    } catch (err: any) {
      console.error("Erreur crÃ©ation utilisateur:", err.message);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation de l'utilisateur : " + err.message });
    }
  });

  app.patch("/api/users/:id", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      const { name, email, role, teacherId } = req.body;
      const userId = req.params.id;

      // ProtÃ©ger l'admin par dÃ©faut
      const user = db.prepare("SELECT email FROM users WHERE id = ?").get(userId) as any;
      if (user?.email === 'admin@uvci.edu.ci') {
        return res.status(403).json({ message: "Impossible de modifier l'admin par dÃ©faut" });
      }

      if (req.body.password) {
        const hashedPassword = bcrypt.hashSync(req.body.password, 10);
        db.prepare(
          "UPDATE users SET name = ?, email = ?, role = ?, teacherId = ?, password = ? WHERE id = ?"
        ).run(name, email.toLowerCase(), role, teacherId || null, hashedPassword, userId);
      } else {
        db.prepare(
          "UPDATE users SET name = ?, email = ?, role = ?, teacherId = ? WHERE id = ?"
        ).run(name, email.toLowerCase(), role, teacherId || null, userId);
      }

      const updatedUser = db.prepare(
        "SELECT id, email, name, role, teacherId FROM users WHERE id = ?"
      ).get(userId) as any;

      res.json({ ...updatedUser, uid: updatedUser.id });
    } catch (err: any) {
      console.error("Erreur modification utilisateur:", err.message);
      res.status(500).json({ message: "Erreur lors de la modification de l'utilisateur : " + err.message });
    }
  });

  app.delete("/api/users/:id", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      const userId = req.params.id;

      // ProtÃ©ger l'admin par dÃ©faut
      const user = db.prepare("SELECT email FROM users WHERE id = ?").get(userId) as any;
      if (user?.email === 'admin@uvci.edu.ci') {
        return res.status(403).json({ message: "Impossible de supprimer l'admin par dÃ©faut" });
      }

      db.prepare("DELETE FROM users WHERE id = ?").run(userId);
      res.json({ message: "Utilisateur supprimÃ© avec succÃ¨s" });
    } catch (err: any) {
      console.error("Erreur suppression utilisateur:", err.message);
      res.status(500).json({ message: "Erreur lors de la suppression de l'utilisateur : " + err.message });
    }
  });

  // =============================
  // Teachers
  // =============================

  app.get("/api/teachers", authenticateToken, (req, res) => {
    try {
      const teachers = db.prepare("SELECT * FROM teachers").all();
      res.json(teachers);
    } catch (err) {
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.post("/api/teachers", authenticateToken, (req, res) => {
    try {
      const { firstName, lastName, grade, department, email, phone, status, hourlyRate } = req.body;
      const id = "T-" + Math.random().toString(36).substring(2, 7).toUpperCase();
      db.prepare("INSERT INTO teachers (id, firstName, lastName, grade, department, email, phone, status, hourlyRate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(id, firstName, lastName, grade, department, email, phone, status, hourlyRate);
      res.json({ id });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation de l'enseignant" });
    }
  });

  app.patch("/api/teachers/:id", authenticateToken, (req, res) => {
    try {
      const { firstName, lastName, grade, department, email, phone, status, hourlyRate } = req.body;
      db.prepare("UPDATE teachers SET firstName = ?, lastName = ?, grade = ?, department = ?, email = ?, phone = ?, status = ?, hourlyRate = ? WHERE id = ?")
        .run(firstName, lastName, grade, department, email, phone, status, hourlyRate, req.params.id);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour" });
    }
  });

  app.delete("/api/teachers/:id", authenticateToken, (req, res) => {
    try {
      db.prepare("DELETE FROM teachers WHERE id = ?").run(req.params.id);
      // Supprimez Ã©galement les liens des utilisateurs, le cas Ã©chÃ©ant.
      db.prepare("UPDATE users SET teacherId = NULL WHERE teacherId = ?").run(req.params.id);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la suppression" });
    }
  });

  // =============================
  // Departments
  // =============================

  app.get("/api/departments", authenticateToken, (req, res) => {
    try {
      const departments = db.prepare("SELECT * FROM departments ORDER BY name ASC").all();
      res.json(departments);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.post("/api/departments", authenticateToken, (req, res) => {
    try {
      const { name } = req.body;
      if (!name || !name.trim()) {
        return res.status(400).json({ message: "Le nom du département est obligatoire" });
      }
      const id = "D-" + Math.random().toString(36).substring(2, 7).toUpperCase();
      db.prepare("INSERT INTO departments (id, name) VALUES (?, ?)").run(id, name.trim());
      res.json({ id });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la création du département" });
    }
  });

  app.patch("/api/departments/:id", authenticateToken, (req, res) => {
    try {
      const { name } = req.body;
      if (!name || !name.trim()) {
        return res.status(400).json({ message: "Le nom du département est obligatoire" });
      }
      const existing = db.prepare("SELECT name FROM departments WHERE id = ?").get(req.params.id) as any;
      if (!existing) {
        return res.status(404).json({ message: "Département introuvable" });
      }
      db.prepare("UPDATE departments SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(name.trim(), req.params.id);
      db.prepare("UPDATE teachers SET department = ? WHERE department = ?").run(name.trim(), existing.name);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise à jour du département" });
    }
  });

  app.delete("/api/departments/:id", authenticateToken, (req, res) => {
    try {
      db.prepare("DELETE FROM departments WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la suppression du département" });
    }
  });

  // =============================
  // Courses
  // =============================

  app.get("/api/courses", authenticateToken, (req, res) => {
    const courses = db.prepare("SELECT * FROM courses").all();
    res.json(courses);
  });

  app.post("/api/courses", authenticateToken, (req, res) => {
    const { title, department, level, semester, plannedHours, credits } = req.body;
    const id = "C-" + Math.random().toString(36).substring(2, 7).toUpperCase();
    
    try {
      db.prepare("INSERT INTO courses (id, title, department, level, semester, plannedHours, credits) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(id, title, department, level, semester, plannedHours, credits);
      res.json({ id });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation du cours" });
    }
  });

  app.patch("/api/courses/:id", authenticateToken, (req, res) => {
    const { title, department, level, semester, plannedHours, credits } = req.body;
    try {
      db.prepare("UPDATE courses SET title = ?, department = ?, level = ?, semester = ?, plannedHours = ?, credits = ? WHERE id = ?")
        .run(title, department, level, semester, plannedHours, credits, req.params.id);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour du cours" });
    }
  });

  app.delete("/api/courses/:id", authenticateToken, (req, res) => {
    try {
      db.prepare("DELETE FROM courses WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la suppression du cours" });
    }
  });

  // =============================
  // SÃ©quences pÃ©dagogiques
  // =============================

  app.get("/api/sequences", authenticateToken, (req, res) => {
    try {
      const sequences = db.prepare(`
        SELECT
          s.*,
          c.title as courseTitle,
          COALESCE(rc.resourcesCount, 0) as resourcesCount
        FROM sequences s
        LEFT JOIN courses c ON s.courseId = c.id
        LEFT JOIN (
          SELECT sequenceId, COUNT(*) as resourcesCount
          FROM resources
          WHERE sequenceId IS NOT NULL
          GROUP BY sequenceId
        ) rc ON rc.sequenceId = s.id
        ORDER BY s.courseId ASC, s.orderIndex ASC, s.created_at ASC
      `).all();
      res.json(sequences);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.post("/api/sequences", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin' && req.user.role !== 'secretary') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }

    const { courseId, title, description, orderIndex } = req.body;
    if (!courseId || !title) {
      return res.status(400).json({ message: "Champs manquants" });
    }

    try {
      const id = "S-" + Math.random().toString(36).substring(2, 7).toUpperCase();
      const now = new Date().toISOString();
      db.prepare("INSERT INTO sequences (id, courseId, title, description, orderIndex, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run(id, courseId, title, description || null, Number(orderIndex) || 1, now, now);

      const newSequence = db.prepare(`
        SELECT
          s.*,
          c.title as courseTitle,
          COALESCE(rc.resourcesCount, 0) as resourcesCount
        FROM sequences s
        LEFT JOIN courses c ON s.courseId = c.id
        LEFT JOIN (
          SELECT sequenceId, COUNT(*) as resourcesCount
          FROM resources
          WHERE sequenceId IS NOT NULL
          GROUP BY sequenceId
        ) rc ON rc.sequenceId = s.id
        WHERE s.id = ?
      `).get(id);

      res.json(newSequence);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation de la sÃ©quence" });
    }
  });

  app.patch("/api/sequences/:id", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin' && req.user.role !== 'secretary') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }

    try {
      const existingSequence = db.prepare("SELECT * FROM sequences WHERE id = ?").get(req.params.id) as any;
      if (!existingSequence) {
        return res.status(404).json({ message: "SÃ©quence non trouvÃ©e" });
      }

      const { courseId, title, description, orderIndex } = req.body;
      const finalCourseId = courseId !== undefined ? courseId : existingSequence.courseId;
      const finalTitle = title !== undefined ? title : existingSequence.title;
      const finalDescription = description !== undefined ? description : existingSequence.description;
      const finalOrderIndex = orderIndex !== undefined ? Number(orderIndex) || 1 : existingSequence.orderIndex;

      db.prepare("UPDATE sequences SET courseId = ?, title = ?, description = ?, orderIndex = ?, updated_at = ? WHERE id = ?")
        .run(finalCourseId, finalTitle, finalDescription || null, finalOrderIndex, new Date().toISOString(), req.params.id);

      const updatedSequence = db.prepare(`
        SELECT
          s.*,
          c.title as courseTitle,
          COALESCE(rc.resourcesCount, 0) as resourcesCount
        FROM sequences s
        LEFT JOIN courses c ON s.courseId = c.id
        LEFT JOIN (
          SELECT sequenceId, COUNT(*) as resourcesCount
          FROM resources
          WHERE sequenceId IS NOT NULL
          GROUP BY sequenceId
        ) rc ON rc.sequenceId = s.id
        WHERE s.id = ?
      `).get(req.params.id);

      res.json(updatedSequence);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour de la sÃ©quence" });
    }
  });

  app.delete("/api/sequences/:id", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin' && req.user.role !== 'secretary') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }

    try {
      db.prepare("UPDATE resources SET sequenceId = NULL WHERE sequenceId = ?").run(req.params.id);
      db.prepare("DELETE FROM sequences WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la suppression de la sÃ©quence" });
    }
  });

  // =============================
  // Activities
  // =============================

  app.get("/api/activities", authenticateToken, (req: any, res) => {
    let activities;
    if (req.user.role === 'teacher') {
      const user = db.prepare("SELECT teacherId FROM users WHERE id = ?").get(req.user.id) as any;
      activities = db.prepare("SELECT * FROM activities WHERE teacherId = ?").all(user.teacherId);
    } else {
      activities = db.prepare("SELECT * FROM activities").all();
    }
    res.json(activities);
  });

  app.post("/api/activities", authenticateToken, (req: any, res) => {
    try {
      const { teacherId, resourceId, courseId, type, hours, date } = req.body;
      const id = "A" + Math.random().toString(36).substring(2, 7).toUpperCase();
      const createdAt = new Date().toISOString();
      const resource = db.prepare("SELECT * FROM resources WHERE id = ?").get(resourceId) as any;
      if (!resource) {
        return res.status(400).json({ message: "Ressource invalide" });
      }
      const complexity = resource.complexity;
      const finalHours = hours !== undefined ? Number(hours) : calculateHours(type, complexity, resource.type);
      db.prepare("INSERT INTO activities (id, teacherId, resourceId, courseId, type, complexity, hours, status, date, createdAt, validatedAt, rejectedReason, validatorId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)")
        .run(id, teacherId, resourceId, courseId, type, complexity, finalHours, 'pending', date, createdAt, null, null, null);
      db.prepare("INSERT INTO activity_status_history (id, activityId, previousStatus, newStatus, reason, changedBy, changedAt) VALUES (?, ?, ?, ?, ?, ?, ?)")
        .run("H" + Math.random().toString(36).substring(2, 7).toUpperCase(), id, null, 'pending', null, req.user.id, createdAt);
      const teacher = db.prepare("SELECT firstName, lastName FROM teachers WHERE id = ?").get(teacherId) as any;
      const course = db.prepare("SELECT title FROM courses WHERE id = ?").get(courseId) as any;
      notifyRoles(
        ['admin', 'secretary'],
        'activity_created',
        'Nouvelle activitÃ© en attente',
        `${teacher ? `${teacher.firstName} ${teacher.lastName}` : 'Un enseignant'} a dÃ©clarÃ© une activitÃ©${course?.title ? ` pour ${course.title}` : ''}.`,
        id
      );
      res.json({ id });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation de l'activitÃ©" });
    }
  });

  app.patch("/api/activities/:id", authenticateToken, (req: any, res) => {
    try {
      const existingActivity = db.prepare("SELECT * FROM activities WHERE id = ?").get(req.params.id) as any;
      if (!existingActivity) {
        return res.status(404).json({ message: "ActivitÃ© introuvable" });
      }

      const { status, teacherId, resourceId, courseId, type, complexity, hours, date, rejectionReason } = req.body;
      const isStatusOnlyUpdate =
        Object.keys(req.body).length === 1 &&
        status !== undefined &&
        teacherId === undefined &&
        resourceId === undefined &&
        courseId === undefined &&
        type === undefined &&
        complexity === undefined &&
        hours === undefined &&
        date === undefined &&
        rejectionReason === undefined;

      if (!isStatusOnlyUpdate && req.user.role !== 'admin' && req.user.role !== 'secretary') {
        return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
      }

      const finalResourceId = resourceId ?? existingActivity.resourceId;
      const resource = db.prepare("SELECT * FROM resources WHERE id = ?").get(finalResourceId) as any;
      if (!resource) {
        return res.status(400).json({ message: "Ressource invalide" });
      }

      const finalType = type ?? existingActivity.type;
      const finalComplexity = resource.complexity;
      const finalCourseId = courseId ?? resource.courseId;
      const finalHours = hours !== undefined
        ? Number(hours)
        : calculateHours(finalType, finalComplexity, resource.type);
      const finalTeacherId = teacherId ?? existingActivity.teacherId;
      const finalDate = date ?? existingActivity.date;
      const finalStatus = status ?? existingActivity.status;
      const finalRejectedReason = finalStatus === 'rejected'
        ? (rejectionReason ?? existingActivity.rejectedReason ?? null)
        : null;
      const finalValidatedAt = finalStatus === 'validated'
        ? (existingActivity.validatedAt ?? new Date().toISOString())
        : null;
      const finalValidatorId = status !== undefined
        ? req.user.id
        : (existingActivity.validatorId ?? null);

      db.prepare(`
        UPDATE activities
        SET teacherId = ?, resourceId = ?, courseId = ?, type = ?, complexity = ?, hours = ?, status = ?, date = ?, validatedAt = ?, rejectedReason = ?, validatorId = ?
        WHERE id = ?
      `).run(
        finalTeacherId,
        finalResourceId,
        finalCourseId,
        finalType,
        finalComplexity,
        finalHours,
        finalStatus,
        finalDate,
        finalValidatedAt,
        finalRejectedReason,
        finalValidatorId,
        req.params.id,
      );

      if (status !== undefined && status !== existingActivity.status) {
        db.prepare("INSERT INTO activity_status_history (id, activityId, previousStatus, newStatus, reason, changedBy, changedAt) VALUES (?, ?, ?, ?, ?, ?, ?)")
          .run(
            "H" + Math.random().toString(36).substring(2, 7).toUpperCase(),
            req.params.id,
            existingActivity.status,
            status,
            status === 'rejected' ? (rejectionReason ?? null) : null,
            req.user.id,
            new Date().toISOString(),
          );

        const teacher = db.prepare("SELECT firstName, lastName FROM teachers WHERE id = ?").get(finalTeacherId) as any;
        const course = db.prepare("SELECT title FROM courses WHERE id = ?").get(finalCourseId) as any;
        const baseLabel = `${teacher ? `${teacher.firstName} ${teacher.lastName}` : 'Votre activitÃ©'}${course?.title ? ` Â· ${course.title}` : ''}`;

        if (status === 'validated') {
          notifyTeacher(
            finalTeacherId,
            'activity_validated',
            'ActivitÃ© validÃ©e',
            `${baseLabel} a Ã©tÃ© validÃ©e.`,
            req.params.id
          );
        }

        if (status === 'rejected') {
          notifyTeacher(
            finalTeacherId,
            'activity_rejected',
            'ActivitÃ© rejetÃ©e',
            `${baseLabel} a Ã©tÃ© rejetÃ©e${rejectionReason ? ` : ${rejectionReason}` : '.'}`,
            req.params.id
          );
        }
      }

      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour de l'activitÃ©" });
    }
  });

  app.get("/api/activities/:id/history", authenticateToken, (req: any, res) => {
    try {
      const history = db.prepare(`
        SELECT h.*, COALESCE(u.name, tu.name, h.changedBy) AS changedByName
        FROM activity_status_history h
        LEFT JOIN users u ON u.id = h.changedBy
        LEFT JOIN users tu ON tu.teacherId = h.changedBy
        WHERE activityId = ?
        ORDER BY h.changedAt DESC
      `).all(req.params.id);
      if (history.length > 0) {
        return res.json(history);
      }

      const activity = db.prepare("SELECT * FROM activities WHERE id = ?").get(req.params.id) as any;
      if (!activity) {
        return res.json([]);
      }

      const resolveUserName = (identifier?: string | null) => {
        if (!identifier) return null;
        const user = db.prepare("SELECT name FROM users WHERE id = ? OR teacherId = ? LIMIT 1").get(identifier, identifier) as any;
        return user?.name || identifier;
      };

      const fallbackHistory = [
        {
          id: `F-${activity.id}-created`,
          activityId: activity.id,
          previousStatus: null,
          newStatus: 'pending',
          reason: null,
          changedBy: activity.teacherId || null,
          changedByName: resolveUserName(activity.teacherId),
          changedAt: activity.createdAt || activity.date || null,
        },
      ];

      if (activity.status === 'validated') {
        fallbackHistory.push({
          id: `F-${activity.id}-validated`,
          activityId: activity.id,
          previousStatus: 'pending',
          newStatus: 'validated',
          reason: null,
          changedBy: activity.validatorId || null,
          changedByName: resolveUserName(activity.validatorId),
          changedAt: activity.validatedAt || activity.createdAt || null,
        });
      }

      if (activity.status === 'rejected') {
        fallbackHistory.push({
          id: `F-${activity.id}-rejected`,
          activityId: activity.id,
          previousStatus: 'pending',
          newStatus: 'rejected',
          reason: activity.rejectedReason || null,
          changedBy: activity.validatorId || null,
          changedByName: resolveUserName(activity.validatorId),
          changedAt: activity.validatedAt || activity.createdAt || null,
        });
      }

      res.json(fallbackHistory);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors du chargement de l'historique" });
    }
  });

  app.get("/api/notifications", authenticateToken, (req: any, res) => {
    try {
      const items = db.prepare(`
        SELECT *
        FROM notifications
        WHERE userId = ?
        ORDER BY datetime(createdAt) DESC
        LIMIT 20
      `).all(req.user.id);

      const unreadCountRow = db.prepare(`
        SELECT COUNT(*) as count
        FROM notifications
        WHERE userId = ? AND isRead = 0
      `).get(req.user.id) as any;

      res.json({
        items,
        unreadCount: Number(unreadCountRow?.count) || 0,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors du chargement des notifications" });
    }
  });

  app.patch("/api/notifications/:id/read", authenticateToken, (req: any, res) => {
    try {
      db.prepare("UPDATE notifications SET isRead = 1 WHERE id = ? AND userId = ?").run(req.params.id, req.user.id);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour de la notification" });
    }
  });

  app.patch("/api/notifications/read-all", authenticateToken, (req: any, res) => {
    try {
      db.prepare("UPDATE notifications SET isRead = 1 WHERE userId = ?").run(req.user.id);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour des notifications" });
    }
  });

  app.delete("/api/activities/:id", authenticateToken, (req, res) => {
    try {
      db.prepare("DELETE FROM activities WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la suppression de l'activitÃ©" });
    }
  });

  // =============================
  // Statistics - Dashboard Statistics
  // =============================

  app.get("/api/statistics/dashboard", authenticateToken, (req: any, res) => {
    try {
      // Get teacherId if user is a teacher
      const user = db.prepare("SELECT teacherId FROM users WHERE id = ?").get(req.user.id) as any;
      const teacherId = user?.teacherId;
      const isTeacher = req.user.role === 'teacher';
      const activeYear = db.prepare("SELECT label, startDate, endDate FROM academic_years WHERE COALESCE(isActive, 0) = 1 LIMIT 1").get() as any;

      // For teachers, always filter by teacherId. If no teacherId, return 0 for everything
      const shouldFilterByTeacher = isTeacher && teacherId;
      const teacherFilter = shouldFilterByTeacher ? "WHERE teacherId = ?" : "";
      const teacherParams = shouldFilterByTeacher ? [teacherId] : [];

      // Total Enseignants (only for non-teachers)
      const teachersCount = isTeacher ? { count: 0 } : db.prepare("SELECT COUNT(*) as count FROM teachers").get() as any;

      // Total activités
      const totalActivitiesResult = db.prepare(`SELECT COUNT(*) as count FROM activities ${teacherFilter}`).get(...teacherParams) as any;
      const totalActivitiesCount = Number(totalActivitiesResult?.count) || 0;

      // Répartition des heures par statut
      const hoursByStatus = db.prepare(`
        SELECT status, SUM(hours) as hours, COUNT(*) as count
        FROM activities ${teacherFilter}
        GROUP BY status
      `).all(...teacherParams) as any[];
      const statusBreakdown: any = {
        pending: { hours: 0, count: 0 },
        validated: { hours: 0, count: 0 },
        rejected: { hours: 0, count: 0 }
      };
      hoursByStatus.forEach((s: any) => {
        if (statusBreakdown[s.status]) {
          statusBreakdown[s.status].hours = Number(s.hours) || 0;
          statusBreakdown[s.status].count = Number(s.count) || 0;
        }
      });
      
      // Heures Totales (sum of all hours from activities)
      let totalHours = 0;
      if (shouldFilterByTeacher) {
        const totalHoursQuery = `SELECT SUM(hours) as total_hours FROM activities WHERE teacherId = ?`;
        const totalHoursResult = db.prepare(totalHoursQuery).get(...teacherParams) as any;
        totalHours = totalHoursResult.total_hours || 0;
      } else if (!isTeacher) {
        const totalHoursQuery = `SELECT SUM(hours) as total_hours FROM activities`;
        const totalHoursResult = db.prepare(totalHoursQuery).get() as any;
        totalHours = totalHoursResult.total_hours || 0;
      }
      
      // Heures en Attente (sum of hours with status 'pending')
      let pendingHours = 0;
      if (shouldFilterByTeacher) {
        const pendingHoursQuery = `SELECT SUM(hours) as pending_hours FROM activities WHERE teacherId = ? AND status = 'pending'`;
        const pendingHoursResult = db.prepare(pendingHoursQuery).get(...teacherParams) as any;
        pendingHours = pendingHoursResult.pending_hours || 0;
      } else if (!isTeacher) {
        const pendingHoursQuery = `SELECT SUM(hours) as pending_hours FROM activities WHERE status = 'pending'`;
        const pendingHoursResult = db.prepare(pendingHoursQuery).get() as any;
        pendingHours = pendingHoursResult.pending_hours || 0;
      }

      // Heures ValidÃ©es (sum of hours with status 'validated')
      let validatedHours = 0;
      if (shouldFilterByTeacher) {
        const validatedHoursQuery = `SELECT SUM(hours) as validated_hours FROM activities WHERE teacherId = ? AND status = 'validated'`;
        const validatedHoursResult = db.prepare(validatedHoursQuery).get(...teacherParams) as any;
        validatedHours = validatedHoursResult.validated_hours || 0;
      } else if (!isTeacher) {
        const validatedHoursQuery = `SELECT SUM(hours) as validated_hours FROM activities WHERE status = 'validated'`;
        const validatedHoursResult = db.prepare(validatedHoursQuery).get() as any;
        validatedHours = validatedHoursResult.validated_hours || 0;
      }

      // Heures RejetÃ©es (sum of hours with status 'rejected')
      let rejectedHours = 0;
      if (shouldFilterByTeacher) {
        const rejectedHoursQuery = `SELECT SUM(hours) as rejected_hours FROM activities WHERE teacherId = ? AND status = 'rejected'`;
        const rejectedHoursResult = db.prepare(rejectedHoursQuery).get(...teacherParams) as any;
        rejectedHours = rejectedHoursResult.rejected_hours || 0;
      } else if (!isTeacher) {
        const rejectedHoursQuery = `SELECT SUM(hours) as rejected_hours FROM activities WHERE status = 'rejected'`;
        const rejectedHoursResult = db.prepare(rejectedHoursQuery).get() as any;
        rejectedHours = rejectedHoursResult.rejected_hours || 0;
      }
      
      // Taux de Validation (percentage of validated hours / (validated + pending + rejected))
      const totalForValidationRate = validatedHours + pendingHours + rejectedHours;
      const validationRate = totalForValidationRate > 0 ? (validatedHours / totalForValidationRate) * 100 : 0;
      
      // Additional statistics for charts
      // Hours by month (for the area chart)
      let monthlyHours: any[] = [];
      if (shouldFilterByTeacher) {
        const monthlyHoursQuery = `
          SELECT 
            strftime('%m', date) as month,
            SUM(hours) as hours
          FROM activities
          WHERE teacherId = ? AND status = 'validated'
          GROUP BY month
          ORDER BY month
        `;
        monthlyHours = db.prepare(monthlyHoursQuery).all(...teacherParams) as any[];
      } else if (!isTeacher) {
        const monthlyHoursQuery = `
          SELECT 
            strftime('%m', date) as month,
            SUM(hours) as hours
          FROM activities
          WHERE status = 'validated'
          GROUP BY month
          ORDER BY month
        `;
        monthlyHours = db.prepare(monthlyHoursQuery).all() as any[];
      }

      // Dernières activités traitées
      let recentActivities: any[] = [];
      if (shouldFilterByTeacher) {
        const recentActivitiesQuery = `
          SELECT a.id, a.type, a.hours, a.status, a.date, a.validatedAt, a.rejectedReason,
            (t.firstName || ' ' || t.lastName) as teacherName,
            c.title as courseTitle,
            r.title as resourceTitle
          FROM activities a
          JOIN teachers t ON a.teacherId = t.id
          LEFT JOIN courses c ON a.courseId = c.id
          LEFT JOIN resources r ON a.resourceId = r.id
          WHERE a.status IN ('validated', 'rejected') AND a.teacherId = ?
          ORDER BY datetime(COALESCE(a.validatedAt, a.createdAt)) DESC
          LIMIT 5
        `;
        recentActivities = db.prepare(recentActivitiesQuery).all(...teacherParams) as any[];
      } else if (!isTeacher) {
        const recentActivitiesQuery = `
          SELECT a.id, a.type, a.hours, a.status, a.date, a.validatedAt, a.rejectedReason,
            (t.firstName || ' ' || t.lastName) as teacherName,
            c.title as courseTitle,
            r.title as resourceTitle
          FROM activities a
          JOIN teachers t ON a.teacherId = t.id
          LEFT JOIN courses c ON a.courseId = c.id
          LEFT JOIN resources r ON a.resourceId = r.id
          WHERE a.status IN ('validated', 'rejected')
          ORDER BY datetime(COALESCE(a.validatedAt, a.createdAt)) DESC
          LIMIT 5
        `;
        recentActivities = db.prepare(recentActivitiesQuery).all() as any[];
      }
      
      // Activity complexity distribution
      let complexityStats: any[] = [];
      let validatedActivitiesCount = { count: 0 };
      if (shouldFilterByTeacher) {
        const complexityStatsQuery = `
          SELECT 
            complexity,
            COUNT(*) as count
          FROM activities
          WHERE teacherId = ? AND status = 'validated'
          GROUP BY complexity
        `;
        complexityStats = db.prepare(complexityStatsQuery).all(...teacherParams) as any[];
        const totalActivitiesQuery = `SELECT COUNT(*) as count FROM activities WHERE teacherId = ? AND status = 'validated'`;
        validatedActivitiesCount = db.prepare(totalActivitiesQuery).get(...teacherParams) as any;
      } else if (!isTeacher) {
        const complexityStatsQuery = `
          SELECT 
            complexity,
            COUNT(*) as count
          FROM activities
          WHERE status = 'validated'
          GROUP BY complexity
        `;
        complexityStats = db.prepare(complexityStatsQuery).all() as any[];
        const totalActivitiesQuery = `SELECT COUNT(*) as count FROM activities WHERE status = 'validated'`;
        validatedActivitiesCount = db.prepare(totalActivitiesQuery).get() as any;
      }
      
      const complexityDistribution = {
        low: 0,
        medium: 0,
        high: 0
      };
      
      complexityStats.forEach(stat => {
        if (validatedActivitiesCount.count > 0) {
          complexityDistribution[stat.complexity as keyof typeof complexityDistribution] = (stat.count / validatedActivitiesCount.count) * 100;
        }
      });
      
      // Hours by course
      let courseHours: any[] = [];
      if (shouldFilterByTeacher) {
        const courseHoursQuery = `
          SELECT 
            c.title,
            SUM(a.hours) as hours
          FROM activities a
          JOIN courses c ON a.courseId = c.id
          WHERE a.teacherId = ? AND a.status = 'validated'
          GROUP BY c.id, c.title
          ORDER BY hours DESC
        `;
        courseHours = db.prepare(courseHoursQuery).all(...teacherParams) as any[];
      } else if (!isTeacher) {
        const courseHoursQuery = `
          SELECT 
            c.title,
            SUM(a.hours) as hours
          FROM activities a
          JOIN courses c ON a.courseId = c.id
          WHERE a.status = 'validated'
          GROUP BY c.id, c.title
          ORDER BY hours DESC
        `;
        courseHours = db.prepare(courseHoursQuery).all() as any[];
      }
      
      // Hours by department with teacher details
      let departmentHours: any[] = [];
      if (shouldFilterByTeacher) {
        const departmentHoursQuery = `
          SELECT 
            c.department,
            SUM(a.hours) as total_hours
          FROM activities a
          JOIN courses c ON a.courseId = c.id
          WHERE a.teacherId = ? AND a.status = 'validated'
          GROUP BY c.department
          ORDER BY total_hours DESC
        `;
        departmentHours = db.prepare(departmentHoursQuery).all(...teacherParams) as any[];
      } else if (!isTeacher) {
        const departmentHoursQuery = `
          SELECT 
            c.department,
            SUM(a.hours) as total_hours
          FROM activities a
          JOIN courses c ON a.courseId = c.id
          WHERE a.status = 'validated'
          GROUP BY c.department
          ORDER BY total_hours DESC
        `;
        departmentHours = db.prepare(departmentHoursQuery).all() as any[];
      }
      
      // Top teachers by hours (only for non-teachers)
      let topTeachers: any[] = [];
      if (!isTeacher) {
        topTeachers = db.prepare(`
          SELECT 
            t.firstName,
            t.lastName,
            SUM(a.hours) as hours
          FROM activities a
          JOIN teachers t ON a.teacherId = t.id
          WHERE a.status = 'validated'
          GROUP BY t.id, t.firstName, t.lastName
          ORDER BY hours DESC
          LIMIT 3
        `).all() as any[];
      }
      
      res.json({
        activeYear: activeYear || null,
        totalActivities: totalActivitiesCount,
        teachersCount: teachersCount.count,
        totalHours: totalHours,
        validatedHours: validatedHours,
        pendingHours: pendingHours,
        statusBreakdown,
        validationRate: validationRate,
        monthlyHours: monthlyHours,
        recentActivities,
        complexityDistribution: complexityDistribution,
        courseHours: courseHours,
        departmentHours: departmentHours,
        topTeachers: topTeachers
      });
    } catch (err) {
      console.error("Error fetching dashboard statistics:", err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // =============================
  // Statistics - Hours by Department (legacy endpoint)
  // =============================

  app.get("/api/statistics/hours-by-department", authenticateToken, (req, res) => {
    try {
      const query = `
        SELECT 
          c.department,
          SUM(a.hours) as total_hours
        FROM activities a
        JOIN courses c ON a.courseId = c.id
        WHERE a.status = 'validated'
        GROUP BY c.department
        ORDER BY total_hours DESC
      `;
      const results = db.prepare(query).all() as any[];
      
      const formattedResults = results.map(row => ({
        departement: row.department,
        heures: row.total_hours
      }));
      
      res.json(formattedResults);
    } catch (err) {
      console.error("Error fetching hours by department:", err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // =============================
  // Resources
  // =============================

  app.get("/api/resources", authenticateToken, (req, res) => {
    const resources = db.prepare("SELECT * FROM resources").all();
    res.json(resources);
  });

app.post("/api/resources", authenticateToken, (req, res) => {
    const { courseId, sequenceId, title, type, complexity } = req.body;
    const id = "R-" + Math.random().toString(36).substring(2, 7).toUpperCase();
    
    try {
      db.prepare("INSERT INTO resources (id, courseId, sequenceId, title, type, complexity) VALUES (?, ?, ?, ?, ?, ?)")
        .run(id, courseId, sequenceId || null, title, type, complexity);
      res.json({ id });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation de la ressource" });
    }
  });

  app.patch("/api/resources/:id", authenticateToken, (req, res) => {
    const { courseId, sequenceId, title, type, complexity } = req.body;
    try {
      db.prepare("UPDATE resources SET courseId = ?, sequenceId = ?, title = ?, type = ?, complexity = ? WHERE id = ?")
        .run(courseId, sequenceId || null, title, type, complexity, req.params.id);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour de la ressource" });
    }
  });

  app.delete("/api/resources/:id", authenticateToken, (req, res) => {
    try {
      db.prepare("DELETE FROM resources WHERE id = ?").run(req.params.id);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la suppression de la ressource" });
    }
  });

  // =============================
  // AnnÃ©e acadÃ©mique - Admin en ligne
  // =============================

  app.get("/api/academic-years", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      const academicYears = db.prepare("SELECT * FROM academic_years ORDER BY startDate DESC").all();
      res.json(academicYears);
    } catch (err: any) {
      console.error("Erreur rÃ©cupÃ©ration annÃ©es acadÃ©miques:", err.message);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.post("/api/academic-years", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      const { label, startDate, endDate } = req.body;

      if (!label || !startDate || !endDate) {
        return res.status(400).json({ message: "Champs manquants" });
      }

      const id = "AY-" + Math.random().toString(36).substring(2, 7).toUpperCase();

      db.prepare(
        "INSERT INTO academic_years (id, label, startDate, endDate, isActive) VALUES (?, ?, ?, ?, 0)"
      ).run(id, label, startDate, endDate);

      const newYear = db.prepare("SELECT * FROM academic_years WHERE id = ?").get(id);
      res.json(newYear);
    } catch (err: any) {
      console.error("Erreur crÃ©ation annÃ©e acadÃ©mique:", err.message);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation de l'annÃ©e acadÃ©mique : " + err.message });
    }
  });

  app.patch("/api/academic-years/:id", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      const { label, startDate, endDate, isActive } = req.body;
      const yearId = req.params.id;
      const normalizedIsActive = isActive !== undefined ? (Number(isActive) === 1 ? 1 : 0) : undefined;

      let updateQuery = "UPDATE academic_years SET ";
      let updateParams: any[] = [];
      let updates: string[] = [];

      if (label !== undefined) {
        updates.push("label = ?");
        updateParams.push(label);
      }
      if (startDate !== undefined) {
        updates.push("startDate = ?");
        updateParams.push(startDate);
      }
      if (endDate !== undefined) {
        updates.push("endDate = ?");
        updateParams.push(endDate);
      }

      if (isActive !== undefined) {
        // If activating this year, deactivate all others
        if (normalizedIsActive === 1) {
          db.prepare("UPDATE academic_years SET isActive = 0").run();
        }
        updates.push("isActive = ?");
        updateParams.push(normalizedIsActive);
      }

      if (updates.length === 0) {
        return res.status(400).json({ message: "Aucun champ Ã  mettre Ã  jour" });
      }

      updateQuery += updates.join(", ") + " WHERE id = ?";
      updateParams.push(yearId);

      db.prepare(updateQuery).run(...updateParams);

      const updatedYear = db.prepare("SELECT * FROM academic_years WHERE id = ?").get(yearId);
      res.json(updatedYear);
    } catch (err: any) {
      console.error("Erreur modification annÃ©e acadÃ©mique:", err.message);
      res.status(500).json({ message: "Erreur lors de la modification de l'annÃ©e acadÃ©mique : " + err.message });
    }
  });

  app.delete("/api/academic-years/:id", authenticateToken, (req: any, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      const yearId = req.params.id;

      db.prepare("DELETE FROM academic_years WHERE id = ?").run(yearId);
      res.json({ message: "AnnÃ©e acadÃ©mique supprimÃ©e avec succÃ¨s" });
    } catch (err: any) {
      console.error("Erreur suppression annÃ©e acadÃ©mique:", err.message);
      res.status(500).json({ message: "Erreur lors de la suppression de l'annÃ©e acadÃ©mique : " + err.message });
    }
  });

  // Handle missing API routes with a JSON 404 instead of falling back to index.html
  app.use("/api/*", (req, res) => {
    res.status(404).json({ error: "Route API non trouvÃ©e" });
  });

  // --- VITE MIDDLEWARE ---

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();

