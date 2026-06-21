import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import cors from "cors";
import "dotenv/config";
import { getDatabase, initDatabase } from "./src/lib/database.js";
import { calculateHours } from "./src/lib/calculations.js";
import { DEFAULT_DEPARTMENTS } from "./src/lib/defaultDepartments.js";

// Initialize Database
const db = initDatabase();

// Simple schema initialization for MySQL
async function initializeSchema() {
  if (db.getType() === 'mysql') {
    console.log('Initializing MySQL schema...');
    
    // Create tables in dependency order with foreign keys
    // 1. teachers & courses (no dependencies)
    await db.query(`
      CREATE TABLE IF NOT EXISTS teachers (
        id VARCHAR(50) PRIMARY KEY,
        firstName VARCHAR(255) NOT NULL,
        lastName VARCHAR(255) NOT NULL,
        grade ENUM('assistant', 'maitre_assistant', 'professeur') NOT NULL DEFAULT 'assistant',
        department VARCHAR(255) NOT NULL DEFAULT 'Informatique',
        email VARCHAR(255) UNIQUE NOT NULL,
        phone VARCHAR(50),
        status ENUM('permanent', 'vacataire') NOT NULL,
        hourlyRate DECIMAL(10,2) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_email (email),
        INDEX idx_status (status)
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS departments (
        id VARCHAR(50) PRIMARY KEY,
        name VARCHAR(255) UNIQUE NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);

    try {
      const teacherColumns = await db.query("SHOW COLUMNS FROM teachers");
      const teacherColumnNames = Array.isArray(teacherColumns) ? teacherColumns.map((column: any) => column.Field) : [];
      if (!teacherColumnNames.includes("grade")) {
        await db.query("ALTER TABLE teachers ADD COLUMN grade ENUM('assistant', 'maitre_assistant', 'professeur') NOT NULL DEFAULT 'assistant'");
      }
      if (!teacherColumnNames.includes("department")) {
        await db.query("ALTER TABLE teachers ADD COLUMN department VARCHAR(255) NOT NULL DEFAULT 'Informatique'");
      }
    } catch (err) {
      console.warn("Teacher column migration skipped or already applied:", err);
    }

    try {
      const departmentRows = await db.query("SELECT COUNT(*) as count FROM departments");
      const count = Array.isArray(departmentRows) ? Number((departmentRows as any)[0]?.count) : Number((departmentRows as any)?.count || 0);
      if (count === 0) {
        for (const name of DEFAULT_DEPARTMENTS) {
          const id = "D-" + Math.random().toString(36).substring(2, 7).toUpperCase();
          await db.run("INSERT IGNORE INTO departments (id, name) VALUES (?, ?)", [id, name]);
        }
      }
    } catch (err) {
      console.warn("Department seeding skipped or already applied:", err);
    }

    await db.query(`
      CREATE TABLE IF NOT EXISTS courses (
        id VARCHAR(50) PRIMARY KEY,
        title VARCHAR(255) NOT NULL,
        department VARCHAR(255) NOT NULL,
        level VARCHAR(50) NOT NULL,
        semester INT NOT NULL,
        plannedHours DECIMAL(5,2) NOT NULL,
        credits INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_department (department),
        INDEX idx_level (level),
        INDEX idx_semester (semester)
      )
    `);

    // 2. sequences (depends on courses)
    await db.query(`
      CREATE TABLE IF NOT EXISTS sequences (
        id VARCHAR(50) PRIMARY KEY,
        courseId VARCHAR(50) NOT NULL,
        title VARCHAR(255) NOT NULL,
        description TEXT,
        orderIndex INT NOT NULL DEFAULT 1,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (courseId) REFERENCES courses(id) ON DELETE CASCADE,
        INDEX idx_courseId (courseId),
        INDEX idx_orderIndex (orderIndex)
      )
    `);

    // 3. resources (depends on courses & sequences)
    await db.query(`
      CREATE TABLE IF NOT EXISTS resources (
        id VARCHAR(50) PRIMARY KEY,
        courseId VARCHAR(50) NOT NULL,
        sequenceId VARCHAR(50),
        title VARCHAR(255) NOT NULL,
        type VARCHAR(100) NOT NULL,
        complexity ENUM('low', 'medium', 'high') NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (courseId) REFERENCES courses(id) ON DELETE CASCADE,
        FOREIGN KEY (sequenceId) REFERENCES sequences(id) ON DELETE SET NULL,
        INDEX idx_courseId (courseId),
        INDEX idx_type (type),
        INDEX idx_complexity (complexity)
      )
    `);

    // 4. users (depends on teachers)
    await db.query(`
      CREATE TABLE IF NOT EXISTS users (
        id VARCHAR(50) PRIMARY KEY,
        email VARCHAR(255) UNIQUE NOT NULL,
        password VARCHAR(255) NOT NULL,
        name VARCHAR(255) NOT NULL,
        role ENUM('admin', 'secretary', 'teacher') NOT NULL,
        teacherId VARCHAR(50),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        INDEX idx_email (email),
        INDEX idx_role (role),
        FOREIGN KEY (teacherId) REFERENCES teachers(id) ON DELETE SET NULL
      )
    `);

    try {
      const sequenceColumn = await db.get("SHOW COLUMNS FROM resources LIKE 'sequenceId'");
      if (!sequenceColumn) {
        await db.query("ALTER TABLE resources ADD COLUMN sequenceId VARCHAR(50) NULL");
      }
    } catch (err) {
      console.warn('SequenceId migration skipped or already applied:', err);
    }

    // 5. activities (depends on teachers, resources, courses)
    await db.query(`
      CREATE TABLE IF NOT EXISTS activities (
        id VARCHAR(50) PRIMARY KEY,
        teacherId VARCHAR(50) NOT NULL,
        resourceId VARCHAR(50) NOT NULL,
        courseId VARCHAR(50) NOT NULL,
        type VARCHAR(100) NOT NULL,
        complexity ENUM('low', 'medium', 'high') NOT NULL,
        hours DECIMAL(5,2) NOT NULL,
        status ENUM('pending', 'validated', 'rejected') DEFAULT 'pending',
        date DATE NOT NULL,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        validatedAt TIMESTAMP NULL,
        rejectedReason TEXT NULL,
        validatorId VARCHAR(50) NULL,
        updatedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        FOREIGN KEY (teacherId) REFERENCES teachers(id) ON DELETE CASCADE,
        FOREIGN KEY (resourceId) REFERENCES resources(id) ON DELETE CASCADE,
        FOREIGN KEY (courseId) REFERENCES courses(id) ON DELETE CASCADE,
        INDEX idx_teacherId (teacherId),
        INDEX idx_status (status),
        INDEX idx_date (date)
      )
    `);

    // 6. activity_status_history (depends on activities)
    await db.query(`
      CREATE TABLE IF NOT EXISTS activity_status_history (
        id VARCHAR(50) PRIMARY KEY,
        activityId VARCHAR(50) NOT NULL,
        previousStatus VARCHAR(50),
        newStatus VARCHAR(50) NOT NULL,
        reason TEXT,
        changedBy VARCHAR(50),
        changedAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (activityId) REFERENCES activities(id) ON DELETE CASCADE,
        INDEX idx_activityId (activityId),
        INDEX idx_changedAt (changedAt)
      )
    `);

    await db.query(`
      CREATE TABLE IF NOT EXISTS notifications (
        id VARCHAR(50) PRIMARY KEY,
        userId VARCHAR(50) NOT NULL,
        type VARCHAR(100) NOT NULL,
        title VARCHAR(255) NOT NULL,
        message TEXT NOT NULL,
        relatedActivityId VARCHAR(50) NULL,
        isRead TINYINT DEFAULT 0,
        createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_userId (userId),
        INDEX idx_isRead (isRead),
        INDEX idx_createdAt (createdAt)
      )
    `);

    try { await db.query(`ALTER TABLE activities ADD COLUMN validatedAt TIMESTAMP NULL`); } catch (err) {}
    try { await db.query(`ALTER TABLE activities ADD COLUMN rejectedReason TEXT NULL`); } catch (err) {}
    try { await db.query(`ALTER TABLE activities ADD COLUMN validatorId VARCHAR(50) NULL`); } catch (err) {}

    await db.query(`
      CREATE TABLE IF NOT EXISTS academic_years (
        id VARCHAR(50) PRIMARY KEY,
        label VARCHAR(255) NOT NULL,
        startDate DATE NOT NULL,
        endDate DATE NOT NULL,
        isActive TINYINT DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      )
    `);
  }
}

// Seeding or updating core accounts with password 'Password123'
const coreAccounts = [
  { email: "admin@uvci.edu.ci", name: "Admin UVCI", role: "admin", id: "U-ADMIN" },
  { email: "secretaire@uvci.edu.ci", name: "SecrÃ©taire UVCI", role: "secretary", id: "U-SEC" },
  { email: "enseignant@uvci.edu.ci", name: "Enseignant UVCI", role: "teacher", id: "U-TCH", teacherId: "T-001" }
];

const hashedPasswordCore = bcrypt.hashSync("Password123", 10);

async function seedCoreAccounts() {
  // Ensure the default teacher exists BEFORE inserting the teacher user account (FK constraint)
  const existingTeacher = await db.get("SELECT id FROM teachers WHERE id = ?", ["T-001"]);
  if (!existingTeacher) {
    await db.run(
      "INSERT INTO teachers (id, firstName, lastName, grade, department, email, phone, status, hourlyRate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      ["T-001", "GÃ©dÃ©on", "Kokola", "professeur", "Informatique", "enseignant@uvci.edu.ci", "0707070707", "permanent", 7500]
    );
    console.log("Created default teacher T-001");
  }

  for (const account of coreAccounts) {
    const normalizedEmail = account.email.toLowerCase();
    const existingUser = await db.get("SELECT id FROM users WHERE email = ?", [normalizedEmail]);
    
    if (!existingUser) {
      await db.run("INSERT INTO users (id, email, password, name, role, teacherId) VALUES (?, ?, ?, ?, ?, ?)",
        [account.id, normalizedEmail, hashedPasswordCore, account.name, account.role, account.teacherId || null]);
      console.log(`Created core account: ${normalizedEmail}`);
    } else {
      // Force update everything to ensure the correct Password123 is set
      await db.run("UPDATE users SET password = ?, name = ?, role = ?, teacherId = ? WHERE email = ?",
        [hashedPasswordCore, account.name, account.role, account.teacherId || null, normalizedEmail]);
      console.log(`Reset/Updated core account: ${normalizedEmail}`);
    }
  }
}

// Seed other data if first time
async function seedInitialData() {
  const usersCount = await db.get("SELECT COUNT(*) as count FROM users");
  if (usersCount.count <= 3) {
    try {
      // Create Teachers
      const existingTeacher = await db.get("SELECT id FROM teachers WHERE id = ?", ["T-001"]);
      if (!existingTeacher) {
        await db.run("INSERT INTO teachers (id, firstName, lastName, grade, department, email, phone, status, hourlyRate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
          ["T-001", "GÃ©dÃ©on", "Kokola", "professeur", "Informatique", "enseignant@uvci.edu.ci", "0707070707", "permanent", 7500]);
      }

      // Create Courses
      await db.run("INSERT IGNORE INTO courses (id, title, department, level, semester, plannedHours, credits) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ["C-001", "Base de donnÃ©es", "Informatique", "L2", 1, 30, 5]);

      await db.run("INSERT IGNORE INTO sequences (id, courseId, title, description, orderIndex) VALUES (?, ?, ?, ?, ?)",
        ["S-001", "C-001", "Introduction aux bases de donnÃ©es", "PrÃ©sentation des concepts fondamentaux du module.", 1]);
      
      // Create Resources
      await db.run("INSERT IGNORE INTO resources (id, courseId, sequenceId, title, type, complexity) VALUES (?, ?, ?, ?, ?, ?)",
        ["R-001", "C-001", "S-001", "Introduction SQL", "text", "low"]);
      await db.run("UPDATE resources SET sequenceId = ? WHERE id = ?", ["S-001", "R-001"]);
    } catch (e) {
      console.error("Seeding error:", e);
    }
  }
}

const JWT_SECRET = process.env.JWT_SECRET || "super-secret-key-uvci-2026";

function makeId(prefix: string) {
  return `${prefix}${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
}

async function getTeacherUserIdByTeacherId(teacherId: string) {
  const user = await db.get("SELECT id FROM users WHERE teacherId = ? LIMIT 1", [teacherId]);
  return user?.id || null;
}

async function getUserIdsByRoles(roles: string[]) {
  const placeholders = roles.map(() => '?').join(',');
  const users = await db.query(`SELECT id FROM users WHERE role IN (${placeholders})`, roles);
  return users.map((user: any) => user.id);
}

async function createNotification(userId: string, type: string, title: string, message: string, relatedActivityId?: string | null) {
  await db.run(
    "INSERT INTO notifications (id, userId, type, title, message, relatedActivityId, isRead, createdAt) VALUES (?, ?, ?, ?, ?, ?, 0, ?)",
    [makeId('N-'), userId, type, title, message, relatedActivityId || null, new Date().toISOString().slice(0, 19).replace('T', ' ')]
  );
}

async function notifyRoles(roles: string[], type: string, title: string, message: string, relatedActivityId?: string | null) {
  const userIds = await getUserIdsByRoles(roles);
  for (const userId of userIds) {
    await createNotification(userId, type, title, message, relatedActivityId);
  }
}

async function notifyTeacher(teacherId: string, type: string, title: string, message: string, relatedActivityId?: string | null) {
  const userId = await getTeacherUserIdByTeacherId(teacherId);
  if (userId) {
    await createNotification(userId, type, title, message, relatedActivityId);
  }
}

async function startServer() {
  await initializeSchema();
  await seedCoreAccounts();
  await seedInitialData();

  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json());

  // Health check
  app.get("/api/health", (req, res) => {
    res.json({ 
      status: "ok", 
      time: new Date().toISOString(),
      database: db.getType()
    });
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
  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;
    const normalizedEmail = email ? email.trim().toLowerCase() : "";
    console.log(`Tentative de connexion pour : ${normalizedEmail}`);

    try {
      const user = await db.get("SELECT * FROM users WHERE email = ?", [normalizedEmail]);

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
  app.post("/api/auth/signup", async (req, res) => {
    const { email, password, name, role } = req.body;
    
    if (!email || !password || !name || !role) {
      return res.status(400).json({ message: "Tous les champs sont obligatoires." });
    }

    try {
      // Check if user already exists
      const existingUser = await db.get("SELECT id FROM users WHERE email = ?", [email]);
      if (existingUser) {
        return res.status(409).json({ message: "Cet email est dÃ©jÃ  utilisÃ©." });
      }

      const id = "U-" + Math.random().toString(36).substring(2, 7).toUpperCase();
      const hashedPassword = bcrypt.hashSync(password, 10);

      let teacherId = null;

      // If user is a teacher, handle teacher record
      if (role === 'teacher') {
        const teacher = await db.get("SELECT id FROM teachers WHERE email = ?", [email]);
        if (teacher) {
          teacherId = teacher.id;
        } else {
          // Create a basic teacher record if it doesn't exist
          teacherId = "T-" + Math.random().toString(36).substring(2, 7).toUpperCase();
          const nameParts = name.split(' ');
          const firstName = nameParts[0] || "PrÃ©nom";
          const lastName = nameParts.slice(1).join(' ') || "Nom";
          
          await db.run("INSERT INTO teachers (id, firstName, lastName, grade, department, email, phone, status, hourlyRate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [teacherId, firstName, lastName, "assistant", "Informatique", email, "", "permanent", 5000]);
        }
      }

      await db.run("INSERT INTO users (id, email, password, name, role, teacherId) VALUES (?, ?, ?, ?, ?, ?)",
        [id, email, hashedPassword, name, role, teacherId]);
      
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
  app.get("/api/auth/me", authenticateToken, async (req: any, res) => {
    try {
      const user = await db.get("SELECT id, email, name, role, teacherId FROM users WHERE id = ?", [req.user.id]);
      if (!user) return res.status(404).json({ message: "Utilisateur non trouvÃ©" });

      // Return both id and uid for compatibility
      res.json({
        ...user,
        uid: user.id
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // Users - Admin only
  app.get("/api/users", authenticateToken, async (req: any, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      const users = await db.query("SELECT id, email, name, role, teacherId, created_at FROM users");
      // Add uid for compatibility
      const usersWithUid = users.map((user: any) => ({ ...user, uid: user.id }));
      res.json(usersWithUid);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.post("/api/users", authenticateToken, async (req: any, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      const { email, password, name, role, teacherId } = req.body;

      if (!email || !name || !role) {
        return res.status(400).json({ message: "Champs manquants" });
      }

      // Check if email already exists
      const existingUser = await db.get("SELECT id FROM users WHERE email = ?", [email.toLowerCase()]);
      if (existingUser) {
        return res.status(400).json({ message: "Email dÃ©jÃ  utilisÃ©" });
      }

      // Generate random password of 11 characters if not provided
      let finalPassword = password;
      if (!finalPassword) {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
        let generatedPassword = '';
        for (let i = 0; i < 11; i++) {
          generatedPassword += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        finalPassword = generatedPassword;
      }

      const hashedPassword = await bcrypt.hash(finalPassword, 10);
      const id = "U-" + Math.random().toString(36).substring(2, 7).toUpperCase();

      await db.run(
        "INSERT INTO users (id, email, password, name, role, teacherId) VALUES (?, ?, ?, ?, ?, ?)",
        [id, email.toLowerCase(), hashedPassword, name, role, teacherId || null]
      );

      const newUser = await db.get("SELECT id, email, name, role, teacherId, created_at FROM users WHERE id = ?", [id]);
      res.json({ ...newUser, uid: newUser.id, generatedPassword: !password ? finalPassword : undefined });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.patch("/api/users/:id", authenticateToken, async (req: any, res) => {
    const userId = req.params.id;
    const isSelfUpdate = req.user.id === userId;

    // Allow self-update OR admin update
    if (!isSelfUpdate && req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      const { name, email, password, role, teacherId } = req.body;

      // Prevent modification of default admin by non-admin
      const existingUser = await db.get("SELECT * FROM users WHERE id = ?", [userId]);
      if (!existingUser) {
        return res.status(404).json({ message: "Utilisateur non trouvÃ©" });
      }
      if (existingUser.email === 'admin@uvci.edu.ci' && req.user.role !== 'admin') {
        return res.status(403).json({ message: "Impossible de modifier l'admin par dÃ©faut" });
      }

      // Use existing values for fields not provided
      const finalName = name !== undefined ? name : existingUser.name;
      const finalEmail = email !== undefined ? email.toLowerCase() : existingUser.email;
      const finalRole = role !== undefined ? role : existingUser.role;
      const finalTeacherId = teacherId !== undefined ? (teacherId || null) : existingUser.teacherId;

      let updateQuery = "UPDATE users SET name = ?, email = ?, role = ?, teacherId = ?";
      let updateParams = [finalName, finalEmail, finalRole, finalTeacherId];

      if (password) {
        const hashedPassword = await bcrypt.hash(password, 10);
        updateQuery += ", password = ?";
        updateParams.push(hashedPassword);
      }

      updateQuery += " WHERE id = ?";
      updateParams.push(userId);

      await db.run(updateQuery, updateParams);

      const updatedUser = await db.get("SELECT id, email, name, role, teacherId, created_at FROM users WHERE id = ?", [userId]);
      res.json({ ...updatedUser, uid: updatedUser.id });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.delete("/api/users/:id", authenticateToken, async (req: any, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      const userId = req.params.id;

      // Prevent deletion of default admin
      const user = await db.get("SELECT email FROM users WHERE id = ?", [userId]);
      if (user && user.email === 'admin@uvci.edu.ci') {
        return res.status(403).json({ message: "Impossible de supprimer l'admin par dÃ©faut" });
      }

      await db.run("DELETE FROM users WHERE id = ?", [userId]);
      res.json({ message: "Utilisateur supprimÃ©" });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // Teachers
  app.get("/api/teachers", authenticateToken, async (req, res) => {
    try {
      const teachers = await db.query("SELECT * FROM teachers");
      res.json(teachers);
    } catch (err) {
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.post("/api/teachers", authenticateToken, async (req, res) => {
    try {
      const { firstName, lastName, grade, department, email, phone, status, hourlyRate } = req.body;
      const id = "T-" + Math.random().toString(36).substring(2, 7).toUpperCase();
      await db.run("INSERT INTO teachers (id, firstName, lastName, grade, department, email, phone, status, hourlyRate) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [id, firstName, lastName, grade, department, email, phone, status, hourlyRate]);
      res.json({ id });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation de l'enseignant" });
    }
  });

  app.patch("/api/teachers/:id", authenticateToken, async (req, res) => {
    try {
      const { firstName, lastName, grade, department, email, phone, status, hourlyRate } = req.body;
      await db.run("UPDATE teachers SET firstName = ?, lastName = ?, grade = ?, department = ?, email = ?, phone = ?, status = ?, hourlyRate = ? WHERE id = ?",
        [firstName, lastName, grade, department, email, phone, status, hourlyRate, req.params.id]);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour" });
    }
  });

  app.delete("/api/teachers/:id", authenticateToken, async (req, res) => {
    try {
      await db.run("DELETE FROM teachers WHERE id = ?", [req.params.id]);
      // Also remove linking from users if any
      await db.run("UPDATE users SET teacherId = NULL WHERE teacherId = ?", [req.params.id]);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la suppression" });
    }
  });

  // Departments
  app.get("/api/departments", authenticateToken, async (req, res) => {
    try {
      const departments = await db.query("SELECT * FROM departments ORDER BY name ASC");
      res.json(departments);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.post("/api/departments", authenticateToken, async (req, res) => {
    try {
      const { name } = req.body;
      if (!name || !name.trim()) {
        return res.status(400).json({ message: "Le nom du département est obligatoire" });
      }
      const id = "D-" + Math.random().toString(36).substring(2, 7).toUpperCase();
      await db.run("INSERT INTO departments (id, name) VALUES (?, ?)", [id, name.trim()]);
      res.json({ id });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la création du département" });
    }
  });

  app.patch("/api/departments/:id", authenticateToken, async (req, res) => {
    try {
      const { name } = req.body;
      if (!name || !name.trim()) {
        return res.status(400).json({ message: "Le nom du département est obligatoire" });
      }
      const existing = await db.get("SELECT name FROM departments WHERE id = ?", [req.params.id]);
      if (!existing) {
        return res.status(404).json({ message: "Département introuvable" });
      }
      await db.run("UPDATE departments SET name = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?", [name.trim(), req.params.id]);
      await db.run("UPDATE teachers SET department = ? WHERE department = ?", [name.trim(), existing.name]);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise à jour du département" });
    }
  });

  app.delete("/api/departments/:id", authenticateToken, async (req, res) => {
    try {
      await db.run("DELETE FROM departments WHERE id = ?", [req.params.id]);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la suppression du département" });
    }
  });

  // Courses
  app.get("/api/courses", authenticateToken, async (req, res) => {
    try {
      const courses = await db.query("SELECT * FROM courses");
      res.json(courses);
    } catch (err) {
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.post("/api/courses", authenticateToken, async (req, res) => {
    try {
      const { title, department, level, semester, plannedHours, credits } = req.body;
      const id = "C-" + Math.random().toString(36).substring(2, 7).toUpperCase();
      await db.run("INSERT INTO courses (id, title, department, level, semester, plannedHours, credits) VALUES (?, ?, ?, ?, ?, ?, ?)",
        [id, title, department, level, semester, plannedHours, credits]);
      res.json({ id });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation du cours" });
    }
  });

  app.patch("/api/courses/:id", authenticateToken, async (req, res) => {
    try {
      const { title, department, level, semester, plannedHours, credits } = req.body;
      await db.run("UPDATE courses SET title = ?, department = ?, level = ?, semester = ?, plannedHours = ?, credits = ? WHERE id = ?",
        [title, department, level, semester, plannedHours, credits, req.params.id]);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour du cours" });
    }
  });

  app.delete("/api/courses/:id", authenticateToken, async (req, res) => {
    try {
      await db.run("DELETE FROM courses WHERE id = ?", [req.params.id]);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la suppression du cours" });
    }
  });

  // Sequences
  app.get("/api/sequences", authenticateToken, async (req, res) => {
    try {
      const sequences = await db.query(`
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
      `);
      res.json(sequences);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.post("/api/sequences", authenticateToken, async (req: any, res) => {
    if (req.user.role !== 'admin' && req.user.role !== 'secretary') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }

    try {
      const { courseId, title, description, orderIndex } = req.body;
      if (!courseId || !title) {
        return res.status(400).json({ message: "Champs manquants" });
      }

      const id = "S-" + Math.random().toString(36).substring(2, 7).toUpperCase();
      await db.run(
        "INSERT INTO sequences (id, courseId, title, description, orderIndex) VALUES (?, ?, ?, ?, ?)",
        [id, courseId, title, description || null, Number(orderIndex) || 1]
      );

      const newSequence = await db.get(`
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
      `, [id]);

      res.json(newSequence);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation de la sÃ©quence" });
    }
  });

  app.patch("/api/sequences/:id", authenticateToken, async (req: any, res) => {
    if (req.user.role !== 'admin' && req.user.role !== 'secretary') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }

    try {
      const existingSequence = await db.get("SELECT * FROM sequences WHERE id = ?", [req.params.id]);
      if (!existingSequence) {
        return res.status(404).json({ message: "SÃ©quence non trouvÃ©e" });
      }

      const { courseId, title, description, orderIndex } = req.body;
      const finalCourseId = courseId !== undefined ? courseId : existingSequence.courseId;
      const finalTitle = title !== undefined ? title : existingSequence.title;
      const finalDescription = description !== undefined ? description : existingSequence.description;
      const finalOrderIndex = orderIndex !== undefined ? Number(orderIndex) || 1 : existingSequence.orderIndex;

      await db.run(
        "UPDATE sequences SET courseId = ?, title = ?, description = ?, orderIndex = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?",
        [finalCourseId, finalTitle, finalDescription || null, finalOrderIndex, req.params.id]
      );

      const updatedSequence = await db.get(`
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
      `, [req.params.id]);

      res.json(updatedSequence);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour de la sÃ©quence" });
    }
  });

  app.delete("/api/sequences/:id", authenticateToken, async (req: any, res) => {
    if (req.user.role !== 'admin' && req.user.role !== 'secretary') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }

    try {
      await db.run("UPDATE resources SET sequenceId = NULL WHERE sequenceId = ?", [req.params.id]);
      await db.run("DELETE FROM sequences WHERE id = ?", [req.params.id]);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la suppression de la sÃ©quence" });
    }
  });

  // Activities
  app.get("/api/activities", authenticateToken, async (req: any, res) => {
    try {
      let activities;
      if (req.user.role === 'teacher') {
        const user = await db.get("SELECT teacherId FROM users WHERE id = ?", [req.user.id]);
        activities = await db.query("SELECT * FROM activities WHERE teacherId = ?", [user.teacherId]);
      } else {
        activities = await db.query("SELECT * FROM activities");
      }
      res.json(activities);
    } catch (err) {
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.post("/api/activities", authenticateToken, async (req: any, res) => {
    try {
      const { teacherId, resourceId, courseId, type, hours, date } = req.body;
      
      if (!teacherId || !resourceId || !courseId || !type || hours === undefined || !date) {
        return res.status(400).json({ message: "Tous les champs sont obligatoires" });
      }
      
      const id = "A" + Math.random().toString(36).substring(2, 7).toUpperCase();
      const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
      const formattedDate = date.includes('T') ? date.split('T')[0] : date;
      const resource = await db.get("SELECT * FROM resources WHERE id = ?", [resourceId]);
      if (!resource) {
        return res.status(400).json({ message: "Ressource invalide" });
      }
      const complexity = resource.complexity;
      const finalHours = Number(hours);
      const createdAt = new Date().toISOString().slice(0, 19).replace('T', ' ');
      await db.run(
        "INSERT INTO activities (id, teacherId, resourceId, courseId, type, complexity, hours, status, date, createdAt, validatedAt, rejectedReason, validatorId, updatedAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        [id, teacherId, resourceId, courseId, type, complexity, finalHours, 'pending', formattedDate, createdAt, null, null, null, now]
      );
      await db.run(
        "INSERT INTO activity_status_history (id, activityId, previousStatus, newStatus, reason, changedBy, changedAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
        ["H" + Math.random().toString(36).substring(2, 7).toUpperCase(), id, null, 'pending', null, req.user.id, now]
      );
      const teacher = await db.get("SELECT firstName, lastName FROM teachers WHERE id = ?", [teacherId]);
      const course = await db.get("SELECT title FROM courses WHERE id = ?", [courseId]);
      await notifyRoles(
        ['admin', 'secretary'],
        'activity_created',
        'Nouvelle activitÃ© en attente',
        `${teacher ? `${teacher.firstName} ${teacher.lastName}` : 'Un enseignant'} a dÃ©clarÃ© une activitÃ©${course?.title ? ` pour ${course.title}` : ''}.`,
        id
      );
      res.json({ id });
    } catch (err) {
      console.error("POST /api/activities error:", err);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation de l'activitÃ©: " + (err as any).message });
    }
  });

  app.patch("/api/activities/:id", authenticateToken, async (req: any, res) => {
    try {
      const existingActivity = await db.get("SELECT * FROM activities WHERE id = ?", [req.params.id]);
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
      const resource = await db.get("SELECT * FROM resources WHERE id = ?", [finalResourceId]);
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
        ? (existingActivity.validatedAt ?? new Date().toISOString().slice(0, 19).replace('T', ' '))
        : null;
      const finalValidatorId = status !== undefined
        ? req.user.id
        : (existingActivity.validatorId ?? null);

      await db.run(
        "UPDATE activities SET teacherId = ?, resourceId = ?, courseId = ?, type = ?, complexity = ?, hours = ?, status = ?, date = ?, validatedAt = ?, rejectedReason = ?, validatorId = ? WHERE id = ?",
        [finalTeacherId, finalResourceId, finalCourseId, finalType, finalComplexity, finalHours, finalStatus, finalDate, finalValidatedAt, finalRejectedReason, finalValidatorId, req.params.id]
      );
      if (status !== undefined && status !== existingActivity.status) {
        await db.run(
          "INSERT INTO activity_status_history (id, activityId, previousStatus, newStatus, reason, changedBy, changedAt) VALUES (?, ?, ?, ?, ?, ?, ?)",
          ["H" + Math.random().toString(36).substring(2, 7).toUpperCase(), req.params.id, existingActivity.status, status, status === 'rejected' ? (rejectionReason ?? null) : null, req.user.id, new Date().toISOString().slice(0, 19).replace('T', ' ')]
        );

        const teacher = await db.get("SELECT firstName, lastName FROM teachers WHERE id = ?", [finalTeacherId]);
        const course = await db.get("SELECT title FROM courses WHERE id = ?", [finalCourseId]);
        const baseLabel = `${teacher ? `${teacher.firstName} ${teacher.lastName}` : 'Votre activitÃ©'}${course?.title ? ` Â· ${course.title}` : ''}`;

        if (status === 'validated') {
          await notifyTeacher(
            finalTeacherId,
            'activity_validated',
            'ActivitÃ© validÃ©e',
            `${baseLabel} a Ã©tÃ© validÃ©e.`,
            req.params.id
          );
        }

        if (status === 'rejected') {
          await notifyTeacher(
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
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour" });
    }
  });

  app.get("/api/activities/:id/history", authenticateToken, async (req: any, res) => {
    try {
      const history = await db.query(
        "SELECT h.*, COALESCE(u.name, tu.name, h.changedBy) AS changedByName FROM activity_status_history h LEFT JOIN users u ON u.id = h.changedBy LEFT JOIN users tu ON tu.teacherId = h.changedBy WHERE h.activityId = ? ORDER BY h.changedAt DESC",
        [req.params.id]
      );
      if (history.length > 0) {
        return res.json(history);
      }

      const activity = await db.get("SELECT * FROM activities WHERE id = ?", [req.params.id]);
      if (!activity) {
        return res.json([]);
      }

      const resolveUserName = async (identifier?: string | null) => {
        if (!identifier) return null;
        const user = await db.get("SELECT name FROM users WHERE id = ? OR teacherId = ? LIMIT 1", [identifier, identifier]);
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
          changedByName: await resolveUserName(activity.teacherId),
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
          changedByName: await resolveUserName(activity.validatorId),
          changedAt: activity.validatedAt || activity.updatedAt || activity.createdAt || null,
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
          changedByName: await resolveUserName(activity.validatorId),
          changedAt: activity.validatedAt || activity.updatedAt || activity.createdAt || null,
        });
      }

      res.json(fallbackHistory);
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors du chargement de l'historique" });
    }
  });

  app.get("/api/notifications", authenticateToken, async (req: any, res) => {
    try {
      const items = await db.query(
        "SELECT * FROM notifications WHERE userId = ? ORDER BY createdAt DESC LIMIT 20",
        [req.user.id]
      );
      const unreadCountRow = await db.get(
        "SELECT COUNT(*) as count FROM notifications WHERE userId = ? AND isRead = 0",
        [req.user.id]
      );

      res.json({
        items,
        unreadCount: Number(unreadCountRow?.count) || 0,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors du chargement des notifications" });
    }
  });

  app.patch("/api/notifications/:id/read", authenticateToken, async (req: any, res) => {
    try {
      await db.run("UPDATE notifications SET isRead = 1 WHERE id = ? AND userId = ?", [req.params.id, req.user.id]);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour de la notification" });
    }
  });

  app.patch("/api/notifications/read-all", authenticateToken, async (req: any, res) => {
    try {
      await db.run("UPDATE notifications SET isRead = 1 WHERE userId = ?", [req.user.id]);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour des notifications" });
    }
  });

  app.delete("/api/activities/:id", authenticateToken, async (req, res) => {
    try {
      await db.run("DELETE FROM activities WHERE id = ?", [req.params.id]);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la suppression de l'activitÃ©" });
    }
  });

  // Resources
  app.get("/api/resources", authenticateToken, async (req, res) => {
    try {
      const resources = await db.query("SELECT * FROM resources");
      res.json(resources);
    } catch (err) {
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.post("/api/resources", authenticateToken, async (req, res) => {
    try {
      const { courseId, sequenceId, title, type, complexity } = req.body;
      const id = "R-" + Math.random().toString(36).substring(2, 7).toUpperCase();
      await db.run("INSERT INTO resources (id, courseId, sequenceId, title, type, complexity) VALUES (?, ?, ?, ?, ?, ?)",
        [id, courseId, sequenceId || null, title, type, complexity]);
      res.json({ id });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation de la ressource" });
    }
  });

  app.patch("/api/resources/:id", authenticateToken, async (req, res) => {
    try {
      const { courseId, sequenceId, title, type, complexity } = req.body;
      await db.run("UPDATE resources SET courseId = ?, sequenceId = ?, title = ?, type = ?, complexity = ? WHERE id = ?",
        [courseId, sequenceId || null, title, type, complexity, req.params.id]);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la mise Ã  jour de la ressource" });
    }
  });

  app.delete("/api/resources/:id", authenticateToken, async (req, res) => {
    try {
      await db.run("DELETE FROM resources WHERE id = ?", [req.params.id]);
      res.json({ success: true });
    } catch (err) {
      console.error(err);
      res.status(500).json({ message: "Erreur lors de la suppression de la ressource" });
    }
  });

  // =============================
  // AnnÃ©e acadÃ©mique
  // =============================

  app.get("/api/academic-years", authenticateToken, async (req: any, res) => {
    try {
      const academicYears = await db.query("SELECT * FROM academic_years ORDER BY startDate DESC");
      res.json(academicYears);
    } catch (err: any) {
      console.error("Erreur rÃ©cupÃ©ration annÃ©es acadÃ©miques:", err.message);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  app.post("/api/academic-years", authenticateToken, async (req: any, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      const { label, startDate, endDate } = req.body;
      if (!label || !startDate || !endDate) {
        return res.status(400).json({ message: "Champs manquants" });
      }
      const id = "AY-" + Math.random().toString(36).substring(2, 7).toUpperCase();
      await db.run("INSERT INTO academic_years (id, label, startDate, endDate, isActive) VALUES (?, ?, ?, ?, 0)",
        [id, label, startDate, endDate]);
      const newYear = await db.get("SELECT * FROM academic_years WHERE id = ?", [id]);
      res.json(newYear);
    } catch (err: any) {
      console.error("Erreur crÃ©ation annÃ©e acadÃ©mique:", err.message);
      res.status(500).json({ message: "Erreur lors de la crÃ©ation de l'annÃ©e acadÃ©mique : " + err.message });
    }
  });

  app.patch("/api/academic-years/:id", authenticateToken, async (req: any, res) => {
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

      if (label !== undefined) { updates.push("label = ?"); updateParams.push(label); }
      if (startDate !== undefined) { updates.push("startDate = ?"); updateParams.push(startDate); }
      if (endDate !== undefined) { updates.push("endDate = ?"); updateParams.push(endDate); }
      if (isActive !== undefined) {
        if (normalizedIsActive === 1) {
          await db.run("UPDATE academic_years SET isActive = 0");
        }
        updates.push("isActive = ?");
        updateParams.push(normalizedIsActive);
      }
      if (updates.length === 0) {
        return res.status(400).json({ message: "Aucun champ Ã  mettre Ã  jour" });
      }
      updateQuery += updates.join(", ") + " WHERE id = ?";
      updateParams.push(yearId);
      await db.run(updateQuery, updateParams);
      const updatedYear = await db.get("SELECT * FROM academic_years WHERE id = ?", [yearId]);
      res.json(updatedYear);
    } catch (err: any) {
      console.error("Erreur modification annÃ©e acadÃ©mique:", err.message);
      res.status(500).json({ message: "Erreur lors de la modification de l'annÃ©e acadÃ©mique : " + err.message });
    }
  });

  app.delete("/api/academic-years/:id", authenticateToken, async (req: any, res) => {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: "AccÃ¨s refusÃ©" });
    }
    try {
      await db.run("DELETE FROM academic_years WHERE id = ?", [req.params.id]);
      res.json({ message: "AnnÃ©e acadÃ©mique supprimÃ©e avec succÃ¨s" });
    } catch (err: any) {
      console.error("Erreur suppression annÃ©e acadÃ©mique:", err.message);
      res.status(500).json({ message: "Erreur lors de la suppression de l'annÃ©e acadÃ©mique : " + err.message });
    }
  });

  // =============================
  // Statistics - Dashboard Statistics
  // =============================

  app.get("/api/statistics/dashboard", authenticateToken, async (req: any, res) => {
    try {
      // Get teacherId if user is a teacher
      const user = await db.get("SELECT teacherId FROM users WHERE id = ?", [req.user.id]);
      const teacherId = user?.teacherId;
      const isTeacher = req.user.role === 'teacher' && teacherId;
      const teacherFilter = isTeacher ? "WHERE a.teacherId = ?" : "";
      const teacherParams = isTeacher ? [teacherId] : [];
      const teacherFilterSimple = isTeacher ? "WHERE teacherId = ?" : "";

      // === STATS COMMUNES (tous les rÃ´les) ===

      // AnnÃ©e acadÃ©mique active
      const activeYear = await db.get("SELECT label, startDate, endDate FROM academic_years WHERE isActive = 1 LIMIT 1");

      // Total activitÃ©s
      const totalActivitiesResult = await db.get(`SELECT COUNT(*) as count FROM activities ${teacherFilterSimple}`, teacherParams);
      const totalActivities = Number(totalActivitiesResult?.count) || 0;

      // Heures par statut
      const hoursByStatus = await db.query(`
        SELECT status, SUM(hours) as hours, COUNT(*) as count
        FROM activities ${teacherFilterSimple}
        GROUP BY status
      `, teacherParams);
      const statusMap: any = { pending: { hours: 0, count: 0 }, validated: { hours: 0, count: 0 }, rejected: { hours: 0, count: 0 } };
      hoursByStatus.forEach((s: any) => { if (statusMap[s.status]) { statusMap[s.status].hours = Number(s.hours) || 0; statusMap[s.status].count = Number(s.count) || 0; } });

      const totalHours = statusMap.pending.hours + statusMap.validated.hours + statusMap.rejected.hours;
      const validationRate = totalActivities > 0 ? (statusMap.validated.count / totalActivities) * 100 : 0;

      // Notifications rÃ©centes (5 derniÃ¨res)
      const recentNotifications = await db.query(`
        SELECT id, title, message, type, isRead, createdAt
        FROM notifications
        WHERE userId = ?
        ORDER BY createdAt DESC
        LIMIT 5
      `, [req.user.id]);

      // DerniÃ¨res activitÃ©s traitÃ©es (validÃ©es/rejetÃ©es)
      const recentActivities = await db.query(`
        SELECT a.id, a.type, a.hours, a.status, a.date, a.validatedAt, a.rejectedReason,
          CONCAT(t.firstName, ' ', t.lastName) as teacherName,
          c.title as courseTitle,
          r.title as resourceTitle
        FROM activities a
        JOIN teachers t ON a.teacherId = t.id
        LEFT JOIN courses c ON a.courseId = c.id
        LEFT JOIN resources r ON a.resourceId = r.id
        WHERE a.status IN ('validated', 'rejected') ${isTeacher ? 'AND a.teacherId = ?' : ''}
        ORDER BY a.validatedAt DESC, a.updatedAt DESC
        LIMIT 5
      `, teacherParams);

      // Heures mensuelles (tendance)
      const monthlyHours = await db.query(`
        SELECT MONTH(date) as month, SUM(hours) as hours, COUNT(*) as count
        FROM activities
        WHERE status = 'validated' ${isTeacher ? 'AND teacherId = ?' : ''}
        GROUP BY month ORDER BY month
      `, teacherParams);

      // === STATS ADMIN/SECRÃ‰TAIRE ===
      let adminStats: any = null;
      if (!isTeacher) {
        // ActivitÃ©s cette semaine
        const thisWeekStats = await db.query(`
          SELECT status, COUNT(*) as count
          FROM activities
          WHERE YEARWEEK(validatedAt, 1) = YEARWEEK(CURDATE(), 1)
            AND status IN ('validated', 'rejected')
          GROUP BY status
        `);
        const weekMap: any = { validated: 0, rejected: 0 };
        thisWeekStats.forEach((s: any) => { weekMap[s.status] = Number(s.count) || 0; });

        // Aujourd'hui
        const todayStats = await db.query(`
          SELECT status, COUNT(*) as count
          FROM activities
          WHERE DATE(validatedAt) = CURDATE()
            AND status IN ('validated', 'rejected')
          GROUP BY status
        `);
        const todayMap: any = { validated: 0, rejected: 0 };
        todayStats.forEach((s: any) => { todayMap[s.status] = Number(s.count) || 0; });

        // En attente de validation
        const pendingActivities = await db.query(`
          SELECT a.id, a.type, a.hours, a.date, a.complexity,
            CONCAT(t.firstName, ' ', t.lastName) as teacherName,
            c.title as courseTitle
          FROM activities a
          JOIN teachers t ON a.teacherId = t.id
          LEFT JOIN courses c ON a.courseId = c.id
          WHERE a.status = 'pending'
          ORDER BY a.createdAt ASC
          LIMIT 10
        `);

        // RÃ©partition par enseignant
        const byTeacher = await db.query(`
          SELECT t.id, CONCAT(t.firstName, ' ', t.lastName) as name,
            SUM(CASE WHEN a.status = 'validated' THEN a.hours ELSE 0 END) as validatedHours,
            SUM(CASE WHEN a.status = 'pending' THEN a.hours ELSE 0 END) as pendingHours,
            SUM(CASE WHEN a.status = 'rejected' THEN a.hours ELSE 0 END) as rejectedHours,
            COUNT(*) as totalActivities
          FROM activities a
          JOIN teachers t ON a.teacherId = t.id
          GROUP BY t.id, t.firstName, t.lastName
          ORDER BY validatedHours DESC
        `);

        // RÃ©partition par cours
        const byCourse = await db.query(`
          SELECT c.title as name, c.department,
            SUM(CASE WHEN a.status = 'validated' THEN a.hours ELSE 0 END) as validatedHours,
            SUM(CASE WHEN a.status = 'pending' THEN a.hours ELSE 0 END) as pendingHours,
            COUNT(*) as totalActivities
          FROM activities a
          JOIN courses c ON a.courseId = c.id
          GROUP BY c.id, c.title, c.department
          ORDER BY validatedHours DESC
          LIMIT 10
        `);

        // RÃ©partition par type de ressource
        const byResource = await db.query(`
          SELECT r.type as name,
            SUM(CASE WHEN a.status = 'validated' THEN a.hours ELSE 0 END) as validatedHours,
            COUNT(*) as totalActivities
          FROM activities a
          JOIN resources r ON a.resourceId = r.id
          GROUP BY r.type
          ORDER BY validatedHours DESC
        `);

        // DerniÃ¨res validations avec dÃ©tails
        const recentValidations = await db.query(`
          SELECT a.id, a.type, a.hours, a.status, a.validatedAt, a.rejectedReason,
            CONCAT(t.firstName, ' ', t.lastName) as teacherName,
            c.title as courseTitle,
            u.name as validatorName
          FROM activities a
          JOIN teachers t ON a.teacherId = t.id
          LEFT JOIN courses c ON a.courseId = c.id
          LEFT JOIN users u ON a.validatorId = u.id
          WHERE a.status IN ('validated', 'rejected')
          ORDER BY a.validatedAt DESC
          LIMIT 10
        `);

        // Alertes
        const alerts: any[] = [];
        const noResource = await db.get("SELECT COUNT(*) as count FROM activities WHERE resourceId = '' OR resourceId IS NULL");
        if (Number(noResource?.count) > 0) alerts.push({ type: 'warning', message: `${noResource.count} activitÃ©(s) sans ressource associÃ©e` });
        const noCourse = await db.get("SELECT COUNT(*) as count FROM activities WHERE courseId = '' OR courseId IS NULL");
        if (Number(noCourse?.count) > 0) alerts.push({ type: 'warning', message: `${noCourse.count} activitÃ©(s) sans cours associÃ©` });
        const pendingOld = await db.get("SELECT COUNT(*) as count FROM activities WHERE status = 'pending' AND DATEDIFF(CURDATE(), createdAt) > 7");
        if (Number(pendingOld?.count) > 0) alerts.push({ type: 'info', message: `${pendingOld.count} activitÃ©(s) en attente depuis plus de 7 jours` });

        // Nombre d'enseignants
        const teachersCount = await db.get("SELECT COUNT(*) as count FROM teachers");

        adminStats = {
          teachersCount: Number(teachersCount?.count) || 0,
          thisWeek: weekMap,
          today: todayMap,
          pendingActivities,
          byTeacher,
          byCourse,
          byResource,
          recentValidations,
          alerts
        };
      }

      res.json({
        activeYear: activeYear || null,
        totalActivities,
        totalHours,
        statusBreakdown: statusMap,
        validationRate,
        monthlyHours,
        recentNotifications,
        recentActivities,
        adminStats
      });
    } catch (err) {
      console.error("Error fetching dashboard statistics:", err);
      res.status(500).json({ message: "Erreur serveur" });
    }
  });

  // Statistics - Hours by Department (legacy endpoint)
  app.get("/api/statistics/hours-by-department", authenticateToken, async (req: any, res) => {
    try {
      const departmentHours = await db.query(`
        SELECT 
          c.department,
          SUM(a.hours) as total_hours
        FROM activities a
        JOIN courses c ON a.courseId = c.id
        WHERE a.status = 'validated'
        GROUP BY c.department
        ORDER BY total_hours DESC
      `);
      const formattedResults = departmentHours.map((row: any) => ({
        departement: row.department,
        heures: row.total_hours
      }));
      res.json(formattedResults);
    } catch (err) {
      console.error("Error fetching hours by department:", err);
      res.status(500).json({ message: "Erreur serveur" });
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
    console.log(`Database type: ${db.getType()}`);
  });
}

startServer().catch(console.error);

