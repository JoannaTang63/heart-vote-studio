import type { AppState, ElectionStatus, ProjectThemeKey, ProjectIconKey, PublicUser, SupporterView } from '../shared/types';
import type { Db } from './db/database';

export interface StateSnapshotRows {
  projectRows: ProjectRow[];
  approvalCounts: Array<{ project_id: number; count: number }>;
  negativeCounts: Array<{ project_id: number; total: number }>;
  supporterRows: Array<{ project_id: number; name: string; department: string }>;
  myApprovals: Array<{ project_id: number }>;
  myNegatives: Array<{ project_id: number; quantity: number }>;
  electionRow: { status: ElectionStatus; updated_at: string };
}

interface ProjectRow {
  id: number;
  code: string;
  title: string;
  tagline: string;
  description: string;
  icon_key: ProjectIconKey;
  theme_key: ProjectThemeKey;
  sort_order: number;
}

interface SupporterRow {
  project_id: number;
  name: string;
  department: string;
}

export function buildAppState(user: PublicUser, rows: StateSnapshotRows): AppState {
  const {
    projectRows,
    approvalCounts,
    negativeCounts,
    supporterRows,
    myApprovals,
    myNegatives,
    electionRow,
  } = rows;

  const approvalCountMap = new Map(approvalCounts.map((row) => [row.project_id, row.count]));
  const negativeCountMap = new Map(negativeCounts.map((row) => [row.project_id, row.total]));
  const myApprovalSet = new Set(myApprovals.map((row) => row.project_id));
  const myNegativeMap = new Map(myNegatives.map((row) => [row.project_id, row.quantity]));
  const supportersByProject = new Map<number, SupporterView[]>();

  for (const row of supporterRows) {
    const list = supportersByProject.get(row.project_id) ?? [];
    list.push({ name: row.name, department: row.department });
    supportersByProject.set(row.project_id, list);
  }

  let negativesUsed = 0;
  for (const row of myNegatives) negativesUsed += Number(row.quantity);

  const projects = projectRows.map((row) => {
    const approvalCount = approvalCountMap.get(row.id) ?? 0;
    const negativeCount = negativeCountMap.get(row.id) ?? 0;
    return {
      id: row.id,
      code: row.code,
      title: row.title,
      tagline: row.tagline,
      description: row.description,
      iconKey: row.icon_key,
      themeKey: row.theme_key,
      sortOrder: row.sort_order,
      approvalCount,
      negativeCount,
      netScore: approvalCount - negativeCount,
      supporters: supportersByProject.get(row.id) ?? [],
      myApproval: myApprovalSet.has(row.id),
      myNegativeCount: myNegativeMap.get(row.id) ?? 0,
    };
  });

  return {
    user,
    election: {
      status: electionRow.status,
      updatedAt: electionRow.updated_at,
    },
    me: {
      approvalsUsed: myApprovalSet.size,
      approvalsRemaining: 3 - myApprovalSet.size,
      negativesUsed,
      negativesRemaining: 3 - negativesUsed,
    },
    projects,
  };
}

export function getAppState(db: Db, user: PublicUser): AppState {
  const projectRows = db.prepare('SELECT * FROM projects ORDER BY sort_order ASC').all() as ProjectRow[];
  const approvalCounts = db.prepare('SELECT project_id, COUNT(*) AS count FROM approvals GROUP BY project_id').all() as Array<{ project_id: number; count: number }>;
  const negativeCounts = db.prepare('SELECT project_id, COALESCE(SUM(quantity), 0) AS total FROM negative_votes GROUP BY project_id').all() as Array<{ project_id: number; total: number }>;
  const supporterRows = db.prepare(`
    SELECT a.project_id, u.name, u.department
    FROM approvals a
    JOIN users u ON u.id = a.user_id
    ORDER BY a.created_at ASC, u.id ASC
  `).all() as SupporterRow[];
  const myApprovals = db.prepare('SELECT project_id FROM approvals WHERE user_id = ?').all(user.id) as Array<{ project_id: number }>;
  const myNegatives = db.prepare('SELECT project_id, quantity FROM negative_votes WHERE user_id = ?').all(user.id) as Array<{ project_id: number; quantity: number }>;
  const electionRow = db.prepare('SELECT status, updated_at FROM election WHERE id = 1').get() as { status: ElectionStatus; updated_at: string };

  return buildAppState(user, {
    projectRows,
    approvalCounts,
    negativeCounts,
    supporterRows,
    myApprovals,
    myNegatives,
    electionRow,
  });
}
