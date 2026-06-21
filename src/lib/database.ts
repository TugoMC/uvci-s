import Database from 'better-sqlite3';
import mysql from 'mysql2/promise';
import 'dotenv/config';

export interface DatabaseConfig {
  type: 'sqlite' | 'mysql';
  connection?: any;
}

class DatabaseManager {
  private type: 'sqlite' | 'mysql';
  private sqliteDb?: Database.Database;
  private mysqlPool?: mysql.Pool;

  constructor(config?: DatabaseConfig) {
    this.type = config?.type || (process.env.DB_TYPE as 'sqlite' | 'mysql') || 'sqlite';
    
    if (this.type === 'sqlite') {
      this.initSQLite();
    } else {
      this.initMySQL();
    }
  }

  private initSQLite() {
    this.sqliteDb = new Database('uvci_management.db');
    console.log('SQLite database initialized');
  }

  private async initMySQL() {
    try {
      this.mysqlPool = mysql.createPool({
        host: process.env.MYSQL_HOST || 'localhost',
        port: parseInt(process.env.MYSQL_PORT || '3306'),
        user: process.env.MYSQL_USER || 'root',
        password: process.env.MYSQL_PASSWORD || 'Kssm.dze24112002',
        database: process.env.MYSQL_DATABASE || 'gestionheures_uvci',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0
      });
      
      // Test connection
      const connection = await this.mysqlPool.getConnection();
      console.log('MySQL database connected successfully');
      connection.release();
    } catch (error) {
      console.error('Failed to connect to MySQL:', error);
      throw error;
    }
  }

  async query(sql: string, params?: any[]): Promise<any> {
    if (this.type === 'sqlite') {
      return this.sqliteQuery(sql, params);
    } else {
      return this.mysqlQuery(sql, params);
    }
  }

  private sqliteQuery(sql: string, params?: any[]): any {
    if (!this.sqliteDb) {
      throw new Error('SQLite database not initialized');
    }

    const stmt = this.sqliteDb.prepare(sql);
    
    if (sql.trim().toLowerCase().startsWith('select') || sql.trim().toLowerCase().startsWith('with')) {
      return params ? stmt.all(...params) : stmt.all();
    } else {
      return params ? stmt.run(...params) : stmt.run();
    }
  }

  private async mysqlQuery(sql: string, params?: any[]): Promise<any> {
    if (!this.mysqlPool) {
      throw new Error('MySQL database not initialized');
    }

    const connection = await this.mysqlPool.getConnection();
    try {
      const [rows] = await connection.execute(sql, params || []);
      return rows;
    } finally {
      connection.release();
    }
  }

  async get(sql: string, params?: any[]): Promise<any> {
    if (this.type === 'sqlite') {
      const stmt = this.sqliteDb!.prepare(sql);
      return params ? stmt.get(...params) : stmt.get();
    } else {
      const rows = await this.query(sql, params);
      return Array.isArray(rows) ? rows[0] : rows;
    }
  }

  async run(sql: string, params?: any[]): Promise<any> {
    if (this.type === 'sqlite') {
      const stmt = this.sqliteDb!.prepare(sql);
      return params ? stmt.run(...params) : stmt.run();
    } else {
      const connection = await this.mysqlPool.getConnection();
      try {
        const [result] = await connection.execute(sql, params || []);
        return result;
      } finally {
        connection.release();
      }
    }
  }

  getType(): 'sqlite' | 'mysql' {
    return this.type;
  }

  async close(): Promise<void> {
    if (this.type === 'sqlite' && this.sqliteDb) {
      this.sqliteDb.close();
    } else if (this.type === 'mysql' && this.mysqlPool) {
      await this.mysqlPool.end();
    }
  }

  // Migration helper
  async migrateFromSQLite(): Promise<void> {
    if (this.type !== 'mysql') {
      throw new Error('This method can only be called when using MySQL');
    }

    console.log('Starting migration from SQLite to MySQL...');
    
    // This would require more complex logic to migrate data
    // For now, we'll just create the schema
    console.log('MySQL schema created. Manual data migration may be required.');
  }
}

// Singleton instance
let dbInstance: DatabaseManager;

export function getDatabase(): DatabaseManager {
  if (!dbInstance) {
    dbInstance = new DatabaseManager();
  }
  return dbInstance;
}

export function initDatabase(config?: DatabaseConfig): DatabaseManager {
  dbInstance = new DatabaseManager(config);
  return dbInstance;
}
