import type { D1Database } from "@cloudflare/workers-types";

/** Trusted dispatcher only. Use the scheduled timestamp or a stable manual idempotency key. */
export async function claimCycle(db: D1Database, source: "cron" | "manual", key: string, now: number) {
  if (!/^[a-zA-Z0-9_-]{1,64}$/.test(key) || !Number.isSafeInteger(now) || now < 0) {
    throw new Error("Invalid cycle claim");
  }
  const cycleId = `${source}-${key}`;
  const [, insert] = await db.batch([
    db.prepare("UPDATE sie_cycles SET state='expired' WHERE state='active' AND deadline<=?").bind(now),
    db.prepare(`INSERT INTO sie_cycles(cycle_id, source, started_at, deadline, state)
      SELECT ?, ?, ?, ?, 'active' FROM sie_control WHERE id=1 AND paused=0
      ON CONFLICT DO NOTHING`).bind(cycleId, source, now, now + 15 * 60_000),
  ]);
  return { cycleId, acquired: insert.meta.changes === 1 };
}
