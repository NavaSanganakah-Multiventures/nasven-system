/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Plivo XML Response Generator & Builder
 * Rule 12 — Sub-250 Lines Modular Implementation | Rule 13 — Zero-Impact Architecture
 */

export interface SpeakOptions {
  voice?: 'MAN' | 'WOMAN';
  language?: string; // 'en-IN', 'hi-IN', 'en-US'
}

export interface DialOptions {
  callerId?: string;
  timeLimit?: number; // seconds
  timeout?: number;
}

export interface RecordOptions {
  actionUrl?: string;
  maxLength?: number;
  fileFormat?: 'mp3' | 'wav';
  redirect?: boolean;
}

export interface GetDigitsOptions {
  actionUrl?: string;
  numDigits?: number;
  timeout?: number;
  retries?: number;
}

export class PlivoXmlBuilder {
  private elements: string[] = [];

  private escape(str: string): string {
    return str.replace(/[<>&'"]/g, (c) => `&#${c.charCodeAt(0)};`);
  }

  public speak(text: string, options?: SpeakOptions): this {
    const voice = options?.voice || 'WOMAN';
    const lang = options?.language || 'en-IN';
    this.elements.push(`<Speak voice="${voice}" language="${lang}">${this.escape(text)}</Speak>`);
    return this;
  }

  public dial(number: string, options?: DialOptions): this {
    const callerIdAttr = options?.callerId ? ` callerId="${this.escape(options.callerId)}"` : '';
    const limitAttr = options?.timeLimit ? ` timeLimit="${options.timeLimit}"` : '';
    const cleanNumber = number.replace(/[^\d+]/g, '');
    this.elements.push(`<Dial${callerIdAttr}${limitAttr}><Number>${cleanNumber}</Number></Dial>`);
    return this;
  }

  public record(options?: RecordOptions): this {
    const actionAttr = options?.actionUrl ? ` action="${this.escape(options.actionUrl)}"` : '';
    const maxLenAttr = options?.maxLength ? ` maxLength="${options.maxLength}"` : ' maxLength="3600"';
    const formatAttr = options?.fileFormat ? ` fileFormat="${options.fileFormat}"` : ' fileFormat="mp3"';
    const redirectAttr = options?.redirect !== undefined ? ` redirect="${options.redirect}"` : ' redirect="false"';
    this.elements.push(`<Record${actionAttr}${maxLenAttr}${formatAttr}${redirectAttr} />`);
    return this;
  }

  public getDigits(promptText: string, options?: GetDigitsOptions): this {
    const actionAttr = options?.actionUrl ? ` action="${this.escape(options.actionUrl)}"` : '';
    const numDigitsAttr = options?.numDigits ? ` numDigits="${options.numDigits}"` : ' numDigits="1"';
    const timeoutAttr = options?.timeout ? ` timeout="${options.timeout}"` : ' timeout="7"';
    this.elements.push(
      `<GetDigits${actionAttr}${numDigitsAttr}${timeoutAttr}>` +
        `<Speak voice="WOMAN" language="en-IN">${this.escape(promptText)}</Speak>` +
      `</GetDigits>`
    );
    return this;
  }

  public hangup(): this {
    this.elements.push('<Hangup />');
    return this;
  }

  public toXml(): string {
    return `<?xml version="1.0" encoding="UTF-8"?>\n<Response>\n  ${this.elements.join('\n  ')}\n</Response>`;
  }

  public static buildAnnouncement(text: string, options?: SpeakOptions): string {
    return new PlivoXmlBuilder().speak(text, options).hangup().toXml();
  }

  public static buildBridge(
    contactNumber: string,
    callerId: string,
    options?: { greeting?: string; recordActionUrl?: string; timeLimit?: number }
  ): string {
    const builder = new PlivoXmlBuilder();
    if (options?.greeting) {
      builder.speak(options.greeting);
    }
    if (options?.recordActionUrl) {
      builder.record({ actionUrl: options.recordActionUrl, maxLength: 3600, redirect: false });
    }
    builder.dial(contactNumber, { callerId, timeLimit: options?.timeLimit });
    return builder.toXml();
  }
}
