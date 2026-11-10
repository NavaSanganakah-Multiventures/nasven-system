/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Desk ticket queries — mesh-aware SELECT shapes and the list query builder
 *
 * Kept out of desk.controller.ts so the controller stays thin and stays under
 * the Rule 12 line gate as the mesh joins grow.
 */

/** Shared joins: creator, assignee and the mesh-linked CRM contact. */
export const TICKET_JOINS = `
        FROM desk_tickets t
        LEFT JOIN users u_creator ON t.creator_id = u_creator.id
        LEFT JOIN users u_assigned ON t.assigned_to = u_assigned.id
        LEFT JOIN crm_contacts c ON t.contact_id = c.id`;

export const TICKET_LIST_COLUMNS = `
          t.id, t.org_id, t.creator_id, t.assigned_to, t.contact_id, t.subject, t.description,
          t.priority, t.status, t.sla_due_at, t.is_escalated, t.resolved_at,
          t.created_at, t.updated_at,
          u_creator.full_name AS creator_name, u_creator.email AS creator_email,
          u_assigned.full_name AS assigned_name, u_assigned.email AS assigned_email,
          TRIM(CONCAT(c.first_name, ' ', COALESCE(c.last_name, ''))) AS contact_name,
          c.email AS contact_email, c.phone AS contact_phone`;

export const TICKET_DETAIL_COLUMNS = `
           t.*,
           u_creator.full_name AS creator_name, u_creator.email AS creator_email,
           u_assigned.full_name AS assigned_name, u_assigned.email AS assigned_email,
           TRIM(CONCAT(c.first_name, ' ', COALESCE(c.last_name, ''))) AS contact_name,
           c.email AS contact_email, c.phone AS contact_phone`;

export interface TicketListFilters {
  orgId: string;
  status?: string | null;
  priority?: string | null;
  contactId?: string | null;
  limit: number;
  offset: number;
}

export interface TicketListQuery {
  text: string;
  params: any[];
  countText: string;
  countParams: any[];
}

/** Builds the paginated list query; every filter stays a bound parameter. */
export const buildTicketListQuery = (filters: TicketListFilters): TicketListQuery => {
  const conditions: string[] = ['t.org_id = $1'];
  const params: any[] = [filters.orgId];

  if (filters.status && filters.status !== 'ALL') {
    params.push(filters.status);
    conditions.push(`t.status = $${params.length}`);
  }
  if (filters.priority && filters.priority !== 'ALL') {
    params.push(filters.priority);
    conditions.push(`t.priority = $${params.length}`);
  }
  if (filters.contactId) {
    params.push(filters.contactId);
    conditions.push(`t.contact_id = $${params.length}`);
  }

  const countParams = [...params];
  params.push(filters.limit, filters.offset);

  return {
    text: `SELECT ${TICKET_LIST_COLUMNS} ${TICKET_JOINS}
        WHERE ${conditions.join(' AND ')}
        ORDER BY t.created_at DESC
        LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
    countText: `SELECT COUNT(*) FROM desk_tickets t WHERE ${conditions.join(' AND ')}`,
    countParams,
  };
};
