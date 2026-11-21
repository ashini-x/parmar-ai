import type { Env } from "../config/env";
import {
  ArenaPersistenceError,
  deleteArenaRun,
  getArenaRunWithReports,
  listArenaRuns,
} from "./arena-persistence";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
}

function failure(error: unknown): Response {
  const code = error instanceof ArenaPersistenceError ? error.code : "arena_storage_operation_failed";
  const status = error instanceof ArenaPersistenceError ? error.status : 503;
  return json({ ok: false, error: code }, status);
}

export async function handleArenaHistory(env: Env, url: URL): Promise<Response> {
  try {
    const page = Number.parseInt(url.searchParams.get("page") ?? "1", 10);
    const limit = Number.parseInt(url.searchParams.get("limit") ?? "20", 10);
    return json({ ok: true, ...await listArenaRuns(env, page, limit) });
  } catch (error) {
    return failure(error);
  }
}

export async function handleArenaRunDetail(env: Env, id: string): Promise<Response> {
  try {
    const value = await getArenaRunWithReports(env, id);
    return value ? json({ ok: true, ...value }) : json({ ok: false, error: "arena_run_not_found" }, 404);
  } catch (error) {
    return failure(error);
  }
}

export async function handleArenaRunDelete(env: Env, id: string): Promise<Response> {
  try {
    const deleted = await deleteArenaRun(env, id);
    return deleted ? json({ ok: true, deleted: true }) : json({ ok: false, error: "arena_run_not_found" }, 404);
  } catch (error) {
    return failure(error);
  }
}
