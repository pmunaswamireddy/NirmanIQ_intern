CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) NOT NULL DEFAULT 'SE',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  active_refresh_jti TEXT,
  last_login_at TIMESTAMPTZ,
  failed_logins INT NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(120) NOT NULL,
  location VARCHAR(120) NOT NULL DEFAULT 'Hyderabad',
  status VARCHAR(20) NOT NULL DEFAULT 'ACTIVE',
  progress INT NOT NULL DEFAULT 0 CHECK (progress BETWEEN 0 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS towers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  name VARCHAR(60) NOT NULL,
  risk_level INT NOT NULL DEFAULT 0 CHECK (risk_level BETWEEN 0 AND 2),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS floors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tower_id UUID NOT NULL REFERENCES towers(id) ON DELETE CASCADE,
  floor_number INT NOT NULL,
  label VARCHAR(80),
  completion_percentage INT NOT NULL DEFAULT 0 CHECK (completion_percentage BETWEEN 0 AND 100),
  status VARCHAR(20) NOT NULL DEFAULT 'NOT_STARTED',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS site_issues (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  tower_name VARCHAR(60),
  floor_number INT,
  title VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  severity VARCHAR(20) NOT NULL DEFAULT 'MEDIUM',
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN',
  assignee_email VARCHAR(150) NOT NULL,
  created_by VARCHAR(150) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS floor_comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  tower_id UUID NOT NULL REFERENCES towers(id) ON DELETE CASCADE,
  floor_number INT,
  author_name VARCHAR(120) NOT NULL,
  author_email VARCHAR(150) NOT NULL,
  author_role VARCHAR(20) NOT NULL,
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS platform_settings (
  id INT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  maintenance_mode BOOLEAN NOT NULL DEFAULT FALSE,
  maintenance_message VARCHAR(240) NOT NULL DEFAULT '',
  allow_self_registration BOOLEAN NOT NULL DEFAULT TRUE,
  max_upload_mb INT NOT NULL DEFAULT 15,
  lockout_threshold INT NOT NULL DEFAULT 5,
  default_risk_threshold INT NOT NULL DEFAULT 25,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS evidence_uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  filename VARCHAR(180) NOT NULL,
  mime_type VARCHAR(80) NOT NULL,
  kind VARCHAR(20) NOT NULL DEFAULT 'evidence',
  total_size INT NOT NULL,
  upload_offset INT NOT NULL DEFAULT 0,
  status VARCHAR(20) NOT NULL DEFAULT 'uploading',
  storage_url TEXT NOT NULL,
  thumbnail_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_email VARCHAR(150) NOT NULL,
  action VARCHAR(200) NOT NULL,
  tower_name VARCHAR(80),
  floor_number INT,
  status VARCHAR(20) NOT NULL DEFAULT 'LOGGED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_status_created ON projects(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_towers_project ON towers(project_id);
CREATE INDEX IF NOT EXISTS idx_floors_tower ON floors(tower_id, floor_number);
CREATE INDEX IF NOT EXISTS idx_issues_project_status ON site_issues(project_id, status);
CREATE INDEX IF NOT EXISTS idx_comments_tower ON floor_comments(tower_id, created_at);
CREATE INDEX IF NOT EXISTS idx_logs_created ON activity_logs(created_at DESC);
