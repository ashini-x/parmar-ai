-- Arena staging-only persistence schema.
-- This directory is bound only from wrangler.arena-staging.jsonc and is applied
-- only to parmar-ai-arena-staging by the Arena staging deployment workflow.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS arena_runs (
  id TEXT PRIMARY KEY,
  environment TEXT NOT NULL CHECK (environment = 'staging'),
  schema_version INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  question TEXT NOT NULL,
  recent_conversation_json TEXT NOT NULL,
  target_model TEXT NOT NULL,
  prompt_metadata_json TEXT NOT NULL,
  left_result_json TEXT NOT NULL,
  right_result_json TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('generated', 'judged', 'judge_failed')),
  judge_status TEXT NOT NULL DEFAULT 'idle' CHECK (judge_status IN ('idle', 'running', 'completed', 'failed')),
  judge_started_at TEXT,
  judge_json TEXT,
  judge_mode TEXT,
  judge_winner TEXT,
  left_score INTEGER,
  right_score INTEGER,
  engineer_eligible INTEGER NOT NULL DEFAULT 0 CHECK (engineer_eligible IN (0, 1)),
  engineer_status TEXT NOT NULL DEFAULT 'idle' CHECK (engineer_status IN ('idle', 'running', 'completed', 'failed')),
  engineer_started_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_arena_runs_created
  ON arena_runs(created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_arena_runs_expiry
  ON arena_runs(expires_at);
CREATE INDEX IF NOT EXISTS idx_arena_runs_eligibility
  ON arena_runs(state, engineer_eligible, engineer_status, created_at DESC);

CREATE TABLE IF NOT EXISTS arena_engineer_reports (
  id TEXT PRIMARY KEY,
  run_id TEXT NOT NULL REFERENCES arena_runs(id) ON DELETE CASCADE,
  schema_version INTEGER NOT NULL,
  prompt_version TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('running', 'completed', 'failed')),
  model TEXT NOT NULL,
  thinking_level TEXT NOT NULL,
  created_at TEXT NOT NULL,
  completed_at TEXT,
  latency_ms REAL,
  timings_json TEXT,
  tokens_json TEXT,
  estimated_cost_usd REAL,
  estimate_basis TEXT,
  diagnosis_json TEXT,
  coding_agent_prompt_md TEXT,
  error_code TEXT,
  error_message TEXT
);

CREATE INDEX IF NOT EXISTS idx_arena_engineer_reports_run
  ON arena_engineer_reports(run_id, created_at DESC);
