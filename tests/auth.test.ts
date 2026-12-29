import request from 'supertest';
import { describe, expect, it } from 'vitest';
import {
  CSRF_HEADERS,
  createTestContext,
  getState,
  loginAgent,
} from './helpers';

describe('认证、会话与请求安全', () => {
  it('使用预置账号密码登录并设置 HttpOnly 会话 Cookie', async () => {
    const { app } = await createTestContext();
    const response = await request(app)
      .post('/api/auth/login')
      .set(CSRF_HEADERS)
      .send({ username: 'boss', password: 'Boss@2026' });

    expect(response.status).toBe(200);
    expect(response.body.user).toMatchObject({ username: 'boss', role: 'BOSS' });
    const cookies = response.headers['set-cookie'] as unknown as string[];
    expect(cookies.some((cookie) => cookie.includes('vote_session=') && cookie.includes('HttpOnly') && cookie.includes('SameSite=Lax'))).toBe(true);

    const cookiePair = cookies[0].split(';')[0];
    const state = await request(app).get('/api/state').set('Cookie', cookiePair);
    expect(state.status).toBe(200);
    expect(state.body.user.username).toBe('boss');
  });

  it('错误账号或密码返回统一文案，不泄露账号是否存在', async () => {
    const { app } = await createTestContext();
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .set(CSRF_HEADERS)
      .send({ username: 'employee01', password: 'wrong-password' });
    const missingUser = await request(app)
      .post('/api/auth/login')
      .set(CSRF_HEADERS)
      .send({ username: 'nobody-here', password: 'wrong-password' });

    expect(wrongPassword.status).toBe(401);
    expect(missingUser.status).toBe(401);
    expect(wrongPassword.body).toEqual(missingUser.body);
    expect(wrongPassword.body.error.message).toBe('账号或密码错误');
  });

  it('写接口要求自定义 CSRF 头并拒绝不可信 Origin', async () => {
    const { app } = await createTestContext();
    const noHeader = await request(app)
      .post('/api/auth/login')
      .send({ username: 'boss', password: 'Boss@2026' });
    expect(noHeader.status).toBe(403);
    expect(noHeader.body.error.code).toBe('CSRF_REJECTED');

    const evilOrigin = await request(app)
      .post('/api/auth/login')
      .set('X-Requested-With', 'XMLHttpRequest')
      .set('Origin', 'https://evil.example')
      .send({ username: 'boss', password: 'Boss@2026' });
    expect(evilOrigin.status).toBe(403);

    const agent = await loginAgent(app, 'employee01', 'Vote@2026');
    const writeWithoutCsrf = await agent.put('/api/projects/1/approval').send({ approved: true });
    expect(writeWithoutCsrf.status).toBe(403);
  });

  it('未登录访问状态、SSE 和投票接口均返回 401', async () => {
    const { app } = await createTestContext();
    expect((await request(app).get('/api/state')).status).toBe(401);
    expect((await request(app).get('/api/events')).status).toBe(401);
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    expect(
      (
        await request(app)
          .put('/api/projects/1/approval')
          .set(CSRF_HEADERS)
          .send({ approved: true })
      ).status,
    ).toBe(401);
  });

  it('登出后服务端会话立即失效', async () => {
    const { app } = await createTestContext();
    const agent = await loginAgent(app, 'employee01', 'Vote@2026');
    expect((await getState(agent)).status).toBe(200);

    const logout = await agent.post('/api/auth/logout').set(CSRF_HEADERS);
    expect(logout.status).toBe(200);
    expect((await getState(agent)).status).toBe(401);
  });

  it('修改密码后保留当前会话并吊销其他设备会话', async () => {
    const { app } = await createTestContext();
    const deviceA = await loginAgent(app, 'employee06', 'Vote@2026');
    const deviceB = await loginAgent(app, 'employee06', 'Vote@2026');

    const wrongCurrent = await deviceA
      .post('/api/auth/password')
      .set(CSRF_HEADERS)
      .send({ currentPassword: 'bad-current', newPassword: 'NewPass@2026' });
    expect(wrongCurrent.status).toBe(400);

    const changed = await deviceA
      .post('/api/auth/password')
      .set(CSRF_HEADERS)
      .send({ currentPassword: 'Vote@2026', newPassword: 'NewPass@2026' });
    expect(changed.status).toBe(204);

    expect((await getState(deviceA)).status).toBe(200);
    expect((await getState(deviceB)).status).toBe(401);
    await expect(loginAgent(app, 'employee06', 'Vote@2026')).rejects.toThrow();
    const fresh = await loginAgent(app, 'employee06', 'NewPass@2026');
    expect((await getState(fresh)).status).toBe(200);
  });

  it('连续登录失败触发限流，正确密码也不会立即放行', async () => {
    const { app } = await createTestContext({ loginRateLimitMax: 3, loginRateLimitWindowMs: 60_000 });
    for (let index = 0; index < 3; index += 1) {
      const response = await request(app)
        .post('/api/auth/login')
        .set(CSRF_HEADERS)
        .send({ username: 'employee07', password: 'bad-pass' });
      expect(response.status).toBe(401);
    }

    const limited = await request(app)
      .post('/api/auth/login')
      .set(CSRF_HEADERS)
      .send({ username: 'employee07', password: 'Vote@2026' });
    expect(limited.status).toBe(429);
    expect(limited.body.error.code).toBe('LOGIN_RATE_LIMITED');
  });

  it('TLS 终止代理后 Host 一致的 https Origin 可正常写入，并返回基础安全响应头', async () => {
    const { app } = await createTestContext();
    const response = await request(app)
      .post('/api/auth/login')
      .set('Host', 'vote.example.com')
      .set('Origin', 'https://vote.example.com')
      .set('X-Requested-With', 'XMLHttpRequest')
      .send({ username: 'boss', password: 'Boss@2026' });

    expect(response.status).toBe(200);
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-frame-options']).toBe('DENY');
    expect(response.headers['referrer-policy']).toBe('same-origin');
  });

  it('客户端传入 role 字段不会把自己提升为老板', async () => {
    const { app } = await createTestContext();
    const response = await request(app)
      .post('/api/auth/login')
      .set(CSRF_HEADERS)
      .send({ username: 'employee02', password: 'Vote@2026', role: 'BOSS' });
    expect(response.status).toBe(200);
    expect(response.body.user.role).toBe('EMPLOYEE');

    const agent = await loginAgent(app, 'employee02', 'Vote@2026');
    const forbidden = await agent
      .patch('/api/admin/election')
      .set(CSRF_HEADERS)
      .send({ status: 'CLOSED' });
    expect(forbidden.status).toBe(403);
  });
});
