/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Comprehensive Test Suite: AI Staff Copilot Chat & Sovereign Cross-Module Mesh
 * Tests Migration 0039, Conversational AI Chat, Tool Execution, Natural Language Policy Automation,
 * and Cross-Module Relational Integrity (CRM <-> Books <-> Desk <-> LMS).
 */

import { db } from '../services/core-api/src/core/db/pool';
import { AiCopilotService } from '../services/core-api/src/modules/ai-staff/ai-copilot.service';
import { BooksCustomersService } from '../services/core-api/src/modules/books/books.customers.service';
import { CrmProfile360Service } from '../services/core-api/src/modules/crm/crm.profile-360.service';
import { PolicyService } from '../services/core-api/src/modules/ai-staff/policy.service';

async function runTests() {
  console.log('================================================================');
  console.log('--- NASVEN TEST SUITE: AI COPILOT CHAT & UNIVERSAL MESH ---');
  console.log('================================================================\n');

  let passed = 0;
  let total = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    total++;
    if (condition) {
      console.log(`[PASS] Test ${total}: ${testName}`);
      passed++;
    } else {
      console.error(`[FAIL] Test ${total}: ${testName}${detail ? ` -> ${detail}` : ''}`);
    }
  }

  const testOrgId = '00000000-0000-0000-0000-000000000001';
  let testUserId = '00000000-0000-0000-0000-000000000002';

  try {
    // 0. Ensure user exists
    const userCheck = await db.query(`SELECT id FROM users LIMIT 1`);
    if (userCheck.rows.length > 0) {
      testUserId = userCheck.rows[0].id;
    }

    // 1. Schema Check: Migration 0039 tables
    const convTable = await db.query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_name = 'ai_chat_conversations'
    `);
    assert(convTable.rows.length === 1, 'Table ai_chat_conversations exists in database');

    const msgTable = await db.query(`
      SELECT table_name FROM information_schema.tables 
      WHERE table_name = 'ai_chat_messages'
    `);
    assert(msgTable.rows.length === 1, 'Table ai_chat_messages exists in database');

    // 2. Schema Check: Foreign Key Columns
    const deskContactCol = await db.query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_name = 'desk_tickets' AND column_name = 'contact_id'
    `);
    assert(deskContactCol.rows.length === 1, 'Column desk_tickets.contact_id exists');

    const lmsContactCol = await db.query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_name = 'lms_batch_students' AND column_name = 'contact_id'
    `);
    assert(lmsContactCol.rows.length === 1, 'Column lms_batch_students.contact_id exists');

    const extContactCol = await db.query(`
      SELECT column_name FROM information_schema.columns 
      WHERE table_name = 'extension_activity_logs' AND column_name = 'contact_id'
    `);
    assert(extContactCol.rows.length === 1, 'Column extension_activity_logs.contact_id exists');

    // 3. Schema Check: Composite B-Tree Indexes
    const idxRes = await db.query(`
      SELECT indexname FROM pg_indexes 
      WHERE indexname IN (
        'idx_ai_chat_conv_org_user',
        'idx_ai_chat_msg_conv',
        'idx_desk_tickets_contact',
        'idx_lms_batch_students_contact',
        'idx_ext_logs_contact',
        'idx_crm_org_phone',
        'idx_ext_logs_org_recipient',
        'idx_ext_logs_org_sender'
      )
    `);
    assert(idxRes.rows.length === 8, 'All 8 Migration 0039 indexes exist (mesh reads included)');

    // 4. Books Customer Creation -> Syncs to crm_contacts (Rule 09)
    const testCustEmail = `copilot.cust.${Date.now()}@navasanganakah.com`;
    const newCustomer = await BooksCustomersService.createOrUpsertCustomer(testOrgId, {
      name: 'Dr. Radhakrishnan',
      email: testCustEmail,
      phone: '+919988776655',
      gstin: '23AAAAA0000A1Z5',
      institutionName: 'Sanskrit University',
    });
    assert(Boolean(newCustomer?.id), 'Books customer created via BooksCustomersService');
    assert(newCustomer.lead_status === 'CONVERTED', 'Customer lead_status set to CONVERTED');
    assert(newCustomer.first_name === 'Dr.', 'First name parsed correctly');

    // Verify contact in crm_contacts
    const contactCheck = await db.query(
      `SELECT * FROM crm_contacts WHERE id = $1 AND org_id = $2`,
      [newCustomer.id, testOrgId]
    );
    assert(contactCheck.rows.length === 1, 'Customer verified in central crm_contacts table');

    // 5. Books Unified Listing
    const unifiedList = await BooksCustomersService.listUnifiedCustomers(testOrgId, 'Radhakrishnan');
    assert(unifiedList.customers.some((c) => c.email === testCustEmail), 'Unified listing returns newly created customer');

    // 5b. A repeat POST must reuse the contact, not create a duplicate (Rule 09)
    const sameCustomerAgain = await BooksCustomersService.createOrUpsertCustomer(testOrgId, {
      name: 'Dr. Radhakrishnan',
      email: testCustEmail.toUpperCase(),
      phone: '+919988776655',
      gstin: '23AAAAA0000A1Z5',
    });
    assert(sameCustomerAgain.id === newCustomer.id, 'Repeat customer POST upserts the same contact', String(sameCustomerAgain.id));
    const duplicateCount = await db.query(
      `SELECT COUNT(*)::int AS c FROM crm_contacts WHERE org_id = $1 AND LOWER(email) = LOWER($2)`,
      [testOrgId, testCustEmail]
    );
    assert(Number(duplicateCount.rows[0]?.c) === 1, 'Only one crm_contacts row exists for that email');

    // 6. AI Copilot Chat: Overdue Invoices Tool
    const invoiceChat = await AiCopilotService.chat(
      testOrgId,
      testUserId,
      'Hamare pending overdue invoices ka pura hisab dikhao'
    );
    assert(Boolean(invoiceChat.conversationId), 'AI Copilot creates new conversation on initial prompt');
    assert(invoiceChat.toolsCalled.some((t) => t.name === 'books.list_overdue_invoices'), 'AI Copilot triggers books.list_overdue_invoices');
    assert(invoiceChat.uiCardType === 'invoices', 'AI Copilot returns invoices UI card type');

    const conversationId = invoiceChat.conversationId;

    // 7. AI Copilot Chat: Absentees Tool (Multi-turn in same conversation)
    const attendanceChat = await AiCopilotService.chat(
      testOrgId,
      testUserId,
      'Aaj kitne vidyarthi absent hain attendance report do',
      conversationId
    );
    assert(attendanceChat.conversationId === conversationId, 'Multi-turn conversation retains conversationId');
    assert(attendanceChat.toolsCalled.some((t) => t.name === 'lms.list_absentees'), 'AI Copilot triggers lms.list_absentees');
    assert(attendanceChat.uiCardType === 'absentees', 'AI Copilot returns absentees UI card type');

    // 8. AI Copilot Chat: Desk Support Tickets
    const ticketsChat = await AiCopilotService.chat(
      testOrgId,
      testUserId,
      'Open support tickets aur shikayat dikhao',
      conversationId
    );
    assert(ticketsChat.toolsCalled.some((t) => t.name === 'desk.list_tickets'), 'AI Copilot triggers desk.list_tickets');
    assert(ticketsChat.uiCardType === 'tickets', 'AI Copilot returns tickets UI card type');

    // 9. AI Copilot Chat: CRM Deals & Sales Pipeline
    const dealsChat = await AiCopilotService.chat(
      testOrgId,
      testUserId,
      'Hamaari sales pipeline aur crm deals report dikhao',
      conversationId
    );
    assert(dealsChat.toolsCalled.some((t) => t.name === 'crm.pipeline_summary'), 'AI Copilot triggers crm.pipeline_summary');
    assert(dealsChat.uiCardType === 'deals', 'AI Copilot returns deals UI card type');

    // 10. AI Copilot Chat: Autonomous Policy Automation (Rule 14)
    const policyPrompt = 'har somwar 9 baje overdue fee reminder bhejo';
    const policyChat = await AiCopilotService.chat(
      testOrgId,
      testUserId,
      policyPrompt,
      conversationId
    );
    // Rule 14 section 4.2: chat may only create a DRAFT with a dry-run preview.
    assert(policyChat.toolsCalled.some((t) => t.name === 'policy.create_draft'), 'AI Copilot creates a policy DRAFT, never an activation');
    assert(policyChat.uiCardType === 'policy', 'AI Copilot returns policy UI card type');

    const draftCard = policyChat.uiData as {
      policy?: { policy_id?: string; status?: string };
      preview?: { affected?: number };
    };
    assert(draftCard?.policy?.status === 'DRAFT', 'Chat-created policy is DRAFT, not ACTIVE', String(draftCard?.policy?.status));
    assert(typeof draftCard?.preview?.affected === 'number', 'Dry-run preview is returned for confirmation');
    assert(/DRAFT/i.test(policyChat.reply), 'The reply tells the owner the rule is not live yet');

    // The only path to ACTIVE is an explicit, separate call.
    const activated = await PolicyService.setStatus(
      testOrgId,
      String(draftCard?.policy?.policy_id),
      'ACTIVE'
    );
    assert(activated.status === 'ACTIVE', 'Explicit activation moves the draft to ACTIVE');

    // Verify policy in agent_policies
    const policyInDb = await db.query(
      `SELECT * FROM agent_policies 
       WHERE org_id = $1 AND (policy->'action'->>'tool') = 'lms.send_fee_reminder' 
       ORDER BY created_at DESC LIMIT 1`,
      [testOrgId]
    );
    assert(policyInDb.rows.length === 1, 'Policy persisted in agent_policies table');
    assert(policyInDb.rows[0]?.status === 'ACTIVE', 'Persisted policy is ACTIVE only after the explicit call');

    // 11. Conversation History & Persistence
    const history = await AiCopilotService.getConversation(testOrgId, testUserId, conversationId);
    assert(Boolean(history.conversation), 'Conversation metadata retrieved');
    assert(history.messages.length >= 10, 'All 5 user and 5 assistant messages persisted in ai_chat_messages');

    // 11b. Chat sessions are scoped to one user inside the org, not to the org
    // Another user: reuse an existing row, otherwise create a throwaway one so
    // this security assertion can never silently skip in CI.
    let otherUserId: string | null = null;
    let tempUserId: string | null = null;
    const otherUserRes = await db.query(
      `SELECT id FROM users WHERE id <> $1 ORDER BY id ASC LIMIT 1`,
      [testUserId]
    );
    if (otherUserRes.rows.length > 0) {
      otherUserId = otherUserRes.rows[0].id;
    } else {
      const createdUser = await db.query(
        `INSERT INTO users (email, password_hash, full_name, is_verified)
         VALUES ($1, 'isolation-test', 'Isolation Test User', FALSE)
         RETURNING id`,
        [`isolation-test-${Date.now()}@nasven.local`]
      );
      otherUserId = createdUser.rows[0]?.id || null;
      tempUserId = otherUserId;
    }

    if (otherUserId) {
      const foreignConvId = await AiCopilotService.getOrCreateConversation(
        testOrgId,
        otherUserId,
        conversationId
      );
      assert(foreignConvId !== conversationId, "Another user's conversationId is never reused");

      const foreignMessages = await db.query(
        `SELECT COUNT(*)::int AS c FROM ai_chat_messages WHERE conversation_id = $1`,
        [foreignConvId]
      );
      assert(Number(foreignMessages.rows[0]?.c) === 0, 'No message is written into another user conversation');

      let foreignReadBlocked = false;
      try {
        await AiCopilotService.getConversation(testOrgId, otherUserId, conversationId);
      } catch {
        foreignReadBlocked = true;
      }
      assert(foreignReadBlocked, 'Another user cannot read the conversation');

      let crossOrgBlocked = false;
      try {
        await AiCopilotService.getConversation('00000000-0000-0000-0000-0000000000ff', testUserId, conversationId);
      } catch {
        crossOrgBlocked = true;
      }
      assert(crossOrgBlocked, 'Another org cannot read the conversation');

      await db.query(`DELETE FROM ai_chat_conversations WHERE id = $1`, [foreignConvId]);
    } else {
      assert(false, 'A second user could not be created for the isolation checks');
    }

    if (tempUserId) {
      await db.query(`DELETE FROM users WHERE id = $1`, [tempUserId]);
    }

    // 12. CRM Profile 360 with Unified Mesh
    // Insert a test desk ticket linked to the contact
    const ticketRes = await db.query(
      `INSERT INTO desk_tickets (org_id, creator_id, contact_id, subject, priority, status, sla_due_at)
       VALUES ($1, $2, $3, 'Urgent Query regarding ERP', 'HIGH', 'OPEN', NOW() + INTERVAL '8 hours')
       RETURNING id`,
      [testOrgId, testUserId, newCustomer.id]
    );
    assert(Boolean(ticketRes.rows[0].id), 'Test desk ticket created with explicit contact_id');

    const profile360 = await CrmProfile360Service.getProfile360(testOrgId, newCustomer.id);
    assert(profile360.contact.id === newCustomer.id, 'CrmProfile360Service finds contact by ID');
    assert(profile360.desk.tickets.some((t) => t.id === ticketRes.rows[0].id), 'Profile 360 returns linked desk ticket via contact_id');
    assert(Array.isArray(profile360.comms.logs), 'Profile 360 returns comms logs array');

    // Clean up test records
    await db.query(`DELETE FROM ai_chat_messages WHERE conversation_id = $1`, [conversationId]);
    await db.query(`DELETE FROM ai_chat_conversations WHERE id = $1`, [conversationId]);
    await db.query(`DELETE FROM desk_tickets WHERE id = $1`, [ticketRes.rows[0].id]);
    await db.query(`DELETE FROM crm_contacts WHERE id = $1`, [newCustomer.id]);
    if (policyInDb.rows[0]?.policy_id) {
      await db.query(`DELETE FROM agent_policies WHERE policy_id = $1`, [policyInDb.rows[0].policy_id]);
    }

    console.log(`\n================================================================`);
    console.log(`--- RESULTS: ${passed}/${total} TESTS PASSED ---`);
    console.log(`================================================================\n`);

    if (passed === total) {
      process.exit(0);
    } else {
      process.exit(1);
    }
  } catch (err: any) {
    console.error('[ERROR] Test execution failed:', err);
    process.exit(1);
  }
}

void runTests();
