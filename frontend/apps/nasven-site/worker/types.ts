export interface D1Statement {
  bind(...values: unknown[]): D1Statement;
  run(): Promise<{ success: boolean; meta?: unknown }>;
  first<T = Record<string, unknown>>(column?: string): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
}

export interface D1Database {
  prepare(query: string): D1Statement;
}

export interface EmailMessage {
  to: string;
  from: string;
  subject: string;
  text?: string;
  html?: string;
}

export interface EmailBinding {
  send(message: EmailMessage): Promise<unknown>;
}

export interface Bindings {
  DB: D1Database;
  EMAIL: EmailBinding;
  ENVIRONMENT?: string;
  OTP_FROM_ADDRESS?: string;
}
