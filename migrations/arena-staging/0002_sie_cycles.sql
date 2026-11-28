-- Start paused until staging isolation and the provider spend cap are verified.
CREATE TABLE sie_control (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  paused INTEGER NOT NULL CHECK (paused IN (0, 1))
);
INSERT INTO sie_control VALUES (1, 1);

-- cycle_id is also the durable Workflow instance id; never recycle a completed id.
CREATE TABLE sie_cycles (
  cycle_id TEXT PRIMARY KEY NOT NULL,
  source TEXT NOT NULL CHECK (source IN ('cron', 'manual')),
  started_at INTEGER NOT NULL,
  deadline INTEGER NOT NULL CHECK (deadline > started_at),
  state TEXT NOT NULL CHECK (state IN ('active', 'completed', 'expired', 'failed'))
);
CREATE UNIQUE INDEX sie_one_active_cycle ON sie_cycles(state) WHERE state = 'active';
