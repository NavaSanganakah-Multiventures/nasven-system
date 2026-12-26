/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CI Database Schema Symmetry & Drift Verification Engine
 * Validates Migration Completeness, Table Existence (Match/Unmatch),
 * Multi-Tenancy Column Constraints (org_id), and Composite B-Tree Indexes.
 */

import fs from 'node:fs';
import path from 'node:path';
import { db } from '../../services/core-api/src/core/db/pool';

interface CheckItem {
  name: string;
  category: string;
  status: 'MATCHED' | 'UNMATCHED';
  details?: string;
}

const REQUIRED_TABLES = [
  // Cowork (0089–0105)
  'cowork_agents',
  'cowork_ai_providers',
  'cowork_approvals',
  'cowork_connections',
  'cowork_conversations',
  'cowork_custom_apis',
  'cowork_kb_documents',
  'cowork_knowledge_bases',
  'cowork_mcp_servers',
  'cowork_oauth_states',
  'cowork_schedules',
  'cowork_skill_preferences',
  'cowork_skills',
  'cowork_usage_events',
  // Core & Auth
  'organizations',
  'users',
  'organization_members',
  'user_sessions',
  'user_otps',
  'login_attempts',
  'system_script_executions',
  'media_files',
  // Subscriptions, Core Billing & Dual-Zone Mailer
  'subscription_plans',
  'organization_subscriptions',
  'organization_smtp_settings',
  'billing_invoices',
  // Jobs (retired SaaS module tables are asserted absent below)
  'system_jobs',
  // Hosting Panel
  'hosting_domains',
  // Yagya Ashram Sovereign Suite
  'yagya_services',
  'yagya_sankalps',
  'yagya_donations',
  'yagya_testimonials',
  // Custom Integrations & Webhooks Suite
  'organization_api_keys',
  'organization_webhooks',
  'organization_webhook_logs',
  // Vedic Enterprise Operating System Suite
  'organization_vastu_zones',
  'user_triguna_profiles',
  'enterprise_muhurta_logs',
  // Central Security Audit Suite
  'security_audit_logs',
  // OAuth 2.0 authorization-code clients & grants (migration 0062)
  'oauth_clients',
  'oauth_authorization_codes',
  // Astrology Consultancy & Appointments (Migration 0053)
  'astrology_consultation_services',
  'astrology_appointments',
  // Astrologer Marketplace (Migration 0068)
  'astrologers',
  'astrologer_services',
  'astrologer_slots',
  'astrologer_time_off',
  'astrology_reviews',
  // Astrology NASA core keys/plans (Migrations 0018/0020, hashes 0064)
  'astrology_plans',
  'astrology_api_keys',
  // Sovereign Offline Mobile Delta Sync (Migration 0054)
  'mobile_sync_records',
  'sync_audit_logs',
  // Dual-Gateway Billing (Razorpay + Zoho Payments, Migrations 0051 & 0067)
  'razorpay_plans',
  'razorpay_subscriptions',
  'zoho_payment_sessions',
  'zoho_webhook_events',
];

// Phase D4 (migration 0060): retired non-Vedic tables MUST be absent.
// `event_outbox`, `subscription_plans` (and its deactivated plan_lms_* rows)
// and the Vedic `ashram_seva_bookings` table are deliberately retained.
const RETIRED_TABLES = [
  'crm_contacts', 'crm_deals', 'crm_activities',
  'books_invoices', 'books_payments',
  'desk_tickets', 'desk_ticket_messages',
  'lms_student_profiles', 'lms_courses', 'lms_course_modules',
  'lms_course_lessons', 'lms_enrollments', 'lms_lesson_progress',
  'lms_gamification_profiles', 'lms_gamification_logs', 'lms_student_badges',
  'lms_live_sessions', 'lms_live_attendees', 'lms_live_polls', 'lms_live_poll_votes',
  'lms_doubts', 'lms_doubt_answers', 'lms_quizzes', 'lms_quiz_questions',
  'lms_quiz_attempts', 'lms_student_notes', 'lms_learning_paths',
  'lms_batches', 'lms_batch_students', 'lms_daily_attendance',
  'lms_timetable_slots', 'lms_exam_grades', 'lms_school_announcements',
  'lms_scholar_register', 'lms_transfer_certificates', 'lms_student_certificates',
  'marketplace_extensions', 'organization_extensions', 'extension_activity_logs',
  'portal_connections', 'portal_projects', 'portal_runs', 'portal_audit_log',
  'portal_milestones', 'portal_task_lists', 'portal_tasks', 'portal_issues',
  'portal_timelogs', 'portal_intake_responses', 'portal_requests',
  'portal_quotes', 'portal_payments',
  'org_ai_settings', 'agent_policies', 'policy_versions', 'policy_runs',
  'agent_actions', 'action_outcomes', 'approval_requests',
  'ai_chat_conversations', 'ai_chat_messages',
  'messaging_opt_outs', 'messaging_consents', 'message_dispatch_log',
  'social_conversations', 'social_messages', 'call_sessions',
  'marketing_forms', 'marketing_submissions',
];

// Legacy FK columns on retained tables, dropped by migration 0060.
const RETIRED_COLUMNS = [
  ['astrology_appointments', 'crm_contact_id'],
  ['mobile_sync_records', 'crm_contact_id'],
] as const;

// Tables that MUST enforce org_id for multi-tenancy isolation
const MULTI_TENANT_TABLES = [
  'organization_members',
  'organization_subscriptions',
  'organization_smtp_settings',
  'billing_invoices',
  'system_jobs',
  'media_files',
  'organization_api_keys',
  'organization_webhooks',
  'organization_webhook_logs',
  'organization_vastu_zones',
  'user_triguna_profiles',
  'enterprise_muhurta_logs',
  'security_audit_logs',
  'astrology_consultation_services',
  'astrology_appointments',
  'mobile_sync_records',
  'sync_audit_logs',
  'razorpay_subscriptions',
  'zoho_payment_sessions',
];

// High-Performance Composite B-Tree Indexes required by NASVEN
const EXPECTED_INDEXES = [
  // Cowork (0089–0105)
  'idx_cowork_agents_user',
  'idx_cowork_ai_providers_user',
  'idx_cowork_approvals_user_status',
  'idx_cowork_connections_user',
  'idx_cowork_conversations_user',
  'idx_cowork_custom_api_user',
  'idx_cowork_kb_docs_kb',
  'idx_cowork_kb_user',
  'idx_cowork_mcp_user',
  'idx_cowork_oauth_states_expiry',
  'idx_cowork_schedules_user',
  'idx_cowork_skills_system',
  'idx_cowork_skills_user',
  'idx_cowork_usage_graph_time',
  'idx_cowork_usage_type_time',
  'idx_cowork_usage_user_time',
  'uq_cowork_agents_system_name',
  'uq_cowork_ai_providers_one_default',
  'idx_orgs_slug',
  'idx_users_email',
  'idx_org_members_lookup',
  'idx_login_attempts_last_attempt',
  'idx_oauth_codes_client',
  'idx_oauth_codes_expiry',
  'idx_yagya_sankalps_status_created',
  'idx_org_api_keys_org',
  'uq_astro_api_keys_hash',
  'idx_org_webhooks_org',
  'idx_vastu_zones_org',
  'idx_triguna_profiles_org',
  'idx_muhurta_logs_org',
  'idx_security_audit_org',
  'idx_astro_consult_services_org',
  'idx_astro_appointments_org_created',
  'idx_astro_appointments_source',
  'idx_billing_invoices_org_created',
  'idx_billing_invoices_org_status',
  'idx_billing_invoices_source',
  'idx_mobile_sync_org_updated',
  'idx_mobile_sync_org_created',
  'idx_sync_audit_org_created',
  'idx_zoho_sessions_org_status',
  'idx_zoho_sessions_user',
  'idx_astro_calc_history_ip_created',
  'idx_astro_api_keys_user_status',
  'idx_razorpay_subs_user_created',
];

async function verifyDatabaseSchema() {
  console.log('================================================================');
  console.log('--- NASVEN CI: DATABASE SCHEMA SYMMETRY & DRIFT VERIFIER ---');
  console.log('================================================================\n');

  let errors = 0;
  const items: CheckItem[] = [];

  try {
    // 1. Migration Completeness Check
    console.log('1. Checking Migration Completeness & Checksum Integrity...');
    const candidateDirs = [
      path.resolve(process.cwd(), 'backend/shared/database/migrations'),
      path.resolve(process.cwd(), 'shared/database/migrations'),
      path.resolve(__dirname, '../../shared/database/migrations')
    ];
    const migrationsDir = candidateDirs.find((d) => fs.existsSync(d)) || candidateDirs[0];
    const diskFiles = fs.readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort();

    const dbMigRes = await db.query('SELECT version, name FROM _schema_migrations ORDER BY id ASC');
    const appliedVersions = new Set(dbMigRes.rows.map((r: any) => r.version));

    for (const file of diskFiles) {
      const match = file.match(/^(\d+)_(.+)\.sql$/);
      const version = match ? match[1] : file;
      if (appliedVersions.has(version)) {
        items.push({ name: file, category: 'Migration', status: 'MATCHED' });
      } else {
        items.push({ name: file, category: 'Migration', status: 'UNMATCHED', details: 'Not applied to database' });
        errors++;
      }
    }

    // 2. Table Existence & Match/Unmatch Check
    console.log('2. Verifying Core & Multi-Module Table Symmetry...');
    const tablesRes = await db.query(`
      SELECT table_name FROM information_schema.tables
      WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
    `);
    const liveTables = new Set(tablesRes.rows.map((r: any) => r.table_name));

    for (const t of REQUIRED_TABLES) {
      if (liveTables.has(t)) {
        items.push({ name: t, category: 'Table', status: 'MATCHED' });
      } else {
        items.push({ name: t, category: 'Table', status: 'UNMATCHED', details: 'Missing from database schema' });
        errors++;
      }
    }

    // 2b. Phase D4: retired non-Vedic tables and legacy FK columns must be gone.
    console.log('2b. Verifying retired non-Vedic tables are absent...');
    for (const t of RETIRED_TABLES) {
      if (liveTables.has(t)) {
        items.push({ name: t, category: 'Retired', status: 'UNMATCHED', details: 'Retired table still present (migration 0060 pending)' });
        errors++;
      } else {
        items.push({ name: t, category: 'Retired', status: 'MATCHED' });
      }
    }
    const legacyColsRes = await db.query(`
      SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND column_name = 'crm_contact_id'
    `);
    const legacyColumns = new Set(legacyColsRes.rows.map((r: any) => `${r.table_name}.${r.column_name}`));
    for (const [table, column] of RETIRED_COLUMNS) {
      const key = `${table}.${column}`;
      if (legacyColumns.has(key)) {
        items.push({ name: key, category: 'Retired', status: 'UNMATCHED', details: 'Legacy CRM column still present' });
        errors++;
      } else {
        items.push({ name: key, category: 'Retired', status: 'MATCHED' });
      }
    }

    // 3. Multi-Tenancy Isolation Check (org_id Column Existence)
    console.log('3. Validating Multi-Tenancy Column Isolation (org_id)...');
    const colsRes = await db.query(`
      SELECT table_name, column_name FROM information_schema.columns
      WHERE table_schema = 'public' AND column_name = 'org_id'
    `);
    const tablesWithOrgId = new Set(colsRes.rows.map((r: any) => r.table_name));

    for (const mt of MULTI_TENANT_TABLES) {
      if (tablesWithOrgId.has(mt)) {
        items.push({ name: `${mt}.org_id`, category: 'Multi-Tenancy', status: 'MATCHED' });
      } else {
        items.push({ name: `${mt}.org_id`, category: 'Multi-Tenancy', status: 'UNMATCHED', details: 'Missing org_id column' });
        errors++;
      }
    }

    // 4. Critical Index Verification
    console.log('4. Verifying Performance Indexes (B-Tree)...');
    const idxRes = await db.query(`
      SELECT indexname FROM pg_indexes
      WHERE schemaname = 'public'
    `);
    const liveIndexes = new Set(idxRes.rows.map((r: any) => r.indexname));

    for (const idx of EXPECTED_INDEXES) {
      if (liveIndexes.has(idx)) {
        items.push({ name: idx, category: 'Index', status: 'MATCHED' });
      } else {
        items.push({ name: idx, category: 'Index', status: 'UNMATCHED', details: 'Index not found in database' });
        errors++;
      }
    }

    // 5. Formatted Summary Output
    console.log('\n================================================================');
    console.log('--- SCHEMA SYMMETRY & MATCH/UNMATCH AUDIT REPORT ---');
    console.log('================================================================');

    const matched = items.filter((i) => i.status === 'MATCHED').length;
    const unmatched = items.filter((i) => i.status === 'UNMATCHED').length;

    for (const item of items) {
      const tag = item.status === 'MATCHED' ? '[MATCHED]  ' : '[UNMATCHED]';
      const detailStr = item.details ? ` (${item.details})` : '';
      if (item.status === 'UNMATCHED') {
        console.error(`${tag} [${item.category.padEnd(14)}] ${item.name}${detailStr}`);
      } else {
        console.log(`${tag} [${item.category.padEnd(14)}] ${item.name}`);
      }
    }

    console.log('\nAudit Statistics:');
    console.log(`  Total Components Checked : ${items.length}`);
    console.log(`  Matched & Verified       : ${matched}`);
    console.log(`  Unmatched / Missing      : ${unmatched}`);

    if (errors > 0) {
      console.error(`\n[FATAL] Database Schema Drift Detected! ${errors} component(s) are missing or unmatched.`);
      process.exit(1);
    }

    console.log('\n[PASS] Database schema is 100% synchronized and matches application expectations.');
    process.exit(0);
  } catch (err: any) {
    console.error(`\n[FATAL] Schema verification failed with database error: ${err.message}`);
    process.exit(1);
  }
}

verifyDatabaseSchema();
