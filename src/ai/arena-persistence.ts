import type { Env } from "../config/env";

const RUN_SCHEMA_VERSION = 1;
const REPORT_SCHEMA_VERSION = 2;
const MAX_RUN_JSON_CHARS = 450_000;
const MAX_SIDE_JSON_CHARS = 180_000;
const MAX_REPORT_PROMPT_CHARS = 60_000;
const RETENTION_DAYS = 90;
const CLAIM_STALE_MS = 15 * 60_000;

export class ArenaPersistenceError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, status = 503) {
    super(code);
    this.name = "ArenaPersistenceError";
    this.code = code;
    this.status = status;
  }
}

export interface ArenaRunInput {
  question: string;
  recentConversation: unknown[];
  targetModel: string;
  prompt: Record<string, unknown>;
  left: Record<string, unknown>;
  right: Record<string, unknown>;
}

export interface ArenaRunRecord {
  id: string;
  environment: "staging";
  schemaVersion: number;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  question: string;
  recentConversation: unknown[];
  targetModel: string;
  prompt: Record<string, unknown>;
  left: Record<string, unknown>;
  right: Record<string, unknown>;
  state: "generated" | "judged" | "judge_failed";
  judgeStatus: "idle" | "running" | "completed" | "failed";
  judge: Record<string, unknown> | null;
  judgeMode: string | null;
  judgeWinner: string | null;
  leftScore: number | null;
  rightScore: number | null;
  engineerEligible: boolean;
  engineerStatus: "idle" | "running" | "completed" | "failed";
  engineerStartedAt: string | null;
}

export interface ArenaEngineerReportRecord {
  id: string;
  runId: string;
  status: "running" | "completed" | "failed";
  model: string;
  thinkingLevel: string;
  createdAt: string;
  completedAt: string | null;
  latencyMs: number | null;
  timings: Record<string, unknown> | null;
  tokens: Record<string, unknown> | null;
  estimatedCostUsd: number | null;
  estimateBasis: string | null;
  diagnosis: Record<string, unknown> | null;
  codingAgentPrompt: string | null;
  errorCode: string | null;
  errorMessage: string | null;
}

interface ArenaRunRow {
  id: string;
  environment: string;
  schema_version: number;
  created_at: string;
  updated_at: string;
  expires_at: string;
  question: string;
  recent_conversation_json: string;
  target_model: string;
  prompt_metadata_json: string;
  left_result_json: string;
  right_result_json: string;
  state: string;
  judge_status: string;
  judge_started_at: string | null;
  judge_json: string | null;
  judge_mode: string | null;
  judge_winner: string | null;
  left_score: number | null;
  right_score: number | null;
  engineer_eligible: number;
  engineer_status: string;
  engineer_started_at: string | null;
}

interface ArenaReportRow {
  id: string;
  run_id: string;
  status: string;
  model: string;
  thinking_level: string;
  created_at: string;
  completed_at: string | null;
  latency_ms: number | null;
  timings_json: string | null;
  tokens_json: string | null;
  estimated_cost_usd: number | null;
  estimate_basis: string | null;
  diagnosis_json: string | null;
  coding_agent_prompt_md: string | null;
  error_code: string | null;
  error_message: string | null;
}

function assertStagingDatabase(env: Env): void {
  if (env.ENVIRONMENT !== "staging") throw new ArenaPersistenceError("arena_staging_only", 404);
  if (!env.DB) throw new ArenaPersistenceError("arena_staging_database_unavailable", 503);
}

function safeJson(value: unknown, maxChars: number): string {
  let serialized: string;
  try {
    const result = JSON.stringify(value);
    if (typeof result !== "string") throw new Error("not_serializable");
    serialized = result;
  } catch {
    throw new ArenaPersistenceError("arena_record_invalid", 400);
  }
  if (!serialized || serialized.length > maxChars) throw new ArenaPersistenceError("arena_record_too_large", 413);
  return serialized;
}

function parseJson<T>(value: string | null, fallback: T): T {
  if (!value) return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    throw new ArenaPersistenceError("arena_record_corrupt", 409);
  }
}

export function isArenaRunId(value: unknown): value is string {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
}

function sideSucceeded(side: Record<string, unknown> | null): boolean {
  return Boolean(side && side.ok === true && side.packet && typeof side.packet === "object");
}

/** Eligibility is calculated only from canonical D1-loaded provider mapping and judge data. */
export function isArenaEngineerEligible(input: {
  judgeMode: string | null;
  judgeWinner: string | null;
  leftScore: number | null;
  rightScore: number | null;
  left: Record<string, unknown>;
  right: Record<string, unknown>;
}): boolean {
  if (input.judgeWinner !== "left") return false;
  if (input.judgeMode === "blind") {
    return typeof input.leftScore === "number" &&
      typeof input.rightScore === "number" &&
      input.leftScore - input.rightScore > 4 &&
      sideSucceeded(input.left);
  }
  return input.judgeMode === "availability_only" &&
    sideSucceeded(input.left) &&
    input.right.ok === false;
}

function mapRun(row: ArenaRunRow): ArenaRunRecord {
  if (row.environment !== "staging" || row.schema_version !== RUN_SCHEMA_VERSION) {
    throw new ArenaPersistenceError("arena_schema_unsupported", 409);
  }
  const recentConversation = parseJson<unknown[]>(row.recent_conversation_json, []);
  const prompt = parseJson<Record<string, unknown>>(row.prompt_metadata_json, {});
  const left = parseJson<Record<string, unknown>>(row.left_result_json, {});
  const right = parseJson<Record<string, unknown>>(row.right_result_json, {});
  const judge = parseJson<Record<string, unknown> | null>(row.judge_json, null);
  if (!Array.isArray(recentConversation) || !left || !right || typeof left !== "object" || typeof right !== "object") {
    throw new ArenaPersistenceError("arena_record_corrupt", 409);
  }
  return {
    id: row.id,
    environment: "staging",
    schemaVersion: row.schema_version,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    expiresAt: row.expires_at,
    question: row.question,
    recentConversation,
    targetModel: row.target_model,
    prompt,
    left,
    right,
    state: row.state as ArenaRunRecord["state"],
    judgeStatus: row.judge_status as ArenaRunRecord["judgeStatus"],
    judge,
    judgeMode: row.judge_mode,
    judgeWinner: row.judge_winner,
    leftScore: row.left_score,
    rightScore: row.right_score,
    engineerEligible: row.engineer_eligible === 1,
    engineerStatus: row.engineer_status as ArenaRunRecord["engineerStatus"],
    engineerStartedAt: row.engineer_started_at,
  };
}

function mapReport(row: ArenaReportRow): ArenaEngineerReportRecord {
  if (row.status !== "running" && row.status !== "completed" && row.status !== "failed") {
    throw new ArenaPersistenceError("arena_report_corrupt", 409);
  }
  return {
    id: row.id,
    runId: row.run_id,
    status: row.status,
    model: row.model,
    thinkingLevel: row.thinking_level,
    createdAt: row.created_at,
    completedAt: row.completed_at,
    latencyMs: row.latency_ms,
    timings: parseJson<Record<string, unknown> | null>(row.timings_json, null),
    tokens: parseJson<Record<string, unknown> | null>(row.tokens_json, null),
    estimatedCostUsd: row.estimated_cost_usd,
    estimateBasis: row.estimate_basis,
    diagnosis: parseJson<Record<string, unknown> | null>(row.diagnosis_json, null),
    codingAgentPrompt: row.coding_agent_prompt_md,
    errorCode: row.error_code,
    errorMessage: row.error_message,
  };
}

export async function saveGeneratedArenaRun(env: Env, input: ArenaRunInput): Promise<string> {
  assertStagingDatabase(env);
  if (!input.question.trim() || input.question.length > 4_000) throw new ArenaPersistenceError("arena_question_invalid", 400);
  const recentJson = safeJson(input.recentConversation, 80_000);
  const promptJson = safeJson(input.prompt, 4_000);
  const leftJson = safeJson(input.left, MAX_SIDE_JSON_CHARS);
  const rightJson = safeJson(input.right, MAX_SIDE_JSON_CHARS);
  const totalChars = input.question.length + recentJson.length + promptJson.length + leftJson.length + rightJson.length;
  if (totalChars > MAX_RUN_JSON_CHARS) throw new ArenaPersistenceError("arena_record_too_large", 413);

  const id = crypto.randomUUID();
  const now = new Date();
  const createdAt = now.toISOString();
  const expiresAt = new Date(now.getTime() + RETENTION_DAYS * 24 * 60 * 60_000).toISOString();
  try {
    const result = await env.DB!.prepare(
      "INSERT INTO arena_runs (id, environment, schema_version, created_at, updated_at, expires_at, question, recent_conversation_json, target_model, prompt_metadata_json, left_result_json, right_result_json, state, judge_status, judge_json, engineer_eligible, engineer_status) VALUES (?, 'staging', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'generated', 'idle', NULL, 0, 'idle')",
    ).bind(id, RUN_SCHEMA_VERSION, createdAt, createdAt, expiresAt, input.question, recentJson, input.targetModel.slice(0, 128), promptJson, leftJson, rightJson).run();
    if (!result.success || result.meta?.changes !== 1) throw new ArenaPersistenceError("arena_run_save_failed");
    return id;
  } catch (error) {
    if (error instanceof ArenaPersistenceError) throw error;
    throw new ArenaPersistenceError("arena_run_save_failed");
  }
}

export async function loadArenaRun(env: Env, id: string): Promise<ArenaRunRecord | null> {
  assertStagingDatabase(env);
  if (!isArenaRunId(id)) throw new ArenaPersistenceError("arena_run_id_invalid", 400);
  try {
    const row = await env.DB!.prepare("SELECT * FROM arena_runs WHERE id = ? AND environment = 'staging' LIMIT 1")
      .bind(id).first<ArenaRunRow>();
    return row ? mapRun(row) : null;
  } catch (error) {
    if (error instanceof ArenaPersistenceError) throw error;
    throw new ArenaPersistenceError("arena_run_load_failed");
  }
}

export async function claimArenaJudge(env: Env, id: string): Promise<"claimed" | "judged" | "busy" | "missing"> {
  assertStagingDatabase(env);
  const existing = await loadArenaRun(env, id);
  if (!existing) return "missing";
  if (existing.state === "judged") return "judged";
  const now = new Date().toISOString();
  const staleBefore = new Date(Date.now() - CLAIM_STALE_MS).toISOString();
  try {
    const result = await env.DB!.prepare(
      "UPDATE arena_runs SET judge_status = 'running', judge_started_at = ?, updated_at = ? WHERE id = ? AND environment = 'staging' AND state IN ('generated', 'judge_failed') AND (judge_status IN ('idle', 'failed') OR (judge_status = 'running' AND judge_started_at < ?))",
    ).bind(now, now, id, staleBefore).run();
    if (!result.success) throw new Error("claim_failed");
    if ((result.meta?.changes ?? 0) === 1) return "claimed";
    const latest = await loadArenaRun(env, id);
    if (latest?.state === "judged") return "judged";
    return "busy";
  } catch (error) {
    if (error instanceof ArenaPersistenceError) throw error;
    throw new ArenaPersistenceError("arena_judge_claim_failed");
  }
}

export async function releaseArenaJudgeClaim(env: Env, id: string): Promise<void> {
  assertStagingDatabase(env);
  const now = new Date().toISOString();
  try {
    await env.DB!.prepare(
      "UPDATE arena_runs SET judge_status = 'failed', judge_started_at = NULL, updated_at = ? WHERE id = ? AND environment = 'staging' AND judge_status = 'running'",
    ).bind(now, id).run();
  } catch {
    // The request already returns a non-saved state. A stale-claim timeout permits recovery.
  }
}

export async function saveArenaJudge(env: Env, id: string, judge: Record<string, unknown>): Promise<boolean> {
  assertStagingDatabase(env);
  const run = await loadArenaRun(env, id);
  if (!run) throw new ArenaPersistenceError("arena_run_not_found", 404);
  const judgeJson = safeJson(judge, 40_000);
  const ok = judge.ok !== false && typeof judge.mode === "string" && judge.mode !== "unavailable";
  const mode = typeof judge.mode === "string" ? judge.mode : null;
  const winner = typeof judge.winner === "string" ? judge.winner : null;
  const scores = judge.overallScores && typeof judge.overallScores === "object"
    ? judge.overallScores as Record<string, unknown>
    : {};
  const leftScore = typeof scores.left === "number" && Number.isFinite(scores.left) ? scores.left : null;
  const rightScore = typeof scores.right === "number" && Number.isFinite(scores.right) ? scores.right : null;
  const eligible = ok && isArenaEngineerEligible({
    judgeMode: mode,
    judgeWinner: winner,
    leftScore,
    rightScore,
    left: run.left,
    right: run.right,
  });
  const now = new Date().toISOString();
  try {
    const result = await env.DB!.prepare(
      "UPDATE arena_runs SET state = ?, judge_status = ?, judge_started_at = NULL, judge_json = ?, judge_mode = ?, judge_winner = ?, left_score = ?, right_score = ?, engineer_eligible = ?, updated_at = ? WHERE id = ? AND environment = 'staging' AND judge_status = 'running'",
    ).bind(ok ? "judged" : "judge_failed", ok ? "completed" : "failed", judgeJson, mode, winner, leftScore, rightScore, eligible ? 1 : 0, now, id).run();
    if (!result.success || result.meta?.changes !== 1) throw new ArenaPersistenceError("arena_judge_save_failed");
    return eligible;
  } catch (error) {
    if (error instanceof ArenaPersistenceError) throw error;
    throw new ArenaPersistenceError("arena_judge_save_failed");
  }
}

export async function listArenaRuns(env: Env, page = 1, requestedLimit = 20): Promise<{
  runs: Array<Record<string, unknown>>;
  page: number;
  limit: number;
  hasMore: boolean;
}> {
  assertStagingDatabase(env);
  const limit = Math.max(1, Math.min(50, Math.floor(requestedLimit) || 20));
  const safePage = Math.max(1, Math.min(10_000, Math.floor(page) || 1));
  const now = new Date().toISOString();
  try {
    await env.DB!.batch([
      env.DB!.prepare("DELETE FROM arena_engineer_reports WHERE run_id IN (SELECT id FROM arena_runs WHERE expires_at <= ? ORDER BY expires_at LIMIT 25)").bind(now),
      env.DB!.prepare("DELETE FROM arena_runs WHERE id IN (SELECT id FROM arena_runs WHERE expires_at <= ? ORDER BY expires_at LIMIT 25)").bind(now),
    ]);
    const result = await env.DB!.prepare(
      "SELECT id, created_at, updated_at, question, target_model, state, judge_mode, judge_winner, left_score, right_score, engineer_eligible, engineer_status FROM arena_runs WHERE environment = 'staging' AND expires_at > ? ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?",
    ).bind(now, limit + 1, (safePage - 1) * limit).all<Record<string, unknown>>();
    const rows = result.results ?? [];
    return {
      runs: rows.slice(0, limit).map((row) => ({
        id: String(row.id),
        createdAt: String(row.created_at),
        updatedAt: String(row.updated_at),
        question: String(row.question),
        targetModel: String(row.target_model),
        state: String(row.state),
        judgeMode: row.judge_mode ?? null,
        judgeWinner: row.judge_winner ?? null,
        leftScore: typeof row.left_score === "number" ? row.left_score : null,
        rightScore: typeof row.right_score === "number" ? row.right_score : null,
        engineerEligible: row.engineer_eligible === 1,
        engineerStatus: String(row.engineer_status),
      })),
      page: safePage,
      limit,
      hasMore: rows.length > limit,
    };
  } catch {
    throw new ArenaPersistenceError("arena_history_load_failed");
  }
}

export async function listArenaReports(env: Env, runId: string): Promise<ArenaEngineerReportRecord[]> {
  assertStagingDatabase(env);
  if (!isArenaRunId(runId)) throw new ArenaPersistenceError("arena_run_id_invalid", 400);
  try {
    const result = await env.DB!.prepare(
      "SELECT * FROM arena_engineer_reports WHERE run_id = ? ORDER BY created_at DESC LIMIT 10",
    ).bind(runId).all<ArenaReportRow>();
    return (result.results ?? []).map(mapReport);
  } catch {
    throw new ArenaPersistenceError("arena_report_load_failed");
  }
}

export async function deleteArenaRun(env: Env, id: string): Promise<boolean> {
  assertStagingDatabase(env);
  if (!isArenaRunId(id)) throw new ArenaPersistenceError("arena_run_id_invalid", 400);
  try {
    const result = await env.DB!.batch([
      env.DB!.prepare("DELETE FROM arena_engineer_reports WHERE run_id = ?").bind(id),
      env.DB!.prepare("DELETE FROM arena_runs WHERE id = ? AND environment = 'staging'").bind(id),
    ]);
    return (result[1]?.meta?.changes ?? 0) === 1;
  } catch {
    throw new ArenaPersistenceError("arena_run_delete_failed");
  }
}

export async function claimArenaEngineer(env: Env, runId: string): Promise<"claimed" | "completed" | "busy" | "ineligible" | "missing"> {
  assertStagingDatabase(env);
  const existing = await loadArenaRun(env, runId);
  if (!existing) return "missing";
  if (!existing.engineerEligible || existing.state !== "judged") return "ineligible";
  if (existing.engineerStatus === "completed") return "completed";
  const now = new Date().toISOString();
  const staleBefore = new Date(Date.now() - CLAIM_STALE_MS).toISOString();
  try {
    // The D1 batch is transactional: claim the stale run and close any abandoned
    // report rows together, before a fresh report is inserted by the caller.
    const results = await env.DB!.batch([
      env.DB!.prepare(
        "UPDATE arena_runs SET engineer_status = 'running', engineer_started_at = ?, updated_at = ? WHERE id = ? AND environment = 'staging' AND state = 'judged' AND engineer_eligible = 1 AND (engineer_status IN ('idle', 'failed') OR (engineer_status = 'running' AND (engineer_started_at IS NULL OR engineer_started_at < ?)))",
      ).bind(now, now, runId, staleBefore),
      env.DB!.prepare(
        "UPDATE arena_engineer_reports SET status = 'failed', completed_at = ?, error_code = 'engineer_stale_recovered', error_message = 'A previous Engineer request exceeded the recovery window. A new attempt was started.' WHERE run_id = ? AND status = 'running' AND created_at < ?",
      ).bind(now, runId, staleBefore),
    ]);
    if (!results[0]?.success) throw new Error("claim_failed");
    if ((results[0]?.meta?.changes ?? 0) === 1) return "claimed";
    const latest = await loadArenaRun(env, runId);
    if (latest?.engineerStatus === "completed") return "completed";
    return "busy";
  } catch {
    throw new ArenaPersistenceError("arena_engineer_claim_failed");
  }
}

export async function createRunningArenaReport(env: Env, input: {
  id: string;
  runId: string;
  model: string;
  thinkingLevel: string;
  promptVersion: string;
}): Promise<void> {
  assertStagingDatabase(env);
  const now = new Date().toISOString();
  try {
    const result = await env.DB!.prepare(
      "INSERT INTO arena_engineer_reports (id, run_id, schema_version, prompt_version, status, model, thinking_level, created_at) VALUES (?, ?, ?, ?, 'running', ?, ?, ?)",
    ).bind(input.id, input.runId, REPORT_SCHEMA_VERSION, input.promptVersion, input.model, input.thinkingLevel, now).run();
    if (!result.success || result.meta?.changes !== 1) throw new Error("report_create_failed");
  } catch {
    await failArenaEngineerRun(env, input.runId);
    throw new ArenaPersistenceError("arena_report_create_failed");
  }
}

export async function failArenaEngineerRun(env: Env, runId: string): Promise<void> {
  assertStagingDatabase(env);
  const now = new Date().toISOString();
  try {
    await env.DB!.prepare(
      "UPDATE arena_runs SET engineer_status = 'failed', engineer_started_at = NULL, updated_at = ? WHERE id = ? AND environment = 'staging' AND engineer_status = 'running'",
    ).bind(now, runId).run();
  } catch {
    // Stale-claim recovery is the final fallback.
  }
}

export async function failArenaEngineerReport(env: Env, input: {
  id: string;
  runId: string;
  errorCode: string;
  errorMessage: string;
  latencyMs?: number | null;
  timings?: Record<string, unknown> | null;
  tokens?: Record<string, unknown> | null;
  estimatedCostUsd?: number | null;
  estimateBasis?: string | null;
}): Promise<void> {
  assertStagingDatabase(env);
  const now = new Date().toISOString();
  try {
    const timingsJson = input.timings ? safeJson(input.timings, 2_000) : null;
    const tokensJson = input.tokens ? safeJson(input.tokens, 2_000) : null;
    await env.DB!.batch([
      env.DB!.prepare(
        "UPDATE arena_engineer_reports SET status = 'failed', completed_at = ?, latency_ms = ?, timings_json = ?, tokens_json = ?, estimated_cost_usd = ?, estimate_basis = ?, error_code = ?, error_message = ? WHERE id = ? AND run_id = ? AND status = 'running'",
      ).bind(now, input.latencyMs ?? null, timingsJson, tokensJson, input.estimatedCostUsd ?? null, input.estimateBasis?.slice(0, 300) ?? null, input.errorCode.slice(0, 80), input.errorMessage.slice(0, 240), input.id, input.runId),
      env.DB!.prepare(
        "UPDATE arena_runs SET engineer_status = 'failed', engineer_started_at = NULL, updated_at = ? WHERE id = ? AND engineer_status = 'running'",
      ).bind(now, input.runId),
    ]);
  } catch {
    await failArenaEngineerRun(env, input.runId);
  }
}

export async function completeArenaEngineerReport(env: Env, input: {
  id: string;
  runId: string;
  model: string;
  thinkingLevel: string;
  latencyMs: number;
  timings: Record<string, unknown>;
  tokens: Record<string, unknown>;
  estimatedCostUsd: number | null;
  estimateBasis: string;
  diagnosis: Record<string, unknown>;
  codingAgentPrompt: string;
}): Promise<void> {
  assertStagingDatabase(env);
  if (input.codingAgentPrompt.length < 500 || input.codingAgentPrompt.length > MAX_REPORT_PROMPT_CHARS) {
    throw new ArenaPersistenceError("arena_report_invalid", 422);
  }
  const diagnosisJson = safeJson(input.diagnosis, 100_000);
  const timingsJson = safeJson(input.timings, 2_000);
  const tokensJson = safeJson(input.tokens, 2_000);
  const now = new Date().toISOString();
  try {
    const result = await env.DB!.batch([
      env.DB!.prepare(
        "UPDATE arena_engineer_reports SET status = 'completed', model = ?, thinking_level = ?, completed_at = ?, latency_ms = ?, timings_json = ?, tokens_json = ?, estimated_cost_usd = ?, estimate_basis = ?, diagnosis_json = ?, coding_agent_prompt_md = ?, error_code = NULL, error_message = NULL WHERE id = ? AND run_id = ? AND status = 'running'",
      ).bind(input.model, input.thinkingLevel, now, input.latencyMs, timingsJson, tokensJson, input.estimatedCostUsd, input.estimateBasis.slice(0, 300), diagnosisJson, input.codingAgentPrompt, input.id, input.runId),
      env.DB!.prepare(
        "UPDATE arena_runs SET engineer_status = 'completed', engineer_started_at = NULL, updated_at = ? WHERE id = ? AND engineer_status = 'running' AND engineer_eligible = 1",
      ).bind(now, input.runId),
    ]);
    if (!result[0]?.success || !result[1]?.success ||
        result[0]?.meta?.changes !== 1 || result[1]?.meta?.changes !== 1) {
      throw new Error("report_save_failed");
    }
  } catch {
    await failArenaEngineerReport(env, {
      id: input.id, runId: input.runId,
      errorCode: "arena_report_save_failed",
      errorMessage: "Gemini completed the analysis, but the report could not be saved to staging D1.",
    });
    throw new ArenaPersistenceError("arena_report_save_failed");
  }
}

export async function getLatestCompletedArenaReport(env: Env, runId: string): Promise<ArenaEngineerReportRecord | null> {
  assertStagingDatabase(env);
  if (!isArenaRunId(runId)) throw new ArenaPersistenceError("arena_run_id_invalid", 400);
  try {
    const row = await env.DB!.prepare(
      "SELECT * FROM arena_engineer_reports WHERE run_id = ? AND status = 'completed' ORDER BY completed_at DESC LIMIT 1",
    ).bind(runId).first<ArenaReportRow>();
    return row ? mapReport(row) : null;
  } catch {
    throw new ArenaPersistenceError("arena_report_load_failed");
  }
}

export async function getArenaRunWithReports(env: Env, id: string): Promise<{
  run: ArenaRunRecord;
  reports: ArenaEngineerReportRecord[];
} | null> {
  const run = await loadArenaRun(env, id);
  if (!run) return null;
  const reports = await listArenaReports(env, id);
  return { run, reports };
}
