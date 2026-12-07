import type { AuditEntry } from '@dta/shared'
import { all, run, scalar, type Db } from '../db/connection'

export const insertAudit = (db: Db, a: { at: string; actorId: number | null; actorName: string | null; action: string; entity: string; entityId: number | null; detail: string | null }) =>
  run(db, 'insert into audit_log(at, actor_id, actor_name, action, entity, entity_id, detail) values (?, ?, ?, ?, ?, ?, ?)',
    a.at, a.actorId, a.actorName, a.action, a.entity, a.entityId, a.detail)

export function listAudit(db: Db, limit: number, offset: number): { items: AuditEntry[]; total: number } {
  const total = scalar(db, 'select count(*) from audit_log')
  const items = all<{ id: number; at: string; actor_name: string | null; action: string; entity: string; entity_id: number | null; detail: string | null }>(
    db, 'select * from audit_log order by id desc limit ? offset ?', limit, offset,
  ).map((r) => ({ id: r.id, at: r.at, actorName: r.actor_name, action: r.action, entity: r.entity, entityId: r.entity_id, detail: r.detail }))
  return { items, total }
}
