import { Router } from 'express'
import type { Ctx } from '../context'
import { requireAuth, requireRole, viewerOf } from '../middleware/auth'
import { validate, bodyOf } from '../middleware/validate'
import { question, suggest } from '../services/alo'

export function aloRoutes(ctx: Ctx) {
  const r = Router()
  const usage = new Map<number, number>()
  let reset = 0
  r.post('/alo', requireAuth(), requireRole('customer'), validate(question), async (req, res) => {
    const now = Date.now()
    if (now >= reset) { usage.clear(); reset = now + 60000 }
    const id = viewerOf(req).id
    const count = usage.get(id) ?? 0
    if (count >= 15) {
      res.status(429).json({ error: { code: 'RATE_LIMITED', message: 'Bạn chờ một phút rồi thử lại nhé.' } })
      return
    }
    usage.set(id, count + 1)
    const key = ctx.config.env === 'test' ? undefined : process.env.GEMINI_API_KEY
    res.json(await suggest(ctx, bodyOf(req), key))
  })
  return r
}
