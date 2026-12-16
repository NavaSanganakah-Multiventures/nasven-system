/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Cowork controller — status, agents, skills, internal skills export.
 * Schedules/KB, conversations and connectors live in sibling controllers.
 */

import { Context } from 'hono';
import * as agentsSvc from './cowork-agents.service';
import * as skillsSvc from './cowork-skills.service';
import { getMe } from './cowork-me.service';
import { langgraphStatus } from './cowork-langgraph';
import {
  body,
  fail,
  ok,
  optionalString,
  param,
  requiredString,
  stringArray,
  userId,
} from './cowork-http';

export class CoworkController {
  public static async getStatus(c: Context) {
    try {
      return ok(c, await langgraphStatus());
    } catch (e) {
      return fail(c, e);
    }
  }

  /* Signed-in identity (single login: central users row, no cowork store) */
  public static async getMe(c: Context) {
    try {
      const user = c.get('user') as
        | { userId?: string; email?: string; orgId?: string; role?: string }
        | undefined;
      return ok(
        c,
        await getMe({
          userId: userId(c),
          email: user?.email,
          orgId: user?.orgId,
          role: user?.role,
        })
      );
    } catch (e) {
      return fail(c, e);
    }
  }

  /* Agents */
  public static async listAgents(c: Context) {
    try {
      return ok(c, await agentsSvc.listAgents(userId(c)));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async createAgent(c: Context) {
    try {
      const b = await body(c);
      const row = await agentsSvc.createAgent(userId(c), {
        name: requiredString(b, 'name', 200),
        description: optionalString(b, 'description', 2000) ?? '',
        skills: stringArray(b, 'skills'),
        graphId: optionalString(b, 'graphId', 40),
      });
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async updateAgent(c: Context) {
    try {
      const b = await body(c);
      const row = await agentsSvc.updateAgent(userId(c), param(c, 'id'), {
        name: b.name === undefined ? undefined : requiredString(b, 'name', 200),
        description: optionalString(b, 'description', 2000),
        skills: b.skills === undefined ? undefined : stringArray(b, 'skills'),
        graphId: optionalString(b, 'graphId', 40),
      });
      return ok(c, row);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteAgent(c: Context) {
    try {
      await agentsSvc.deleteAgent(userId(c), param(c, 'id'));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  /* Skills */
  public static async listSkills(c: Context) {
    try {
      return ok(c, await skillsSvc.listSkills(userId(c)));
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async createSkill(c: Context) {
    try {
      const b = await body(c);
      const row = await skillsSvc.createSkill(userId(c), {
        name: requiredString(b, 'name', 200),
        description: requiredString(b, 'description', 2000),
        instructions: optionalString(b, 'instructions', 20000),
      });
      return ok(c, row, 201);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async updateSkill(c: Context) {
    try {
      const b = await body(c);
      const row = await skillsSvc.updateSkill(userId(c), param(c, 'id'), {
        name: b.name === undefined ? undefined : requiredString(b, 'name', 200),
        description: optionalString(b, 'description', 2000),
        instructions: optionalString(b, 'instructions', 20000),
      });
      return ok(c, row);
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async deleteSkill(c: Context) {
    try {
      await skillsSvc.deleteSkill(userId(c), param(c, 'id'));
      return ok(c, { deleted: true });
    } catch (e) {
      return fail(c, e);
    }
  }

  public static async setSkillEnabled(c: Context) {
    try {
      const b = await body(c);
      if (typeof b.enabled !== 'boolean') {
        return c.json(
          { success: false, error: { code: 'INVALID_INPUT', message: 'enabled हाँ/नहीं होना चाहिए' } },
          400
        );
      }
      const row = await skillsSvc.setSkillEnabled(userId(c), param(c, 'id'), b.enabled);
      return ok(c, row);
    } catch (e) {
      return fail(c, e);
    }
  }
}
