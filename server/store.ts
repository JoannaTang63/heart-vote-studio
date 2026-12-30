import type { AppState, ElectionStatus, PublicUser, Role } from '../shared/types';
import { AppError } from './errors';
import { type Db, openDatabase, withImmediateTransaction } from './db/database';
import { seedDatabase } from './db/seed';
import { getAppState } from './state';
import { PROJECT_SEEDS, SEED_USERS } from './seed/projects';
import { hashPassword, hashToken } from './security/passwords';
import { buildAppState, type StateSnapshotRows } from './state';
import { clearMyVotes as sqliteClearMyVotes, setApproval as sqliteSetApproval, setElectionStatus as sqliteSetElectionStatus, setNegative as sqliteSetNegative } from './services/voting';

export interface LoginUserRecord extends PublicUser {
  passwordHash: string;
}

export interface VoteStore {
  init(): Promise<void>;
  findLoginUser(username: string): Promise<LoginUserRecord | undefined>;
  cleanupExpiredSessions(now: number): Promise<void>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
  createSession(session: { id: string; tokenHash: string; userId: number; expiresAt: number; createdAt: number }): Promise<void>;
  findSessionUser(tokenHash: string, now: number): Promise<PublicUser | undefined>;
  getPasswordHash(userId: number): Promise<string | undefined>;
  updatePassword(userId: number, newHash: string, currentTokenHash: string | undefined): Promise<void>;
  getState(user: PublicUser): Promise<AppState>;
  setApproval(userId: number, projectId: number, approved: boolean): Promise<void>;
  setNegative(userId: number, projectId: number, quantity: number): Promise<void>;
  clearMyVotes(userId: number): Promise<void>;
  setElectionStatus(status: ElectionStatus): Promise<void>;
  close(): Promise<void>;
}

function toPublic(row: { id: number; username: string; name: string; department: string; role: string }): PublicUser {
  return {
    id: Number(row.id),
    username: row.username,
    name: row.name,
    department: row.department,
    role: row.role as Role,
  };
}

export class SqliteStore implements VoteStore {
  readonly db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  async init(): Promise<void> {
    await seedDatabase(this.db);
  }

  async findLoginUser(username: string): Promise<LoginUserRecord | undefined> {
    const row = this.db.prepare(`
      SELECT id, username, password_hash, name, department, role
      FROM users WHERE username = ? AND active = 1
    `).get(username) as { id: number; username: string; password_hash: string; name: string; department: string; role: string } | undefined;
    if (!row) return undefined;
    return { ...toPublic(row), passwordHash: row.password_hash };
  }

  async cleanupExpiredSessions(now: number): Promise<void> {
    this.db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
  }

  async createSession(session: { id: string; tokenHash: string; userId: number; expiresAt: number; createdAt: number }): Promise<void> {
    this.db.prepare(`
      INSERT INTO sessions (id, token_hash, user_id, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(session.id, session.tokenHash, session.userId, session.expiresAt, session.createdAt);
  }

  async findSessionUser(tokenHash: string, now: number): Promise<PublicUser | undefined> {
    const row = this.db.prepare(`
      SELECT u.id, u.username, u.name, u.department, u.role, s.expires_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND u.active = 1
    `).get(tokenHash) as { id: number; username: string; name: string; department: string; role: string; expires_at: number } | undefined;

    if (!row) return undefined;
    if (Number(row.expires_at) <= now) {
      this.db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
      return undefined;
    }
    return toPublic(row);
  }

  async getPasswordHash(userId: number): Promise<string | undefined> {
    const row = this.db.prepare('SELECT password_hash FROM users WHERE id = ?').get(userId) as { password_hash: string } | undefined;
    return row?.password_hash;
  }

  async updatePassword(userId: number, newHash: string, currentTokenHash: string | undefined): Promise<void> {
    this.db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, userId);
    if (currentTokenHash) {
      this.db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?').run(userId, currentTokenHash);
    } else {
      this.db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
    }
  }

  async getState(user: PublicUser): Promise<AppState> {
    return getAppState(this.db, user);
  }

  async setApproval(userId: number, projectId: number, approved: boolean): Promise<void> {
    sqliteSetApproval(this.db, userId, projectId, approved);
  }

  async setNegative(userId: number, projectId: number, quantity: number): Promise<void> {
    sqliteSetNegative(this.db, userId, projectId, quantity);
  }

  async clearMyVotes(userId: number): Promise<void> {
    sqliteClearMyVotes(this.db, userId);
  }

  async setElectionStatus(status: ElectionStatus): Promise<void> {
    sqliteSetElectionStatus(this.db, status);
  }

  async close(): Promise<void> {
    if (this.db.open) this.db.close();
  }
}

export interface PgResultLike {
  rows: Record<string, unknown>[];
  rowCount?: number | null;
}

export interface PgClientLike {
  query(text: string, params?: unknown[]): Promise<PgResultLike>;
  release(): void;
}

export interface PgPoolLike {
  query(text: string, params?: unknown[]): Promise<PgResultLike>;
  connect(): Promise<PgClientLike>;
  end(): Promise<void>;
}

const PG_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, applied_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    department TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('BOSS', 'EMPLOYEE')),
    active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0, 1)),
    created_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at BIGINT NOT NULL,
    created_at BIGINT NOT NULL
  )`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id)`,
  `CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at)`,
  `CREATE TABLE IF NOT EXISTS projects (
    id INTEGER PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    tagline TEXT NOT NULL,
    description TEXT NOT NULL,
    icon_key TEXT NOT NULL,
    theme_key TEXT NOT NULL,
    sort_order INTEGER NOT NULL UNIQUE
  )`,
  `CREATE TABLE IF NOT EXISTS approvals (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_id INTEGER NOT NULL REFERENCES projects(id),
    created_at TEXT NOT NULL,
    PRIMARY KEY(user_id, project_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_approvals_project_id ON approvals(project_id)`,
  `CREATE TABLE IF NOT EXISTS negative_votes (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    project_id INTEGER NOT NULL REFERENCES projects(id),
    quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 3),
    PRIMARY KEY(user_id, project_id)
  )`,
  `CREATE INDEX IF NOT EXISTS idx_negative_votes_project_id ON negative_votes(project_id)`,
  `CREATE TABLE IF NOT EXISTS election (
    id INTEGER PRIMARY KEY CHECK(id = 1),
    status TEXT NOT NULL CHECK(status IN ('OPEN', 'CLOSED')),
    updated_at TEXT NOT NULL
  )`,
  `INSERT INTO schema_migrations (version, applied_at) VALUES (1, CURRENT_TIMESTAMP::text) ON CONFLICT (version) DO NOTHING`,
];

export class PgStore implements VoteStore {
  private readonly pool: PgPoolLike;
  private readonly ownsPool: boolean;
  private initPromise?: Promise<void>;

  constructor(pool: PgPoolLike, options: { ownsPool?: boolean } = {}) {
    this.pool = pool;
    this.ownsPool = options.ownsPool ?? false;
  }

  async init(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = this.runInit().catch((error) => {
        this.initPromise = undefined;
        throw error;
      });
    }
    return this.initPromise;
  }

  private async runInit(): Promise<void> {
    await this.withTransaction(async (client) => {
      // 跨 Serverless 冷启动实例串行化初始化，避免并发 CREATE TABLE 竞争 pg_type 唯一索引。
      await client.query('SELECT pg_advisory_xact_lock(918273)');
      for (const statement of PG_SCHEMA_STATEMENTS) {
        await client.query(statement);
      }

      for (const project of PROJECT_SEEDS) {
        await client.query(`
          INSERT INTO projects (id, code, title, tagline, description, icon_key, theme_key, sort_order)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
          ON CONFLICT (id) DO UPDATE SET
            code = EXCLUDED.code,
            title = EXCLUDED.title,
            tagline = EXCLUDED.tagline,
            description = EXCLUDED.description,
            icon_key = EXCLUDED.icon_key,
            theme_key = EXCLUDED.theme_key,
            sort_order = EXCLUDED.sort_order
        `, [project.id, project.code, project.title, project.tagline, project.description, project.iconKey, project.themeKey, project.sortOrder]);
      }
      await client.query(
        "INSERT INTO election (id, status, updated_at) VALUES (1, 'OPEN', $1) ON CONFLICT (id) DO NOTHING",
        [new Date().toISOString()],
      );

      for (const seedUser of SEED_USERS) {
        const existing = await client.query('SELECT id FROM users WHERE username = $1', [seedUser.username]);
        if ((existing.rows?.length ?? 0) > 0) continue;
        const password = process.env[seedUser.passwordEnv] || seedUser.defaultPassword;
        const passwordHash = await hashPassword(password);
        await client.query(`
          INSERT INTO users (username, password_hash, name, department, role, active, created_at)
          VALUES ($1, $2, $3, $4, $5, 1, $6)
          ON CONFLICT (username) DO NOTHING
        `, [seedUser.username, passwordHash, seedUser.name, seedUser.department, seedUser.role, new Date().toISOString()]);
      }
    });
  }

  private async withTransaction<T>(operation: (client: PgClientLike) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await operation(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // 保留原始业务异常
      }
      throw error;
    } finally {
      client.release();
    }
  }

  async findLoginUser(username: string): Promise<LoginUserRecord | undefined> {
    const result = await this.pool.query(`
      SELECT id, username, password_hash, name, department, role
      FROM users WHERE username = $1 AND active = 1
    `, [username]);
    const row = result.rows[0] as { id: number; username: string; password_hash: string; name: string; department: string; role: string } | undefined;
    if (!row) return undefined;
    return { ...toPublic(row), passwordHash: row.password_hash };
  }

  async cleanupExpiredSessions(now: number): Promise<void> {
    await this.pool.query('DELETE FROM sessions WHERE expires_at <= $1', [now]);
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    await this.pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
  }

  async createSession(session: { id: string; tokenHash: string; userId: number; expiresAt: number; createdAt: number }): Promise<void> {
    await this.pool.query(`
      INSERT INTO sessions (id, token_hash, user_id, expires_at, created_at)
      VALUES ($1, $2, $3, $4, $5)
    `, [session.id, session.tokenHash, session.userId, session.expiresAt, session.createdAt]);
  }

  async findSessionUser(tokenHash: string, now: number): Promise<PublicUser | undefined> {
    await this.pool.query('DELETE FROM sessions WHERE token_hash = $1 AND expires_at <= $2', [tokenHash, now]);
    const result = await this.pool.query(`
      SELECT u.id, u.username, u.name, u.department, u.role
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > $2 AND u.active = 1
    `, [tokenHash, now]);
    const row = result.rows[0] as { id: number; username: string; name: string; department: string; role: string } | undefined;
    return row ? toPublic(row) : undefined;
  }

  async getPasswordHash(userId: number): Promise<string | undefined> {
    const result = await this.pool.query('SELECT password_hash FROM users WHERE id = $1', [userId]);
    const row = result.rows[0] as { password_hash: string } | undefined;
    return row?.password_hash;
  }

  async updatePassword(userId: number, newHash: string, currentTokenHash: string | undefined): Promise<void> {
    await this.withTransaction(async (client) => {
      await client.query('UPDATE users SET password_hash = $1 WHERE id = $2', [newHash, userId]);
      if (currentTokenHash) {
        await client.query('DELETE FROM sessions WHERE user_id = $1 AND token_hash <> $2', [userId, currentTokenHash]);
      } else {
        await client.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
      }
    });
  }

  async getState(user: PublicUser): Promise<AppState> {
    const [
      projectResult,
      approvalResult,
      negativeResult,
      supportersResult,
      myApprovalsResult,
      myNegativesResult,
      electionResult,
    ] = await Promise.all([
      this.pool.query('SELECT * FROM projects ORDER BY sort_order ASC'),
      this.pool.query('SELECT project_id, COUNT(*)::int AS count FROM approvals GROUP BY project_id'),
      this.pool.query('SELECT project_id, COALESCE(SUM(quantity), 0)::int AS total FROM negative_votes GROUP BY project_id'),
      this.pool.query(`
        SELECT a.project_id, u.name, u.department
        FROM approvals a
        JOIN users u ON u.id = a.user_id
        ORDER BY a.created_at ASC, u.id ASC
      `),
      this.pool.query('SELECT project_id FROM approvals WHERE user_id = $1', [user.id]),
      this.pool.query('SELECT project_id, quantity FROM negative_votes WHERE user_id = $1', [user.id]),
      this.pool.query('SELECT status, updated_at FROM election WHERE id = 1'),
    ]);

    const electionRow = electionResult.rows[0] as { status: ElectionStatus; updated_at: string };
    const snapshot: StateSnapshotRows = {
      projectRows: projectResult.rows as unknown as StateSnapshotRows['projectRows'],
      approvalCounts: (approvalResult.rows as Array<{ project_id: number; count: number | string }>).map((r) => ({ project_id: Number(r.project_id), count: Number(r.count) })),
      negativeCounts: (negativeResult.rows as Array<{ project_id: number; total: number | string }>).map((r) => ({ project_id: Number(r.project_id), total: Number(r.total) })),
      supporterRows: supportersResult.rows as unknown as StateSnapshotRows['supporterRows'],
      myApprovals: (myApprovalsResult.rows as Array<{ project_id: number }>).map((r) => ({ project_id: Number(r.project_id) })),
      myNegatives: (myNegativesResult.rows as Array<{ project_id: number; quantity: number | string }>).map((r) => ({ project_id: Number(r.project_id), quantity: Number(r.quantity) })),
      electionRow,
    };
    return buildAppState(user, snapshot);
  }

  private async assertOpenForVoting(client: PgClientLike, projectId: number): Promise<void> {
    const electionResult = await client.query('SELECT status FROM election WHERE id = 1 FOR SHARE');
    const status = (electionResult.rows[0] as { status: ElectionStatus } | undefined)?.status;
    if (status !== 'OPEN') {
      throw new AppError(409, 'VOTING_CLOSED', '投票已截止，当前仅可查看结果');
    }
    const projectResult = await client.query('SELECT id FROM projects WHERE id = $1', [projectId]);
    if (!projectResult.rows.length) {
      throw new AppError(404, 'PROJECT_NOT_FOUND', '这个项目不存在哦');
    }
  }

  async setApproval(userId: number, projectId: number, approved: boolean): Promise<void> {
    await this.withTransaction(async (client) => {
      await this.assertOpenForVoting(client, projectId);
      // 行级写锁串行化同一用户的并发写请求，跨 Serverless 实例同样安全。
      await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);

      if (!approved) {
        await client.query('DELETE FROM approvals WHERE user_id = $1 AND project_id = $2', [userId, projectId]);
        return;
      }

      const existing = await client.query('SELECT 1 FROM approvals WHERE user_id = $1 AND project_id = $2', [userId, projectId]);
      if (existing.rows.length > 0) return;

      const countResult = await client.query('SELECT COUNT(*)::int AS count FROM approvals WHERE user_id = $1', [userId]);
      const count = Number((countResult.rows[0] as { count: number | string }).count);
      if (count >= 3) {
        throw new AppError(409, 'APPROVAL_LIMIT', '3 张赞同票用完啦，先收回一颗小心心再改投吧');
      }

      await client.query(
        'INSERT INTO approvals (user_id, project_id, created_at) VALUES ($1, $2, $3)',
        [userId, projectId, new Date().toISOString()],
      );
    });
  }

  async setNegative(userId: number, projectId: number, quantity: number): Promise<void> {
    await this.withTransaction(async (client) => {
      await this.assertOpenForVoting(client, projectId);
      await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);

      if (quantity === 0) {
        await client.query('DELETE FROM negative_votes WHERE user_id = $1 AND project_id = $2', [userId, projectId]);
        return;
      }

      const otherResult = await client.query(
        'SELECT COALESCE(SUM(quantity), 0)::int AS total FROM negative_votes WHERE user_id = $1 AND project_id <> $2',
        [userId, projectId],
      );
      const otherTotal = Number((otherResult.rows[0] as { total: number | string }).total);
      if (otherTotal + quantity > 3) {
        throw new AppError(409, 'NEGATIVE_LIMIT', '否定票一共只有 3 张哦，请先收回一些再投');
      }

      await client.query(`
        INSERT INTO negative_votes (user_id, project_id, quantity)
        VALUES ($1, $2, $3)
        ON CONFLICT (user_id, project_id) DO UPDATE SET quantity = EXCLUDED.quantity
      `, [userId, projectId, quantity]);
    });
  }

  async clearMyVotes(userId: number): Promise<void> {
    await this.withTransaction(async (client) => {
      const electionResult = await client.query('SELECT status FROM election WHERE id = 1 FOR SHARE');
      const status = (electionResult.rows[0] as { status: ElectionStatus } | undefined)?.status;
      if (status !== 'OPEN') {
        throw new AppError(409, 'VOTING_CLOSED', '投票已截止，当前仅可查看结果');
      }
      await client.query('SELECT id FROM users WHERE id = $1 FOR UPDATE', [userId]);
      await client.query('DELETE FROM approvals WHERE user_id = $1', [userId]);
      await client.query('DELETE FROM negative_votes WHERE user_id = $1', [userId]);
    });
  }

  async setElectionStatus(status: ElectionStatus): Promise<void> {
    await this.pool.query('UPDATE election SET status = $1, updated_at = $2 WHERE id = 1', [status, new Date().toISOString()]);
  }

  async close(): Promise<void> {
    if (this.ownsPool) await this.pool.end();
  }
}

export interface StoreOptions {
  databasePath?: string;
  postgresUrl?: string;
  pgPool?: PgPoolLike;
  initStore?: boolean;
}

function normalizePgConnectionString(rawUrl: string): { connectionString: string; ssl: { rejectUnauthorized: boolean } | undefined } {
  const isLocal = /localhost|127\.0\.0\.1/.test(rawUrl);
  if (isLocal) return { connectionString: rawUrl, ssl: undefined };
  const url = new URL(rawUrl);
  if (url.searchParams.has('sslmode')) {
    url.searchParams.delete('sslmode');
    return { connectionString: url.toString(), ssl: { rejectUnauthorized: true } };
  }
  return { connectionString: rawUrl, ssl: { rejectUnauthorized: false } };
}

export async function createVoteStore(options: StoreOptions = {}): Promise<VoteStore> {
  const shouldInit = options.initStore !== false;
  if (options.pgPool) {
    const store = new PgStore(options.pgPool);
    if (shouldInit) await store.init();
    return store;
  }
  const postgresUrl = options.postgresUrl ?? process.env.POSTGRES_URL ?? process.env.DATABASE_URL;
  if (postgresUrl && !options.databasePath) {
    const { Pool } = await import('pg');
    const { connectionString, ssl } = normalizePgConnectionString(postgresUrl);
    const pool = new Pool({
      connectionString,
      ...(ssl ? { ssl } : {}),
      max: 3,
      connectionTimeoutMillis: 10_000,
    });
    const store = new PgStore(pool, { ownsPool: true });
    if (shouldInit) await store.init();
    return store;
  }
  const sqliteDb = await openDatabase(options.databasePath ?? process.env.DATABASE_PATH ?? './data/votes.db');
  const store = new SqliteStore(sqliteDb);
  if (shouldInit) await store.init();
  return store;
}
