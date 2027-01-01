// Isolated pilot. Callers supply a trusted principal and an isolated PostgreSQL pool.
import { randomUUID } from 'node:crypto';

export const schema = `
CREATE TABLE lessons (
  tenant uuid NOT NULL, teacher uuid NOT NULL, request_id uuid NOT NULL,
  notes text NOT NULL, draft text, report_key text,
  stage text NOT NULL CHECK (stage IN
    ('waiting','inference','approval','approved','export','done')),
  lease uuid, expires timestamptz,
  PRIMARY KEY (tenant, teacher, request_id)
)`;

// All operation and object keys use canonical hyphenated lowercase UUIDs.
// PostgreSQL otherwise accepts equivalent spellings as the very same row.
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
function canonicalUuid(value) {
  if (typeof value !== 'string' || value.length !== 36 || !UUID.test(value)) {
    throw new Error('invalid lesson identity');
  }
  return value.toLowerCase();
}

export function lessonWorkflow(pool, providers) {
  const scope = 'tenant=$1 AND teacher=$2 AND request_id=$3';
  const keys = ({tenant, teacher}, id) => [tenant, teacher, id].map(canonicalUuid);
  const fields = 'stage, draft, report_key';
  async function read(actor, id) {
    const result = await pool.query(`SELECT ${fields} FROM lessons WHERE ${scope}`, keys(actor,id));
    if (!result.rowCount) throw new Error('lesson unavailable');
    return result.rows[0];
  }
  async function submit(actor, id, notes) {
    if (typeof notes !== 'string' || !notes.trim() || notes.length > 8000) throw new Error('invalid notes');
    const result = await pool.query(`INSERT INTO lessons (tenant,teacher,request_id,notes,stage)
      VALUES ($1,$2,$3,$4,'waiting')
      ON CONFLICT (tenant,teacher,request_id) DO UPDATE SET notes=excluded.notes
      WHERE lessons.notes = excluded.notes RETURNING ${fields}`, [...keys(actor,id),notes]);
    if (!result.rowCount) throw new Error('request ID reused with different notes');
    return result.rows[0];
  }
  async function approve(actor,id,draft) {
    const result = await pool.query(`UPDATE lessons SET stage='approved'
      WHERE ${scope} AND stage='approval' AND draft=$4 RETURNING ${fields}`,
    [...keys(actor,id), draft]);
    if (result.rowCount) return result.rows[0];
    const current = await read(actor,id);
    if (current.draft !== draft || !['approved','export','done'].includes(current.stage))
      throw new Error('approval mismatch');
    return current;
  }
  // Paid inference with an ambiguous outcome requires reconciliation, never a blind retry.
  async function reconcile(actor,id) {
    const args = keys(actor,id);
    const claim = await pool.query(`UPDATE lessons SET lease=$4, expires=now()+interval '2 minutes'
      WHERE ${scope} AND stage='inference' AND expires<=now() RETURNING lease`,
      [...args,randomUUID()]);
    if (!claim.rowCount) return read(actor,id);
    const draft = await providers.lookupDraft(args.join('/'));
    return finishDraft(args,claim.rows[0].lease,draft);
  }
  async function finishDraft(args,lease,draft) {
    if (typeof draft !== 'string' || !draft.trim() || draft.length>16000)
      throw new Error('unconfirmed draft');
    const saved = await pool.query(`UPDATE lessons SET stage='approval', draft=$5,
      lease=NULL, expires=NULL WHERE ${scope} AND lease=$4 AND stage='inference'
      RETURNING ${fields}`, [...args,lease,draft]);
    if (!saved.rowCount) throw new Error('stale writer');
    return saved.rows[0];
  }
  async function run(actor,id) {
    const args = keys(actor,id);
    const lease = randomUUID();
    const result = await pool.query(`UPDATE lessons SET
      stage=CASE WHEN stage='waiting' THEN 'inference' ELSE 'export' END,
      lease=$4, expires=now()+interval '2 minutes'
      WHERE ${scope} AND (stage IN ('waiting','approved') OR
        (stage='export' AND expires<=now())) RETURNING stage,notes,draft`, [...args,lease]);
    if (!result.rowCount) return read(actor,id);
    const row = result.rows[0];
    const key = args.join('/');
    if (row.stage === 'inference') {
      const draft = await providers.quickML(row.notes,key);
      return finishDraft(args,lease,draft);
    }
    // Formatter must be side-effect free. Object creation must be conditional.
    const report = await providers.appSail(row.draft);
    if (typeof report !== 'string' || !report.trim()) throw new Error('invalid report');
    const object = key + '/lesson.txt';
    await providers.putIfAbsent(object, report);
    const saved = await pool.query(`UPDATE lessons SET stage='done', report_key=$5,
      lease=NULL, expires=NULL WHERE ${scope} AND lease=$4 AND stage='export'
      RETURNING ${fields}`, [...args,lease,object]);
    if (!saved.rowCount) throw new Error('stale writer');
    return saved.rows[0];
  }
  return {submit,read,run,approve,reconcile};
}
