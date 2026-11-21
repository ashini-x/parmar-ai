import { describe, expect, it } from "vitest";
import type { Env } from "../src/config/env";
import { claimArenaEngineer } from "../src/ai/arena-persistence";

const runId = "15b38702-753c-4a1d-bfc8-6e812625990d";

function arenaRunRow(startedAt: string) {
  return {
    id: runId,
    environment: "staging",
    schema_version: 1,
    created_at: new Date(Date.now() - 60 * 60_000).toISOString(),
    updated_at: new Date(Date.now() - 60 * 60_000).toISOString(),
    expires_at: new Date(Date.now() + 60 * 60_000).toISOString(),
    question: "Saved test question",
    recent_conversation_json: "[]",
    target_model: "auto",
    prompt_metadata_json: "{}",
    left_result_json: JSON.stringify({ ok: true, packet: { answer: "Vertex" } }),
    right_result_json: JSON.stringify({ ok: true, packet: { answer: "FreeModel" } }),
    state: "judged",
    judge_status: "completed",
    judge_started_at: null,
    judge_json: JSON.stringify({ ok: true, mode: "blind", winner: "left" }),
    judge_mode: "blind",
    judge_winner: "left",
    left_score: 92,
    right_score: 65,
    engineer_eligible: 1,
    engineer_status: "running",
    engineer_started_at: startedAt,
  };
}

function makeDb(row: ReturnType<typeof arenaRunRow>, claimChanges: number) {
  const batchSql: string[] = [];
  const db = {
    prepare(sql: string) {
      const statement = {
        sql,
        bind() { return statement; },
        async first<T>() {
          return sql.startsWith("SELECT * FROM arena_runs") ? structuredClone(row) as T : null;
        },
        async run() {
          return { success: true, meta: { changes: 0 } };
        },
      };
      return statement;
    },
    async batch(statements: Array<{ sql: string; run: () => Promise<unknown> }>) {
      batchSql.push(...statements.map((statement) => statement.sql));
      return [
        { success: true, meta: { changes: claimChanges } },
        { success: true, meta: { changes: 1 } },
      ];
    },
    batchSql,
  };
  return db;
}

describe("Arena Engineer stale request recovery", () => {
  it("atomically reclaims a request older than the recovery window and closes its abandoned report", async () => {
    const row = arenaRunRow(new Date(Date.now() - 45 * 60_000).toISOString());
    const db = makeDb(row, 1);
    const env = { ENVIRONMENT: "staging", DB: db } as unknown as Env;
    await expect(claimArenaEngineer(env, runId)).resolves.toBe("claimed");
    expect(db.batchSql).toHaveLength(2);
    expect(db.batchSql.join("\n")).toContain("UPDATE arena_engineer_reports SET status = 'failed'");
    expect(db.batchSql[0]).toContain("engineer_started_at IS NULL OR engineer_started_at < ?");
    expect(db.batchSql[1]).toContain("status = 'failed'");
    expect(db.batchSql[1]).toContain("engineer_stale_recovered");
    expect(db.batchSql[1]).toContain("created_at < ?");
  });

  it("does not reclaim an active Engineer request", async () => {
    const row = arenaRunRow(new Date(Date.now() - 2 * 60_000).toISOString());
    const db = makeDb(row, 0);
    const env = { ENVIRONMENT: "staging", DB: db } as unknown as Env;
    await expect(claimArenaEngineer(env, runId)).resolves.toBe("busy");
  });
});
