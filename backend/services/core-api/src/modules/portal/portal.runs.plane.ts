/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Execution Plane Switch (Rule 16 §11.2, Rule 17 §5)
 *
 * The execution plane (queue + heavy worker + provider adapters) is not wired
 * yet. Until it is, every trigger MUST be recorded as SIMULATED — never as a
 * success. This module is the single place that decides, so the answer cannot
 * drift between controllers, services and AI tools.
 */

/** Machine-readable reason stored on every simulated run. */
export const SIMULATED_RUN_REASON =
  'Execution plane not wired (Rule 17 §5): no provider API call, build, upload or backup was performed.';

/** Human-readable notice returned to the consoles and shown to the client. */
export function simulatedRunNotice(): string {
  return 'SIMULATION ONLY — this record proves a trigger happened, not that anything was deployed.';
}

/**
 * True only when an operator has explicitly turned the execution plane on.
 * Even then, a run is never simulated: the caller must have a real adapter.
 */
export function executionPlaneEnabled(): boolean {
  return process.env.PORTAL_EXECUTION_PLANE_ENABLED === '1';
}
