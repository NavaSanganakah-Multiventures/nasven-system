/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork work controller — scheduled tasks and knowledge bases.
 */

import { Context } from 'hono';
import * as svc from './cowork.service';
import * as schedulesSvc from './cowork-schedules.service';
import * as kbSvc from './cowork-kb.service';
import { sendConversationMessage } from './cowork-langgraph';
import { CoworkError } from './cowork.types';
import { recordUsage } from './cowork-usage.service';
import {
  body,
  fail,
  ok,
  optionalString,
  param,
  requiredString,
  userId,
} from './cowork-http';

function enabledField(b: Record<string, unknown>): boolean | undefined {
  if (b.enabled === undefined) return undefined;
  if (typeof b.enabled !== 'boolean') {
    throw new CoworkError(400, 'INVALID_INPUT', 'enabled हाँ/नहीं होना चाहिए');
  }
  return b.enabled;
}

export class CoworkWorkController {
  /* Schedules */
  public static async listSchedules(c: Context) {
    try {
      return ok(c, await schedulesSvc.listSchedules(userId(c)));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async createSchedule(c: Context) {
    try {
      const b = await body(c);
      const row = await schedulesSvc.createSchedule(userId(c), {
        name: requiredString(b, 'name', 200),
        prompt: requiredString(b, 'prompt', 8000),
        cronExpr: optionalString(b, 'cronExpr', 120) || '0 9 * * *',
        enabled: enabledField(b),
      });
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async updateSchedule(c: Context) {
    try {
      const b = await body(c);
      const row = await schedulesSvc.updateSchedule(userId(c), param(c, 'id'), {
        name: optionalString(b, 'name', 200),
        prompt: optionalString(b, 'prompt', 8000),
        cronExpr: optionalString(b, 'cronExpr', 120),
        enabled: enabledField(b),
      });
      return ok(c, row);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteSchedule(c: Context) {
    try {
      await schedulesSvc.deleteSchedule(userId(c), param(c, 'id'));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async runScheduleNow(c: Context) {
    try {
      const uid = userId(c);
      const schedule = await schedulesSvc.getSchedule(uid, param(c, 'id'));
      // Atomic claim (not read-then-run): parallel clicks cannot both run.
      if (!(await schedulesSvc.claimScheduleRun(uid, schedule.id))) {
        throw new CoworkError(429, 'RATE_LIMITED', 'यह कार्य अभी-अभी चला है — एक मिनट बाद फिर प्रयास करें');
      }
      const conversation = await svc.createConversation(uid, null);
      let reply: string;
      try {
        reply = await sendConversationMessage(conversation, schedule.prompt);
      } catch (e) {
        // Don't leave an orphan empty conversation behind a failed run, and
        // release the claim so the user can retry right away.
        await svc.deleteConversation(uid, conversation.id).catch(() => undefined);
        await schedulesSvc.releaseScheduleRun(uid, schedule.id, schedule.last_run_at).catch(() => undefined);
        throw e;
      }
      await recordUsage({
        userId: uid,
        eventType: 'schedule_run_now',
        conversationId: conversation.id,
        graphId: conversation.graph_id,
        metadata: { scheduleId: schedule.id },
      });
      // The reply already exists: a title/updated_at failure must not turn a
      // successful run into an error response.
      await svc.touchConversation(uid, conversation.id, schedule.name).catch(() => undefined);
      return ok(c, { conversationId: conversation.id, reply });
    } catch (e) {
      return fail(c, e);
    }
  }

  /* Knowledge bases */
  public static async listKnowledgeBases(c: Context) {
    try {
      return ok(c, await kbSvc.listKnowledgeBases(userId(c)));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async createKnowledgeBase(c: Context) {
    try {
      const b = await body(c);
      const row = await kbSvc.createKnowledgeBase(userId(c), requiredString(b, 'name', 200));
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteKnowledgeBase(c: Context) {
    try {
      await kbSvc.deleteKnowledgeBase(userId(c), param(c, 'id'));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async addKbDocument(c: Context) {
    try {
      const b = await body(c);
      const row = await kbSvc.addKbDocument(userId(c), param(c, 'id'), {
        title: requiredString(b, 'title', 300),
        body: requiredString(b, 'body', 100000),
      });
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteKbDocument(c: Context) {
    try {
      await kbSvc.deleteKbDocument(userId(c), param(c, 'kbId'), param(c, 'docId'));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }
}
