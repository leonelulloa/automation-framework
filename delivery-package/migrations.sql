-- ============================================
-- WF-ShortVideo — Database Setup
-- Run this in your Supabase SQL Editor
-- ============================================

-- 1. INFRASTRUCTURE TABLES (workflow safety systems)

CREATE TABLE IF NOT EXISTS workflow_kill_switch (
  id SERIAL PRIMARY KEY,
  workflow_id TEXT UNIQUE NOT NULL,
  enabled BOOLEAN DEFAULT true,
  reason TEXT,
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workflow_errors (
  id SERIAL PRIMARY KEY,
  workflow_id TEXT NOT NULL,
  error_message TEXT,
  error_details JSONB,
  created_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_workflow_errors_wf_created
  ON workflow_errors(workflow_id, created_at);

CREATE TABLE IF NOT EXISTS circuit_breakers (
  id SERIAL PRIMARY KEY,
  workflow_id TEXT UNIQUE NOT NULL,
  open_until TIMESTAMPTZ,
  reason TEXT,
  tripped_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS rate_limit_log (
  id SERIAL PRIMARY KEY,
  workflow_id TEXT NOT NULL,
  api_name TEXT NOT NULL,
  cost NUMERIC DEFAULT 1,
  called_at TIMESTAMPTZ DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_rate_limit_wf_api_called
  ON rate_limit_log(workflow_id, api_name, called_at);

CREATE TABLE IF NOT EXISTS workflow_dead_letter_queue (
  id SERIAL PRIMARY KEY,
  workflow_id TEXT NOT NULL,
  item_reference TEXT,
  error_message TEXT,
  error_details JSONB,
  first_failed_at TIMESTAMPTZ DEFAULT now(),
  last_failed_at TIMESTAMPTZ DEFAULT now(),
  fail_count INTEGER DEFAULT 1,
  resolved BOOLEAN DEFAULT false
);

-- 2. CONTENT TABLES

CREATE TABLE IF NOT EXISTS content_briefs (
  id SERIAL PRIMARY KEY,
  title TEXT,
  video_script JSONB,
  google_drive_folder_url TEXT,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS content_media (
  id SERIAL PRIMARY KEY,
  brief_id INTEGER REFERENCES content_briefs(id),
  calendar_id INTEGER,
  asset_type TEXT NOT NULL,           -- 'video', 'image', 'audio'
  asset_subtype TEXT NOT NULL,        -- 'short_form', 'carousel_slide', etc.
  platform TEXT NOT NULL,             -- 'instagram_reels', 'tiktok', etc.
  language TEXT NOT NULL DEFAULT 'en',
  r2_key TEXT,
  public_url TEXT,
  file_format TEXT NOT NULL,          -- 'mp4', 'png', 'mp3'
  file_size_bytes BIGINT,
  width INTEGER,
  height INTEGER,
  duration_seconds INTEGER,
  generation_method TEXT,             -- 'ffmpeg_shortvideo', 'remotion', etc.
  generation_prompt TEXT,
  generation_model TEXT,
  alt_text TEXT,
  caption TEXT,
  status TEXT DEFAULT 'pending',      -- 'pending', 'ready', 'generated', 'failed'
  error_message TEXT,
  scan_week INTEGER NOT NULL,
  scan_year INTEGER NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  slide_number INTEGER DEFAULT 0,
  mood TEXT,
  google_drive_url TEXT,
  flux_prompt TEXT,
  voice_id TEXT,
  audio_r2_key TEXT,
  audio_public_url TEXT,
  gdrive_folder_url TEXT,
  gdrive_file_id TEXT
);
CREATE INDEX IF NOT EXISTS idx_content_media_brief
  ON content_media(brief_id, language, asset_type);

-- 3. REGISTER THE WORKFLOW

INSERT INTO workflow_kill_switch (workflow_id, enabled)
VALUES ('wf-shortvideo', true)
ON CONFLICT (workflow_id) DO NOTHING;

-- ============================================
-- DONE. You can now import the workflow into n8n.
-- ============================================
