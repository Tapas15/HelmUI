export type ApiError = { code: string; message: string; retryable: boolean; details?: unknown };

export class ApiClientError extends Error {
  status: number;
  code: string;
  retryable: boolean;
  details?: unknown;
  constructor(status: number, error: ApiError) {
    super(error.message);
    this.status = status;
    this.code = error.code;
    this.retryable = error.retryable;
    this.details = error.details;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(init?.headers || {}) },
    ...init,
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const err = data?.error || { code: "http_error", message: res.statusText, retryable: res.status >= 500 };
    throw new ApiClientError(res.status, err);
  }
  return data as T;
}

export const api = {
  get: <T>(path: string) => request<T>(path),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: "POST", body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: "PATCH", body: body === undefined ? undefined : JSON.stringify(body) }),
};

export type MePayload = {
  user: { id: string; email: string; name: string; avatarUrl?: string | null };
  preferences: { theme: string };
  identity: { name: string; tone: "warm" | "concise" | "thoughtful"; avatar: "sky" | "sand" | "lilac"; showChatUpdates: boolean };
  summary: { unreadNotifications: number; awaitingApprovals: number; newIdeas: number; activeTask: null | { id: string; title: string; status: string }; threadCount: number };
};

export type ThreadDto = { id: string; name: string; archived: boolean; isMain: boolean; createdAt: string; updatedAt: string };
export type NotificationDto = { id: string; title: string; body: string; read: boolean; taskId?: string | null; actionId?: string | null; createdAt: string };
