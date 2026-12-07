import { all, get, run, type Db } from '../db/connection'

export interface AddressRow {
  id: number
  user_id: number
  label: string
  recipient_name: string
  phone: string
  street: string
  area_id: number
  area_name: string
  is_default: number
}
const base = 'select a.*, ar.name as area_name from addresses a join areas ar on ar.id = a.area_id'

export const addressesOf = (db: Db, userId: number) => all<AddressRow>(db, `${base} where a.user_id = ? order by a.is_default desc, a.id`, userId)
export const addressById = (db: Db, id: number) => get<AddressRow>(db, `${base} where a.id = ?`, id)

export function insertAddress(db: Db, a: { userId: number; label: string; recipientName: string; phone: string; street: string; areaId: number; isDefault: boolean }) {
  return run(
    db,
    'insert into addresses(user_id, label, recipient_name, phone, street, area_id, is_default) values (?, ?, ?, ?, ?, ?, ?)',
    a.userId, a.label, a.recipientName, a.phone, a.street, a.areaId, a.isDefault,
  ).id
}
export function updateAddress(db: Db, id: number, p: { label?: string; recipientName?: string; phone?: string; street?: string; areaId?: number }) {
  run(
    db,
    `update addresses set label = coalesce(?, label), recipient_name = coalesce(?, recipient_name), phone = coalesce(?, phone),
       street = coalesce(?, street), area_id = coalesce(?, area_id) where id = ?`,
    p.label, p.recipientName, p.phone, p.street, p.areaId, id,
  )
}
export const clearDefault = (db: Db, userId: number) => run(db, 'update addresses set is_default = 0 where user_id = ?', userId)
export const setDefault = (db: Db, id: number) => run(db, 'update addresses set is_default = 1 where id = ?', id)
export const deleteAddress = (db: Db, id: number) => run(db, 'delete from addresses where id = ?', id)
