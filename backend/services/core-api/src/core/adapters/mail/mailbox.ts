/**
 * SMTP settings accept a single bare mailbox, with display name kept separate.
 * No transport or network work is performed by these validators.
 */
export interface MailboxAddress {
  address: string;
  name?: string;
}

const CONTROL = /[\p{Cc}\p{Zl}\p{Zp}]/u;
const ASCII_ATOM = /^[A-Za-z0-9!#$%&'*+\-/=?^_`{|}~]$/;
const QUOTED_LOCAL = /^"(?:[^"\\]|\\[ -~])*"$/u;
const DOMAIN_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

function validDomain(domain: string): boolean {
  if (domain.startsWith('[') && domain.endsWith(']')) {
    const literal = domain.slice(1, -1);
    if (/^IPv6:/i.test(literal)) {
      const ipv6 = literal.slice(5);
      if (!/^[0-9a-f:.]+$/i.test(ipv6)) return false;
      try { return new URL(`http://[${ipv6}]`).hostname.startsWith('['); }
      catch { return false; }
    }
    const octets = literal.split('.');
    return octets.length === 4 && octets.every(part => /^\d{1,3}$/.test(part) && Number(part) <= 255);
  }
  const host = domain.endsWith('.') ? domain.slice(0, -1) : domain;
  if (!/^[\p{L}\p{M}\p{N}.-]+$/u.test(host)) return false;
  try {
    // WHATWG URL handles IDN conversion without a DNS lookup.
    const ascii = [...host].some(char => char.codePointAt(0)! > 127) ? new URL(`http://${host}`).hostname : host;
    return ascii.length <= 253 && ascii.split('.').every(label => DOMAIN_LABEL.test(label));
  } catch {
    return false;
  }
}

/** Reject lists, display-name strings, malformed addresses and header controls. */
export function normalizeMailbox(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 510 || CONTROL.test(value)) return null;
  const address = value.trim();
  const at = address.lastIndexOf('@');
  if (at < 1 || [...address].length > 254 || !validDomain(address.slice(at + 1))) return null;
  const local = address.slice(0, at);
  if ([...local].length > 64) return null;
  const dotAtom = local.split('.').every(part => part.length > 0 && [...part].every(char =>
    char.codePointAt(0)! <= 127 ? ASCII_ATOM.test(char) : !/[\p{C}\p{Z}]/u.test(char)
  ));
  return dotAtom || QUOTED_LOCAL.test(local) ? address : null;
}

export function mailboxAddress(value: unknown, name?: unknown): MailboxAddress | null {
  const address = normalizeMailbox(value);
  if (!address) return null;
  if (name === null || name === undefined || name === '') return { address };
  if (typeof name !== 'string' || CONTROL.test(name)) return null;
  return { address, name };
}

export function smtpMailboxIdentity(value: unknown, name: unknown, reply: unknown) {
  const from = mailboxAddress(value, name);
  if (!from || (from.name && (from.name.length > 300 || [...from.name].length > 150))) return null;
  if (reply === null || reply === undefined || reply === '') return { from, replyTo: null };
  const replyTo = normalizeMailbox(reply);
  return replyTo ? { from, replyTo } : null;
}

/** Validate the selected legacy/configured sender without leaking its value. */
export function requireMailboxAddress(value: unknown, name?: unknown): MailboxAddress {
  const from = mailboxAddress(value, name);
  if (!from) throw new Error('Invalid SMTP sender mailbox');
  return from;
}

/** SMTP diagnostics may expose a known machine code, never the transport's error text. */
export function smtpDiagnosticCode(error: unknown): string {
  const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
  const known = ['EAUTH', 'ECONNECTION', 'ETIMEDOUT', 'ESOCKET', 'EENVELOPE', 'EMESSAGE', 'ENOTFOUND'];
  return typeof code === 'string' && known.includes(code) ? code : 'SMTP_TEST_FAILED';
}
