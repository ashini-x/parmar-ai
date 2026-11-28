-- Hard, pre-inference reservations. All monetary values are integer micro-USD.
CREATE TABLE sie_budget_policy (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  max_cycle_tokens INTEGER NOT NULL CHECK (max_cycle_tokens > 0),
  max_cycle_micro_usd INTEGER NOT NULL CHECK (max_cycle_micro_usd > 0),
  max_model_tokens INTEGER NOT NULL CHECK (max_model_tokens > 0),
  max_model_micro_usd INTEGER NOT NULL CHECK (max_model_micro_usd > 0),
  max_concurrent INTEGER NOT NULL CHECK (max_concurrent > 0),
  max_requests INTEGER NOT NULL CHECK (max_requests BETWEEN 1 AND 10000),
  max_model_requests INTEGER NOT NULL CHECK (max_model_requests BETWEEN 1 AND 10000),
  max_models INTEGER NOT NULL CHECK (max_models BETWEEN 1 AND 1000)
) STRICT;
-- Intentionally no policy row. Unpausing by itself must not authorize spending.
CREATE TABLE sie_cycle_budget (
  cycle_id TEXT PRIMARY KEY NOT NULL REFERENCES sie_cycles(cycle_id),
  max_cycle_tokens INTEGER NOT NULL CHECK (max_cycle_tokens > 0),
  max_cycle_micro_usd INTEGER NOT NULL CHECK (max_cycle_micro_usd > 0),
  max_model_tokens INTEGER NOT NULL CHECK (max_model_tokens > 0),
  max_model_micro_usd INTEGER NOT NULL CHECK (max_model_micro_usd > 0),
  max_concurrent INTEGER NOT NULL CHECK (max_concurrent > 0),
  max_requests INTEGER NOT NULL CHECK (max_requests BETWEEN 1 AND 10000),
  max_model_requests INTEGER NOT NULL CHECK (max_model_requests BETWEEN 1 AND 10000),
  max_models INTEGER NOT NULL CHECK (max_models BETWEEN 1 AND 1000)
) STRICT;
CREATE TRIGGER sie_pin_budget AFTER INSERT ON sie_cycles BEGIN
  INSERT INTO sie_cycle_budget (cycle_id, max_cycle_tokens, max_cycle_micro_usd, max_model_tokens, max_model_micro_usd, max_concurrent, max_requests, max_model_requests, max_models)
    SELECT NEW.cycle_id, max_cycle_tokens, max_cycle_micro_usd, max_model_tokens, max_model_micro_usd, max_concurrent, max_requests, max_model_requests, max_models FROM sie_budget_policy WHERE id=1;
END;
CREATE TRIGGER sie_budget_immutable BEFORE UPDATE ON sie_cycle_budget BEGIN
  SELECT RAISE(ABORT, 'cycle budget is immutable');
END;

CREATE TABLE sie_inference_reservations (
  reservation_id TEXT NOT NULL,
  cycle_id TEXT NOT NULL REFERENCES sie_cycles(cycle_id),
  model_id TEXT NOT NULL,
  tokens INTEGER NOT NULL CHECK (tokens > 0),
  micro_usd INTEGER NOT NULL CHECK (micro_usd > 0),
  state TEXT NOT NULL CHECK (state IN ('reserved', 'settled', 'released')),
  created_at INTEGER NOT NULL,
  finished_at INTEGER,
  PRIMARY KEY (cycle_id, reservation_id)
) STRICT;
CREATE INDEX sie_reservations_cycle ON sie_inference_reservations(cycle_id, state);
CREATE INDEX sie_reservations_model ON sie_inference_reservations(cycle_id, model_id, state);