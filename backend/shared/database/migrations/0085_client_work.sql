-- =============================================================================
-- Migration: 0085_client_work.sql
-- Description: Client-work platform — per-client projects (org-scoped), GitHub
-- connections, process timeline events, and internal scraper jobs. Central
-- admin manages projects; clients see only their org's data via the portal.
-- =============================================================================

CREATE TABLE IF NOT EXISTS client_projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    client_name VARCHAR(200) NOT NULL,
    client_email VARCHAR(255),
    website_url TEXT,
    github_repo VARCHAR(255),
    status VARCHAR(30) NOT NULL DEFAULT 'intake'
        CHECK (status IN ('intake', 'scraping', 'design', 'development', 'review', 'live', 'paused', 'archived')),
    notes TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_client_projects_id_org UNIQUE (id, org_id)
);
CREATE INDEX IF NOT EXISTS idx_client_projects_org ON client_projects(org_id, created_at DESC);

CREATE TABLE IF NOT EXISTS client_github_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    project_id UUID,
    CONSTRAINT fk_github_project_org FOREIGN KEY (project_id, org_id)
        REFERENCES client_projects(id, org_id) ON DELETE CASCADE,
    github_login VARCHAR(120) NOT NULL,
    repo_full_name VARCHAR(255),
    access_token_encrypted TEXT,
    scopes VARCHAR(255),
    status VARCHAR(20) NOT NULL DEFAULT 'manual'
        CHECK (status IN ('manual', 'connected', 'disconnected')),
    connected_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_sync_at TIMESTAMPTZ,
    CONSTRAINT uq_client_github_org_login UNIQUE (org_id, github_login)
);
CREATE INDEX IF NOT EXISTS idx_client_github_project ON client_github_connections(org_id, project_id);

CREATE TABLE IF NOT EXISTS client_project_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    project_id UUID NOT NULL,
    CONSTRAINT fk_events_project_org FOREIGN KEY (project_id, org_id)
        REFERENCES client_projects(id, org_id) ON DELETE CASCADE,
    event_type VARCHAR(40) NOT NULL DEFAULT 'note',
    title VARCHAR(255) NOT NULL,
    detail TEXT,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_client_events_project ON client_project_events(project_id, created_at DESC);

CREATE TABLE IF NOT EXISTS scrape_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    project_id UUID NOT NULL,
    CONSTRAINT fk_jobs_project_org FOREIGN KEY (project_id, org_id)
        REFERENCES client_projects(id, org_id) ON DELETE CASCADE,
    target_url TEXT NOT NULL,
    engine VARCHAR(40) NOT NULL DEFAULT 'crawl4ai',
    status VARCHAR(20) NOT NULL DEFAULT 'queued'
        CHECK (status IN ('queued', 'running', 'completed', 'failed')),
    result_summary JSONB,
    error TEXT,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_scrape_jobs_project ON scrape_jobs(project_id, created_at DESC);
