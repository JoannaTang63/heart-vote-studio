import { createApp } from './app';

try {
  process.loadEnvFile('.env');
} catch {
  // .env 不存在时忽略，直接使用进程环境变量。
}

const port = Number(process.env.PORT ?? 3000);
const handle = await createApp();

if (!process.env.BOSS_INITIAL_PASSWORD || !process.env.EMPLOYEE_INITIAL_PASSWORD) {
  console.warn('[安全提醒] 当前未完整配置 BOSS_INITIAL_PASSWORD / EMPLOYEE_INITIAL_PASSWORD，仅可使用演示初始密码本地体验。');
}

const server = handle.app.listen(port, '0.0.0.0', () => {
  console.log(`心愿投票所已启动：http://localhost:${port}`);
});

let shuttingDown = false;
function shutdown(): void {
  if (shuttingDown) return;
  shuttingDown = true;

  const forceTimer = setTimeout(() => {
    void handle.close().finally(() => process.exit(0));
  }, 5000);
  forceTimer.unref();

  server.close(() => {
    clearTimeout(forceTimer);
    void handle.close().finally(() => process.exit(0));
  });

  // SSE 是长连接，先只关闭事件流，让普通在途请求自然完成后再关闭数据库。
  handle.closeEvents();
  server.closeIdleConnections?.();
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
