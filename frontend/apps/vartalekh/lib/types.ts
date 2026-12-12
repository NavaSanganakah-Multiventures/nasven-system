// VartaLekh — API response types (central gateway + vartalekh module).

export interface ApiErrorBody {
  code: string;
  message: string;
}

export interface ApiEnvelope<T = unknown> {
  success: boolean;
  data?: T;
  message?: string;
  error?: ApiErrorBody;
}

/**
 * Central user shape (from /api/v1/auth/me), extended by the vartalekh
 * profile (/api/v1/vartalekh/profile: username, artist_status, ...).
 * `role` is a display value derived in normalizeAuthUser: "Admin" when the
 * central user is a superadmin, otherwise the vartalekh profile role
 * (Artist/Editor/...) or "Editor" for a plain logged-in author.
 */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  username?: string | null;
  bio?: string | null;
  phone?: string | null;
  role?: string;
  isSuperAdmin?: boolean;
  is_superadmin?: boolean;
  artist_status?: string | null;
  account_status?: string | null;
  violation_count?: number | null;
  plan?: string;
  joined_at?: string;
  [key: string]: unknown;
}

export interface MeResult {
  user: AuthUser;
}
