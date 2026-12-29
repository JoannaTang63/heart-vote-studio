import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server/app';

const tempDir = mkdtempSync(path.join(os.tmpdir(), 'heart-vote-e2e-'));
process.env.BOSS_INITIAL_PASSWORD = 'Boss@2026';
process.env.EMPLOYEE_INITIAL_PASSWORD = 'Vote@2026';

const handle = await createApp({
  databasePath: path.join(tempDir, 'votes.db'),
});

const server = handle.app.listen(3100, '127.0.0.1', () => {
  console.log('E2E server ready on http://127.0.0.1:3100');
});

let closing = false;
async function shutdown(): Promise<void> {
  if (closing) return;
  closing = true;
  server.close(async () => {
    await handle.close();
    rmSync(tempDir, { recursive: true, force: true });
    process.exit(0);
  });
  server.closeAllConnections();
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGTERM', () => void shutdown());
process.on('SIGINT', () => void shutdown());
