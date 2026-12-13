import type {
  Activity,
  ActivityFilters,
  ActivityListResponse,
  AuthUser,
  EntityListResponse,
  LoginResponse,
  MasterEntity,
  MasterEntityListResponse,
  SalesAccount,
  SalesAccountListResponse,
  Segment,
  VisitStatus,
} from "@/types/visit";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://127.0.0.1:8000/api";

const TOKEN_KEY = "visitflow_jwt_token";
const USER_KEY = "visitflow_user";

export class ApiRequestError extends Error {
  status: number;
  fieldErrors: Record<string, string[]>;

  constructor(message: string, status: number, fieldErrors: Record<string, string[]> = {}) {
    super(message);
    this.name = "ApiRequestError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): AuthUser | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
}

export function setStoredSession(token: string, user: AuthUser): void {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_KEY, token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(user));
}

export function clearStoredSession(): void {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  requireAuth = true
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");
  if (options.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  if (requireAuth) {
    const token = getStoredToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch (err) {
    if (
      options.signal?.aborted ||
      (err instanceof Error && err.name === "AbortError")
    ) {
      throw err;
    }
    throw new ApiRequestError(
      "Tidak dapat terhubung ke server API. Pastikan backend Laravel sedang berjalan.",
      0
    );
  }

  const text = await response.text();
  let payload: Record<string, unknown> = {};
  if (text) {
    try {
      payload = JSON.parse(text) as Record<string, unknown>;
    } catch {
      payload = {};
    }
  }

  if (!response.ok) {
    if (response.status === 401 && requireAuth) {
      clearStoredSession();
    }
    const message =
      typeof payload.message === "string" && payload.message.length > 0
        ? payload.message
        : `Permintaan gagal (kode ${response.status}).`;
    const fieldErrors =
      payload.errors && typeof payload.errors === "object"
        ? (payload.errors as Record<string, string[]>)
        : {};
    throw new ApiRequestError(message, response.status, fieldErrors);
  }

  return payload as T;
}

export async function login(email: string, password: string): Promise<LoginResponse> {
  const res = await request<LoginResponse>(
    "/auth/login",
    {
      method: "POST",
      body: JSON.stringify({ email, password }),
    },
    false
  );
  setStoredSession(res.accessToken, res.user);
  return res;
}

export async function fetchMe(): Promise<{ user: AuthUser }> {
  return request<{ user: AuthUser }>("/auth/me", { method: "GET" }, true);
}

export async function logout(): Promise<void> {
  try {
    await request("/auth/logout", { method: "POST" }, true);
  } finally {
    clearStoredSession();
  }
}

export async function fetchActivities(
  filters: ActivityFilters,
  signal?: AbortSignal
): Promise<ActivityListResponse> {
  const params = new URLSearchParams();
  if (filters.segment) params.set("segment", filters.segment);
  if (filters.status) params.set("status", filters.status);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  if (filters.search.trim()) params.set("search", filters.search.trim());
  if (filters.sales.trim()) params.set("sales", filters.sales.trim());

  const query = params.toString();
  return request<ActivityListResponse>(
    `/activities${query ? `?${query}` : ""}`,
    { method: "GET", signal },
    true
  );
}

export async function createActivity(input: {
  entityId: string;
  segment: Segment;
  visitDate: string;
  salesName: string;
  notes?: string;
}): Promise<{ message: string; data: Activity }> {
  return request<{ message: string; data: Activity }>(
    "/activities",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    true
  );
}

export async function updateActivityStatus(
  id: string,
  input: {
    status: VisitStatus;
    salesName?: string;
    notes?: string | null;
  }
): Promise<{ message: string; data: Activity }> {
  return request<{ message: string; data: Activity }>(
    `/activities/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
    true
  );
}

export async function fetchEntities(
  params: { segment?: "" | Segment; search?: string },
  signal?: AbortSignal
): Promise<EntityListResponse> {
  const qs = new URLSearchParams();
  if (params.segment) qs.set("segment", params.segment);
  if (params.search?.trim()) qs.set("search", params.search.trim());
  const query = qs.toString();

  return request<EntityListResponse>(
    `/entities${query ? `?${query}` : ""}`,
    { method: "GET", signal },
    true
  );
}

export async function fetchSalesOptions(): Promise<{ data: string[] }> {
  return request<{ data: string[] }>("/sales", { method: "GET" }, true);
}

// --- Supervisor CRUD: Master Entities ---

export async function fetchManageEntities(
  params: { segment?: "" | Segment; search?: string },
  signal?: AbortSignal
): Promise<MasterEntityListResponse> {
  const qs = new URLSearchParams();
  if (params.segment) qs.set("segment", params.segment);
  if (params.search?.trim()) qs.set("search", params.search.trim());
  const query = qs.toString();

  return request<MasterEntityListResponse>(
    `/entities/manage${query ? `?${query}` : ""}`,
    { method: "GET", signal },
    true
  );
}

export async function createMasterEntity(input: {
  name: string;
  type: string;
  segment: Segment;
  region: string;
  isActive?: boolean;
}): Promise<{ message: string; data: MasterEntity }> {
  return request<{ message: string; data: MasterEntity }>(
    "/entities",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    true
  );
}

export async function updateMasterEntity(
  id: string,
  input: {
    name: string;
    type: string;
    segment: Segment;
    region: string;
    isActive?: boolean;
  }
): Promise<{ message: string; data: MasterEntity }> {
  return request<{ message: string; data: MasterEntity }>(
    `/entities/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
    true
  );
}

export async function deleteMasterEntity(id: string): Promise<{ message: string }> {
  return request<{ message: string }>(
    `/entities/${encodeURIComponent(id)}`,
    { method: "DELETE" },
    true
  );
}

// --- Supervisor CRUD: Sales Accounts ---

export async function fetchManageSales(
  params: { search?: string },
  signal?: AbortSignal
): Promise<SalesAccountListResponse> {
  const qs = new URLSearchParams();
  if (params.search?.trim()) qs.set("search", params.search.trim());
  const query = qs.toString();

  return request<SalesAccountListResponse>(
    `/sales/manage${query ? `?${query}` : ""}`,
    { method: "GET", signal },
    true
  );
}

export async function createSalesAccount(input: {
  name: string;
  email: string;
  password: string;
}): Promise<{ message: string; data: SalesAccount }> {
  return request<{ message: string; data: SalesAccount }>(
    "/sales",
    {
      method: "POST",
      body: JSON.stringify(input),
    },
    true
  );
}

export async function updateSalesAccount(
  id: number,
  input: {
    name: string;
    email: string;
    password?: string;
    isActive?: boolean;
  }
): Promise<{ message: string; data: SalesAccount }> {
  return request<{ message: string; data: SalesAccount }>(
    `/sales/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    },
    true
  );
}

export async function updateSalesStatus(
  id: number,
  isActive: boolean
): Promise<{ message: string; data: SalesAccount }> {
  return request<{ message: string; data: SalesAccount }>(
    `/sales/${id}/status`,
    {
      method: "PATCH",
      body: JSON.stringify({ isActive }),
    },
    true
  );
}
