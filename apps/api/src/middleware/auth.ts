import type { NextFunction, Request, Response } from 'express'
import type { BusinessRuleId, Role } from '@dta/shared'
import type { Ctx } from '../context'
import { fail } from '../http/errors'
import { restaurantIdOfOwner, userById } from '../repositories/users'
import { verifyToken } from '../services/authService'
import type { Viewer } from '../services/common'

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      viewer?: Viewer
    }
  }
}

export const COOKIE_NAME = 'dta_token'

export function readCookie(header: string | undefined, name: string): string | null {
  if (!header) return null
  for (const part of header.split(';')) {
    const i = part.indexOf('=')
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim())
  }
  return null
}

// Chuỗi trách nhiệm, bước 1: đọc cookie, kiểm tra JWT rồi đọc lại tài khoản trong CSDL
// (nên tài khoản bị khóa hoặc đổi vai trò có hiệu lực ngay, không đợi token hết hạn).
export const attachViewer = (ctx: Ctx) => (req: Request, _res: Response, next: NextFunction) => {
  const token = readCookie(req.headers.cookie, COOKIE_NAME)
  const id = token ? verifyToken(ctx, token) : null
  if (id !== null) {
    const u = userById(ctx.db, id)
    if (u && !u.is_locked) req.viewer = { id: u.id, role: u.role, name: u.name, restaurantId: u.role === 'restaurant' ? restaurantIdOfOwner(ctx.db, u.id) : null }
  }
  next()
}

// Bước 2: bắt buộc đăng nhập (BR01: khách vãng lai chỉ xem)
export const requireAuth = (rule?: BusinessRuleId, message?: string) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.viewer) throw fail.unauthenticated(message, rule)
  next()
}

// Bước 3: phân quyền theo vai trò (NFR04)
export const requireRole = (...roles: Role[]) => (req: Request, _res: Response, next: NextFunction) => {
  if (!req.viewer) throw fail.unauthenticated()
  if (!roles.includes(req.viewer.role)) throw fail.forbidden()
  next()
}

/** Lấy người dùng đã xác thực trong route (đã qua requireAuth). */
export function viewerOf(req: Request): Viewer {
  if (!req.viewer) throw fail.unauthenticated()
  return req.viewer
}
