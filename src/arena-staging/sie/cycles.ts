import type { D1Database } from "@cloudflare/workers-types";

/** Trusted dispatcher only. Use the scheduled timestamp or a stable manual idempotency key. */
export async function claimCycle(db: D1Database, source: "cron" | "manual", key: string, now: number) {
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(key) || !Number.isSafeInteger(now) || now < 0) {
    throw new Error("Invalid cycle claim");
  }
  const cycleId = `${source}-${key}`;
  const insert = await db.prepare(`INSERT INTO sie_cycles(cycle_id, source, started_at, deadline, state)
      SELECT ?, ?, ?, ?, 'active' FROM sie_control WHERE id=1 AND paused=0
      ON CONFLICT DO NOTHING`).bind(cycleId, source, now, now + 15 * 60_000).run();
  return { cycleId, acquired: insert.meta.changes === 1 };
}

/** Called by the dispatcher with the dedicated Workflow binding, never a client status.
 * A deadline schedules inspection; it is not evidence of termination. Cycle IDs
 * are immutable: retries continue the same instance; never restart a retired ID.
 */
export async function reconcileOverdueCycle(db: D1Database, workflows: Pick<Workflow, "get">, now: number) {
  const active = await db.prepare("SELECT cycle_id FROM sie_cycles WHERE state='active' AND deadline<=?")
    .bind(now).first<{cycle_id: string}>();
  if (!active) return false;
  const instance = await workflows.get(active.cycle_id);
  if (instance.id !== active.cycle_id) throw new Error("Cycle instance mismatch");
  const { status } = await instance.status();
  if (status !== "complete" && status !== "errored" && status !== "terminated") return false;
  const result = await db.prepare("UPDATE sie_cycles SET state=? WHERE cycle_id=? AND state='active' AND deadline<=?")
    .bind(status === "complete" ? "completed" : "failed", active.cycle_id, now).run();
  return result.meta.changes === 1;
}

/** Delivery may be retried after admission commits but before create acknowledges.
 * The immutable cycle key, not a fresh invocation UUID, is the Workflow identity.
 * This only dispatches: execution must still check pause/deadline/budget in D1.
 */
export async function dispatchCycle(db: D1Database, workflows: Pick<Workflow, "get" | "create">,
  source: "cron" | "manual", key: string, now: number) {
  const { cycleId } = await claimCycle(db, source, key, now);
  const eligible = await db.prepare(`SELECT 1 AS eligible FROM sie_cycles, sie_control
    WHERE cycle_id=? AND state='active' AND sie_control.id=1 AND paused=0`)
    .bind(cycleId).first();
  if (!eligible) return { cycleId, dispatched: false };
  let instance: WorkflowInstance;
  try {
    instance = await workflows.create({ id: cycleId, params: { cycleId } });
  } catch {
    // A duplicate ID and a lost create response are indistinguishable. A handle
    // alone isn't confirmation; require an observable instance, or fail closed.
    instance = await workflows.get(cycleId);
    if (instance.id !== cycleId || (await instance.status()).status === "unknown") {
      throw new Error("Workflow creation unconfirmed");
    }
  }
  if (instance.id !== cycleId) throw new Error("Cycle instance mismatch");
  return { cycleId, dispatched: true };
}
