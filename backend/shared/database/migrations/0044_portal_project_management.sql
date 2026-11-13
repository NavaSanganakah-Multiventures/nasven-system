-- ==============================================================================
-- NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
-- Migration 0044: Sovereign Project Management Suite (Zoho Projects++)
-- Milestones, Task Lists, Tasks/Subtasks, Issues, and Timelogs
-- Rule 04 (additive only), Rule 10 (org_id + B-Tree), Rule 16
-- ==============================================================================

BEGIN;

-- 1. Project Milestones / Phases (लक्षित चरण)
CREATE TABLE IF NOT EXISTS portal_milestones (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES portal_projects(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE', -- 'UPCOMING' | 'ACTIVE' | 'COMPLETED'
    start_date DATE,
    end_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_milestones_org_proj
    ON portal_milestones (org_id, project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_portal_milestones_org_created
    ON portal_milestones (org_id, created_at DESC);

-- 2. Task Lists / Groups (कार्य सूचियाँ)
CREATE TABLE IF NOT EXISTS portal_task_lists (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES portal_projects(id) ON DELETE CASCADE,
    milestone_id UUID REFERENCES portal_milestones(id) ON DELETE SET NULL,
    name VARCHAR(150) NOT NULL,
    sequence INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_task_lists_org_proj
    ON portal_task_lists (org_id, project_id, sequence ASC);

CREATE INDEX IF NOT EXISTS idx_portal_task_lists_org_created
    ON portal_task_lists (org_id, created_at DESC);

-- 3. Tasks and Subtasks (कार्य एवं उपकार्य)
CREATE TABLE IF NOT EXISTS portal_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES portal_projects(id) ON DELETE CASCADE,
    task_list_id UUID REFERENCES portal_task_lists(id) ON DELETE SET NULL,
    milestone_id UUID REFERENCES portal_milestones(id) ON DELETE SET NULL,
    parent_task_id UUID REFERENCES portal_tasks(id) ON DELETE CASCADE,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    priority VARCHAR(20) NOT NULL DEFAULT 'MEDIUM', -- 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL'
    status VARCHAR(30) NOT NULL DEFAULT 'TODO', -- 'BACKLOG' | 'TODO' | 'IN_PROGRESS' | 'IN_REVIEW' | 'DONE'
    assignee_id UUID REFERENCES users(id) ON DELETE SET NULL,
    assignee_name VARCHAR(150),
    due_date DATE,
    estimated_hours NUMERIC(6,2) DEFAULT 0.00,
    tags TEXT[] DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_tasks_org_proj
    ON portal_tasks (org_id, project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_portal_tasks_org_status
    ON portal_tasks (org_id, status);

CREATE INDEX IF NOT EXISTS idx_portal_tasks_org_created
    ON portal_tasks (org_id, created_at DESC);

-- 4. Bug & Issue Tracker (त्रुटि निवारण)
CREATE TABLE IF NOT EXISTS portal_issues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES portal_projects(id) ON DELETE CASCADE,
    task_id UUID REFERENCES portal_tasks(id) ON DELETE SET NULL,
    title VARCHAR(255) NOT NULL,
    description TEXT,
    severity VARCHAR(20) NOT NULL DEFAULT 'MEDIUM', -- 'CRITICAL' | 'MAJOR' | 'MINOR' | 'ENHANCEMENT'
    status VARCHAR(30) NOT NULL DEFAULT 'OPEN', -- 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'CLOSED'
    reported_by UUID REFERENCES users(id) ON DELETE SET NULL,
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_issues_org_proj
    ON portal_issues (org_id, project_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_portal_issues_org_created
    ON portal_issues (org_id, created_at DESC);

-- 5. Time Logs & Timesheets (समय अभिलेख)
CREATE TABLE IF NOT EXISTS portal_timelogs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    project_id UUID NOT NULL REFERENCES portal_projects(id) ON DELETE CASCADE,
    task_id UUID REFERENCES portal_tasks(id) ON DELETE SET NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    user_name VARCHAR(150),
    log_date DATE NOT NULL DEFAULT CURRENT_DATE,
    hours NUMERIC(5,2) NOT NULL,
    is_billable BOOLEAN NOT NULL DEFAULT TRUE,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_portal_timelogs_org_proj
    ON portal_timelogs (org_id, project_id, log_date DESC);

CREATE INDEX IF NOT EXISTS idx_portal_timelogs_org_created
    ON portal_timelogs (org_id, created_at DESC);

COMMIT;

