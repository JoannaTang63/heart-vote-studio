import type { ProjectView } from '../shared/types';

export function firstCharacter(name: string): string {
  return Array.from(name.trim())[0] ?? '心';
}

export function avatarTone(name: string): number {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
  return hash % 6;
}

export function formatNetScore(score: number): string {
  if (score > 0) return `+${score}`;
  return String(score);
}

export function getTopProjects(projects: ProjectView[], limit = 3): ProjectView[] {
  return [...projects]
    .sort((a, b) => b.netScore - a.netScore || b.approvalCount - a.approvalCount || b.negativeCount - a.negativeCount || a.id - b.id)
    .slice(0, limit);
}

export function projectVibe(project: ProjectView): string {
  if (project.approvalCount === 0 && project.negativeCount === 0) return '等待发芽';
  if (project.approvalCount >= project.negativeCount + 2) return '小心心在冒泡';
  if (project.negativeCount > project.approvalCount) return '听见小声建议';
  return '观点在碰杯';
}
