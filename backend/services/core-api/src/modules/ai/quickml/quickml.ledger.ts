/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * QuickML spend ledger: reserve the worst case before a call, settle with real
 * usage after. The decision logic is pure; storage sits behind LedgerStore
 * (PostgreSQL in production, see quickml.ledger.pg.ts). Any store failure
 * rejects the call (fail closed). Unknown outcomes stay counted as spent.
 */

import {
  MICRO_INR_PER_INPUT_TOKEN,
  MICRO_INR_PER_OUTPUT_TOKEN,
  type QuickMlLimits,
} from './quickml.config';

export type DenyReason =
  | 'monthly_cap' | 'daily_tokens' | 'daily_calls' | 'user_cap' | 'org_cap' | 'in_flight' | 'no_caller';

export class QuickMlDeniedError extends Error {
  constructor(public readonly reason: DenyReason) {
    // Generic text only: the caller and the user never see cap details.
    super('QuickML is unavailable for this request');
    this.name = 'QuickMlDeniedError';
  }
}

export interface LedgerTotals {
  monthMicroInr: number;
  dayTokens: number;
  dayCalls: number;
  userDayCalls: number;
  orgDayCalls: number;
  /** Reservations younger than the call timeout that have not settled. */
  inFlight: number;
}

export interface ReservationRow {
  userId: string;
  orgId: string;
  reservedMicroInr: number;
  reservedTokens: number;
}

export interface SettleRow {
  costMicroInr: number;
  promptTokens: number;
  completionTokens: number;
}

export interface LedgerTx {
  totals(userId: string, orgId: string): Promise<LedgerTotals>;
  insertReserved(row: ReservationRow): Promise<string>;
}

export interface LedgerStore {
  /** Runs fn under a lock that serializes reservations across instances. */
  withLock<T>(fn: (tx: LedgerTx) => Promise<T>): Promise<T>;
  settle(id: string, row: SettleRow): Promise<void>;
  markUnknown(id: string): Promise<void>;
}

export interface Reservation {
  id: string;
  reservedMicroInr: number;
}

export function worstCaseMicroInr(promptTokens: number, maxTokens: number): number {
  return promptTokens * MICRO_INR_PER_INPUT_TOKEN + maxTokens * MICRO_INR_PER_OUTPUT_TOKEN;
}

/** Pure cap check. Every limit is inclusive of the new call: at the cap the call is refused. */
export function decide(
  totals: LedgerTotals,
  limits: QuickMlLimits,
  reserveMicroInr: number,
  reserveTokens: number,
): DenyReason | null {
  if (totals.inFlight >= 1) return 'in_flight';
  if (totals.monthMicroInr + reserveMicroInr > limits.monthlyCapMicroInr) return 'monthly_cap';
  if (totals.dayTokens + reserveTokens > limits.dailyTokens) return 'daily_tokens';
  if (totals.dayCalls + 1 > limits.dailyCalls) return 'daily_calls';
  if (totals.userDayCalls + 1 > limits.userDailyCalls) return 'user_cap';
  if (totals.orgDayCalls + 1 > limits.orgDailyCalls) return 'org_cap';
  return null;
}

export class QuickMlLedger {
  constructor(private readonly store: LedgerStore) {}

  public async reserve(
    caller: { userId: string; orgId: string },
    limits: QuickMlLimits,
    promptTokens: number,
    maxTokens: number,
  ): Promise<Reservation> {
    const reservedMicroInr = worstCaseMicroInr(promptTokens, maxTokens);
    const reservedTokens = promptTokens + maxTokens;
    try {
      return await this.store.withLock(async (tx) => {
        const totals = await tx.totals(caller.userId, caller.orgId);
        const denied = decide(totals, limits, reservedMicroInr, reservedTokens);
        if (denied) throw new QuickMlDeniedError(denied);
        const id = await tx.insertReserved({ ...caller, reservedMicroInr, reservedTokens });
        return { id, reservedMicroInr };
      });
    } catch (err) {
      if (err instanceof QuickMlDeniedError) throw err;
      // Ledger unreadable or unwritable: no call may be made.
      throw new Error('QuickML ledger unavailable');
    }
  }

  public async settle(id: string, promptTokens: number, completionTokens: number): Promise<void> {
    await this.store.settle(id, {
      costMicroInr: worstCaseMicroInr(promptTokens, completionTokens),
      promptTokens,
      completionTokens,
    });
  }

  /** Timeout, transport failure or unusable response: the reservation stays as spend. */
  public async markUnknown(id: string): Promise<void> {
    await this.store.markUnknown(id);
  }
}
