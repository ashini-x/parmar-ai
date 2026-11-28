import type { D1Database } from "@cloudflare/workers-types";

export interface InferenceReservation {
  reservationId: string;
  cycleId: string;
  modelId: string;
  /** Worst-case total input + output tokens, reserved before provider invocation. */
  tokens: number;
  /** Worst-case cost in micro-USD, estimated from pinned price ceilings. */
  microUsd: number;
  now: number;
}

const SAFE_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,127}$/;

/** Atomic D1 admission: denied/replayed claims never authorize an inference call.
 * The caller must invoke the provider only if admitted === true and settle or
 * release in a finally block. A lost response keeps its reservation charged.
 */
export async function reserveInference(db: D1Database, r: InferenceReservation) {
  if (![r.reservationId, r.cycleId].every((x) => typeof x === "string" && SAFE_ID.test(x)) ||
      !/^[A-Za-z0-9][A-Za-z0-9._:/-]{0,191}$/.test(r.modelId) || typeof r.modelId !== "string" ||
      !Number.isSafeInteger(r.tokens) || r.tokens <= 0 ||
      !Number.isSafeInteger(r.microUsd) || r.microUsd <= 0 ||
      !Number.isSafeInteger(r.now) || r.now < 0) throw new Error("Invalid inference reservation");

  const result = await db.prepare(`INSERT INTO sie_inference_reservations
    (reservation_id, cycle_id, model_id, tokens, micro_usd, state, created_at)
    SELECT ?, c.cycle_id, ?, ?, ?, 'reserved', ?
    FROM sie_cycles c JOIN sie_control ctl ON ctl.id=1 JOIN sie_cycle_budget p ON p.cycle_id=c.cycle_id
    WHERE c.cycle_id=? AND c.state='active' AND c.deadline>?
      AND ctl.paused=0
      AND (SELECT COUNT(*) FROM sie_inference_reservations WHERE cycle_id=c.cycle_id) < p.max_requests
      AND (SELECT COUNT(*) FROM sie_inference_reservations WHERE cycle_id=c.cycle_id AND model_id=?) < p.max_model_requests
      AND (EXISTS (SELECT 1 FROM sie_inference_reservations WHERE cycle_id=c.cycle_id AND model_id=?) OR
           (SELECT COUNT(DISTINCT model_id) FROM sie_inference_reservations WHERE cycle_id=c.cycle_id) < p.max_models)
      AND ? <= p.max_cycle_tokens - COALESCE((SELECT SUM(tokens) FROM sie_inference_reservations WHERE cycle_id=c.cycle_id), 0)
      AND ? <= p.max_cycle_micro_usd - COALESCE((SELECT SUM(micro_usd) FROM sie_inference_reservations WHERE cycle_id=c.cycle_id), 0)
      AND ? <= p.max_model_tokens - COALESCE((SELECT SUM(tokens) FROM sie_inference_reservations WHERE cycle_id=c.cycle_id AND model_id=?), 0)
      AND ? <= p.max_model_micro_usd - COALESCE((SELECT SUM(micro_usd) FROM sie_inference_reservations WHERE cycle_id=c.cycle_id AND model_id=?), 0)
      AND (SELECT COUNT(*) FROM sie_inference_reservations WHERE cycle_id=c.cycle_id AND state='reserved') < p.max_concurrent
    ON CONFLICT DO NOTHING`).bind(
    r.reservationId, r.modelId, r.tokens, r.microUsd, r.now,
    r.cycleId, r.now, r.modelId, r.modelId, r.tokens, r.microUsd, r.tokens, r.modelId, r.microUsd, r.modelId,
  ).run();
  return { admitted: result.meta.changes === 1, reservationId: r.reservationId };
}

export async function finishReservation(db: D1Database, cycleId: string, id: string, outcome: "settled" | "released", now: number) {
  if (!SAFE_ID.test(cycleId) || !SAFE_ID.test(id) || !Number.isSafeInteger(now) || now < 0) throw new Error("Invalid reservation completion");
  const result = await db.prepare(`UPDATE sie_inference_reservations SET state=?, finished_at=?
    WHERE cycle_id=? AND reservation_id=? AND state='reserved' AND created_at<=?`).bind(outcome, now, cycleId, id, now).run();
  return result.meta.changes === 1;
}