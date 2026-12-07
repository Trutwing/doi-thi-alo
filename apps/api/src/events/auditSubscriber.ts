import { ORDER_STATUS_LABEL } from '@dta/shared'
import type { Ctx } from '../context'
import { insertAudit } from '../repositories/audit'
import { insertOrderEvent } from '../repositories/orders'
import { defaultNote } from '../domain/orderStateMachine'

// Mẫu Observer (phía nhật ký): nghe mọi sự kiện nghiệp vụ và ghi vào order_events (NFR08) và audit_log.
// Chạy "trong giao dịch" nên dòng nhật ký commit cùng thay đổi của đơn, không bao giờ lệch nhau.
export function attachAudit(ctx: Ctx) {
  ctx.bus.subscribe((e) => {
    switch (e.type) {
      case 'order.created':
        insertOrderEvent(ctx.db, { orderId: e.order.id, status: e.order.status, at: e.at, actorRole: e.actor.role, actorId: e.actor.id, actorName: e.actor.name, note: e.note })
        break
      case 'order.transitioned':
        insertOrderEvent(ctx.db, {
          orderId: e.order.id, status: e.order.status, at: e.at, actorRole: e.actor.role, actorId: e.actor.id, actorName: e.actor.name,
          note: e.note ?? defaultNote(e.action),
        })
        if (e.actor.role === 'admin')
          insertAudit(ctx.db, { at: e.at, actorId: e.actor.id, actorName: e.actor.name, action: `order.${e.action}`, entity: 'order', entityId: e.order.id, detail: `${e.order.code}: ${ORDER_STATUS_LABEL[e.order.status]}${e.note ? ` (${e.note})` : ''}` })
        break
      case 'order.paymentFailed':
        insertOrderEvent(ctx.db, { orderId: e.order.id, status: e.order.status, at: e.at, actorRole: e.actor.role, actorId: e.actor.id, actorName: e.actor.name, note: e.note })
        break
      case 'restaurant.statusChanged':
        insertAudit(ctx.db, { at: e.at, actorId: e.actor.id, actorName: e.actor.name, action: `restaurant.${e.status}`, entity: 'restaurant', entityId: e.restaurantId, detail: `${e.name}${e.reason ? `: ${e.reason}` : ''}` })
        break
      case 'audit':
        insertAudit(ctx.db, { at: e.at, actorId: e.actor.id, actorName: e.actor.name, action: e.action, entity: e.entity, entityId: e.entityId, detail: e.detail })
        break
    }
  }, 'inTransaction')
}
