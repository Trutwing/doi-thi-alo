import type { Role } from '@dta/shared'
import { all, get, run, scalar, type Db } from '../db/connection'

// Mẫu Repository: mọi câu SQL về người dùng nằm ở đây, lớp trên không viết SQL.
export interface UserRow {
  id: number
  name: string
  email: string
  phone: string
  password_hash: string
  role: Role
  is_locked: number
  created_at: string
}

export const userById = (db: Db, id: number) => get<UserRow>(db, 'select * from users where id = ?', id)
export const userByEmail = (db: Db, email: string) => get<UserRow>(db, 'select * from users where email = ?', email.toLowerCase())
export const userByPhone = (db: Db, phone: string) => get<UserRow>(db, 'select * from users where phone = ?', phone)
export const userByIdentifier = (db: Db, ident: string) =>
  ident.includes('@') ? userByEmail(db, ident) : userByPhone(db, ident.replace(/\s+/g, ''))

export function insertUser(db: Db, u: { name: string; email: string; phone: string; passwordHash: string; role: Role; createdAt: string }): number {
  return run(
    db,
    'insert into users(name, email, phone, password_hash, role, is_locked, created_at) values (?, ?, ?, ?, ?, 0, ?)',
    u.name, u.email.toLowerCase(), u.phone, u.passwordHash, u.role, u.createdAt,
  ).id
}

export function updateUser(db: Db, id: number, p: { name?: string; email?: string; phone?: string; role?: Role }) {
  run(
    db,
    'update users set name = coalesce(?, name), email = coalesce(?, email), phone = coalesce(?, phone), role = coalesce(?, role) where id = ?',
    p.name, p.email?.toLowerCase(), p.phone, p.role, id,
  )
}
export const setPassword = (db: Db, id: number, hash: string) => run(db, 'update users set password_hash = ? where id = ?', hash, id)
export const setLocked = (db: Db, id: number, locked: boolean) => run(db, 'update users set is_locked = ? where id = ?', locked, id)

export const restaurantIdOfOwner = (db: Db, userId: number): number | null =>
  get<{ id: number }>(db, 'select id from restaurants where owner_id = ?', userId)?.id ?? null

export interface UserListRow extends UserRow {
  order_count: number
  restaurant_id: number | null
}

export function listUsers(db: Db, f: { role?: Role; q?: string; locked?: boolean; limit: number; offset: number }) {
  const where: string[] = ['1 = 1']
  const params: (string | number)[] = []
  if (f.role) { where.push('u.role = ?'); params.push(f.role) }
  if (f.locked !== undefined) { where.push('u.is_locked = ?'); params.push(f.locked ? 1 : 0) }
  if (f.q) {
    where.push("(lower(u.name) like ? escape '\\' or u.email like ? escape '\\' or u.phone like ? escape '\\')")
    const like = `%${f.q.toLowerCase().replace(/[\\%_]/g, (c) => `\\${c}`)}%`
    params.push(like, like, like)
  }
  const w = where.join(' and ')
  const total = scalar(db, `select count(*) from users u where ${w}`, ...params)
  const rows = all<UserListRow>(
    db,
    `select u.*, (select count(*) from orders o where o.customer_id = u.id) as order_count,
            (select r.id from restaurants r where r.owner_id = u.id) as restaurant_id
       from users u where ${w} order by u.id desc limit ? offset ?`,
    ...params, f.limit, f.offset,
  )
  return { rows, total }
}

export function countByRole(db: Db, role: Role): number {
  return scalar(db, 'select count(*) from users where role = ?', role)
}

export interface ShipperRow {
  id: number
  name: string
  phone: string
  is_locked: number
  active_count: number
  delivered_today: number
}
export function listShippers(db: Db, dayStartIso: string, dayEndIso: string) {
  return all<ShipperRow>(
    db,
    `select u.id, u.name, u.phone, u.is_locked,
       (select count(*) from orders o where o.shipper_id = u.id and o.status in ('confirmed','preparing','ready','delivering')) as active_count,
       (select count(*) from orders o where o.shipper_id = u.id and o.status = 'delivered' and o.delivered_at >= ? and o.delivered_at < ?) as delivered_today
     from users u where u.role = 'shipper' order by u.name`,
    dayStartIso, dayEndIso,
  )
}
