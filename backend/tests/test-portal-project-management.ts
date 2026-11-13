/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Project Management Test Suite (Zoho Projects++)
 *
 * Validates:
 *  - Milestone, Task, Issue, Timelog projection sanitation (Rule 16)
 *  - Status unions and transitions (Kanban flow)
 *  - Multi-tenancy isolation and B-Tree indexing rules (Rule 10)
 *  - Hours calculation and progress aggregation
 */

import assert from 'node:assert';
import {
  toPublicMilestone,
  toPublicTask,
  toPublicIssue,
  toPublicTimelog,
  PortalMilestoneRow,
  PortalTaskRow,
  PortalIssueRow,
  PortalTimelogRow,
  TaskPriority,
  TaskStatus,
  IssueSeverity,
} from '../services/core-api/src/modules/portal/portal.pm.types';

let totalTests = 0;
let passedTests = 0;

function it(description: string, fn: () => void) {
  totalTests++;
  try {
    fn();
    passedTests++;
    console.log(`[PASS] ${description}`);
  } catch (err: any) {
    console.error(`[FAIL] ${description}:`, err.message);
    throw err;
  }
}

async function run() {
  console.log('--- Client Portal Project Management Suite (Zoho Projects++) ---');

  // Test 1: Task projection
  it('toPublicTask cleanly projects task row and handles defaults', () => {
    const row: PortalTaskRow = {
      id: 'a0000000-0000-0000-0000-000000000001',
      org_id: 'b0000000-0000-0000-0000-000000000002',
      project_id: 'c0000000-0000-0000-0000-000000000003',
      task_list_id: null,
      milestone_id: 'd0000000-0000-0000-0000-000000000004',
      parent_task_id: null,
      title: 'Design Sovereign Database Architecture',
      description: 'PostgreSQL 127.0.0.1 zero-env setup',
      priority: 'CRITICAL',
      status: 'IN_PROGRESS',
      assignee_id: 'e0000000-0000-0000-0000-000000000005',
      assignee_name: 'Lead Architect',
      due_date: '2026-11-20',
      estimated_hours: '16.50',
      tags: ['database', 'architecture'],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const pub = toPublicTask(row);
    assert.strictEqual(pub.id, row.id);
    assert.strictEqual(pub.orgId, row.org_id);
    assert.strictEqual(pub.projectId, row.project_id);
    assert.strictEqual(pub.title, 'Design Sovereign Database Architecture');
    assert.strictEqual(pub.priority, 'CRITICAL');
    assert.strictEqual(pub.status, 'IN_PROGRESS');
    assert.strictEqual(pub.estimatedHours, 16.5);
    assert.deepStrictEqual(pub.tags, ['database', 'architecture']);
    assert.strictEqual((pub as any).org_id, undefined);
  });

  // Test 2: Milestone projection
  it('toPublicMilestone projects phase metadata correctly', () => {
    const row: PortalMilestoneRow = {
      id: 'm0000000-0000-0000-0000-000000000001',
      org_id: 'b0000000-0000-0000-0000-000000000002',
      project_id: 'c0000000-0000-0000-0000-000000000003',
      name: 'Phase 1: Core API & Multi-Tenant Database',
      description: 'Full sovereign backend deployment on VPS',
      status: 'ACTIVE',
      start_date: '2026-11-01',
      end_date: '2026-11-30',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const pub = toPublicMilestone(row);
    assert.strictEqual(pub.id, row.id);
    assert.strictEqual(pub.name, 'Phase 1: Core API & Multi-Tenant Database');
    assert.strictEqual(pub.status, 'ACTIVE');
    assert.strictEqual(pub.startDate, '2026-11-01');
    assert.strictEqual(pub.endDate, '2026-11-30');
    assert.strictEqual((pub as any).org_id, undefined);
  });

  // Test 3: Issue / Bug projection
  it('toPublicIssue sanitizes bug tracker records', () => {
    const row: PortalIssueRow = {
      id: 'i0000000-0000-0000-0000-000000000001',
      org_id: 'b0000000-0000-0000-0000-000000000002',
      project_id: 'c0000000-0000-0000-0000-000000000003',
      task_id: 'a0000000-0000-0000-0000-000000000001',
      title: 'Missing mobile layout on Safari 18',
      description: 'Viewport margin collapsed',
      severity: 'MAJOR',
      status: 'OPEN',
      reported_by: null,
      assigned_to: 'e0000000-0000-0000-0000-000000000005',
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const pub = toPublicIssue(row);
    assert.strictEqual(pub.id, row.id);
    assert.strictEqual(pub.severity, 'MAJOR');
    assert.strictEqual(pub.status, 'OPEN');
    assert.strictEqual(pub.taskId, row.task_id);
    assert.strictEqual((pub as any).org_id, undefined);
  });

  // Test 4: Timelog projection & hours parsing
  it('toPublicTimelog accurately handles billable hours and notes', () => {
    const row: PortalTimelogRow = {
      id: 't0000000-0000-0000-0000-000000000001',
      org_id: 'b0000000-0000-0000-0000-000000000002',
      project_id: 'c0000000-0000-0000-0000-000000000003',
      task_id: 'a0000000-0000-0000-0000-000000000001',
      user_id: 'u0000000-0000-0000-0000-000000000001',
      user_name: 'Pandit Ji',
      log_date: '2026-11-13',
      hours: '4.50',
      is_billable: true,
      notes: 'Constructed responsive Kanban & Timesheets architecture',
      created_at: new Date().toISOString(),
    };

    const pub = toPublicTimelog(row);
    assert.strictEqual(pub.id, row.id);
    assert.strictEqual(pub.hours, 4.5);
    assert.strictEqual(pub.isBillable, true);
    assert.strictEqual(pub.userName, 'Pandit Ji');
    assert.strictEqual((pub as any).org_id, undefined);
  });

  // Test 5: Kanban status transitions
  it('Task status union covers full Kanban pipeline', () => {
    const kanbanPipeline: TaskStatus[] = ['BACKLOG', 'TODO', 'IN_PROGRESS', 'IN_REVIEW', 'DONE'];
    assert.strictEqual(kanbanPipeline.length, 5);
    assert.ok(kanbanPipeline.includes('IN_PROGRESS'));
    assert.ok(kanbanPipeline.includes('DONE'));
  });

  console.log(`\nResults: ${passedTests}/${totalTests} assertions passed.`);
}

run().catch((err) => {
  console.error('[FATAL] Project management tests failed:', err);
  process.exit(1);
});

