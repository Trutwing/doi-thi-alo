import type { Response } from 'express'
import { POOL_STATUSES, type LiveEvent, type Role } from '@dta/shared'
import type { Db } from '../db/connection'
import type { Clock } from '../domain/clock'
import type { DomainEvent, EventBus } from './eventBus'

interface Conn {
  userId: number
  role: Role
  restaurantId: number | null
  res: Response
}

/**
 * Mẫu Observer (phía thời gian thực): nghe sự kiện nghiệp vụ sau khi commit và gửi đúng LiveEvent
 * cho đúng người (khách của đơn, quán của đơn, shipper liên quan, admin).
 */
export class SseHub {
  private conns = new Set<Conn>()
  private timer: NodeJS.Timeout | null = null

  constructor(_db: Db, _clock: Clock) {}

  attach(bus: EventBus) {
    bus.subscribe((e) => this.route(e), 'afterCommit')
  }

  add(res: Response, who: { userId: number; role: Role; restaurantId: number | null }) {
    res.status(200).set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    })
    res.flushHeaders()
    res.write('retry: 3000\n\n')
    const conn: Conn = { ...who, res }
    this.conns.add(conn)
    if (!this.timer) {
      this.timer = setInterval(() => this.broadcastRaw(': ping\n\n'), 25_000)
      this.timer.unref()
    }
    res.on('close', () => {
      this.conns.delete(conn)
      if (this.conns.size === 0 && this.timer) {
        clearInterval(this.timer)
        this.timer = null
      }
    })
  }

  get size() {
    return this.conns.size
  }

  closeAll() {
    for (const c of this.conns) c.res.end()
    this.conns.clear()
    if (this.timer) clearInterval(this.timer)
    this.timer = null
  }

  private broadcastRaw(s: string) {
    for (const c of this.conns) c.res.write(s)
  }

  private send(match: (c: Conn) => boolean, ev: LiveEvent) {
    const data = `data: ${JSON.stringify(ev)}\n\n`
    for (const c of this.conns) if (match(c)) c.res.write(data)
  }

  private route(e: DomainEvent) {
    switch (e.type) {
      case 'order.created': {
        if (!e.order.reachedRestaurant) return
        const ev: LiveEvent = { type: 'order.created', orderId: e.order.id, code: e.order.code }
        this.send((c) => c.role === 'admin' || (c.role === 'restaurant' && c.restaurantId === e.order.restaurantId), ev)
        break
      }
      case 'order.transitioned': {
        const o = e.order
        const updated: LiveEvent = { type: 'order.updated', orderId: o.id, code: o.code, status: o.status, message: e.message }
        const related = (c: Conn) =>
          c.role === 'admin' ||
          (c.role === 'customer' && c.userId === o.customerId) ||
          (c.role === 'restaurant' && c.restaurantId === o.restaurantId && o.reachedRestaurant) ||
          (c.role === 'shipper' && (c.userId === o.shipperId || c.userId === e.previousShipperId))
        this.send(related, updated)
        if (e.becamePlaced)
          this.send((c) => c.role === 'restaurant' && c.restaurantId === o.restaurantId, { type: 'order.created', orderId: o.id, code: o.code })
        if (e.enteredPool) this.send((c) => c.role === 'shipper', { type: 'order.available', orderId: o.id, code: o.code })
        // đơn đang nằm trong chợ đơn (chưa ai nhận) mà đổi trạng thái, bị nhận hoặc bị hủy: shipper nào đang xem chợ đơn cũng phải thấy
        if (!e.enteredPool && e.previousShipperId === null && POOL_STATUSES.includes(e.fromStatus)) this.send((c) => c.role === 'shipper', { type: 'pool.changed' })
        break
      }
      case 'order.paymentFailed':
        this.send((c) => c.role === 'customer' && c.userId === e.order.customerId, {
          type: 'order.updated', orderId: e.order.id, code: e.order.code, status: e.order.status, message: e.note,
        })
        break
      case 'restaurant.statusChanged':
        this.send((c) => c.role === 'restaurant' && c.userId === e.ownerId, { type: 'restaurant.updated', restaurantId: e.restaurantId, status: e.status })
        break
    }
  }
}
