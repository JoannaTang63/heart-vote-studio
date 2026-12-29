import { existsSync } from 'node:fs';
import path from 'node:path';
import { randomBytes, randomUUID } from 'node:crypto';
import express, { type Express, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import { z } from 'zod';
import {
  SESSION_COOKIE,
  SESSION_TTL_MS,
  clearSessionCookie,
  createAttachUser,
  getSessionToken,
  requireAuth,
  requireBoss,
  setSessionCookie,
  toPublicUser,
} from './auth';
import { type Db, openDatabase } from './db/database';
import { seedDatabase } from './db/seed';
import { AppError } from './errors';
import { hashPassword, hashToken, verifyDummyPassword, verifyPassword } from './security/passwords';
import { getAppState } from './state';
import { clearMyVotes, setApproval, setElectionStatus, setNegative } from './services/voting';
import { SseHub } from './realtime/sseHub';

export interface AppOptions {
  databasePath?: string;
  allowedOrigins?: string[];
  loginRateLimitMax?: number;
  loginRateLimitWindowMs?: number;
  cookieSecure?: boolean;
  clientDistPath?: string;
}

export interface AppHandle {
  app: Express;
  db: Db;
  closeEvents: () => void;
  close: () => Promise<void>;
}

const loginSchema = z.object({
  username: z.string().trim().min(1).max(64),
  password: z.string().min(1).max(128),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(8).max(128),
}).strict();

const approvalSchema = z.object({
  approved: z.boolean(),
}).strict();

const negativeSchema = z.object({
  quantity: z.number().int().min(0).max(3),
}).strict();

const electionSchema = z.object({
  status: z.enum(['OPEN', 'CLOSED']),
}).strict();

const projectIdSchema = z.string().regex(/^[1-9]\d*$/).transform(Number);

function route(handler: (req: Request, res: Response) => unknown | Promise<unknown>): RequestHandler {
  return (req, res, next) => {
    Promise.resolve()
      .then(() => handler(req, res))
      .catch(next);
  };
}

function parseProjectId(raw: string): number {
  const result = projectIdSchema.safeParse(raw);
  if (!result.success) throw new AppError(400, 'INVALID_PROJECT_ID', '项目编号格式不正确');
  return result.data;
}

function parseCookiesTokenHash(req: Request): string | undefined {
  const token = getSessionToken(req);
  return token ? hashToken(token) : undefined;
}

export async function createApp(options: AppOptions = {}): Promise<AppHandle> {
  const db = openDatabase(options.databasePath ?? process.env.DATABASE_PATH ?? './data/votes.db');
  await seedDatabase(db);

  const app = express();
  const hub = new SseHub();
  let closed = false;

  const cookieSecure = options.cookieSecure ?? process.env.COOKIE_SECURE === 'true';
  const allowedOrigins = new Set(
    options.allowedOrigins ?? [
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      ...(process.env.ALLOWED_ORIGINS?.split(',').map((item) => item.trim()).filter(Boolean) ?? []),
    ],
  );
  const rateWindowMs = options.loginRateLimitWindowMs ?? 5 * 60 * 1000;
  const rateMax = options.loginRateLimitMax ?? 8;
  const ipRateMax = Math.max(rateMax * 4, 30);
  const failuresByUser = new Map<string, number[]>();
  const failuresByIp = new Map<string, number[]>();

  function activeTimestamps(list: number[] | undefined, now: number): number[] {
    return (list ?? []).filter((timestamp) => now - timestamp < rateWindowMs);
  }

  function pruneRateEntries(): void {
    const now = Date.now();
    for (const [key, list] of failuresByUser) {
      const active = activeTimestamps(list, now);
      if (active.length === 0) failuresByUser.delete(key);
      else failuresByUser.set(key, active);
    }
    for (const [key, list] of failuresByIp) {
      const active = activeTimestamps(list, now);
      if (active.length === 0) failuresByIp.delete(key);
      else failuresByIp.set(key, active);
    }
  }

  function csrfGuard(req: Request, _res: Response, next: NextFunction): void {
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') {
      next();
      return;
    }
    if (req.get('X-Requested-With') !== 'XMLHttpRequest') {
      next(new AppError(403, 'CSRF_REJECTED', '请求校验未通过，请刷新页面后重试'));
      return;
    }
    const origin = req.get('Origin');
    if (origin) {
      let originHost: string | null = null;
      try {
        const parsedOrigin = new URL(origin);
        if (parsedOrigin.protocol === 'http:' || parsedOrigin.protocol === 'https:') {
          originHost = parsedOrigin.host.toLowerCase();
        }
      } catch {
        originHost = null;
      }
      const requestHost = (req.get('host') ?? '').toLowerCase();
      if (!originHost || (originHost !== requestHost && !allowedOrigins.has(origin))) {
        next(new AppError(403, 'CSRF_REJECTED', '请求来源不受信任'));
        return;
      }
    }
    next();
  }

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use('/api', csrfGuard, express.json({ limit: '32kb' }), createAttachUser(db));

  app.get('/api/health', (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ ok: true });
  });

  app.post('/api/auth/login', route(async (req, res) => {
    pruneRateEntries();
    const input = loginSchema.parse(req.body ?? {});
    const now = Date.now();
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const userKey = `${ip}|${input.username.toLowerCase()}`;
    const userFailures = activeTimestamps(failuresByUser.get(userKey), now);
    const ipFailures = activeTimestamps(failuresByIp.get(ip), now);

    if (userFailures.length >= rateMax || ipFailures.length >= ipRateMax) {
      throw new AppError(429, 'LOGIN_RATE_LIMITED', '尝试次数有点多啦，请几分钟后再试');
    }

    const userRow = db.prepare(`
      SELECT id, username, password_hash, name, department, role
      FROM users
      WHERE username = ? AND active = 1
    `).get(input.username) as {
      id: number;
      username: string;
      password_hash: string;
      name: string;
      department: string;
      role: 'BOSS' | 'EMPLOYEE';
    } | undefined;

    const passwordOk = userRow
      ? await verifyPassword(input.password, userRow.password_hash)
      : await verifyDummyPassword(input.password);

    if (!userRow || !passwordOk) {
      userFailures.push(now);
      ipFailures.push(now);
      failuresByUser.set(userKey, userFailures);
      failuresByIp.set(ip, ipFailures);
      throw new AppError(401, 'INVALID_CREDENTIALS', '账号或密码错误');
    }

    failuresByUser.delete(userKey);
    db.prepare('DELETE FROM sessions WHERE expires_at <= ?').run(now);
    const previousTokenHash = parseCookiesTokenHash(req);
    if (previousTokenHash) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(previousTokenHash);
    }

    const token = randomBytes(32).toString('base64url');
    const tokenHash = hashToken(token);
    db.prepare(`
      INSERT INTO sessions (id, token_hash, user_id, expires_at, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(randomUUID(), tokenHash, userRow.id, now + SESSION_TTL_MS, now);

    setSessionCookie(res, token, cookieSecure);
    res.json({ user: toPublicUser(userRow) });
  }));

  app.post('/api/auth/logout', route((req, res) => {
    const tokenHash = parseCookiesTokenHash(req);
    if (tokenHash) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    clearSessionCookie(res, cookieSecure);
    res.json({ ok: true });
  }));

  app.get('/api/auth/me', requireAuth, route((req, res) => {
    res.set('Cache-Control', 'no-store').json({ user: req.authUser });
  }));

  app.post('/api/auth/password', requireAuth, route(async (req, res) => {
    const input = passwordSchema.parse(req.body ?? {});
    const user = req.authUser!;
    const row = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(user.id) as { password_hash: string } | undefined;
    if (!row || !(await verifyPassword(input.currentPassword, row.password_hash))) {
      throw new AppError(400, 'PASSWORD_MISMATCH', '当前密码不正确');
    }

    const newHash = await hashPassword(input.newPassword);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(newHash, user.id);
    const currentTokenHash = parseCookiesTokenHash(req);
    if (currentTokenHash) {
      db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?').run(user.id, currentTokenHash);
    }
    res.status(204).end();
  }));

  app.get('/api/state', requireAuth, route((req, res) => {
    res.set('Cache-Control', 'no-store').json(getAppState(db, req.authUser!));
  }));

  app.put('/api/projects/:id/approval', requireAuth, route((req, res) => {
    const projectId = parseProjectId(String(req.params.id));
    const input = approvalSchema.parse(req.body ?? {});
    setApproval(db, req.authUser!.id, projectId, input.approved);
    hub.broadcast();
    res.set('Cache-Control', 'no-store').json(getAppState(db, req.authUser!));
  }));

  app.put('/api/projects/:id/negative', requireAuth, route((req, res) => {
    const projectId = parseProjectId(String(req.params.id));
    const input = negativeSchema.parse(req.body ?? {});
    setNegative(db, req.authUser!.id, projectId, input.quantity);
    hub.broadcast();
    res.set('Cache-Control', 'no-store').json(getAppState(db, req.authUser!));
  }));

  app.delete('/api/votes/me', requireAuth, route((req, res) => {
    clearMyVotes(db, req.authUser!.id);
    hub.broadcast();
    res.set('Cache-Control', 'no-store').json(getAppState(db, req.authUser!));
  }));

  app.patch('/api/admin/election', requireAuth, requireBoss, route((req, res) => {
    const input = electionSchema.parse(req.body ?? {});
    setElectionStatus(db, input.status);
    hub.broadcast();
    res.set('Cache-Control', 'no-store').json(getAppState(db, req.authUser!));
  }));

  app.get('/api/events', requireAuth, (req, res) => {
    hub.add(res);
    const cleanup = () => hub.remove(res);
    req.on('close', cleanup);
    res.on('close', cleanup);
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND', message: '接口不存在' } });
  });

  const clientDist = path.resolve(options.clientDistPath ?? path.join(process.cwd(), 'dist'));
  const indexFile = path.join(clientDist, 'index.html');
  app.use(express.static(clientDist, { index: false }));
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api') && existsSync(indexFile)) {
      res.sendFile(indexFile);
      return;
    }
    next();
  });

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    void _next;
    if (err instanceof AppError) {
      res.status(err.status).json({ error: { code: err.code, message: err.message } });
      return;
    }
    if (err instanceof z.ZodError) {
      res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: '输入格式不正确，请检查账号、密码或票数' } });
      return;
    }
    if (err && typeof err === 'object' && 'type' in err && err.type === 'entity.too.large') {
      res.status(413).json({ error: { code: 'PAYLOAD_TOO_LARGE', message: '请求内容过大' } });
      return;
    }
    if (err instanceof SyntaxError) {
      res.status(400).json({ error: { code: 'INVALID_JSON', message: '请求 JSON 格式不正确' } });
      return;
    }
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: '服务器开小差了，请稍后再试' } });
  });

  let eventsClosed = false;
  const closeEvents = () => {
    if (eventsClosed) return;
    eventsClosed = true;
    hub.close();
  };

  return {
    app,
    db,
    closeEvents,
    async close() {
      if (closed) return;
      closed = true;
      closeEvents();
      if (db.open) db.close();
    },
  };
}

export { SESSION_COOKIE };
