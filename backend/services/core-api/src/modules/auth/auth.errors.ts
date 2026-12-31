/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Authentication input validation and failure mapping.
 *
 * The controller used to return `err.message` for every failure, which leaked
 * database and TypeError text (for example `params.email.toLowerCase is not a
 * function`) to the browser. Only validation sentences are safe to echo; every
 * other fault is mapped to a stable code and a generic message here.
 */

import { PhoneConflict } from './registration-transaction';
import { logger, sanitizeLogError } from '../../core/observability/logger';

export class ValidationError extends Error {
  constructor(
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'ValidationError';
  }
}

export type FailureStatus = 400 | 401 | 403 | 409 | 429 | 500;

export interface Failure {
  status: FailureStatus;
  error: { code: string; message: string };
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const MIN_PASSWORD_LENGTH = 8;

export interface RegistrationInput {
  email: string;
  password: string;
  fullName: string;
}

/** Validates and normalises the registration body before it reaches SQL. */
export function parseRegistration(body: unknown): RegistrationInput {
  if (!body || typeof body !== 'object') {
    throw new ValidationError('INVALID_INPUT', 'Request body must be valid JSON');
  }
  const raw = body as Record<string, unknown>;
  const email = typeof raw.email === 'string' ? raw.email.trim() : '';
  const password = typeof raw.password === 'string' ? raw.password : '';
  const fullName = typeof raw.fullName === 'string' ? raw.fullName.trim() : '';

  if (!email || !password || !fullName) {
    throw new ValidationError('INVALID_INPUT', 'Email, password, and fullName are required');
  }
  if (!EMAIL_PATTERN.test(email)) {
    throw new ValidationError('INVALID_EMAIL', 'Please enter a valid email address');
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new ValidationError(
      'WEAK_PASSWORD',
      `Password must be at least ${MIN_PASSWORD_LENGTH} characters long`
    );
  }
  return { email, password, fullName };
}

export function registrationFailure(err: any): Failure {
  if (err instanceof ValidationError) {
    return { status: 400, error: { code: err.code, message: err.message } };
  }
  if (err instanceof PhoneConflict) {
    return { status: 409, error: { code: 'PHONE_EXISTS', message: err.message } };
  }
  if (/already exists/i.test(err?.message || '')) {
    return {
      status: 409,
      error: {
        code: 'EMAIL_EXISTS',
        message: 'An account already exists with this email address',
      },
    };
  }
  logger.error('auth.registration_failed', { error: sanitizeLogError(err) });
  return {
    status: 500,
    error: { code: 'REGISTRATION_FAILED', message: 'Registration failed. Please try again.' },
  };
}

export function loginFailure(err: any): Failure {
  const msg = err?.message || '';
  // A temporary lockout is actionable and must reach the person; every other
  // failure looks the same from outside and must not leak internals.
  if (msg.startsWith('अत्यधिक असफल')) {
    return { status: 429, error: { code: 'ACCOUNT_LOCKED', message: msg } };
  }
  if (msg === 'EMAIL_NOT_VERIFIED') {
    return {
      status: 403,
      error: {
        code: 'EMAIL_NOT_VERIFIED',
        message: 'कृपया पहले ईमेल सत्यापित करें। आपके ईमेल पर भेजा गया 6 अंकों का कोड दर्ज कीजिए।',
      },
    };
  }
  return {
    status: 401,
    error: { code: 'AUTH_FAILED', message: 'Invalid email or password' },
  };
}

export function emailVerificationFailure(err: any): Failure {
  const msg = err?.message || '';
  if (/too many/i.test(msg)) {
    return {
      status: 429,
      error: {
        code: 'TOO_MANY_ATTEMPTS',
        message: 'बहुत ज़्यादा गलत कोड दर्ज हुए। कृपया नया सत्यापन कोड माँगें।',
      },
    };
  }
  if (/wait \d+ seconds/i.test(msg)) {
    return {
      status: 429,
      error: {
        code: 'RESEND_COOLDOWN',
        message: 'कृपया नया कोड माँगने से पहले एक मिनट रुकिए।',
      },
    };
  }
  if (/already verified/i.test(msg)) {
    return {
      status: 409,
      error: {
        code: 'ALREADY_VERIFIED',
        message: 'यह ईमेल पहले ही सत्यापित है। अब लॉगिन कीजिए।',
      },
    };
  }
  if (/invalid|expired/i.test(msg)) {
    return {
      status: 400,
      error: { code: 'INVALID_OTP', message: 'कोड गलत या समय-समाप्त है।' },
    };
  }
  logger.error('auth.email_verification_failed', { error: sanitizeLogError(err) });
  return {
    status: 400,
    error: { code: 'VERIFICATION_FAILED', message: 'सत्यापन पूरा नहीं हो सका। दोबारा कोशिश कीजिए।' },
  };
}

export function forgotPasswordFailure(err: any): Failure {
  // Never reveal whether the address exists, and never leak internals.
  logger.error('auth.forgot_password_failed', { error: sanitizeLogError(err) });
  return {
    status: 400,
    error: { code: 'FORGOT_FAILED', message: 'Could not send a reset code. Please try again.' },
  };
}

export function resetPasswordFailure(err: any): Failure {
  const msg = err?.message || '';
  if (/too many/i.test(msg)) {
    return {
      status: 429,
      error: {
        code: 'TOO_MANY_ATTEMPTS',
        message: 'बहुत ज़्यादा गलत कोड दर्ज हुए। कृपया नया रीसेट कोड माँगें।',
      },
    };
  }
  if (/at least 8/i.test(msg)) {
    return {
      status: 400,
      error: {
        code: 'WEAK_PASSWORD',
        message: 'New password must be at least 8 characters long',
      },
    };
  }
  if (/invalid|expired/i.test(msg)) {
    return {
      status: 400,
      error: { code: 'INVALID_OTP', message: 'Invalid or expired verification code' },
    };
  }
  logger.error('auth.reset_password_failed', { error: sanitizeLogError(err) });
  return {
    status: 400,
    error: { code: 'RESET_FAILED', message: 'Password could not be reset. Please try again.' },
  };
}

export function refreshFailure(err: any): Failure {
  const msg = err?.message || '';
  // The inactivity sentence is written for the person and explains why they
  // must sign in again; keep it (and its documented code) intact. The window is
  // configurable (SESSION_IDLE_DAYS), so match the word, never a fixed number.
  if (/अक्रियता|inactivity/i.test(msg)) {
    return {
      status: 401,
      error: { code: 'SESSION_INACTIVE_EXPIRED', message: msg },
    };
  }
  // Checked before the generic /expired/ branch so the ceiling keeps its own
  // code: the guard and the refresh path must classify the same event alike.
  if (/maximum lifetime|अधिकतम आयु/i.test(msg)) {
    return {
      status: 401,
      error: {
        code: 'SESSION_ABSOLUTE_EXPIRED',
        message: 'सत्र की अधिकतम आयु पूरी हो गई। कृपया पुनः लॉगिन करें। (Session reached its maximum lifetime. Please log in again.)',
      },
    };
  }
  if (/expired/i.test(msg)) {
    return {
      status: 401,
      error: {
        code: 'SESSION_EXPIRED',
        message: 'सत्र समाप्त हो चुका है। कृपया पुनः लॉगिन करें।',
      },
    };
  }
  return {
    status: 401,
    error: { code: 'REFRESH_FAILED', message: 'Invalid or expired refresh token' },
  };
}
