import type { OrderStatus, PaymentMethod, PaymentStatus } from '@dta/shared'
import { fail } from '../../http/errors'
import type { GatewayResult, PaymentGateway } from './gateway'

export type { PaymentGateway } from './gateway'
export { MockGatewayAdapter } from './mockGateway'

// ---------------------------------------------------------------------------------------------
// Mẫu Strategy: mỗi phương thức thanh toán là một chiến lược (cod, online).
// Mẫu Factory: createPaymentStrategy tạo đúng chiến lược theo tên phương thức.
// ---------------------------------------------------------------------------------------------
export interface PaymentStrategy {
  readonly method: PaymentMethod
  /** BR06: online thì đơn chờ thanh toán, COD thì tới quán ngay */
  initialState(): { status: OrderStatus; paymentStatus: PaymentStatus }
  charge(orderCode: string, amount: number, simulate: 'success' | 'failed'): GatewayResult
  /** Hoàn tiền khi hủy hoặc bị từ chối (BR14). Trả về trạng thái thanh toán mới. */
  refund(order: { code: string; total: number; paymentStatus: PaymentStatus }, reference: string | null): { paymentStatus: PaymentStatus; result: GatewayResult | null }
  onDelivered(current: PaymentStatus): PaymentStatus
}

class CodPayment implements PaymentStrategy {
  readonly method = 'cod' as const
  initialState() {
    return { status: 'placed' as const, paymentStatus: 'pending' as const }
  }
  charge(): GatewayResult {
    throw fail.business('Đơn tiền mặt không cần thanh toán online.')
  }
  refund(order: { paymentStatus: PaymentStatus }) {
    return { paymentStatus: order.paymentStatus, result: null }
  }
  onDelivered() {
    return 'paid' as const // COD: shipper thu tiền khi giao xong
  }
}

class OnlinePayment implements PaymentStrategy {
  readonly method = 'online' as const
  constructor(private readonly gateway: PaymentGateway) {}
  initialState() {
    return { status: 'pending_payment' as const, paymentStatus: 'pending' as const }
  }
  charge(orderCode: string, amount: number, simulate: 'success' | 'failed') {
    return this.gateway.charge({ orderCode, amount, simulate })
  }
  refund(order: { code: string; total: number; paymentStatus: PaymentStatus }, reference: string | null) {
    if (order.paymentStatus !== 'paid') return { paymentStatus: order.paymentStatus, result: null }
    const result = this.gateway.refund({ orderCode: order.code, amount: order.total, reference })
    return { paymentStatus: 'refunded' as const, result }
  }
  onDelivered(current: PaymentStatus) {
    return current
  }
}

export function createPaymentStrategy(method: PaymentMethod, gateway: PaymentGateway): PaymentStrategy {
  return method === 'online' ? new OnlinePayment(gateway) : new CodPayment()
}
