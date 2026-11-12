/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Client Portal — Integrations Hub & AI Staff Policy Test Suite (Rule 16 §4, §5)
 *
 * Validates:
 *  - AI Staff policy catalogue registration for portal.* tools and events
 *  - Autonomy levels and write tool APPROVE restrictions
 *  - Human-only offboarding guard and confirmation requirement
 *  - WhatsApp and Razorpay integration payload validators
 *  - Webhook HMAC-SHA256 signature signing and timing-safe verification
 */

import assert from 'node:assert';
import {
  TOOL_CATALOG,
  EVENT_CATALOG,
  findTool,
  toolsForModule,
} from '../services/core-api/src/modules/ai-staff/policy.catalog';
import { PortalIntegrationsService } from '../services/core-api/src/modules/portal/portal.integrations.service';
import { PortalOffboardService } from '../services/core-api/src/modules/portal/portal.offboard.service';

let totalTests = 0;
let passedTests = 0;

function it(description: string, fn: () => void | Promise<void>) {
  totalTests++;
  try {
    const res = fn();
    if (res instanceof Promise) {
      return res.then(
        () => {
          passedTests++;
          console.log(`[PASS] ${description}`);
        },
        (err) => {
          console.error(`[FAIL] ${description}:`, err.message);
          throw err;
        }
      );
    }
    passedTests++;
    console.log(`[PASS] ${description}`);
  } catch (err: any) {
    console.error(`[FAIL] ${description}:`, err.message);
    throw err;
  }
}

async function itAsync(description: string, fn: () => Promise<void>) {
  totalTests++;
  try {
    await fn();
    passedTests++;
    console.log(`[PASS] ${description}`);
  } catch (err: any) {
    console.error(`[FAIL] ${description}:`, err.message);
    throw err;
  }
}

async function run() {
  console.log('--- Client Portal Integrations Hub & AI Tools Tests ---');

  it('AI Staff catalogue contains all required portal.* tools', () => {
    const expected = [
      'portal.list_connections',
      'portal.list_projects',
      'portal.list_runs',
      'portal.trigger_deploy',
      'portal.trigger_migrate',
      'portal.trigger_backup',
      'portal.rotate_connection',
    ];

    for (const name of expected) {
      const tool = findTool(name);
      assert.ok(tool, `Missing registered tool: ${name}`);
      assert.strictEqual(tool.module, 'portal');
    }
  });

  it('Write tools in portal strictly enforce APPROVE maxAutonomy (Rule 16 §5.3)', () => {
    const writeTools = [
      'portal.trigger_deploy',
      'portal.trigger_migrate',
      'portal.trigger_backup',
      'portal.rotate_connection',
    ];

    for (const name of writeTools) {
      const tool = findTool(name);
      assert.ok(tool);
      assert.strictEqual(tool.kind, 'write');
      assert.strictEqual(tool.maxAutonomy, 'APPROVE');
      assert.strictEqual(tool.supportsDryRun, true);
    }
  });

  it('Read tools in portal allow FULL autonomy (Rule 16 §5.2)', () => {
    const readTools = [
      'portal.list_connections',
      'portal.list_projects',
      'portal.list_runs',
    ];

    for (const name of readTools) {
      const tool = findTool(name);
      assert.ok(tool);
      assert.strictEqual(tool.kind, 'read');
      assert.strictEqual(tool.maxAutonomy, 'FULL');
    }
  });

  it('EVENT_CATALOG registers portal lifecycle events', () => {
    const expectedEvents = [
      'portal.deploy.completed',
      'portal.deploy.failed',
      'portal.backup.completed',
    ];

    for (const type of expectedEvents) {
      const event = EVENT_CATALOG.find((e) => e.type === type);
      assert.ok(event, `Missing event: ${type}`);
      assert.strictEqual(event.module, 'portal');
    }
  });

  it('toolsForModule filters exactly the 7 portal tools', () => {
    const portalTools = toolsForModule('portal');
    assert.strictEqual(portalTools.length, 7);
  });

  await itAsync('PortalOffboardService strictly rejects AGENT callers (Rule 16 §4.2)', async () => {
    await assert.rejects(
      async () => {
        await PortalOffboardService.offboardClient(
          'a0000000-0000-0000-0000-000000000001',
          'agent-copilot',
          'AGENT',
          'CONFIRM_SHRED_AND_OFFBOARD'
        );
      },
      /Offboarding is strictly human-only/
    );
  });

  await itAsync('PortalOffboardService requires explicit confirmation phrase', async () => {
    await assert.rejects(
      async () => {
        await PortalOffboardService.offboardClient(
          'a0000000-0000-0000-0000-000000000001',
          'dheerendra@nasven.com',
          'HUMAN',
          'wrong-confirmation'
        );
      },
      /Explicit confirmation phrase/
    );
  });

  it('validateWhatsAppConfig enforces required accessToken and phoneNumberId', () => {
    const valid = JSON.stringify({
      accessToken: 'EAABxyz1234567890',
      phoneNumberId: '10987654321',
      wabaId: '5432167890',
    });
    const resValid = PortalIntegrationsService.validateWhatsAppConfig(valid);
    assert.strictEqual(resValid.valid, true);
    assert.strictEqual(resValid.phoneNumberId, '10987654321');

    const invalid = JSON.stringify({ accessToken: 'only-token' });
    const resInvalid = PortalIntegrationsService.validateWhatsAppConfig(invalid);
    assert.strictEqual(resInvalid.valid, false);
  });

  it('validateRazorpayConfig enforces key format and secret length', () => {
    const valid = PortalIntegrationsService.validateRazorpayConfig(
      'rzp_live_abc12345678',
      'secret_key_long_enough_16_chars'
    );
    assert.strictEqual(valid.valid, true);

    const invalidKey = PortalIntegrationsService.validateRazorpayConfig(
      'invalid_key',
      'secret_key_long_enough_16_chars'
    );
    assert.strictEqual(invalidKey.valid, false);

    const shortSecret = PortalIntegrationsService.validateRazorpayConfig(
      'rzp_live_abc12345678',
      'short'
    );
    assert.strictEqual(shortSecret.valid, false);
  });

  it('Webhook HMAC signing and timing-safe verification round-trips cleanly', () => {
    const payload = JSON.stringify({ event: 'portal.deploy.completed', runId: 'run-123' });
    const secret = 'webhook_master_secret_key_32_bytes_len';

    const sig = PortalIntegrationsService.signWebhookPayload(payload, secret);
    assert.ok(sig && sig.length === 64);

    const verified = PortalIntegrationsService.verifyWebhookSignature(payload, sig, secret);
    assert.strictEqual(verified, true);

    const tampered = PortalIntegrationsService.verifyWebhookSignature(
      payload + 'tamper',
      sig,
      secret
    );
    assert.strictEqual(tampered, false);
  });

  console.log(`\n${passedTests} passed, ${totalTests - passedTests} failed`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
