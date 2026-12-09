/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrologer Marketplace — request validation helpers (no HTTP, no DB).
 */

import {
  KYC_STATUSES,
  VALID_MODES,
  type AdminAstrologerPatch,
  type AstrologerProfileInput,
  type AstrologerServiceInput,
  type ConsultationMode,
  type KycStatus,
  type WeeklySlotInput,
} from './astrologers.types';

export type ParseResult<T> =
  | { ok: true; value: T }
  | { ok: false; code: string; message: string };

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function stringArray(value: unknown, maxItems: number, maxLen: number): string[] | null {
  if (!Array.isArray(value)) return null;
  const out: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return null;
    const clean = item.trim().slice(0, maxLen);
    if (clean && !out.includes(clean)) out.push(clean);
    if (out.length > maxItems) return null;
  }
  return out;
}

export function parseProfileInput(body: unknown): ParseResult<AstrologerProfileInput> {
  const b = (body || {}) as Record<string, unknown>;
  const displayName = text(b.displayName);
  if (displayName.length < 2 || displayName.length > 150) {
    return { ok: false, code: 'INVALID_NAME', message: 'displayName must be 2-150 characters.' };
  }
  const bio = text(b.bio);
  if (bio.length > 2000) {
    return { ok: false, code: 'INVALID_BIO', message: 'bio must be at most 2000 characters.' };
  }
  const experience = Number(b.experienceYears ?? 0);
  if (!Number.isFinite(experience) || experience < 0 || experience > 80) {
    return { ok: false, code: 'INVALID_EXPERIENCE', message: 'experienceYears must be 0-80.' };
  }
  const languages = stringArray(b.languages ?? ['hi'], 10, 20);
  if (!languages || languages.length === 0) {
    return { ok: false, code: 'INVALID_LANGUAGES', message: 'languages must be a non-empty list.' };
  }
  const specialties = stringArray(b.specialties ?? [], 10, 40);
  if (!specialties) {
    return { ok: false, code: 'INVALID_SPECIALTIES', message: 'specialties must be a list.' };
  }
  return {
    ok: true,
    value: {
      displayName,
      bio: bio || undefined,
      experienceYears: Math.trunc(experience),
      languages,
      specialties,
    },
  };
}

export function parseServiceInput(body: unknown): ParseResult<AstrologerServiceInput> {
  const b = (body || {}) as Record<string, unknown>;
  const title = text(b.title);
  if (title.length < 3 || title.length > 160) {
    return { ok: false, code: 'INVALID_TITLE', message: 'title must be 3-160 characters.' };
  }
  const duration = Number(b.durationMinutes);
  if (!Number.isInteger(duration) || duration < 10 || duration > 240) {
    return { ok: false, code: 'INVALID_DURATION', message: 'durationMinutes must be 10-240.' };
  }
  const fee = Number(b.feePaise);
  if (!Number.isInteger(fee) || fee < 0 || fee > 10_000_000) {
    return { ok: false, code: 'INVALID_FEE', message: 'feePaise must be a non-negative integer.' };
  }
  const rawModes = b.supportedModes ?? ['call'];
  if (!Array.isArray(rawModes)) {
    return { ok: false, code: 'INVALID_MODES', message: 'supportedModes must be a list.' };
  }
  const modes = rawModes
    .filter((m): m is ConsultationMode => typeof m === 'string' && VALID_MODES.includes(m as ConsultationMode));
  if (modes.length !== rawModes.length || modes.length === 0) {
    return { ok: false, code: 'INVALID_MODES', message: 'supportedModes must be video, call or in_person.' };
  }
  const description = text(b.description);
  if (description.length > 2000) {
    return { ok: false, code: 'INVALID_DESCRIPTION', message: 'description is too long.' };
  }
  const sortOrder = Number(b.sortOrder ?? 0);
  return {
    ok: true,
    value: {
      slug: text(b.slug) || undefined,
      title,
      description: description || undefined,
      durationMinutes: duration,
      feePaise: fee,
      currency: text(b.currency) || 'INR',
      productCode: text(b.productCode) || null,
      supportedModes: modes,
      sortOrder: Number.isFinite(sortOrder) ? Math.trunc(sortOrder) : 0,
      isActive: b.isActive !== false,
    },
  };
}

export function parseWeeklySlots(body: unknown): ParseResult<WeeklySlotInput[]> {
  const b = (body || {}) as Record<string, unknown>;
  const raw = b.slots;
  if (!Array.isArray(raw) || raw.length > 30) {
    return { ok: false, code: 'INVALID_SLOTS', message: 'slots must be a list of at most 30 windows.' };
  }
  const slots: WeeklySlotInput[] = [];
  for (const item of raw) {
    const s = (item || {}) as Record<string, unknown>;
    const weekday = Number(s.weekday);
    const startTime = text(s.startTime);
    const endTime = text(s.endTime);
    const slotMinutes = Number(s.slotMinutes ?? 30);
    if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) {
      return { ok: false, code: 'INVALID_WEEKDAY', message: 'weekday must be 0-6.' };
    }
    if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime) || startTime >= endTime) {
      return { ok: false, code: 'INVALID_TIME_RANGE', message: 'startTime must be before endTime (HH:MM).' };
    }
    if (!Number.isInteger(slotMinutes) || slotMinutes < 10 || slotMinutes > 120) {
      return { ok: false, code: 'INVALID_SLOT_SIZE', message: 'slotMinutes must be 10-120.' };
    }
    slots.push({ weekday, startTime, endTime, slotMinutes });
  }

  // No overlapping windows on the same weekday.
  for (let day = 0; day <= 6; day += 1) {
    const daySlots = slots.filter((s) => s.weekday === day).sort((a, b) => a.startTime.localeCompare(b.startTime));
    for (let i = 1; i < daySlots.length; i += 1) {
      if (daySlots[i].startTime < daySlots[i - 1].endTime) {
        return { ok: false, code: 'OVERLAPPING_SLOTS', message: 'Availability windows overlap.' };
      }
    }
  }
  return { ok: true, value: slots };
}

export function parseAdminPatch(body: unknown): ParseResult<AdminAstrologerPatch> {
  const b = (body || {}) as Record<string, unknown>;
  const patch: AdminAstrologerPatch = {};
  if (b.kycStatus !== undefined) {
    if (typeof b.kycStatus !== 'string' || !KYC_STATUSES.includes(b.kycStatus as KycStatus)) {
      return { ok: false, code: 'INVALID_KYC_STATUS', message: 'Invalid kycStatus.' };
    }
    patch.kycStatus = b.kycStatus as KycStatus;
  }
  if (b.commissionPercent !== undefined) {
    const value = Number(b.commissionPercent);
    if (!Number.isFinite(value) || value < 0 || value > 100) {
      return { ok: false, code: 'INVALID_COMMISSION', message: 'commissionPercent must be 0-100.' };
    }
    patch.commissionPercent = value;
  }
  if (b.isActive !== undefined) {
    if (typeof b.isActive !== 'boolean') {
      return { ok: false, code: 'INVALID_ACTIVE', message: 'isActive must be a boolean.' };
    }
    patch.isActive = b.isActive;
  }
  if (Object.keys(patch).length === 0) {
    return { ok: false, code: 'EMPTY_PATCH', message: 'Nothing to update.' };
  }
  return { ok: true, value: patch };
}
