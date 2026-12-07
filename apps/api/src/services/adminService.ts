import type { AdminShipperRow, AdminUserRow, Paged, Role } from '@dta/shared'
import type { Ctx } from '../context'
import { transaction } from '../db/connection'
import { fail } from '../http/errors'
import { insertUser, listShippers, listUsers, setLocked, updateUser, userByEmail, userById, userByPhone } from '../repositories/users'
import { listAudit } from '../repositories/audit'
import { iso, vnDate, vnDayEnd, vnDayStart } from '../util/time'
import { hashPassword } from './authService'
import { offsetOf, paged, toUser, type PageQuery, type Viewer } from './common'

export function adminListUsers(ctx: Ctx, f: PageQuery & { role?: Role; q?: string; locked?: boolean }): Paged<AdminUserRow> {
  const { rows, total } = listUsers(ctx.db, { role: f.role, q: f.q, locked: f.locked, limit: f.pageSize, offset: offsetOf(f) })
  return paged(rows.map((r) => ({ ...toUser(ctx.db, r), restaurantId: r.restaurant_id, orderCount: r.order_count })), total, f)
}

const audit = (ctx: Ctx, admin: Viewer, action: string, id: number, detail: string) =>
  ctx.bus.emit({ type: 'audit', at: iso(ctx.clock.now()), actor: { id: admin.id, role: 'admin', name: admin.name }, action, entity: 'user', entityId: id, detail })

/** FR23: admin tạo tài khoản khách, shipper hoặc admin. Quán tự đăng ký qua màn hình đăng ký quán. */
export function adminCreateUser(ctx: Ctx, admin: Viewer, input: { name: string; email: string; phone: string; password: string; role: Role }) {
  if (input.role === 'restaurant') throw fail.validation('Tài khoản chủ quán tạo qua màn hình đăng ký quán.', { role: 'Chọn khách, shipper hoặc quản trị.' })
  return transaction(ctx.db, () => {
    const fields: Record<string, string> = {}
    if (userByEmail(ctx.db, input.email)) fields.email = 'Email này đã có tài khoản.'
    if (userByPhone(ctx.db, input.phone)) fields.phone = 'Số điện thoại này đã có tài khoản.'
    if (Object.keys(fields).length) throw fail.conflict('Email hoặc số điện thoại đã được dùng.', 'BR15', fields)
    const id = insertUser(ctx.db, { ...input, passwordHash: hashPassword(ctx, input.password), createdAt: iso(ctx.clock.now()) })
    audit(ctx, admin, 'user.create', id, `${input.email} (${input.role})`)
    return toUser(ctx.db, userById(ctx.db, id)!)
  })
}

export function adminUpdateUser(ctx: Ctx, admin: Viewer, id: number, p: { name?: string; phone?: string; role?: Role }) {
  const u = userById(ctx.db, id)
  if (!u) throw fail.notFound('Không tìm thấy tài khoản này.')
  if (p.role && p.role !== u.role) {
    if (id === admin.id) throw fail.business('Bạn không tự đổi vai trò của chính mình được.')
    if (p.role === 'restaurant' || u.role === 'restaurant') throw fail.business('Không đổi được vai trò của chủ quán hoặc sang chủ quán.')
  }
  if (p.phone && p.phone !== u.phone) {
    const clash = userByPhone(ctx.db, p.phone)
    if (clash && clash.id !== id) throw fail.conflict('Số điện thoại đã được dùng.', 'BR15', { phone: 'Số điện thoại này đã có tài khoản.' })
  }
  updateUser(ctx.db, id, p)
  audit(ctx, admin, 'user.update', id, Object.keys(p).join(', '))
  return toUser(ctx.db, userById(ctx.db, id)!)
}

export function adminSetLocked(ctx: Ctx, admin: Viewer, id: number, locked: boolean) {
  const u = userById(ctx.db, id)
  if (!u) throw fail.notFound('Không tìm thấy tài khoản này.')
  if (id === admin.id) throw fail.business('Bạn không tự khóa tài khoản của mình được.')
  setLocked(ctx.db, id, locked)
  audit(ctx, admin, locked ? 'user.lock' : 'user.unlock', id, u.email)
  return toUser(ctx.db, userById(ctx.db, id)!)
}

export function adminShippers(ctx: Ctx): AdminShipperRow[] {
  const today = vnDate(ctx.clock.now())
  return listShippers(ctx.db, iso(vnDayStart(today)), iso(vnDayEnd(today))).map((s) => ({
    id: s.id, name: s.name, phone: s.phone, isLocked: !!s.is_locked, activeCount: s.active_count, deliveredToday: s.delivered_today,
  }))
}

export const adminAudit = (ctx: Ctx, q: PageQuery) => {
  const { items, total } = listAudit(ctx.db, q.pageSize, offsetOf(q))
  return paged(items, total, q)
}
