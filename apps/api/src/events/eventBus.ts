import type { OrderAction, OrderStatus, RestaurantStatus, Role } from '@dta/shared'

/** Người thực hiện: khách, quán, shipper, admin hoặc hệ thống (bộ hẹn giờ). */
export interface Actor {
  id: number | null
  role: Role | 'system'
  name: string | null
}
export const SYSTEM_ACTOR: Actor = { id: null, role: 'system', name: null }

/** Ảnh chụp tối thiểu của đơn đi kèm sự kiện, đủ để định tuyến SSE mà không cần truy vấn lại. */
export interface OrderRef {
  id: number
  code: string
  status: OrderStatus
  customerId: number
  restaurantId: number
  shipperId: number | null
  /** đơn đã tới quán chưa (BR06: đơn chờ thanh toán thì chưa) */
  reachedRestaurant: boolean
}

export type DomainEvent =
  | { type: 'order.created'; at: string; order: OrderRef; actor: Actor; note: string }
  | {
      type: 'order.transitioned'
      at: string
      order: OrderRef
      action: OrderAction | 'pay' | 'expire'
      fromStatus: OrderStatus
      previousShipperId: number | null
      /** đơn vừa tới quán (thanh toán xong) hoặc vừa vào chợ đơn */
      becamePlaced: boolean
      enteredPool: boolean
      actor: Actor
      note: string | null
      message: string
    }
  | { type: 'order.paymentFailed'; at: string; order: OrderRef; actor: Actor; note: string }
  | {
      type: 'restaurant.statusChanged'
      at: string
      restaurantId: number
      ownerId: number
      status: RestaurantStatus
      reason: string | null
      actor: Actor
      name: string
    }
  | { type: 'audit'; at: string; actor: Actor; action: string; entity: string; entityId: number | null; detail: string | null }

export type Handler = (event: DomainEvent) => void

export type Phase = 'inTransaction' | 'afterCommit'

/**
 * Observer: dịch vụ chỉ phát sự kiện nghiệp vụ, ai quan tâm thì đăng ký nghe.
 * - 'inTransaction' (nhật ký, NFR08): chạy ngay trong giao dịch đang mở, cùng commit hoặc cùng rollback với thay đổi.
 * - 'afterCommit' (SSE): chỉ chạy sau khi giao dịch commit thành công, nên người nhận đọc lại sẽ thấy dữ liệu mới.
 */
export class EventBus {
  private handlers: { phase: Phase; fn: Handler }[] = []

  constructor(private readonly defer: (fn: () => void) => void = (fn) => fn()) {}

  subscribe(fn: Handler, phase: Phase = 'afterCommit'): () => void {
    const h = { phase, fn }
    this.handlers.push(h)
    return () => {
      this.handlers = this.handlers.filter((x) => x !== h)
    }
  }

  emit(event: DomainEvent) {
    for (const h of this.handlers) {
      if (h.phase === 'inTransaction') h.fn(event)
      else
        this.defer(() => {
          try {
            h.fn(event)
          } catch (e) {
            console.error('[eventBus] lỗi người nghe', e)
          }
        })
    }
  }
}
