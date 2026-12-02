/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Master Seed Data for Sandboxed & Offline Execution
 * Synchronized with Database Migrations 0010, 0013, 0014, and 0059
 */

import { seedMockPlans } from './mock-plan-seeds';
import { seedYagyaMockDatabase } from './mock-seeds-yagya';

export function seedMockDatabase(getTable: (tableName: string) => Map<string, any>): void {
  const orgs = getTable('organizations');
  orgs.set('00000000-0000-0000-0000-000000000001', {
    id: '00000000-0000-0000-0000-000000000001',
    name: 'NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED',
    slug: 'navasanganakah',
    org_type: 'ENTERPRISE',
    terminology_config: { shakha: 'Department', seva: 'Course', yagya: 'Project' },
    is_active: true,
    created_at: new Date().toISOString(),
  });
  orgs.set('default_org', {
    id: 'default_org',
    name: 'Default Workspace',
    slug: 'default-workspace',
    org_type: 'BUSINESS',
    terminology_config: { course: 'Course', instructor: 'Instructor', student: 'Student' },
    is_active: true,
    created_at: new Date().toISOString(),
  });

  const workspaces = getTable('workspaces');
  workspaces.set('00000000-0000-0000-0000-000000000002', {
    id: '00000000-0000-0000-0000-000000000002',
    org_id: '00000000-0000-0000-0000-000000000001',
    name: 'Nasven Central Workspace',
    slug: 'nasven-central',
    created_at: new Date().toISOString(),
  });

  const users = getTable('users');
  users.set('00000000-0000-0000-0000-000000000101', {
    id: '00000000-0000-0000-0000-000000000101',
    email: 'dheetantra@nasven.com',
    phone: '+912245553464',
    password_hash: '$2b$12$8X5.9nNzjX6Cr4z4iFiGIeMu1/GuPcsDK6fIMDW2RoGiU/Cfua9bO',
    full_name: 'Acharya Pandit Dheerendra Tripathi',
    is_superadmin: true,
    is_verified: true,
    created_at: new Date().toISOString(),
  });
  users.set('00000000-0000-0000-0000-000000000102', {
    id: '00000000-0000-0000-0000-000000000102',
    email: 'info@navasanganakah.com',
    phone: '+919876543210',
    password_hash: '$2b$12$8X5.9nNzjX6Cr4z4iFiGIeMu1/GuPcsDK6fIMDW2RoGiU/Cfua9bO',
    full_name: 'NASVEN Corporate Operations',
    is_superadmin: false,
    is_verified: true,
    created_at: new Date().toISOString(),
  });
  users.set('00000000-0000-0000-0000-000000000103', {
    id: '00000000-0000-0000-0000-000000000103',
    email: 'student.demo@nasven.com',
    phone: '+919812345678',
    password_hash: '$2b$12$8X5.9nNzjX6Cr4z4iFiGIeMu1/GuPcsDK6fIMDW2RoGiU/Cfua9bO',
    full_name: 'Aditya Sharma',
    is_superadmin: false,
    is_verified: true,
    created_at: new Date().toISOString(),
  });

  const members = getTable('organization_members');
  members.set('00000000-0000-0000-0000-000000000201', {
    id: '00000000-0000-0000-0000-000000000201',
    org_id: '00000000-0000-0000-0000-000000000001',
    user_id: '00000000-0000-0000-0000-000000000101',
    role: 'OWNER',
    permissions: ['*'],
    is_active: true,
  });
  members.set('00000000-0000-0000-0000-000000000202', {
    id: '00000000-0000-0000-0000-000000000202',
    org_id: '00000000-0000-0000-0000-000000000001',
    user_id: '00000000-0000-0000-0000-000000000102',
    role: 'ADMIN',
    permissions: ['crm:read', 'crm:write', 'books:read', 'books:write'],
    is_active: true,
  });
  members.set('00000000-0000-0000-0000-000000000203', {
    id: '00000000-0000-0000-0000-000000000203',
    org_id: '00000000-0000-0000-0000-000000000001',
    user_id: '00000000-0000-0000-0000-000000000103',
    role: 'STUDENT',
    permissions: ['lms:read'],
    is_active: true,
  });

  const plans = getTable('subscription_plans');
  seedMockPlans(plans);

  const subs = getTable('organization_subscriptions');
  subs.set('sub_master_org_01', {
    id: '00000000-0000-0000-0000-000000000501',
    org_id: '00000000-0000-0000-0000-000000000001',
    plan_id: 'plan_nasven_all_in_one_master',
    status: 'ACTIVE',
    billing_cycle: 'LIFETIME',
    auto_renew: true,
    created_at: new Date().toISOString(),
  });

  seedYagyaMockDatabase(getTable);
}
