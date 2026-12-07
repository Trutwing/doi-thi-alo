import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import type { ArtKind, User } from '@dta/shared'
import type { Ctx } from '../context'
import { transaction } from '../db/connection'
import { fail } from '../http/errors'
import { insertAddress } from '../repositories/addresses'
import { insertRestaurant } from '../repositories/restaurants'
import { insertUser, setPassword, updateUser, userByEmail, userById, userByIdentifier, userByPhone } from '../repositories/users'
import { hashString } from '../util/text'
import { iso } from '../util/time'
import { searchKey, toUser, type Viewer } from './common'

export interface RegisterInput { name: string; email: string; phone: string; password: string }
export interface RestaurantInput {
  name: string; description?: string; street: string; areaId: number; phone: string; cuisine: ArtKind
  openTime: string; closeTime: string; deliveryRadiusKm: number; prepMinutes: number
}

// BR15: email và số điện thoại duy nhất. Kiểm tra trước để báo lỗi theo từng ô, chỉ mục duy nhất của CSDL là lớp chặn cuối.
function assertContactFree(ctx: Ctx, email: string, phone: string, exceptId?: number) {
  const fields: Record<string, string> = {}
  const e = userByEmail(ctx.db, email)
  if (e && e.id !== exceptId) fields.email = 'Email này đã có tài khoản.'
  const p = userByPhone(ctx.db, phone)
  if (p && p.id !== exceptId) fields.phone = 'Số điện thoại này đã có tài khoản.'
  if (Object.keys(fields).length) throw fail.conflict('Email hoặc số điện thoại đã được dùng.', 'BR15', fields)
}

export function hashPassword(ctx: Ctx, pw: string) {
  return bcrypt.hashSync(pw, ctx.config.bcryptCost) // NFR03: không lưu mật khẩu dạng thô
}

export function signToken(ctx: Ctx, user: { id: number; role: string }) {
  return jwt.sign({ sub: String(user.id), role: user.role }, ctx.config.jwtSecret, { expiresIn: '12h' })
}
export function verifyToken(ctx: Ctx, token: string): number | null {
  try {
    const p = jwt.verify(token, ctx.config.jwtSecret) as jwt.JwtPayload
    const id = Number(p.sub)
    return Number.isInteger(id) ? id : null
  } catch {
    return null
  }
}

export function register(ctx: Ctx, input: RegisterInput): User {
  return transaction(ctx.db, () => {
    assertContactFree(ctx, input.email, input.phone)
    const id = insertUser(ctx.db, { ...input, passwordHash: hashPassword(ctx, input.password), role: 'customer', createdAt: iso(ctx.clock.now()) })
    return toUser(ctx.db, userById(ctx.db, id)!)
  })
}

export function registerRestaurant(ctx: Ctx, input: RegisterInput & { restaurant: RestaurantInput }): User {
  return transaction(ctx.db, () => {
    assertContactFree(ctx, input.email, input.phone)
    const now = iso(ctx.clock.now())
    const id = insertUser(ctx.db, { name: input.name, email: input.email, phone: input.phone, passwordHash: hashPassword(ctx, input.password), role: 'restaurant', createdAt: now })
    const r = input.restaurant
    insertRestaurant(ctx.db, {
      ownerId: id, name: r.name, nameSearch: searchKey(r.name), description: r.description ?? '', cuisine: r.cuisine, areaId: r.areaId, street: r.street,
      phone: r.phone, openTime: r.openTime, closeTime: r.closeTime, deliveryRadiusKm: r.deliveryRadiusKm, prepMinutes: r.prepMinutes,
      artSeed: hashString(r.name) % 997, status: 'pending', createdAt: now,
    })
    return toUser(ctx.db, userById(ctx.db, id)!)
  })
}

// Giới hạn đăng nhập sai: 10 lần mỗi 15 phút cho mỗi cặp (địa chỉ IP, tài khoản)
const attempts = new Map<string, number[]>()
const WINDOW_MS = 15 * 60_000
const MAX_ATTEMPTS = 10
export function resetLoginLimiter() {
  attempts.clear()
}

export function login(ctx: Ctx, identifier: string, password: string, ip: string): { user: User; token: string } {
  const key = `${ip}|${identifier.toLowerCase()}`
  const now = ctx.clock.now().getTime()
  const recent = (attempts.get(key) ?? []).filter((t) => now - t < WINDOW_MS)
  if (recent.length >= MAX_ATTEMPTS) throw fail.tooMany('Bạn đăng nhập sai quá nhiều lần. Hãy thử lại sau 15 phút.')
  const row = userByIdentifier(ctx.db, identifier.trim())
  // so sánh băm kể cả khi không có tài khoản để thời gian phản hồi không lộ tài khoản nào tồn tại
  const ok = bcrypt.compareSync(password, row?.password_hash ?? '$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali')
  if (!row || !ok) {
    attempts.set(key, [...recent, now])
    throw fail.unauthenticated('Email, số điện thoại hoặc mật khẩu chưa đúng.')
  }
  if (row.is_locked) throw fail.forbidden('Tài khoản của bạn đang bị khóa. Hãy liên hệ quản trị viên.')
  attempts.delete(key)
  return { user: toUser(ctx.db, row), token: signToken(ctx, row) }
}

export function updateProfile(ctx: Ctx, viewer: Viewer, p: { name?: string; email?: string; phone?: string }): User {
  return transaction(ctx.db, () => {
    const cur = userById(ctx.db, viewer.id)!
    assertContactFree(ctx, p.email ?? cur.email, p.phone ?? cur.phone, viewer.id)
    updateUser(ctx.db, viewer.id, p)
    return toUser(ctx.db, userById(ctx.db, viewer.id)!)
  })
}

export function changePassword(ctx: Ctx, viewer: Viewer, currentPassword: string, newPassword: string) {
  const cur = userById(ctx.db, viewer.id)!
  if (!bcrypt.compareSync(currentPassword, cur.password_hash)) throw fail.validation('Mật khẩu hiện tại chưa đúng.', { currentPassword: 'Mật khẩu hiện tại chưa đúng.' })
  setPassword(ctx.db, viewer.id, hashPassword(ctx, newPassword))
}

/** Dùng cho sổ địa chỉ mặc định khi khách đăng ký (seed). */
export const addFirstAddress = insertAddress
