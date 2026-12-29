import { AppError } from '../errors';
import type { ElectionStatus } from '../../shared/types';
import type { Db } from '../db/database';
import { withImmediateTransaction } from '../db/database';

function assertProjectOpenForVoting(db: Db, projectId: number): void {
  const election = db.prepare('SELECT status FROM election WHERE id = 1').get() as { status: ElectionStatus } | undefined;
  if (!election || election.status !== 'OPEN') {
    throw new AppError(409, 'VOTING_CLOSED', '投票已截止，当前仅可查看结果');
  }
  const project = db.prepare('SELECT id FROM projects WHERE id = ?').get(projectId);
  if (!project) {
    throw new AppError(404, 'PROJECT_NOT_FOUND', '这个项目不存在哦');
  }
}

export function setApproval(db: Db, userId: number, projectId: number, approved: boolean): void {
  withImmediateTransaction(db, () => {
    assertProjectOpenForVoting(db, projectId);

    if (!approved) {
      db.prepare('DELETE FROM approvals WHERE user_id = ? AND project_id = ?').run(userId, projectId);
      return;
    }

    const existing = db.prepare('SELECT 1 FROM approvals WHERE user_id = ? AND project_id = ?').get(userId, projectId);
    if (existing) return;

    const row = db.prepare('SELECT COUNT(*) AS count FROM approvals WHERE user_id = ?').get(userId) as { count: number };
    if (row.count >= 3) {
      throw new AppError(409, 'APPROVAL_LIMIT', '3 张赞同票用完啦，先收回一颗小心心再改投吧');
    }

    db.prepare('INSERT INTO approvals (user_id, project_id, created_at) VALUES (?, ?, ?)').run(
      userId,
      projectId,
      new Date().toISOString(),
    );
  });
}

export function setNegative(db: Db, userId: number, projectId: number, quantity: number): void {
  withImmediateTransaction(db, () => {
    assertProjectOpenForVoting(db, projectId);

    if (quantity === 0) {
      db.prepare('DELETE FROM negative_votes WHERE user_id = ? AND project_id = ?').run(userId, projectId);
      return;
    }

    const otherRow = db
      .prepare('SELECT COALESCE(SUM(quantity), 0) AS total FROM negative_votes WHERE user_id = ? AND project_id <> ?')
      .get(userId, projectId) as { total: number };
    if (otherRow.total + quantity > 3) {
      throw new AppError(409, 'NEGATIVE_LIMIT', '否定票一共只有 3 张哦，请先收回一些再投');
    }

    db.prepare(`
      INSERT INTO negative_votes (user_id, project_id, quantity)
      VALUES (?, ?, ?)
      ON CONFLICT(user_id, project_id) DO UPDATE SET quantity = excluded.quantity
    `).run(userId, projectId, quantity);
  });
}

export function clearMyVotes(db: Db, userId: number): void {
  withImmediateTransaction(db, () => {
    const election = db.prepare('SELECT status FROM election WHERE id = 1').get() as { status: ElectionStatus } | undefined;
    if (!election || election.status !== 'OPEN') {
      throw new AppError(409, 'VOTING_CLOSED', '投票已截止，当前仅可查看结果');
    }
    db.prepare('DELETE FROM approvals WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM negative_votes WHERE user_id = ?').run(userId);
  });
}

export function setElectionStatus(db: Db, status: ElectionStatus): void {
  withImmediateTransaction(db, () => {
    db.prepare('UPDATE election SET status = ?, updated_at = ? WHERE id = 1').run(status, new Date().toISOString());
  });
}
