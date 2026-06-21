-- SchÃ©ma MySQL pour la gestion des heures UVCI
-- BasÃ© sur la structure SQLite existante

CREATE DATABASE IF NOT EXISTS gestionheures_uvciV2 CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE gestionheures_uvciV2;

-- Table des enseignants (crÃ©Ã©e en premier pour les clÃ©s Ã©trangÃ¨res)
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
);

CREATE TABLE IF NOT EXISTS departments (
    id VARCHAR(50) PRIMARY KEY,
    name VARCHAR(255) UNIQUE NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Table des cours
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
);

-- Table des sÃ©quences pÃ©dagogiques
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
);

-- Table des ressources pÃ©dagogiques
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
);

-- Table des utilisateurs (crÃ©Ã©e aprÃ¨s teachers pour la clÃ© Ã©trangÃ¨re)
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
);

-- Table des activitÃ©s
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
);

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
);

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
);

-- Insertion des comptes de base
INSERT IGNORE INTO users (id, email, password, name, role, teacherId) VALUES
('U-ADMIN', 'admin@uvci.edu.ci', '$2b$10$N9qo8uLOickgx2ZMRZoMye9YrjHkpXKtqM1hvdJzDXHFVOVYUm3ay', 'Admin UVCI', 'admin', NULL),
('U-SEC', 'secretaire@uvci.edu.ci', '$2b$10$N9qo8uLOickgx2ZMRZoMye9YrjHkpXKtqM1hvdJzDXHFVOVYUm3ay', 'SecrÃ©taire UVCI', 'secretary', NULL),
('U-TCH', 'enseignant@uvci.edu.ci', '$2b$10$N9qo8uLOickgx2ZMRZoMye9YrjHkpXKtqM1hvdJzDXHFVOVYUm3ay', 'Enseignant UVCI', 'teacher', 'T-001');

-- Insertion des donnÃ©es de test
INSERT IGNORE INTO teachers (id, firstName, lastName, grade, department, email, phone, status, hourlyRate) VALUES
('T-001', 'GÃ©dÃ©on', 'Kokola', 'professeur', 'Informatique', 'enseignant@uvci.edu.ci', '0707070707', 'permanent', 7500.00);

INSERT IGNORE INTO departments (id, name) VALUES
('D-001', 'Informatique'),
('D-002', 'Mathématiques'),
('D-003', 'Physique'),
('D-004', 'Chimie'),
('D-005', 'Biologie'),
('D-006', 'Génie Électrique'),
('D-007', 'Génie Mécanique'),
('D-008', 'Génie Civil'),
('D-009', 'Économie'),
('D-010', 'Gestion'),
('D-011', 'Droit'),
('D-012', 'Lettres et Sciences Humaines'),
('D-013', 'Langues'),
('D-014', 'Santé'),
('D-015', 'Agronomie'),
('D-016', 'Environnement'),
('D-017', 'Communication'),
('D-018', 'Arts et Culture');

INSERT IGNORE INTO courses (id, title, department, level, semester, plannedHours, credits) VALUES
('C-001', 'Base de donnÃ©es', 'Informatique', 'L2', 1, 30.00, 5);

INSERT IGNORE INTO sequences (id, courseId, title, description, orderIndex) VALUES
('S-001', 'C-001', 'Introduction aux bases de donnÃ©es', 'PrÃ©sentation des concepts fondamentaux du module.', 1);

INSERT IGNORE INTO resources (id, courseId, sequenceId, title, type, complexity) VALUES
('R-001', 'C-001', 'S-001', 'Introduction SQL', 'text', 'low');


-- Table du niveau
CREATE TABLE IF NOT EXISTS niveau (
    id_niveau INT AUTO_INCREMENT PRIMARY KEY,
    nom_niveau VARCHAR(50) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Table des annÃ©es acadÃ©miques
CREATE TABLE IF NOT EXISTS academic_years (
    id VARCHAR(50) PRIMARY KEY,
    label VARCHAR(255) NOT NULL,
    startDate DATE NOT NULL,
    endDate DATE NOT NULL,
    isActive TINYINT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

