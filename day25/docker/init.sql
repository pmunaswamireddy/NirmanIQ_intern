-- Auto-executed on first PostgreSQL container boot
CREATE TABLE IF NOT EXISTS projects (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  status VARCHAR(20) DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ DEFAULT NOW()
);

INSERT INTO projects (name, status)
SELECT 'Skyline Heights', 'ACTIVE'
WHERE NOT EXISTS (SELECT 1 FROM projects);
