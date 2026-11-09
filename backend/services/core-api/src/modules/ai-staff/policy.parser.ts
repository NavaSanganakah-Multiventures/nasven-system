/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — Deterministic natural-language parser
 *
 * Handles the phrasings a school owner actually types, without calling any
 * model: free, instant and predictable. Anything it cannot parse is handed to
 * the AI compiler (policy.compiler.ts). Rule 12 compliant.
 */

import type { AgentPolicy } from './ai-staff.types';

const DAY_MAP: Record<string, number> = {
  itwar: 0, ravivar: 0, sunday: 0,
  somwar: 1, somvar: 1, monday: 1,
  mangalwar: 2, mangalvar: 2, tuesday: 2,
  budhwar: 3, budhvar: 3, wednesday: 3,
  guruwar: 4, guruvar: 4, virwar: 4, thursday: 4,
  shukravar: 5, shukrawar: 5, friday: 5,
  shanivar: 6, shaniwar: 6, saturday: 6,
};

const DEVANAGARI_DAYS: Record<string, number> = {
  'रविवार': 0, 'सोमवार': 1, 'मंगलवार': 2, 'बुधवार': 3,
  'गुरुवार': 4, 'शुक्रवार': 5, 'शनिवार': 6,
};

export interface PolicyDraft {
  tool: string;
  trigger: AgentPolicy['trigger'];
  condition?: AgentPolicy['condition'];
  autonomy?: AgentPolicy['autonomy'];
  name: string;
}

/** "subah 9 baje" | "shaam 6 baje" | "09:30" | "18:00" -> 24h hour/minute */
export const parseTime = (text: string): { hour: number; minute: number } | null => {
  const evening = /shaam|sham|evening|शाम/i.test(text);
  const clock = text.match(/(\d{1,2})[:.](\d{2})/);
  if (clock) {
    const hour = Number(clock[1]);
    const minute = Number(clock[2]);
    return { hour: hour > 23 ? 9 : hour, minute: minute > 59 ? 0 : minute };
  }
  const baje = text.match(/(\d{1,2})\s*(baje|बजे|o'?clock|am|pm)?/i);
  if (!baje) return null;
  let hour = Number(baje[1]);
  if (Number.isNaN(hour) || hour > 23) return null;
  if (evening && hour < 12) hour += 12;
  return { hour, minute: 0 };
};

export const parseDay = (text: string): number | null => {
  for (const [key, value] of Object.entries(DAY_MAP)) {
    if (new RegExp(`\\b${key}\\b`, 'i').test(text)) return value;
  }
  for (const [key, value] of Object.entries(DEVANAGARI_DAYS)) {
    if (text.includes(key)) return value;
  }
  return null;
};

export const parseAmount = (text: string): number | null => {
  const match =
    text.match(/(?:₹|rs\.?|rupees|रुपये|रु\.?)\s*([\d,]{3,})/i) || text.match(/\b([\d,]{4,})\b/);
  if (!match) return null;
  const value = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(value) && value >= 1000 ? value : null;
};

export const deterministicCompile = (text: string): PolicyDraft | null => {
  const lower = text.toLowerCase();
  const wantsReminder = /reminder|riminder|रिमाइंडर|yaad dila|याद दिला/.test(lower);
  const wantsAbsence = /absent|gayab|gairhazir|गैरहाज़िर|नहीं आए|nahi aaye/.test(lower);
  const wantsCall = /call|कॉल|phone|फोन/.test(lower);
  const wantsDigest = /digest|report|रिपोर्ट|summary|सारांश/.test(lower);
  const fees = /fee|fees|फीस|bakaya|बकाया|overdue|outstanding/.test(lower);
  const amount = parseAmount(text);
  const time = parseTime(text);
  const day = parseDay(text);
  const hour = String(time?.hour ?? 9).padStart(2, '0');
  const minute = String(time?.minute ?? 0);

  if (wantsDigest) {
    return {
      tool: 'lms.send_weekly_digest',
      name: 'Weekly digest',
      trigger: { type: 'schedule', cron: `0 ${hour} * * ${day ?? 0}` },
    };
  }

  if (wantsAbsence && wantsCall) {
    return {
      tool: 'lms.propose_parent_call',
      name: 'Absence ke baad parent call',
      trigger: { type: 'threshold', field: 'consecutive_absent_days' },
      condition: { field: 'consecutive_absent_days', op: '>=', value: 3 },
      autonomy: 'APPROVE',
    };
  }

  if (wantsAbsence) {
    return {
      tool: 'lms.send_absence_alert',
      name: 'Daily absence alert',
      trigger: { type: 'event', event: 'attendance.marked' },
      condition: { field: 'status', op: '=', value: 'ABSENT' },
    };
  }

  if (wantsReminder && fees) {
    return {
      tool: 'lms.send_fee_reminder',
      name: 'Fees reminder',
      trigger: { type: 'schedule', cron: `${minute} ${hour} * * ${day ?? '*'}` },
      condition: { field: 'outstanding_amount', op: '>', value: amount ?? 0 },
    };
  }

  if (wantsReminder && /invoice|बिल|bill/.test(lower)) {
    return {
      tool: 'books.send_invoice_reminder',
      name: 'Invoice reminder',
      trigger: { type: 'schedule', cron: `${minute} ${hour} * * ${day ?? '*'}` },
      condition: { field: 'outstanding_amount', op: '>', value: amount ?? 0 },
    };
  }

  return null;
};
