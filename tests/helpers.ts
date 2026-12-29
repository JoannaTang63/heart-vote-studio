import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';

type SuperAgentTest = ReturnType<typeof request.agent>;
import { afterEach } from 'vitest';

import { createApp, type AppHandle, type AppOptions } from '../server/app';

export const CSRF_HEADERS = {
  'X-Requested-With': 'XMLHttpRequest',
  Origin: 'http://localhost:5173',
};

const cleanups: Array<() => Promise<void>> = [];

afterEach(async () => {
  while (cleanups.length > 0) {
    const cleanup = cleanups.pop();
    await cleanup?.();
  }
});

export async function createTestContext(options: AppOptions = {}): Promise<AppHandle> {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'heart-vote-test-'));
  const handle = await createApp({
    databasePath: path.join(dir, 'votes.db'),
    ...options,
  });
  cleanups.push(async () => {
    await handle.close();
    rmSync(dir, { recursive: true, force: true });
  });
  return handle;
}

export async function loginAgent(app: AppHandle['app'], username: string, password: string): Promise<SuperAgentTest> {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/login').set(CSRF_HEADERS).send({ username, password });
  if (response.status !== 200) {
    throw new Error(`测试登录失败 ${username}: ${response.status} ${response.text}`);
  }
  return agent;
}

export async function rawLogin(app: AppHandle['app'], username: string, password: string): Promise<string> {
  const response = await request(app).post('/api/auth/login').set(CSRF_HEADERS).send({ username, password });
  if (response.status !== 200) {
    throw new Error(`测试登录失败 ${username}: ${response.status}`);
  }
  const cookies = response.headers['set-cookie'] as unknown as string[];
  const sessionCookie = cookies.find((item) => item.startsWith('vote_session='));
  if (!sessionCookie) throw new Error('登录响应未设置 vote_session Cookie');
  return sessionCookie.split(';')[0];
}

export function putApproval(agent: SuperAgentTest, projectId: number | string, approved: boolean) {
  return agent.put(`/api/projects/${projectId}/approval`).set(CSRF_HEADERS).send({ approved });
}

export function putNegative(agent: SuperAgentTest, projectId: number | string, quantity: unknown) {
  return agent.put(`/api/projects/${projectId}/negative`).set(CSRF_HEADERS).send({ quantity });
}

export function getState(agent: SuperAgentTest) {
  return agent.get('/api/state');
}

export function projectOf(body: { projects: Array<{ id: number }> }, id: number) {
  const found = body.projects.find((project) => project.id === id);
  if (!found) throw new Error(`响应中找不到项目 ${id}`);
  return found as Record<string, any>;
}
