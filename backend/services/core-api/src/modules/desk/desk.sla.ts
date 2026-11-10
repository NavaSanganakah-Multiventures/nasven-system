/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Desk SLA Calculator Helper (Rule 12 compliant)
 */

export interface TicketSlaResult {
  slaHours: number;
  slaDueAt: string;
  isBreached: boolean;
  hoursRemaining: number;
}

export function calculateTicketSla(ticket: any): TicketSlaResult {
  const priority = (ticket.priority || 'MEDIUM').toUpperCase();
  const slaHours = priority === 'URGENT' ? 2 : priority === 'HIGH' ? 8 : priority === 'MEDIUM' ? 24 : 48;
  const createdAtMs = new Date(ticket.created_at).getTime();
  const slaDueAtMs = ticket.sla_due_at ? new Date(ticket.sla_due_at).getTime() : createdAtMs + slaHours * 3600 * 1000;
  const nowMs = Date.now();
  const isClosed = ticket.status === 'RESOLVED' || ticket.status === 'CLOSED';
  const isBreached = !isClosed && nowMs > slaDueAtMs;
  const hoursRemaining = Math.round(((slaDueAtMs - nowMs) / (3600 * 1000)) * 10) / 10;

  return {
    slaHours,
    slaDueAt: new Date(slaDueAtMs).toISOString(),
    isBreached,
    hoursRemaining: isClosed ? 0 : hoursRemaining,
  };
}
