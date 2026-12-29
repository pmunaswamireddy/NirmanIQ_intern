import { Injectable, OnModuleInit, OnModuleDestroy, ServiceUnavailableException } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import * as bcrypt from 'bcryptjs';
import { Pool, PoolClient } from 'pg';
import { AuthUser, RoleCode } from '../common/security';
import { PiiSafeLogger } from '../common/pii-safe-logger';

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: RoleCode;
  active: boolean;
  activeRefreshJti: string | null;
  lastLoginAt: string | null;
  failedLogins: number;
  lockedUntil: string | null;
  createdAt: string;
}

export interface FloorRecord {
  id: string;
  towerId: string;
  floorNumber: number;
  label?: string | null;
  completionPercentage: number;
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'COMPLETED';
  updatedAt: string;
}

export interface TowerRecord {
  id: string;
  projectId: string;
  name: string;
  riskLevel: 0 | 1 | 2; // 0: on-track, 1: at-risk, 2: critical
  progress: number;
}

export interface ProjectRecord {
  id: string;
  name: string;
  location: string;
  status: 'PLANNING' | 'ACTIVE' | 'COMPLETED' | 'ON_HOLD';
  progress: number;
  towerCount: number;
  createdAt: string;
}

export interface ActivityLogRecord {
  id: string;
  actorEmail: string;
  action: string;
  towerName: string | null;
  floorNumber: number | null;
  status: string;
  createdAt: string;
}

export interface UploadRecord {
  id: string;
  projectId: string;
  filename: string;
  mimeType: string;
  kind: 'video' | 'evidence';
  totalSize: number;
  offset: number;
  status: 'uploading' | 'uploaded' | 'processing' | 'processed';
  storageUrl: string;
  thumbnailUrl?: string;
  createdAt: string;
}

export interface SiteIssueRecord {
  id: string;
  projectId: string;
  towerName: string | null;
  floorNumber: number | null;
  title: string;
  description: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  assigneeEmail: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface FloorCommentRecord {
  id: string;
  towerId: string;
  floorNumber: number | null;
  authorName: string;
  authorEmail: string;
  authorRole: RoleCode;
  body: string;
  createdAt: string;
}

export interface PlatformSettings {
  maintenanceMode: boolean;
  maintenanceMessage: string;
  allowSelfRegistration: boolean;
  maxUploadMb: number;
  lockoutThreshold: number;
  defaultRiskThreshold: number;
}

const SCHEMA_SQL = `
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

-- Safe migrations for existing pg_data volumes created by earlier versions
ALTER TABLE users ALTER COLUMN id TYPE TEXT USING id::text;
ALTER TABLE users ALTER COLUMN id SET DEFAULT gen_random_uuid()::text;
ALTER TABLE users ADD COLUMN IF NOT EXISTS active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS active_refresh_jti TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS failed_logins INT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS locked_until TIMESTAMPTZ;
ALTER TABLE evidence_uploads ADD COLUMN IF NOT EXISTS kind VARCHAR(20) NOT NULL DEFAULT 'evidence';
ALTER TABLE evidence_uploads ADD COLUMN IF NOT EXISTS upload_offset INT NOT NULL DEFAULT 0;
ALTER TABLE floors ADD COLUMN IF NOT EXISTS label VARCHAR(80);

CREATE INDEX IF NOT EXISTS idx_projects_status_created ON projects(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_towers_project ON towers(project_id);
CREATE INDEX IF NOT EXISTS idx_floors_tower ON floors(tower_id, floor_number);
CREATE INDEX IF NOT EXISTS idx_issues_project_status ON site_issues(project_id, status);
CREATE INDEX IF NOT EXISTS idx_comments_tower ON floor_comments(tower_id, created_at);
CREATE INDEX IF NOT EXISTS idx_logs_created ON activity_logs(created_at DESC);
`;

function toIso(v: unknown): string {
  if (v instanceof Date) return v.toISOString();
  return typeof v === 'string' ? v : new Date().toISOString();
}

function toIsoOrNull(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  return toIso(v);
}

@Injectable()
export class StoreService implements OnModuleInit, OnModuleDestroy {
  users: UserRecord[] = [];
  projects: ProjectRecord[] = [];
  towers: TowerRecord[] = [];
  floors: FloorRecord[] = [];
  activityLogs: ActivityLogRecord[] = [];
  issues: SiteIssueRecord[] = [];
  comments: FloorCommentRecord[] = [];
  uploads = new Map<string, UploadRecord>();

  settings: PlatformSettings = {
    maintenanceMode: false,
    maintenanceMessage: 'Scheduled maintenance in progress. Read-only mode enabled for non-admin users.',
    allowSelfRegistration: true,
    maxUploadMb: 15,
    lockoutThreshold: 5,
    defaultRiskThreshold: 25,
  };

  private dashboardCache: { data: unknown; expiresAt: number } | null = null;
  private seeded = false;
  private pool: Pool | null = null;
  private dbConnected = false;
  private hydrating = false;
  private writeChain: Promise<void> = Promise.resolve();

  constructor(private readonly logger: PiiSafeLogger) { }

  isDbConnected(): boolean {
    return this.dbConnected;
  }

  async onModuleInit() {
    const shouldTryDb = Boolean(
      process.env.DATABASE_URL || process.env.DB_PASSWORD || process.env.USE_POSTGRES === 'true',
    );
    if (shouldTryDb && process.env.NODE_ENV !== 'test') {
      const connected = await this.connectPostgres();
      if (connected) {
        return;
      }
    }
    await this.seedIfEmpty();
  }

  async onModuleDestroy() {
    await this.flushWrites();
    if (this.pool) {
      await this.pool.end().catch(() => {/* ignore shutdown error */ });
      this.pool = null;
      this.dbConnected = false;
    }
  }

  // Allows tests or custom callers to attach a pg Pool cleanly
  async attachPool(pool: Pool) {
    this.pool = pool;
    await this.ensureSchema();
    this.dbConnected = true;
    const countRes = await this.pool.query<{ cnt: number }>('SELECT COUNT(*)::int AS cnt FROM users');
    const userCount = Number(countRes.rows[0]?.cnt || 0);
    if (userCount === 0 && process.env.SEED_DEMO_DATA === 'true') {
      await this.seedIfEmpty();
      await this.seedAllToDb();
      this.logger.log('PostgreSQL empty and SEED_DEMO_DATA=true: seeded accounts + sample projects', 'StoreService');
    } else if (userCount === 0) {
      this.seeded = true;
      await this.loadFromDb();
      await this.seedLoginAccountsOnlyToDb();
      await this.upsertSettingsWith(this.pool, this.settings);
      this.logger.log('PostgreSQL empty: seeded login accounts only (projects/towers/issues start empty)', 'StoreService');
    } else {
      await this.loadFromDb();
      this.logger.log(
        `Loaded persistent state from PostgreSQL (${this.users.length} users, ${this.projects.length} projects)`,
        'StoreService',
      );
    }
  }

  private async seedLoginAccountsOnlyToDb() {
    if (!this.pool) return;
    const [saHash, pmHash, seHash, peHash] = await Promise.all([
      bcrypt.hash('Password123!', 10),
      bcrypt.hash('Password123!', 10),
      bcrypt.hash('Password123!', 10),
      bcrypt.hash('Password123!', 10),
    ]);
    const now = new Date().toISOString();
    this.users = [
      { id: 'u-sa-001', name: 'Jordan SA', email: 'sa@example.com', passwordHash: saHash, role: 'SA', active: true, activeRefreshJti: null, lastLoginAt: null, failedLogins: 0, lockedUntil: null, createdAt: now },
      { id: 'u-pm-001', name: 'Alex PM', email: 'pm@example.com', passwordHash: pmHash, role: 'PM', active: true, activeRefreshJti: null, lastLoginAt: null, failedLogins: 0, lockedUntil: null, createdAt: now },
      { id: 'u-se-001', name: 'Priya SE', email: 'se@example.com', passwordHash: seHash, role: 'SE', active: true, activeRefreshJti: null, lastLoginAt: null, failedLogins: 0, lockedUntil: null, createdAt: now },
      { id: 'u-pe-001', name: 'Sam PE', email: 'pe@example.com', passwordHash: peHash, role: 'PE', active: true, activeRefreshJti: null, lastLoginAt: null, failedLogins: 0, lockedUntil: null, createdAt: now },
    ];
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query('BEGIN');
      for (const u of this.users) {
        await this.upsertUserWith(client, u);
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {/* ignore */ });
      throw err;
    } finally {
      client.release();
    }
  }

  private async connectPostgres(): Promise<boolean> {
    const cfg = process.env.DATABASE_URL
      ? { connectionString: process.env.DATABASE_URL, connectionTimeoutMillis: 2500 }
      : {
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 5432),
        user: process.env.DB_USER || 'buildtrack_user',
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME || 'buildtrack_db',
        connectionTimeoutMillis: 2500,
      };

    const pool = new Pool(cfg);
    for (let attempt = 1; attempt <= 5; attempt++) {
      try {
        await pool.query('SELECT 1');
        await this.attachPool(pool);
        return true;
      } catch (err) {
        this.logger.warn(
          `PostgreSQL connect attempt ${attempt}/5 failed: ${err instanceof Error ? err.message : String(err)}`,
          'StoreService',
        );
        if (attempt < 5) {
          await new Promise((r) => setTimeout(r, 600));
        }
      }
    }
    await pool.end().catch(() => {/* ignore */ });
    this.logger.warn('Falling back to in-memory store (PostgreSQL unreachable)', 'StoreService');
    return false;
  }

  private async ensureSchema() {
    if (!this.pool) return;
    await this.pool.query(SCHEMA_SQL);
  }

  private async loadFromDb() {
    if (!this.pool) return;
    this.hydrating = true;
    try {
      const [uRes, pRes, tRes, fRes, iRes, cRes, upRes, aRes, sRes] = await Promise.all([
        this.pool.query('SELECT * FROM users ORDER BY created_at ASC'),
        this.pool.query('SELECT * FROM projects ORDER BY created_at DESC'),
        this.pool.query('SELECT * FROM towers ORDER BY created_at ASC'),
        this.pool.query('SELECT * FROM floors ORDER BY floor_number ASC'),
        this.pool.query('SELECT * FROM site_issues ORDER BY updated_at DESC'),
        this.pool.query('SELECT * FROM floor_comments ORDER BY created_at ASC'),
        this.pool.query('SELECT * FROM evidence_uploads ORDER BY created_at DESC'),
        this.pool.query('SELECT * FROM activity_logs ORDER BY created_at DESC'),
        this.pool.query('SELECT * FROM platform_settings WHERE id = 1'),
      ]);

      this.users = uRes.rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        email: String(r.email),
        passwordHash: String(r.password_hash),
        role: r.role as RoleCode,
        active: Boolean(r.active),
        activeRefreshJti: r.active_refresh_jti ? String(r.active_refresh_jti) : null,
        lastLoginAt: toIsoOrNull(r.last_login_at),
        failedLogins: Number(r.failed_logins || 0),
        lockedUntil: toIsoOrNull(r.locked_until),
        createdAt: toIso(r.created_at),
      }));

      this.projects = pRes.rows.map((r) => ({
        id: String(r.id),
        name: String(r.name),
        location: String(r.location),
        status: r.status as ProjectRecord['status'],
        progress: Number(r.progress || 0),
        towerCount: 0,
        createdAt: toIso(r.created_at),
      }));

      this.towers = tRes.rows.map((r) => ({
        id: String(r.id),
        projectId: String(r.project_id),
        name: String(r.name),
        riskLevel: Number(r.risk_level || 0) as 0 | 1 | 2,
        progress: 0,
      }));

      this.floors = fRes.rows.map((r) => ({
        id: String(r.id),
        towerId: String(r.tower_id),
        floorNumber: Number(r.floor_number),
        label: r.label ? String(r.label) : null,
        completionPercentage: Number(r.completion_percentage || 0),
        status: r.status as FloorRecord['status'],
        updatedAt: toIso(r.updated_at),
      }));

      this.issues = iRes.rows.map((r) => ({
        id: String(r.id),
        projectId: String(r.project_id),
        towerName: r.tower_name ? String(r.tower_name) : null,
        floorNumber: r.floor_number !== null && r.floor_number !== undefined ? Number(r.floor_number) : null,
        title: String(r.title),
        description: String(r.description),
        severity: r.severity as SiteIssueRecord['severity'],
        status: r.status as SiteIssueRecord['status'],
        assigneeEmail: String(r.assignee_email),
        createdBy: String(r.created_by),
        createdAt: toIso(r.created_at),
        updatedAt: toIso(r.updated_at),
      }));

      this.comments = cRes.rows.map((r) => ({
        id: String(r.id),
        towerId: String(r.tower_id),
        floorNumber: r.floor_number !== null && r.floor_number !== undefined ? Number(r.floor_number) : null,
        authorName: String(r.author_name),
        authorEmail: String(r.author_email),
        authorRole: r.author_role as RoleCode,
        body: String(r.body),
        createdAt: toIso(r.created_at),
      }));

      this.uploads = new Map();
      for (const r of upRes.rows) {
        const rec: UploadRecord = {
          id: String(r.id),
          projectId: String(r.project_id),
          filename: String(r.filename),
          mimeType: String(r.mime_type),
          kind: (r.kind === 'video' ? 'video' : 'evidence'),
          totalSize: Number(r.total_size || 0),
          offset: Number(r.upload_offset || 0),
          status: r.status as UploadRecord['status'],
          storageUrl: String(r.storage_url),
          thumbnailUrl: r.thumbnail_url ? String(r.thumbnail_url) : undefined,
          createdAt: toIso(r.created_at),
        };
        this.uploads.set(rec.id, rec);
      }

      this.activityLogs = aRes.rows.map((r) => ({
        id: String(r.id),
        actorEmail: String(r.actor_email),
        action: String(r.action),
        towerName: r.tower_name ? String(r.tower_name) : null,
        floorNumber: r.floor_number !== null && r.floor_number !== undefined ? Number(r.floor_number) : null,
        status: String(r.status),
        createdAt: toIso(r.created_at),
      }));

      if (sRes.rows[0]) {
        const s = sRes.rows[0];
        this.settings = {
          maintenanceMode: Boolean(s.maintenance_mode),
          maintenanceMessage: String(s.maintenance_message || ''),
          allowSelfRegistration: Boolean(s.allow_self_registration),
          maxUploadMb: Number(s.max_upload_mb || 15),
          lockoutThreshold: Number(s.lockout_threshold || 5),
          defaultRiskThreshold: Number(s.default_risk_threshold || 25),
        };
      }

      this.recalculateAllProjects();
      this.seeded = true;
    } finally {
      this.hydrating = false;
    }
  }

  private async seedAllToDb() {
    if (!this.pool) return;
    const client: PoolClient = await this.pool.connect();
    try {
      await client.query('BEGIN');
      for (const u of this.users) {
        await this.upsertUserWith(client, u);
      }
      for (const p of this.projects) {
        await this.upsertProjectWith(client, p);
      }
      for (const t of this.towers) {
        await this.upsertTowerWith(client, t);
      }
      for (const f of this.floors) {
        await this.upsertFloorWith(client, f);
      }
      for (const i of this.issues) {
        await this.upsertIssueWith(client, i);
      }
      for (const c of this.comments) {
        await this.insertCommentWith(client, c);
      }
      for (const a of this.activityLogs) {
        await this.insertActivityWith(client, a);
      }
      await this.upsertSettingsWith(client, this.settings);
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {/* ignore */ });
      throw err;
    } finally {
      client.release();
    }
  }

  private enqueueWrite(label: string, fn: (pool: Pool) => Promise<unknown>) {
    if (!this.pool || !this.dbConnected || this.hydrating) return;
    const pool = this.pool;
    this.writeChain = this.writeChain
      .then(() => fn(pool))
      .then(() => {/* ok */ })
      .catch((err) => {
        this.logger.error(
          `PostgreSQL write failed (${label}): ${err instanceof Error ? err.message : String(err)}`,
          undefined,
          'StoreService',
        );
      });
  }

  async flushWrites(): Promise<void> {
    await this.writeChain;
  }

  private upsertUserWith(q: { query: Pool['query'] }, u: UserRecord) {
    return q.query(
      `INSERT INTO users (id,name,email,password_hash,role,active,active_refresh_jti,last_login_at,failed_logins,locked_until,created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (id) DO UPDATE SET
         name=EXCLUDED.name,
         email=EXCLUDED.email,
         password_hash=EXCLUDED.password_hash,
         role=EXCLUDED.role,
         active=EXCLUDED.active,
         active_refresh_jti=EXCLUDED.active_refresh_jti,
         last_login_at=EXCLUDED.last_login_at,
         failed_logins=EXCLUDED.failed_logins,
         locked_until=EXCLUDED.locked_until`,
      [u.id, u.name, u.email, u.passwordHash, u.role, u.active, u.activeRefreshJti, u.lastLoginAt, u.failedLogins, u.lockedUntil, u.createdAt],
    );
  }

  private upsertProjectWith(q: { query: Pool['query'] }, p: ProjectRecord) {
    return q.query(
      `INSERT INTO projects (id,name,location,status,progress,created_at)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (id) DO UPDATE SET
         name=EXCLUDED.name,
         location=EXCLUDED.location,
         status=EXCLUDED.status,
         progress=EXCLUDED.progress`,
      [p.id, p.name, p.location, p.status, p.progress, p.createdAt],
    );
  }

  private upsertTowerWith(q: { query: Pool['query'] }, t: TowerRecord) {
    return q.query(
      `INSERT INTO towers (id,project_id,name,risk_level)
       VALUES ($1,$2,$3,$4)
       ON CONFLICT (id) DO UPDATE SET
         name=EXCLUDED.name,
         risk_level=EXCLUDED.risk_level`,
      [t.id, t.projectId, t.name, t.riskLevel],
    );
  }

  private upsertFloorWith(q: { query: Pool['query'] }, f: FloorRecord) {
    return q.query(
      `INSERT INTO floors (id,tower_id,floor_number,label,completion_percentage,status,updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO UPDATE SET
         floor_number=EXCLUDED.floor_number,
         label=EXCLUDED.label,
         completion_percentage=EXCLUDED.completion_percentage,
         status=EXCLUDED.status,
         updated_at=EXCLUDED.updated_at`,
      [f.id, f.towerId, f.floorNumber, f.label ?? null, f.completionPercentage, f.status, f.updatedAt],
    );
  }

  private upsertIssueWith(q: { query: Pool['query'] }, i: SiteIssueRecord) {
    return q.query(
      `INSERT INTO site_issues (id,project_id,tower_name,floor_number,title,description,severity,status,assignee_email,created_by,created_at,updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
       ON CONFLICT (id) DO UPDATE SET
         severity=EXCLUDED.severity,
         status=EXCLUDED.status,
         updated_at=EXCLUDED.updated_at`,
      [i.id, i.projectId, i.towerName, i.floorNumber, i.title, i.description, i.severity, i.status, i.assigneeEmail, i.createdBy, i.createdAt, i.updatedAt],
    );
  }

  private insertCommentWith(q: { query: Pool['query'] }, c: FloorCommentRecord) {
    return q.query(
      `INSERT INTO floor_comments (id,tower_id,floor_number,author_name,author_email,author_role,body,created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
       ON CONFLICT (id) DO NOTHING`,
      [c.id, c.towerId, c.floorNumber, c.authorName, c.authorEmail, c.authorRole, c.body, c.createdAt],
    );
  }

  private upsertUploadWith(q: { query: Pool['query'] }, u: UploadRecord) {
    return q.query(
      `INSERT INTO evidence_uploads (id,project_id,filename,mime_type,kind,total_size,upload_offset,status,storage_url,thumbnail_url,created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       ON CONFLICT (id) DO UPDATE SET
         upload_offset=EXCLUDED.upload_offset,
         status=EXCLUDED.status,
         thumbnail_url=EXCLUDED.thumbnail_url`,
      [u.id, u.projectId, u.filename, u.mimeType, u.kind, u.totalSize, u.offset, u.status, u.storageUrl, u.thumbnailUrl ?? null, u.createdAt],
    );
  }

  private insertActivityWith(q: { query: Pool['query'] }, a: ActivityLogRecord) {
    return q.query(
      `INSERT INTO activity_logs (id,actor_email,action,tower_name,floor_number,status,created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7)
       ON CONFLICT (id) DO NOTHING`,
      [a.id, a.actorEmail, a.action, a.towerName, a.floorNumber, a.status, a.createdAt],
    );
  }

  private upsertSettingsWith(q: { query: Pool['query'] }, s: PlatformSettings) {
    return q.query(
      `INSERT INTO platform_settings (id,maintenance_mode,maintenance_message,allow_self_registration,max_upload_mb,lockout_threshold,default_risk_threshold,updated_at)
       VALUES (1,$1,$2,$3,$4,$5,$6,NOW())
       ON CONFLICT (id) DO UPDATE SET
         maintenance_mode=EXCLUDED.maintenance_mode,
         maintenance_message=EXCLUDED.maintenance_message,
         allow_self_registration=EXCLUDED.allow_self_registration,
         max_upload_mb=EXCLUDED.max_upload_mb,
         lockout_threshold=EXCLUDED.lockout_threshold,
         default_risk_threshold=EXCLUDED.default_risk_threshold,
         updated_at=NOW()`,
      [s.maintenanceMode, s.maintenanceMessage, s.allowSelfRegistration, s.maxUploadMb, s.lockoutThreshold, s.defaultRiskThreshold],
    );
  }

  persistUser(u:UserRecord){this.enqueueWrite(`user:${u.id}`,(p)=>this.upsertUserWith(p,u));}
  persistProject(proj:ProjectRecord){this.enqueueWrite(`project:${proj.id}`,(p)=>this.upsertProjectWith(p,proj));}
  deleteProjectDb(id:string){this.enqueueWrite(`delete-project:${id}`,(p)=>p.query('DELETE FROM projects WHERE id = $1',[id]));}
  persistTower(t:TowerRecord){this.enqueueWrite(`tower:${t.id}`,(p)=>this.upsertTowerWith(p,t));}
  deleteTowerDb(id:string){this.enqueueWrite(`delete-tower:${id}`,(p)=>p.query('DELETE FROM towers WHERE id = $1',[id]));}
  persistFloor(f:FloorRecord){this.enqueueWrite(`floor:${f.id}`,(p)=>this.upsertFloorWith(p,f));}
  deleteFloorDb(id:string){this.enqueueWrite(`delete-floor:${id}`,(p)=>p.query('DELETE FROM floors WHERE id = $1',[id]));}
  persistIssue(i:SiteIssueRecord){this.enqueueWrite(`issue:${i.id}`,(p)=>this.upsertIssueWith(p,i));}
  deleteIssueDb(id:string){this.enqueueWrite(`delete-issue:${id}`,(p)=>p.query('DELETE FROM site_issues WHERE id = $1',[id]));}
  persistComment(c:FloorCommentRecord){this.enqueueWrite(`comment:${c.id}`,(p)=>this.insertCommentWith(p,c));}
  persistUpload(u:UploadRecord){this.enqueueWrite(`upload:${u.id}`,(p)=>this.upsertUploadWith(p,u));}
  deleteUploadDb(id:string){this.enqueueWrite(`delete-upload:${id}`,(p)=>p.query('DELETE FROM evidence_uploads WHERE id = $1',[id]));}
  persistActivity(a:ActivityLogRecord){this.enqueueWrite(`activity:${a.id}`,(p)=>this.insertActivityWith(p,a));}
  persistSettings(){this.enqueueWrite('settings',(p)=>this.upsertSettingsWith(p,this.settings));}

  assertWritable(actor: AuthUser | undefined) {
    if (this.settings.maintenanceMode && actor?.role !== 'SA') {
      throw new ServiceUnavailableException(this.settings.maintenanceMessage || 'Platform is in maintenance mode');
    }
  }

  async seedIfEmpty() {
    if (this.seeded) return;
    this.seeded = true;

    const saHash = await bcrypt.hash('Password123!', 10);
    const pmHash = await bcrypt.hash('Password123!', 10);
    const seHash = await bcrypt.hash('Password123!', 10);
    const peHash = await bcrypt.hash('Password123!', 10);

    const now = '2026-09-01T08:00:00Z';
    this.users = [
      { id: 'u-sa-001', name: 'Jordan SA', email: 'sa@example.com', passwordHash: saHash, role: 'SA', active: true, activeRefreshJti: null, lastLoginAt: null, failedLogins: 0, lockedUntil: null, createdAt: now },
      { id: 'u-pm-001', name: 'Alex PM', email: 'pm@example.com', passwordHash: pmHash, role: 'PM', active: true, activeRefreshJti: null, lastLoginAt: '2026-12-20T09:00:00Z', failedLogins: 0, lockedUntil: null, createdAt: now },
      { id: 'u-se-001', name: 'Priya SE', email: 'se@example.com', passwordHash: seHash, role: 'SE', active: true, activeRefreshJti: null, lastLoginAt: '2026-12-20T10:15:00Z', failedLogins: 0, lockedUntil: null, createdAt: now },
      { id: 'u-pe-001', name: 'Sam PE', email: 'pe@example.com', passwordHash: peHash, role: 'PE', active: true, activeRefreshJti: null, lastLoginAt: '2026-12-19T14:20:00Z', failedLogins: 0, lockedUntil: null, createdAt: now },
    ];

    const p1: ProjectRecord = { id: '11111111-1111-4111-8111-111111111101', name: 'Skyline Heights', location: 'Hyderabad', status: 'ACTIVE', progress: 0, towerCount: 2, createdAt: '2026-10-01T08:00:00Z' };
    const p2: ProjectRecord = { id: '11111111-1111-4111-8111-111111111102', name: 'Metro Plaza', location: 'Pune', status: 'ACTIVE', progress: 0, towerCount: 2, createdAt: '2026-10-12T08:00:00Z' };
    const p3: ProjectRecord = { id: '11111111-1111-4111-8111-111111111103', name: 'Harbor View', location: 'Chennai', status: 'COMPLETED', progress: 0, towerCount: 1, createdAt: '2026-09-15T08:00:00Z' };
    this.projects = [p1, p2, p3];

    const tA: TowerRecord = { id: '22222222-2222-4222-8222-222222222201', projectId: p1.id, name: 'Tower A', riskLevel: 0, progress: 0 };
    const tB: TowerRecord = { id: '22222222-2222-4222-8222-222222222202', projectId: p1.id, name: 'Tower B', riskLevel: 1, progress: 0 };
    const tC: TowerRecord = { id: '22222222-2222-4222-8222-222222222203', projectId: p2.id, name: 'Tower C', riskLevel: 2, progress: 0 };
    const tD: TowerRecord = { id: '22222222-2222-4222-8222-222222222204', projectId: p2.id, name: 'Tower D', riskLevel: 1, progress: 0 };
    const tE: TowerRecord = { id: '22222222-2222-4222-8222-222222222205', projectId: p3.id, name: 'Tower E', riskLevel: 0, progress: 0 };
    this.towers = [tA, tB, tC, tD, tE];

    const seedFloors = (towerId: string, pcts: number[]) => {
      pcts.forEach((pct, i) => {
        this.floors.push({
          id: randomUUID(),
          towerId,
          floorNumber: i + 1,
          completionPercentage: pct,
          status: pct >= 100 ? 'COMPLETED' : pct > 0 ? 'IN_PROGRESS' : 'NOT_STARTED',
          updatedAt: new Date().toISOString(),
        });
      });
    };

    seedFloors(tA.id, [100, 100, 80, 60]);
    seedFloors(tB.id, [100, 50, 25, 0]);
    seedFloors(tC.id, [40, 20, 0, 0]);
    seedFloors(tD.id, [75, 50, 25, 0]);
    seedFloors(tE.id, [100, 100, 100, 100]);

    this.hydrating = true;
    for (const p of this.projects) {
      this.recalculateProject(p.id);
    }
    this.hydrating = false;

    this.issues = [
      {
        id: randomUUID(),
        projectId: p1.id,
        towerName: 'Tower B',
        floorNumber: 3,
        title: 'Waterproofing membrane seam gap',
        description: 'Re-seal north parapet edge before next slab curing cycle.',
        severity: 'HIGH',
        status: 'OPEN',
        assigneeEmail: 'se@example.com',
        createdBy: 'pe@example.com',
        createdAt: '2026-12-19T11:30:00Z',
        updatedAt: '2026-12-19T11:30:00Z',
      },
      {
        id: randomUUID(),
        projectId: p2.id,
        towerName: 'Tower C',
        floorNumber: 2,
        title: 'Material crane inspection overdue',
        description: 'Schedule structural safety sign-off prior to steel lift.',
        severity: 'CRITICAL',
        status: 'IN_PROGRESS',
        assigneeEmail: 'pm@example.com',
        createdBy: 'pm@example.com',
        createdAt: '2026-12-20T08:45:00Z',
        updatedAt: '2026-12-20T09:10:00Z',
      },
      {
        id: randomUUID(),
        projectId: p1.id,
        towerName: 'Tower A',
        floorNumber: 4,
        title: 'Electrical conduit label mismatch',
        description: 'Update breaker map on riser shaft B.',
        severity: 'LOW',
        status: 'RESOLVED',
        assigneeEmail: 'se@example.com',
        createdBy: 'se@example.com',
        createdAt: '2026-12-18T14:00:00Z',
        updatedAt: '2026-12-19T16:00:00Z',
      },
    ];

    this.comments = [
      {
        id: randomUUID(),
        towerId: tA.id,
        floorNumber: 3,
        authorName: 'Priya SE',
        authorEmail: 'se@example.com',
        authorRole: 'SE',
        body: 'Concrete slump test passed on Floor 3 west wing; curing blankets applied.',
        createdAt: '2026-12-20T10:30:00Z',
      },
      {
        id: randomUUID(),
        towerId: tA.id,
        floorNumber: 3,
        authorName: 'Sam PE',
        authorEmail: 'pe@example.com',
        authorRole: 'PE',
        body: 'Reviewed photos — good to proceed with shuttering inspection tomorrow.',
        createdAt: '2026-12-20T12:10:00Z',
      },
    ];

    this.activityLogs = [
      { id: randomUUID(), actorEmail: 'se@example.com', action: 'Updated floor progress to 100%', towerName: 'Tower A', floorNumber: 2, status: 'COMPLETED', createdAt: '2026-12-18T10:15:00Z' },
      { id: randomUUID(), actorEmail: 'pe@example.com', action: 'Verified slab reinforcement inspection', towerName: 'Tower B', floorNumber: 1, status: 'APPROVED', createdAt: '2026-12-19T14:20:00Z' },
      { id: randomUUID(), actorEmail: 'pm@example.com', action: 'Flagged schedule risk on Tower C', towerName: 'Tower C', floorNumber: 2, status: 'FLAGGED', createdAt: '2026-12-20T09:05:00Z' },
    ];
  }

  recalculateProject(projectId: string) {
    const proj = this.projects.find((p) => p.id === projectId);
    if (!proj) return;
    const projTowers = this.towers.filter((t) => t.projectId === projectId);
    proj.towerCount = projTowers.length;
    const criticalThreshold = this.settings.defaultRiskThreshold || 25;

    let sum = 0;
    let totalFloors = 0;
    for (const t of projTowers) {
      const tFloors = this.floors.filter((f) => f.towerId === t.id);
      const tAvg = tFloors.length ? Math.round(tFloors.reduce((a, f) => a + f.completionPercentage, 0) / tFloors.length) : 0;
      t.progress = tAvg;
      t.riskLevel = tAvg < criticalThreshold ? 2 : tAvg < 60 ? 1 : 0;
      this.persistTower(t);
      sum += tFloors.reduce((a, f) => a + f.completionPercentage, 0);
      totalFloors += tFloors.length;
    }

    proj.progress = totalFloors ? Math.round(sum / totalFloors) : 0;
    this.persistProject(proj);
    this.invalidateCache();
  }

  recalculateAllProjects() {
    for (const p of this.projects) {
      this.recalculateProject(p.id);
    }
  }

  addActivity(entry: Omit<ActivityLogRecord, 'id' | 'createdAt'>) {
    const rec: ActivityLogRecord = { id: randomUUID(), ...entry, createdAt: new Date().toISOString() };
    this.activityLogs.unshift(rec);
    this.persistActivity(rec);
    return rec;
  }

  getCachedDashboard<T>(): T | null {
    if (!this.dashboardCache) return null;
    if (Date.now() > this.dashboardCache.expiresAt) {
      this.dashboardCache = null;
      return null;
    }
    return this.dashboardCache.data as T;
  }

  hasValidCache(): boolean {
    return Boolean(this.dashboardCache && Date.now() <= this.dashboardCache.expiresAt);
  }

  setCachedDashboard(data: unknown, ttlMs: number = 300000) {
    this.dashboardCache = { data, expiresAt: Date.now() + ttlMs };
  }

  invalidateCache() {
    this.dashboardCache = null;
  }
}
