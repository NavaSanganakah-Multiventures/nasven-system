/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * CRM Communications Controller (Click-to-Call & WhatsApp Quick Actions)
 * Rule 12 — Sub-250 Lines Modular Architecture | Rule 13 — Zero-Impact Extensibility
 */

import { Context } from 'hono';
import { db } from '../../core/db/pool';
import { MarketplaceService } from '../marketplace/marketplace.service';

export class CrmCommsController {
  public static async callContact(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const contactId = c.req.param('id');
    if (!orgId || !contactId) {
      return c.json({ success: false, error: 'Org and contact ID required' }, 400);
    }

    try {
      const contactRes = await db.query(
        'SELECT id, first_name, last_name, phone FROM crm_contacts WHERE id = $1 AND org_id = $2',
        [contactId, orgId]
      );
      if (contactRes.rows.length === 0) {
        return c.json({ success: false, error: 'Contact not found' }, 404);
      }

      const contact = contactRes.rows[0];
      if (!contact.phone) {
        return c.json({ success: false, error: 'Contact does not have a phone number' }, 400);
      }

      const body = await c.req.json().catch(() => ({}));
      const sayText = body.sayText || `Connecting with ${contact.first_name} ${contact.last_name}`;

      const callResult = await MarketplaceService.initiateCall(orgId, undefined, {
        to: contact.phone,
        leadId: contact.id,
        sayText,
      });

      return c.json({
        success: true,
        message: `Call initiated to ${contact.first_name} (${contact.phone})`,
        data: callResult,
      });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 400);
    }
  }

  public static async sendWhatsApp(c: Context) {
    const orgId = c.get('orgId') || c.get('user')?.orgId;
    const contactId = c.req.param('id');
    if (!orgId || !contactId) {
      return c.json({ success: false, error: 'Org and contact ID required' }, 400);
    }

    try {
      const contactRes = await db.query(
        'SELECT id, first_name, last_name, phone FROM crm_contacts WHERE id = $1 AND org_id = $2',
        [contactId, orgId]
      );
      if (contactRes.rows.length === 0) {
        return c.json({ success: false, error: 'Contact not found' }, 404);
      }

      const contact = contactRes.rows[0];
      if (!contact.phone) {
        return c.json({ success: false, error: 'Contact does not have a phone number' }, 400);
      }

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

      return c.json({
        success: true,
        message: `WhatsApp message sent to ${contact.first_name} (${contact.phone})`,
        data: msgResult,
      });
    } catch (err: any) {
      return c.json({ success: false, error: err.message }, 400);
    }
  }
}

