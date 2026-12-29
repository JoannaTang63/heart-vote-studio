import type { Db } from './database';
import { PROJECT_SEEDS, SEED_USERS } from '../seed/projects';
import { hashPassword } from '../security/passwords';

export async function seedDatabase(db: Db): Promise<void> {
  const upsertProject = db.prepare(`
    INSERT INTO projects (id, code, title, tagline, description, icon_key, theme_key, sort_order)
    VALUES (@id, @code, @title, @tagline, @description, @iconKey, @themeKey, @sortOrder)
    ON CONFLICT(id) DO UPDATE SET
      code = excluded.code,
      title = excluded.title,
      tagline = excluded.tagline,
      description = excluded.description,
      icon_key = excluded.icon_key,
      theme_key = excluded.theme_key,
      sort_order = excluded.sort_order
  `);

  for (const project of PROJECT_SEEDS) {
    upsertProject.run(project);
  }
  db.prepare("INSERT OR IGNORE INTO election(id, status, updated_at) VALUES (1, 'OPEN', ?)").run(new Date().toISOString());

  const existingUser = db.prepare('SELECT id FROM users WHERE username = ?');
  const insertUser = db.prepare(`
    INSERT INTO users (username, password_hash, name, department, role, active, created_at)
    VALUES (?, ?, ?, ?, ?, 1, ?)
  `);

  for (const seedUser of SEED_USERS) {
    const found = existingUser.get(seedUser.username);
    if (found) continue;
    const password = process.env[seedUser.passwordEnv] || seedUser.defaultPassword;
    const passwordHash = await hashPassword(password);
    insertUser.run(seedUser.username, passwordHash, seedUser.name, seedUser.department, seedUser.role, new Date().toISOString());
  }
}
