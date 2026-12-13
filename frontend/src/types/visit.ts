export type Segment = "B2G" | "B2B";
export type VisitStatus = "NOT_VISITED" | "VISITED";
export type UserRole = "supervisor" | "sales";

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: UserRole;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: string;
  expiresIn: number;
  user: AuthUser;
}

export interface Activity {
  id: string;
  entityId: string;
  entityName: string;
  entityType: string;
  region: string;
  segment: Segment;
  salesName: string;
  visitDate: string; // YYYY-MM-DD
  status: VisitStatus;
  notes: string | null;
  visitedAt: string | null;
  createdBy: number;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface ActivitySummary {
  total: number;
  visited: number;
  notVisited: number;
}

export interface ActivityListResponse {
  data: Activity[];
  summary: ActivitySummary;
  meta: {
    filters: {
      segment: Segment | null;
      status: VisitStatus | null;
      from: string | null;
      to: string | null;
      search: string | null;
      sales: string | null;
    };
  };
}

export interface EntityOption {
  id: string;
  name: string;
  type: string;
  segment: Segment;
  region: string;
  source: "master" | "history";
  needsDisambiguation: boolean;
  displayLabel: string;
}

export interface EntityListResponse {
  data: EntityOption[];
  meta: {
    source: "master" | "history" | "empty";
    total: number;
  };
}

export interface ActivityFilters {
  segment: "" | Segment;
  status: "" | VisitStatus;
  from: string;
  to: string;
  search: string;
  sales: string;
}

export interface MasterEntity {
  id: string;
  name: string;
  type: string;
  segment: Segment;
  region: string;
  isActive: boolean;
  createdAt: string | null;
  updatedAt: string | null;
}

export interface MasterEntityListResponse {
  data: MasterEntity[];
  meta: {
    total: number;
    active: number;
    inactive: number;
  };
}

export interface SalesAccount {
  id: number;
  name: string;
  email: string;
  role: "sales";
  isActive: boolean;
  activitiesCount: number;
  visitedCount: number;
  createdAt: string | null;
}

export interface SalesAccountListResponse {
  data: SalesAccount[];
  meta: {
    total: number;
  };
}
