import { PGlite } from '@electric-sql/pglite';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { createApp, type AppHandle } from '../server/app';
import type { PgClientLike, PgPoolLike, PgResultLike } from '../server/store';

const CSRF_HEADERS = {
  'X-Requested-With': 'XMLHttpRequest',
  Origin: 'http://localhost:5173',
};

/**
 * PGlite 只有单条连接，这里用一把互斥锁把“连接 + 事务”串行化，
 * 以便 PgStore 里的 BEGIN/COMMIT 不会被 Promise.all 并发查询打断。
 */
class SerialPgPool implements PgPoolLike {
  private tail: Promise<void> = Promise.resolve();

  constructor(private readonly db: PGlite) {}

  private async acquire(): Promise<() => void> {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const previous = this.tail;
    this.tail = previous.then(() => gate);
    await previous;
    return release;
  }

  private async run(text: string, params?: unknown[]): Promise<PgResultLike> {
    const result = await this.db.query(text, params as unknown[] | undefined);
    return {
      rows: result.rows as Record<string, unknown>[],
      rowCount: result.affectedRows ?? result.rows.length,
    };
  }

  query(text: string, params?: unknown[]): Promise<PgResultLike> {
    return this.acquire().then(async (release) => {
      try {
        return await this.run(text, params);
      } finally {
        release();
      }
    });
  }

  async connect(): Promise<PgClientLike> {
    const release = await this.acquire();
    let released = false;
    return {
      query: (text, params) => this.run(text, params),
      release: () => {
        if (released) return;
        released = true;
        release();
      },
    };
  }

  async end(): Promise<void> {
    await this.db.close();
  }
}

type SuperAgentTest = ReturnType<typeof request.agent>;

function login(app: AppHandle['app'], username: string, password: string): SuperAgentTest {
  const agent = request.agent(app);
  return agent;
}

async function loginOk(agent: SuperAgentTest, username: string, password: string): Promise<void> {
  const response = await agent.post('/api/auth/login').set(CSRF_HEADERS).send({ username, password });
  expect(response.status, `登录失败 ${username}: ${response.text}`).toBe(200);
}

describe('Postgres 存储层（PGlite 真实 Postgres 引擎）', () => {
  let handle: AppHandle;
  let pool: SerialPgPool;

  beforeAll(async () => {
    delete process.env.POSTGRES_URL;
    delete process.env.DATABASE_URL;
    const db = new PGlite();
    await db.waitReady;
    pool = new SerialPgPool(db);
    handle = await createApp({ pgPool: pool, cookieSecure: false });
  });

  afterAll(async () => {
    await handle?.close();
  });

  it('初始化可重复执行且种子数据幂等', async () => {
    const first = await handle.store.getState({
      id: 1, username: 'boss', name: '周予安', department: '经营管理部', role: 'BOSS',
    });
    expect(first.projects).toHaveLength(10);
    expect(first.election.status).toBe('OPEN');

    // 再次 init 不应重复插入用户或项目
    await handle.store.init();
    const again = await handle.store.getState(first.user);
    expect(again.projects).toHaveLength(10);
    expect(again.user.username).toBe('boss');
  });

  it('完整投票链路：实名赞同 + 匿名否定 + 截止/重开', async () => {
    const boss = login(handle.app, 'boss', 'Boss@2026');
    await loginOk(boss, 'boss', 'Boss@2026');

    const alice = login(handle.app, 'employee01', 'Vote@2026');
    await loginOk(alice, 'employee01', 'Vote@2026');

    const bob = login(handle.app, 'employee02', 'Vote@2026');
    await loginOk(bob, 'employee02', 'Vote@2026');

    const carol = login(handle.app, 'employee03', 'Vote@2026');
    await loginOk(carol, 'employee03', 'Vote@2026');

    // employee01、employee02 实名赞同 p1；employee03 给 p2 两票匿名否定
    expect((await alice.put('/api/projects/1/approval').set(CSRF_HEADERS).send({ approved: true })).status).toBe(200);
    expect((await bob.put('/api/projects/1/approval').set(CSRF_HEADERS).send({ approved: true })).status).toBe(200);
    expect((await carol.put('/api/projects/2/negative').set(CSRF_HEADERS).send({ quantity: 2 })).status).toBe(200);

    const stateResponse = await alice.get('/api/state');
    expect(stateResponse.status).toBe(200);
    const p1 = stateResponse.body.projects.find((p: { id: number }) => p.id === 1);
    expect(p1.approvalCount).toBe(2);
    expect(p1.supporters.map((s: { name: string }) => s.name)).toEqual(['林小满', '陈星野']);

    const p2 = stateResponse.body.projects.find((p: { id: number }) => p.id === 2);
    expect(p2.negativeCount).toBe(2);

    // 匿名否定只公开汇总：连 BOSS 拿到的 state 里也不出现投票人姓名
    const bossState = await boss.get('/api/state');
    const p2ForBoss = bossState.body.projects.find((p: { id: number }) => p.id === 2);
    expect(p2ForBoss.negativeCount).toBe(2);
    expect(JSON.stringify(bossState.body)).not.toContain('苏桃桃');
    expect(p2ForBoss).not.toHaveProperty('negativeVoters');

    // 超出 3 票上限被拒绝
    expect((await carol.put('/api/projects/3/negative').set(CSRF_HEADERS).send({ quantity: 4 })).status).toBe(400);

    // BOSS 截止投票后写入被拒
    expect((await boss.patch('/api/admin/election').set(CSRF_HEADERS).send({ status: 'CLOSED' })).status).toBe(200);
    expect((await alice.put('/api/projects/3/approval').set(CSRF_HEADERS).send({ approved: true })).status).toBe(409);

    // 重开后恢复写入
    expect((await boss.patch('/api/admin/election').set(CSRF_HEADERS).send({ status: 'OPEN' })).status).toBe(200);
    expect((await alice.put('/api/projects/3/approval').set(CSRF_HEADERS).send({ approved: true })).status).toBe(200);
  });

  it('清空我的投票后不再计入汇总', async () => {
    const carol = login(handle.app, 'employee03', 'Vote@2026');
    await loginOk(carol, 'employee03', 'Vote@2026');

    expect((await carol.delete('/api/votes/me').set(CSRF_HEADERS)).status).toBe(200);

    const state = await carol.get('/api/state');
    const p2 = state.body.projects.find((p: { id: number }) => p.id === 2);
    expect(p2.negativeCount).toBe(0);
    const p1 = state.body.projects.find((p: { id: number }) => p.id === 1);
    expect(p1.supporters.map((s: { name: string }) => s.name)).toEqual(['林小满', '陈星野']);
  });
});
