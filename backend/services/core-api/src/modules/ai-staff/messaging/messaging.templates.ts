/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * AI Staff — outbound message templates
 *
 * Plain `{{var}}` rendering with a required-variable list, so a missing name or
 * amount fails loudly instead of sending "प्रिय , आज अनुपस्थित" to a parent.
 */

export interface MessageTemplate {
  key: string;
  purpose: 'ABSENCE_ALERT' | 'FEE_REMINDER';
  requiredVars: string[];
  body: string;
}

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    key: 'absence_alert',
    purpose: 'ABSENCE_ALERT',
    requiredVars: ['parent', 'student', 'date', 'school'],
    body:
      'प्रिय {{parent}}, {{student}} आज {{date}} को विद्यालय में अनुपस्थित रहे। ' +
      'कृपया कारण विद्यालय को बताएं। — {{school}}',
  },
  {
    key: 'fee_reminder',
    purpose: 'FEE_REMINDER',
    requiredVars: ['parent', 'student', 'amount', 'school'],
    body:
      'प्रिय {{parent}}, {{student}} की ₹{{amount}} फीस बकाया है। ' +
      'कृपया शीघ्र जमा करें। — {{school}}',
  },
];

export const findTemplate = (key: string): MessageTemplate | undefined =>
  MESSAGE_TEMPLATES.find((template) => template.key === key);

export class TemplateError extends Error {
  public readonly code = 'TEMPLATE_INVALID';
  constructor(message: string) {
    super(message);
    this.name = 'TemplateError';
  }
}

/** Renders a template; throws when a required variable is missing or empty. */
export const renderTemplate = (key: string, vars: Record<string, string | number>): string => {
  const template = findTemplate(key);
  if (!template) throw new TemplateError(`Template "${key}" maujood nahi hai`);

  const missing = template.requiredVars.filter((name) => {
    const value = vars[name];
    return value === undefined || value === null || String(value).trim() === '';
  });
  if (missing.length > 0) {
    throw new TemplateError(`Template "${key}" ke liye ye values chahiye: ${missing.join(', ')}`);
  }

  return template.body.replace(/\{\{(\w+)\}\}/g, (_match, name: string) => String(vars[name]));
};

/**
 * Digits-only phone. India-first: "+91 98765 43210", "098765 43210" and
 * "9876543210" all collapse to "9876543210", so opt-out and the per-day dedupe
 * see one parent instead of three spellings of the same number.
 */
export const normalisePhone = (phone?: string | null): string => {
  const digits = String(phone || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  const withoutLeadingZeros = digits.replace(/^0+/, '');
  if (withoutLeadingZeros.length === 12 && withoutLeadingZeros.startsWith('91')) {
    return withoutLeadingZeros.slice(2);
  }
  return withoutLeadingZeros;
};
