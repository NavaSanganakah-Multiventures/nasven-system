// NASVEN Cowork — shared API envelope and session identity types.
// Cowork has no product-specific profile of its own: everything here comes
// from the central core-api identity (`/api/v1/auth/*` and `/api/v1/cowork/me`).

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

/** The signed-in person, as the cowork workspace needs to render them. */
export interface AuthUser {
  id: string;
  name: string;
  email: string;
  plan?: string;
  role?: string | null;
  orgId?: string | null;
  isSuperAdmin?: boolean;
  joinedAt?: string | null;
}

export interface MeResult {
  user: AuthUser;
}
