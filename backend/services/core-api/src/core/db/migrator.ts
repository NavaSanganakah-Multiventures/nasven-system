/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Enterprise PostgreSQL Database Migrator Engine
 * Atomic Transactions (BEGIN...COMMIT), Checksum Verification, Zero-Lock-In
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { db } from './pool';

export interface MigrationStatus {
  version: string;
  name: string;
  applied: boolean;
  appliedAt?: string;
  executionTimeMs?: number;
}

export class DatabaseMigrator {
  private static instance: DatabaseMigrator;
  private migrationsDir: string | null = null;

  private constructor() {
    // Rule 18: nothing touches the filesystem at import time. A Worker has no
    // __dirname and no persistent disk, so path resolution is lazy and guarded;
    // on Workers the migrator refuses to run at all (migrations run from CI).
  }

  private resolveMigrationsDir(): string {
    if (this.migrationsDir) return this.migrationsDir;

    const candidates = [
      path.resolve(process.cwd(), 'backend/shared/database/migrations'),
      path.resolve(process.cwd(), 'shared/database/migrations'),
    ];
    if (typeof __dirname !== 'undefined') {
      candidates.push(path.resolve(__dirname, '../../../../shared/database/migrations'));
    }

    let found = candidates[0];
    for (const candidate of candidates) {
      try {
        if (fs.existsSync(candidate)) {
          found = candidate;
          break;
        }
      } catch {
        // No filesystem on this runtime — keep the first candidate as a label.
      }
    }
    this.migrationsDir = found;
    return found;
  }

  public static getInstance(): DatabaseMigrator {
    if (!DatabaseMigrator.instance) {
      DatabaseMigrator.instance = new DatabaseMigrator();
    }
    return DatabaseMigrator.instance;
  }

  /**
   * Initializes the internal schema migrations tracking table.
   */
  public async initMigrationTable(): Promise<void> {
    const ddl = `
      CREATE TABLE IF NOT EXISTS _schema_migrations (
        id SERIAL PRIMARY KEY,
        version VARCHAR(50) NOT NULL UNIQUE,
        name VARCHAR(255) NOT NULL,
        checksum VARCHAR(64) NOT NULL,
        execution_time_ms INTEGER NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      );
    `;
    await db.query(ddl);
  }

  /**
   * Computes a platform-independent SHA-256 checksum: content is normalized
   * to LF line endings first, so Windows (CRLF) and Linux (LF) checkouts
   * produce identical checksums.
   */
  private computeChecksum(content: string): string {
    return crypto
      .createHash('sha256')
      .update(content.replace(/\r\n/g, '\n'))
      .digest('hex');
  }

  /**
   * Retrieves list of all available migration files on disk.
   */
  public getMigrationFiles(): { version: string; name: string; fullPath: string }[] {
    const migrationsDir = this.resolveMigrationsDir();
    if (!fs.existsSync(migrationsDir)) {
      return [];
    }

    const files = fs
      .readdirSync(migrationsDir)
      .filter((f) => f.endsWith('.sql'))
      .sort();

    return files.map((file) => {
      const match = file.match(/^(\d+)_(.+)\.sql$/);
      return {
        version: match ? match[1] : file,
        name: match ? match[2] : file,
        fullPath: path.join(migrationsDir, file),
      };
    });
  }

  /**
   * Returns current status of all migrations (applied vs pending).
   */
  public async getStatus(readOnly = false): Promise<MigrationStatus[]> {
    const allFiles = this.getMigrationFiles();
    if (readOnly && allFiles.length === 0) throw new Error('Migration manifest unavailable');
    try {
      if (!readOnly) await this.initMigrationTable();
      const res = await db.query(
        'SELECT version, name, execution_time_ms, applied_at FROM _schema_migrations ORDER BY id ASC'
      );
      const appliedMap = new Map(
        res.rows.map((r: any) => [r.version, r])
      );

      return allFiles.map((m) => {
        const applied = appliedMap.get(m.version);
        return {
          version: m.version,
          name: m.name,
          applied: Boolean(applied),
          appliedAt: applied ? applied.applied_at : undefined,
          executionTimeMs: applied ? applied.execution_time_ms : undefined,
        };
      });
    } catch (err) {
      if (readOnly) throw err;
      // In standby/offline mode, return files as pending
      return allFiles.map((m) => ({
        version: m.version,
        name: m.name,
        applied: false,
      }));
    }
  }

  /**
   * Applies all pending migrations in atomic sequential transactions.
   */
  public async applyPending(): Promise<{
    appliedCount: number;
    appliedMigrations: string[];
  }> {
    await this.initMigrationTable();
    const files = this.getMigrationFiles();
    const appliedRes = await db.query(
      'SELECT version FROM _schema_migrations'
    );
    const appliedSet = new Set(appliedRes.rows.map((r: any) => r.version));

    const pending = files.filter((f) => !appliedSet.has(f.version));
    const appliedNames: string[] = [];

    for (const migration of pending) {
      const content = fs.readFileSync(migration.fullPath, 'utf8');
      const checksum = this.computeChecksum(content);

      // Execute inside a REAL atomic PostgreSQL transaction on one connection
      try {
        const start = Date.now();
        await db.transaction(async (q) => {
          await q(content);
          const duration = Date.now() - start;
          await q(
            `INSERT INTO _schema_migrations (version, name, checksum, execution_time_ms)
             VALUES ($1, $2, $3, $4)`,
            [migration.version, migration.name, checksum, duration]
          );
        });
        appliedNames.push(`${migration.version}_${migration.name}`);
        console.log(`[MIGRATOR] Applied migration ${migration.version} atomically`);
      } catch (err) {
        console.error(`[MIGRATOR] Failed to apply ${migration.version}:`, err);
        throw new Error(`Migration ${migration.version} failed: ${(err as Error).message}`);
      }
    }

    return { appliedCount: appliedNames.length, appliedMigrations: appliedNames };
  }

  /**
   * Verifies that every already-applied migration still matches its recorded
   * checksum. Throws on drift — a modified historical migration must never
   * silently change an already-applied schema.
   */
  public async verifyChecksums(): Promise<{ verified: number; drifted: string[] }> {
    await this.initMigrationTable();
    const files = this.getMigrationFiles();
    try {
      const res = await db.query('SELECT version, name, checksum FROM _schema_migrations');
      const recorded = new Map(res.rows.map((r: any) => [r.version, r.checksum]));
      const drifted: string[] = [];

      for (const m of files) {
        const stored = recorded.get(m.version);
        if (!stored) continue;
        const content = fs.readFileSync(m.fullPath, 'utf8');
        const current = this.computeChecksum(content);
        if (stored !== current) {
          drifted.push(m.version);
        }
      }

      if (drifted.length > 0) {
        throw new Error(
          `[MIGRATOR] Checksum drift detected on applied migrations: ${drifted.join(', ')}. ` +
            `Historical migrations are immutable — create a NEW additive migration instead.`
        );
      }

      return { verified: res.rowCount || 0, drifted: [] };
    } catch (err) {
      throw err;
    }
  }
}

export const migrator = DatabaseMigrator.getInstance();
