-- Non-destructive migration for Corporateworldnews Autonomous News Engine

ALTER TABLE articles
  ADD COLUMN IF NOT EXISTS seo_canonical_url TEXT,
  ADD COLUMN IF NOT EXISTS og_title VARCHAR(200),
  ADD COLUMN IF NOT EXISTS og_description TEXT,
  ADD COLUMN IF NOT EXISTS og_image_url TEXT,
  ADD COLUMN IF NOT EXISTS source_id INTEGER,
  ADD COLUMN IF NOT EXISTS canonical_source_url TEXT,
  ADD COLUMN IF NOT EXISTS source_article_id VARCHAR(255),
  ADD COLUMN IF NOT EXISTS source_name VARCHAR(160),
  ADD COLUMN IF NOT EXISTS original_published_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS discovered_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS imported_at TIMESTAMP,
  ADD COLUMN IF NOT EXISTS content_hash VARCHAR(64),
  ADD COLUMN IF NOT EXISTS headline_hash VARCHAR(64),
  ADD COLUMN IF NOT EXISTS language VARCHAR(16) NOT NULL DEFAULT 'en',
  ADD COLUMN IF NOT EXISTS content_origin VARCHAR(40) NOT NULL DEFAULT 'editorial',
  ADD COLUMN IF NOT EXISTS publishing_mode VARCHAR(40) NOT NULL DEFAULT 'FULL_CONTENT',
  ADD COLUMN IF NOT EXISTS attribution_text TEXT,
  ADD COLUMN IF NOT EXISTS license_metadata JSONB,
  ADD COLUMN IF NOT EXISTS compliance_status VARCHAR(32) NOT NULL DEFAULT 'verified',
  ADD COLUMN IF NOT EXISTS quality_status VARCHAR(32) NOT NULL DEFAULT 'verified',
  ADD COLUMN IF NOT EXISTS verification_evidence JSONB,
  ADD COLUMN IF NOT EXISTS image_rights_metadata JSONB,
  ADD COLUMN IF NOT EXISTS automation_status VARCHAR(32) NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS correction_history JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS event_cluster_id INTEGER;

CREATE INDEX IF NOT EXISTS articles_content_hash_idx ON articles(content_hash);
CREATE INDEX IF NOT EXISTS articles_headline_hash_idx ON articles(headline_hash);
CREATE INDEX IF NOT EXISTS articles_source_article_idx ON articles(source_id, source_article_id);

ALTER TABLE news_wire_items
  ADD COLUMN IF NOT EXISTS source_id INTEGER,
  ADD COLUMN IF NOT EXISTS content_hash VARCHAR(64),
  ADD COLUMN IF NOT EXISTS headline_hash VARCHAR(64),
  ADD COLUMN IF NOT EXISTS compliance_status VARCHAR(32) NOT NULL DEFAULT 'link_only';

CREATE TABLE IF NOT EXISTS news_sources (
  id SERIAL PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(80) NOT NULL UNIQUE,
  website TEXT NOT NULL,
  feed_url TEXT,
  api_endpoint TEXT,
  source_type VARCHAR(40) NOT NULL DEFAULT 'rss',
  description TEXT NOT NULL DEFAULT '',
  default_category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  copyright_policy_url TEXT,
  license_type VARCHAR(80) NOT NULL DEFAULT 'UNKNOWN',
  commercial_use_status VARCHAR(24) NOT NULL DEFAULT 'UNKNOWN',
  full_content_status VARCHAR(24) NOT NULL DEFAULT 'UNKNOWN',
  modification_status VARCHAR(24) NOT NULL DEFAULT 'UNKNOWN',
  attribution_required BOOLEAN NOT NULL DEFAULT TRUE,
  attribution_template TEXT,
  source_link_status VARCHAR(24) NOT NULL DEFAULT 'ALLOWED',
  automated_access_status VARCHAR(24) NOT NULL DEFAULT 'UNKNOWN',
  caching_status VARCHAR(24) NOT NULL DEFAULT 'UNKNOWN',
  third_party_content_status VARCHAR(24) NOT NULL DEFAULT 'PROHIBITED',
  permission_status VARCHAR(24) NOT NULL DEFAULT 'UNKNOWN',
  permission_evidence TEXT,
  permission_granted_at TIMESTAMP,
  permission_expires_at TIMESTAMP,
  policy_verified_at TIMESTAMP,
  policy_content_hash VARCHAR(64),
  policy_verification_notes TEXT,
  publishing_mode VARCHAR(40) NOT NULL DEFAULT 'LINK_ONLY',
  auto_import_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  auto_publish_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  fetch_interval_minutes INTEGER NOT NULL DEFAULT 15,
  maximum_articles_per_run INTEGER NOT NULL DEFAULT 30,
  request_timeout_ms INTEGER NOT NULL DEFAULT 20000,
  priority INTEGER NOT NULL DEFAULT 50,
  last_fetched_at TIMESTAMP,
  last_successful_fetch_at TIMESTAMP,
  next_fetch_at TIMESTAMP,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  circuit_open_until TIMESTAMP,
  last_error TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS news_sources_enabled_next_idx ON news_sources(is_enabled, next_fetch_at);
CREATE INDEX IF NOT EXISTS news_sources_permission_idx ON news_sources(permission_status, publishing_mode);

CREATE TABLE IF NOT EXISTS source_policy_snapshots (
  id SERIAL PRIMARY KEY,
  source_id INTEGER NOT NULL REFERENCES news_sources(id) ON DELETE CASCADE,
  policy_url TEXT NOT NULL,
  http_status INTEGER,
  content_hash VARCHAR(64),
  snippet TEXT,
  changed BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  checked_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS source_policy_snapshots_source_idx ON source_policy_snapshots(source_id, checked_at);

CREATE TABLE IF NOT EXISTS event_clusters (
  id SERIAL PRIMARY KEY,
  cluster_key VARCHAR(128) NOT NULL UNIQUE,
  topic VARCHAR(120) NOT NULL,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  primary_category_slug VARCHAR(80),
  source_count INTEGER NOT NULL DEFAULT 1,
  article_count INTEGER NOT NULL DEFAULT 0,
  first_seen_at TIMESTAMP NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMP NOT NULL DEFAULT NOW(),
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS event_clusters_last_seen_idx ON event_clusters(last_seen_at);

CREATE TABLE IF NOT EXISTS discovered_items (
  id SERIAL PRIMARY KEY,
  source_id INTEGER NOT NULL REFERENCES news_sources(id) ON DELETE CASCADE,
  external_id VARCHAR(255),
  canonical_url TEXT NOT NULL,
  url_hash VARCHAR(64) NOT NULL,
  headline TEXT NOT NULL,
  headline_hash VARCHAR(64) NOT NULL,
  content_hash VARCHAR(64),
  raw_summary TEXT NOT NULL DEFAULT '',
  raw_payload JSONB,
  raw_image_url TEXT,
  language VARCHAR(16) NOT NULL DEFAULT 'en',
  published_at TIMESTAMP,
  discovered_at TIMESTAMP NOT NULL DEFAULT NOW(),
  stage VARCHAR(32) NOT NULL DEFAULT 'DISCOVERED',
  attempts INTEGER NOT NULL DEFAULT 0,
  max_attempts INTEGER NOT NULL DEFAULT 3,
  next_retry_at TIMESTAMP,
  lease_owner VARCHAR(120),
  lease_expires_at TIMESTAMP,
  heartbeat_at TIMESTAMP,
  error_code VARCHAR(64),
  error_message TEXT,
  is_permanent_error BOOLEAN NOT NULL DEFAULT FALSE,
  compliance_result JSONB,
  quality_result JSONB,
  published_article_id INTEGER REFERENCES articles(id) ON DELETE SET NULL,
  event_cluster_id INTEGER REFERENCES event_clusters(id) ON DELETE SET NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS discovered_items_url_hash_idx ON discovered_items(url_hash);
CREATE INDEX IF NOT EXISTS discovered_items_stage_retry_idx ON discovered_items(stage, next_retry_at);
CREATE INDEX IF NOT EXISTS discovered_items_lease_idx ON discovered_items(stage, lease_expires_at);
CREATE INDEX IF NOT EXISTS discovered_items_source_stage_idx ON discovered_items(source_id, stage);
CREATE INDEX IF NOT EXISTS discovered_items_headline_hash_idx ON discovered_items(headline_hash);

CREATE TABLE IF NOT EXISTS import_jobs (
  id SERIAL PRIMARY KEY,
  source_id INTEGER REFERENCES news_sources(id) ON DELETE SET NULL,
  job_type VARCHAR(40) NOT NULL DEFAULT 'source_sync',
  status VARCHAR(32) NOT NULL DEFAULT 'running',
  started_at TIMESTAMP NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMP,
  duration_ms INTEGER,
  discovered_count INTEGER NOT NULL DEFAULT 0,
  valid_count INTEGER NOT NULL DEFAULT 0,
  duplicate_count INTEGER NOT NULL DEFAULT 0,
  blocked_count INTEGER NOT NULL DEFAULT 0,
  quarantined_count INTEGER NOT NULL DEFAULT 0,
  published_count INTEGER NOT NULL DEFAULT 0,
  error_code VARCHAR(64),
  error_message TEXT,
  metadata JSONB
);

CREATE INDEX IF NOT EXISTS import_jobs_source_started_idx ON import_jobs(source_id, started_at);

CREATE TABLE IF NOT EXISTS image_licenses (
  id SERIAL PRIMARY KEY,
  url TEXT NOT NULL,
  url_hash VARCHAR(64) NOT NULL UNIQUE,
  image_hash VARCHAR(64),
  local_path TEXT,
  source_name VARCHAR(160) NOT NULL,
  creator VARCHAR(160),
  license_type VARCHAR(80) NOT NULL,
  license_url TEXT,
  commercial_use_status VARCHAR(24) NOT NULL DEFAULT 'UNKNOWN',
  modification_status VARCHAR(24) NOT NULL DEFAULT 'UNKNOWN',
  attribution_text TEXT,
  rights_verified_at TIMESTAMP,
  permission_evidence TEXT,
  media_asset_id INTEGER REFERENCES media_assets(id) ON DELETE SET NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS image_licenses_hash_idx ON image_licenses(image_hash);

CREATE TABLE IF NOT EXISTS government_datasets (
  id SERIAL PRIMARY KEY,
  source_id INTEGER REFERENCES news_sources(id) ON DELETE SET NULL,
  dataset_id VARCHAR(120) NOT NULL UNIQUE,
  slug VARCHAR(120) NOT NULL UNIQUE,
  name VARCHAR(240) NOT NULL,
  department VARCHAR(200) NOT NULL,
  category_slug VARCHAR(80) NOT NULL DEFAULT 'economy',
  dataset_url TEXT NOT NULL,
  license_name VARCHAR(120) NOT NULL DEFAULT 'Government Open Data Licence - India',
  license_url TEXT NOT NULL DEFAULT 'https://data.gov.in/Godl',
  version VARCHAR(40),
  last_data_hash VARCHAR(64),
  last_updated_at TIMESTAMP,
  last_synced_at TIMESTAMP,
  is_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  metadata JSONB,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS dataset_observations (
  id SERIAL PRIMARY KEY,
  dataset_id INTEGER NOT NULL REFERENCES government_datasets(id) ON DELETE CASCADE,
  period VARCHAR(64) NOT NULL,
  metric_key VARCHAR(120) NOT NULL,
  metric_label VARCHAR(200) NOT NULL,
  numeric_value DOUBLE PRECISION NOT NULL,
  unit VARCHAR(40) NOT NULL DEFAULT '%',
  raw_record JSONB,
  observed_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE UNIQUE INDEX IF NOT EXISTS dataset_obs_unique_idx ON dataset_observations(dataset_id, period, metric_key);

CREATE TABLE IF NOT EXISTS ai_usage_logs (
  id SERIAL PRIMARY KEY,
  provider VARCHAR(64) NOT NULL,
  model VARCHAR(120) NOT NULL,
  operation VARCHAR(64) NOT NULL,
  input_tokens INTEGER NOT NULL DEFAULT 0,
  output_tokens INTEGER NOT NULL DEFAULT 0,
  estimated_cost_usd DOUBLE PRECISION NOT NULL DEFAULT 0,
  cached BOOLEAN NOT NULL DEFAULT FALSE,
  article_id INTEGER REFERENCES articles(id) ON DELETE SET NULL,
  created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS ai_usage_logs_created_idx ON ai_usage_logs(created_at);

CREATE TABLE IF NOT EXISTS automation_settings (
  key VARCHAR(80) PRIMARY KEY,
  value JSONB NOT NULL,
  updated_by INTEGER REFERENCES staff_users(id) ON DELETE SET NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS worker_heartbeats (
  worker_id VARCHAR(120) PRIMARY KEY,
  hostname VARCHAR(160) NOT NULL,
  pid INTEGER NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'running',
  active_jobs INTEGER NOT NULL DEFAULT 0,
  last_heartbeat_at TIMESTAMP NOT NULL DEFAULT NOW(),
  started_at TIMESTAMP NOT NULL DEFAULT NOW(),
  metadata JSONB
);

CREATE UNIQUE INDEX IF NOT EXISTS articles_source_external_idx ON articles(source_id, source_article_id);

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'articles_source_id_news_sources_id_fk' AND conrelid = 'articles'::regclass) THEN
    ALTER TABLE articles ADD CONSTRAINT articles_source_id_news_sources_id_fk FOREIGN KEY (source_id) REFERENCES news_sources(id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'news_wire_items_source_id_news_sources_id_fk' AND conrelid = 'news_wire_items'::regclass) THEN
    ALTER TABLE news_wire_items ADD CONSTRAINT news_wire_items_source_id_news_sources_id_fk FOREIGN KEY (source_id) REFERENCES news_sources(id);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'articles_event_cluster_id_event_clusters_id_fk' AND conrelid = 'articles'::regclass) THEN
    ALTER TABLE articles ADD CONSTRAINT articles_event_cluster_id_event_clusters_id_fk FOREIGN KEY (event_cluster_id) REFERENCES event_clusters(id);
  END IF;
END $$;
