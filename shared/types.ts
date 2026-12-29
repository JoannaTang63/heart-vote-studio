export type Role = 'BOSS' | 'EMPLOYEE';
export type ElectionStatus = 'OPEN' | 'CLOSED';

export type ProjectIconKey =
  | 'cloud-bed'
  | 'film'
  | 'paw'
  | 'lunchbox'
  | 'palette'
  | 'leaf'
  | 'bear'
  | 'map'
  | 'headphones'
  | 'star-jar';

export type ProjectThemeKey = 'peach' | 'butter' | 'mint' | 'sky' | 'rose' | 'sage' | 'apricot' | 'lavender';

export interface PublicUser {
  id: number;
  username: string;
  name: string;
  department: string;
  role: Role;
}

export interface SupporterView {
  name: string;
  department: string;
}

export interface ProjectSeed {
  id: number;
  code: string;
  title: string;
  tagline: string;
  description: string;
  iconKey: ProjectIconKey;
  themeKey: ProjectThemeKey;
  sortOrder: number;
}

export interface ProjectView extends ProjectSeed {
  approvalCount: number;
  negativeCount: number;
  netScore: number;
  supporters: SupporterView[];
  myApproval: boolean;
  myNegativeCount: number;
}

export interface ElectionView {
  status: ElectionStatus;
  updatedAt: string;
}

export interface MyBallotSummary {
  approvalsUsed: number;
  approvalsRemaining: number;
  negativesUsed: number;
  negativesRemaining: number;
}

export interface AppState {
  user: PublicUser;
  election: ElectionView;
  me: MyBallotSummary;
  projects: ProjectView[];
}

export interface ApiErrorShape {
  error: {
    code: string;
    message: string;
  };
}
