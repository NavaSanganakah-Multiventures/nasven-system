/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM Communications Controller (Click-to-Call, Bridge & WhatsApp)
 * Rule 12 — Sub-250 Lines Modular Architecture | Rule 13 — Zero-Impact Extensibility
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { MarketplaceService } from '../marketplace/marketplace.service';
import { PlivoService } from '../marketplace/plivo.service';

export class CrmCommsController {
  private static async getContactPhone(contactId: string, orgId: string) {
    const contactRes = await db.query(
      'SELECT id, first_name, last_name, phone FROM crm_contacts WHERE id = $1 AND org_id = $2',
      [contactId, orgId]
    );
    if (contactRes.rows.length === 0) {
      throw new Error('Contact not found');
    }
    const contact = contactRes.rows[0];
    if (!contact.phone) {
      throw new Error('Contact does not have a valid phone number');
    }
    return contact;
  }

  public static async callContact(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const contactId = c.req.param('id');
    if (!orgId || !contactId) return c.json({ success: false, error: 'Org and contact ID required' }, 400);

    try {
      const contact = await CrmCommsController.getContactPhone(contactId, orgId);
      const body = await c.req.json().catch(() => ({}));
      const sayText = body.sayText || `Connecting with ${contact.first_name} ${contact.last_name}`;

      const callResult = await MarketplaceService.initiateCall(orgId, undefined, {
        to: contact.phone,
        leadId: contact.id,
        sayText,
      });

      db.query(
        `INSERT INTO crm_activities (org_id, contact_id, activity_type, title, description, metadata)
         VALUES ($1, $2, 'CALL', 'Outbound Call Initiated', $3, $4)`,
        [orgId, contactId, `Called ${contact.phone}`, JSON.stringify(callResult || {})]
      ).catch(() => {});

      return c.json({
        success: true,
        message: `Call initiated to ${contact.first_name} (${contact.phone})`,
        data: callResult,
      });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 400);
    }
  }

  public static async bridgeCallContact(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const userId = c.get('user')?.userId || c.get('user')?.id;
    const contactId = c.req.param('id');
    if (!orgId || !contactId) return c.json({ success: false, error: 'Org and contact ID required' }, 400);

    try {
      const contact = await CrmCommsController.getContactPhone(contactId, orgId);
      const body = await c.req.json().catch(() => ({}));
      const agentPhone = body.agentPhone || c.get('user')?.phone;

      if (!agentPhone) {
        return c.json({ success: false, error: "Agent phone number ('agentPhone') is required for bridge call" }, 400);
      }

      const result = await PlivoService.bridgeCall(orgId, userId, {
        agentPhone,
        contactPhone: contact.phone,
        greeting: body.greeting || `Connecting to prospective lead ${contact.first_name}`,
        record: body.record !== false,
        leadId: contact.id,
      });

      db.query(
        `INSERT INTO crm_activities (org_id, contact_id, user_id, activity_type, title, description, metadata)
         VALUES ($1, $2, $3, 'CALL', 'Bridge Call Initiated', $4, $5)`,
        [orgId, contactId, userId || null, `Two-legged bridge call with agent ${agentPhone}`, JSON.stringify(result || {})]
      ).catch(() => {});

      return c.json({
        success: true,
        message: `Two-legged bridge call initiated between agent (${agentPhone}) and contact (${contact.phone})`,
        data: result,
      });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 400);
    }
  }

  public static async sendWhatsApp(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const contactId = c.req.param('id');
    if (!orgId || !contactId) return c.json({ success: false, error: 'Org and contact ID required' }, 400);

    try {
      const contact = await CrmCommsController.getContactPhone(contactId, orgId);
      const body = await c.req.json();
      const messageText = body.message || body.body;
      if (!messageText && !body.templateName) {
        return c.json({ success: false, error: 'Message text or templateName is required' }, 400);
      }

      const msgResult = await MarketplaceService.sendMessage(orgId, 'whatsapp-cloud', {
        to: contact.phone,
        body: messageText,
        templateName: body.templateName,
        templateData: body.templateData,
        leadId: contact.id,
      });

      db.query(
        `INSERT INTO crm_activities (org_id, contact_id, activity_type, title, description, metadata)
         VALUES ($1, $2, 'WHATSAPP', 'WhatsApp Message Dispatched', $3, $4)`,
        [orgId, contactId, messageText || `Template: ${body.templateName}`, JSON.stringify(msgResult || {})]
      ).catch(() => {});

      return c.json({
        success: true,
        message: `WhatsApp message dispatched to ${contact.first_name} (${contact.phone})`,
        data: msgResult,
      });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 400);
    }
  }
}
