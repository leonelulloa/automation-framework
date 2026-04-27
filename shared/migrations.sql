-- ===================================================================
-- PRODUCTION FRAMEWORK — Database Migrations
-- ===================================================================
--
-- Run this ONCE on your Supabase project to create all shared tables
-- needed by production-grade workflows.
--
-- These tables are SHARED across all workflows — you only create them once.
-- Individual workflow tables (youtube_videos, blog_articles, etc.) are
-- in each workflow's own SETUP.md.
--
-- ===================================================================


-- -------------------------------------------------------------------
-- 1. KILL SWITCH — one row per workflow
-- -------------------------------------------------------------------
-- Flip `enabled` to false to instantly halt any workflow.
-- Can be done from Supabase dashboard, from SQL, or from a Telegram bot.

CREATE TABLE IF NOT EXISTS workflow_kill_switch (
  workflow_id TEXT PRIMARY KEY,
  enabled BOOLEAN NOT NULL DEFAULT true,
  disabled_by TEXT,
  disabled_at TIMESTAMPTZ,
  reason TEXT
);

COMMENT ON TABLE workflow_kill_switch IS 'Global kill switch for production workflows. Flip enabled=false to halt a workflow instantly.';


-- -------------------------------------------------------------------
-- 2. RATE LIMIT LOG — tracks API call counts per workflow
-- -------------------------------------------------------------------
-- Used by the rate limiter utility to count calls within time windows.
-- Query: SELECT COUNT(*) WHERE workflow_id=X AND api_name=Y AND called_at >= window_start

CREATE TABLE IF NOT EXISTS rate_limit_log (
  id SERIAL PRIMARY KEY,
  workflow_id TEXT NOT NULL,
  api_name TEXT NOT NULL DEFAULT 'default',
  cost INTEGER NOT NULL DEFAULT 1,
  called_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rate_limit_lookup
  ON rate_limit_log (workflow_id, api_name, called_at DESC);

-- Auto-cleanup: delete entries older than 90 days to prevent table bloat
-- Run this periodically or set up a Supabase cron:
-- DELETE FROM rate_limit_log WHERE called_at < NOW() - INTERVAL '90 days';

COMMENT ON TABLE rate_limit_log IS 'Tracks API call counts for workflow-level rate limiting. Auto-cleanup entries older than 90 days.';


-- -------------------------------------------------------------------
-- 3. CIRCUIT BREAKERS — one row per workflow
-- -------------------------------------------------------------------
-- When a workflow detects too many errors in a short window, it "trips"
-- the breaker by setting open_until to a future timestamp.
-- While open, the workflow refuses to run.

CREATE TABLE IF NOT EXISTS circuit_breakers (
  workflow_id TEXT PRIMARY KEY,
  open_until TIMESTAMPTZ,
  reason TEXT,
  tripped_at TIMESTAMPTZ,
  trip_count INTEGER NOT NULL DEFAULT 0
);

COMMENT ON TABLE circuit_breakers IS 'Circuit breaker state per workflow. open_until in the future = breaker is tripped, workflow refuses to run.';


-- -------------------------------------------------------------------
-- 4. WORKFLOW ERRORS — recent errors for circuit breaker decisions
-- -------------------------------------------------------------------
-- The circuit breaker counts errors in the last 5 minutes.
-- Auto-cleanup entries older than 24 hours.

CREATE TABLE IF NOT EXISTS workflow_errors (
  id SERIAL PRIMARY KEY,
  workflow_id TEXT NOT NULL,
  error_message TEXT,
  error_details JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workflow_errors_lookup
  ON workflow_errors (workflow_id, created_at DESC);

-- Auto-cleanup:
-- DELETE FROM workflow_errors WHERE created_at < NOW() - INTERVAL '24 hours';

COMMENT ON TABLE workflow_errors IS 'Recent errors per workflow, used by circuit breaker to detect failure cascades. Auto-cleanup daily.';


-- -------------------------------------------------------------------
-- 5. DEAD LETTER QUEUE — failed items that need investigation
-- -------------------------------------------------------------------
-- Items that fail processing after all retries land here.
-- The DLQ lets you: see what's failing, retry manually, spot patterns.

CREATE TABLE IF NOT EXISTS workflow_dead_letter_queue (
  id SERIAL PRIMARY KEY,
  workflow_id TEXT NOT NULL,
  item_reference TEXT NOT NULL,
  error_message TEXT,
  error_details JSONB,
  first_failed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_failed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fail_count INTEGER NOT NULL DEFAULT 1,
  resolved_at TIMESTAMPTZ,
  resolved_notes TEXT,
  resolved_by TEXT,
  UNIQUE(workflow_id, item_reference)
);

CREATE INDEX IF NOT EXISTS idx_dlq_unresolved
  ON workflow_dead_letter_queue (workflow_id, resolved_at)
  WHERE resolved_at IS NULL;

COMMENT ON TABLE workflow_dead_letter_queue IS 'Failed items that exhausted retries. Investigate, fix root cause, then mark resolved.';


-- -------------------------------------------------------------------
-- 6. REGISTER INITIAL WORKFLOWS IN KILL SWITCH
-- -------------------------------------------------------------------
-- Add your workflows here. Each one starts enabled.

INSERT INTO workflow_kill_switch (workflow_id, enabled) VALUES
  ('wf02-youtube-scanner', true),
  ('wf03-blog-supply-scanner', true),
  ('wf04-ai-news-monitor', true),
  ('wf05-question-demand-collector', true),
  ('wf06-community-signals-collector', true)
ON CONFLICT (workflow_id) DO NOTHING;


-- -------------------------------------------------------------------
-- VERIFY SETUP
-- -------------------------------------------------------------------
-- Run this to confirm everything was created:
--
--   SELECT table_name FROM information_schema.tables
--   WHERE table_schema = 'public'
--   AND table_name IN (
--     'workflow_kill_switch',
--     'rate_limit_log',
--     'circuit_breakers',
--     'workflow_errors',
--     'workflow_dead_letter_queue'
--   )
--   ORDER BY table_name;
--
-- Expected: 5 rows.
