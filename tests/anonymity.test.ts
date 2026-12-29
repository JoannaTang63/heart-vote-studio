import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { describe, expect, it } from 'vitest';
import {
  CSRF_HEADERS,
  createTestContext,
  getState,
  loginAgent,
  projectOf,
  putApproval,
  putNegative,
  rawLogin,
} from './helpers';

function collectSseUntil(url: string, cookie: string, shouldStop: (text: string) => boolean, trigger: () => Promise<unknown>): Promise<string> {
  return new Promise((resolve, reject) => {
    let text = '';
    let settled = false;
    const parsed = new URL(url);
    const req = http.get(
      {
        hostname: parsed.hostname,
        port: parsed.port,
        path: parsed.pathname,
        headers: {
          Cookie: cookie,
          Accept: 'text/event-stream',
        },
      },
      (res) => {
        if (res.statusCode !== 200) {
          reject(new Error(`SSE 状态码异常：${res.statusCode}`));
          return;
        }
        res.setEncoding('utf8');
        res.on('data', (chunk: string) => {
          text += chunk;
          if (!settled && shouldStop(text)) {
            settled = true;
            req.destroy();
            resolve(text);
          }
        });
        res.on('error', (error) => {
          if (!settled) {
            settled = true;
            reject(error);
          }
        });
      },
    );
    req.on('error', (error) => {
      if (!settled) {
        settled = true;
        reject(error);
      }
    });
    setTimeout(() => {
      trigger().catch(reject);
    }, 120).unref();
    setTimeout(() => {
      if (!settled) {
        settled = true;
        req.destroy();
        reject(new Error(`等待 SSE 超时，已收到：${text}`));
      }
    }, 5000).unref();
  });
}

describe('否定匿名与实时同步边界', () => {
  it('纯否定投票者姓名与用户标识不出现在他人或老板的状态响应和 SSE 流中', async () => {
    const handle = await createTestContext();
    const anonymousVoter = await loginAgent(handle.app, 'employee12', 'Vote@2026');
    const observer = await loginAgent(handle.app, 'employee01', 'Vote@2026');
    const boss = await loginAgent(handle.app, 'boss', 'Boss@2026');
    const secretName = '程小鹿';

    const cookie = await rawLogin(handle.app, 'employee01', 'Vote@2026');
    const server = handle.app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    try {
      const port = (server.address() as AddressInfo).port;
      const ssePromise = collectSseUntil(
        `http://127.0.0.1:${port}/api/events`,
        cookie,
        (text) => text.includes('votes-changed'),
        async () => {
          const response = await putNegative(anonymousVoter, 4, 2);
          expect(response.status).toBe(200);
        },
      );
      const sseText = await ssePromise;
      expect(sseText).toContain('votes-changed');
      expect(sseText).not.toContain(secretName);
      expect(sseText).not.toContain('userId');
      expect(sseText).not.toContain('user_id');
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }

    await putNegative(anonymousVoter, 5, 1);
    const publicSupporter = await loginAgent(handle.app, 'employee11', 'Vote@2026');
    await putApproval(publicSupporter, 6, true);

    for (const viewer of [observer, boss]) {
      const response = await getState(viewer);
      expect(response.status).toBe(200);
      const raw = JSON.stringify(response.body);
      expect(raw).not.toContain(secretName);
      expect(raw).not.toContain('employee12');
      expect(raw).not.toContain('"userId"');
      expect(raw).not.toContain('"user_id"');
      expect(projectOf(response.body, 4).negativeCount).toBe(2);
      expect(projectOf(response.body, 5).negativeCount).toBe(1);
      expect(projectOf(response.body, 6).approvalCount).toBe(1);
      expect(projectOf(response.body, 6).supporters).toEqual([{ name: '白露白', department: '行政部' }]);
      expect(projectOf(response.body, 4).myNegativeCount).toBe(0);
    }

    const selfView = await getState(anonymousVoter);
    expect(projectOf(selfView.body, 4).myNegativeCount).toBe(2);
    expect(selfView.body.me.negativesUsed).toBe(3);

    expect((await observer.get('/api/admin/negative-votes')).status).toBe(404);
    expect((await boss.get('/api/admin/negative-votes')).status).toBe(404);
  });

  it('投票写入后向其他已连接用户广播不含身份的刷新事件', async () => {
    const handle = await createTestContext();
    const cookie = await rawLogin(handle.app, 'employee02', 'Vote@2026');
    const voter = await loginAgent(handle.app, 'employee03', 'Vote@2026');
    const server = handle.app.listen(0, '127.0.0.1');
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    try {
      const port = (server.address() as AddressInfo).port;
      const eventText = await collectSseUntil(
        `http://127.0.0.1:${port}/api/events`,
        cookie,
        (text) => text.includes('event: refresh'),
        async () => {
          await putApproval(voter, 9, true);
        },
      );
      expect(eventText).toContain('"type":"votes-changed"');
    } finally {
      server.closeAllConnections();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('健康检查公开可用且不泄露内部配置', async () => {
    const { app } = await createTestContext();
    const { default: request } = await import('supertest');
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ ok: true });
  });
});
