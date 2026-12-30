import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp, type AppHandle } from '../server/app';

let handlePromise: Promise<AppHandle> | undefined;

function getHandle(): Promise<AppHandle> {
  if (!handlePromise) {
    // 生产数据库的表结构与种子账号已通过迁移脚本一次性初始化，冷启动不重复建表。
    handlePromise = createApp({ pollingOnly: true, initStore: false }).catch((error) => {
      handlePromise = undefined;
      throw error;
    });
  }
  return handlePromise;
}

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  getHandle()
    .then((handle) => {
      handle.app(req as never, res as never);
    })
    .catch((error) => {
      console.error('Failed to initialize vote app:', error);
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
      }
      res.end(JSON.stringify({ error: { code: 'INIT_ERROR', message: '服务初始化失败，请稍后重试' } }));
    });
}
