import { Router } from 'express'
import { z } from 'zod'
import type { ActionRequest, CreateOrderRequest, OrderAction, PayRequest, QuoteRequest, ReviewRequest } from '@dta/shared'
import type { Ctx } from '../context'
import { fail } from '../http/errors'
import { requireAuth, requireRole, viewerOf } from '../middleware/auth'
import { bodyOf, queryOf, validate } from '../middleware/validate'
import * as orders from '../services/orderService'
import { createOrderBody, dateText, id, pageQuery, quoteBody, reviewBody } from './schemas'

const ACTIONS: OrderAction[] = ['cancel', 'confirm', 'reject', 'prepare', 'ready', 'accept', 'release', 'pickup', 'deliver', 'fail', 'assign', 'unassign']
const listQuery = pageQuery.extend({
  status: z.string().max(200).optional(), q: z.string().trim().max(80).optional(), restaurantId: id.optional(), from: dateText.optional(), to: dateText.optional(),
})
const actionBody = z.object({ reason: z.string().trim().max(300).optional(), shipperId: id.optional() })
const payBody = z.object({ result: z.enum(['success', 'failed'], 'Kết quả thanh toán không hợp lệ.') })

export function orderRoutes(ctx: Ctx) {
  const r = Router()
  const BR01 = 'Hãy đăng nhập hoặc đăng ký tài khoản khách hàng để đặt món.'

  // BR01: khách vãng lai chỉ được xem, đặt món cần đăng nhập
  r.post('/orders/quote', requireAuth('BR01', BR01), requireRole('customer'), validate(quoteBody), (req, res) =>
    res.json(orders.quote(ctx, viewerOf(req), bodyOf<QuoteRequest>(req))))
  r.post('/orders', requireAuth('BR01', BR01), requireRole('customer'), validate(createOrderBody), (req, res) =>
    res.status(201).json(orders.createOrder(ctx, viewerOf(req), bodyOf<CreateOrderRequest>(req))))

  r.get('/orders', requireAuth(), validate(listQuery, 'query'), (req, res) => res.json(orders.listOrdersFor(ctx, viewerOf(req), queryOf(req))))
  r.get('/orders/:id', requireAuth(), (req, res) => res.json(orders.getOrder(ctx, viewerOf(req), id.parse(req.params.id))))

  r.post('/orders/:id/actions/:action', requireAuth(), validate(actionBody), (req, res) => {
    const action = req.params.action as OrderAction
    if (!ACTIONS.includes(action)) throw fail.notFound('Hành động này không tồn tại.')
    res.json(orders.act(ctx, viewerOf(req), id.parse(req.params.id), action, bodyOf<ActionRequest>(req)))
  })
  r.post('/orders/:id/pay-simulate', requireRole('customer'), validate(payBody), (req, res) =>
    res.json(orders.paySimulate(ctx, viewerOf(req), id.parse(req.params.id), bodyOf<PayRequest>(req))))
  r.post('/orders/:id/review', requireRole('customer'), validate(reviewBody), (req, res) =>
    res.status(201).json(orders.reviewOrder(ctx, viewerOf(req), id.parse(req.params.id), bodyOf<ReviewRequest>(req))))
  return r
}
