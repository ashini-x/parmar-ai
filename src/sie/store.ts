import type { D1Database } from '@cloudflare/workers-types';

/** Never infer qualification from Workflow completion. This inspection-only phase
 * closes the admitted cycle without inference. A committed UPDATE replayed after a
 * lost acknowledgement returns the same terminal state, without touching another key. */
export async function inspectCycleGate(db: D1Database, cycleId: string, now: number) {
  const row = await db.prepare(`UPDATE sie_cycles SET state=CASE
      WHEN deadline<=? THEN 'expired'
      WHEN NOT EXISTS (SELECT 1 FROM sie_control WHERE id=1 AND paused=0) THEN 'failed'
      WHEN NOT EXISTS (SELECT 1 FROM sie_cycle_budget WHERE cycle_id=?) THEN 'failed'
      ELSE 'completed' END
    WHERE cycle_id=? AND state='active' RETURNING state`).bind(now,cycleId,cycleId).first<{state:string}>();
  const persisted = row ?? await db.prepare('SELECT state FROM sie_cycles WHERE cycle_id=?').bind(cycleId).first<{state:string}>();
  if (!persisted || !['expired','failed','completed'].includes(persisted.state)) throw new Error('No terminal admitted Arena cycle');
  return {cycleId, state:persisted.state, mode:'control_only', providerCalls:0};
}
