import { Router } from 'express'
import type { Ctx } from '../context'
import { requireAuth, viewerOf } from '../middleware/auth'

/** Luồng SSE: trình duyệt dùng EventSource, cookie đăng nhập tự đính kèm. */
export function eventRoutes(ctx: Ctx) {
  const r = Router()
  r.get('/events', requireAuth(), (req, res) => {
    const v = viewerOf(req)
    ctx.sse.add(res, { userId: v.id, role: v.role, restaurantId: v.restaurantId })
  })
  return r
}
