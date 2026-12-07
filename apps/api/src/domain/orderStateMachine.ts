import { MAX_ACTIVE_DELIVERIES, ORDER_ACTION_LABEL, ORDER_STATUS_LABEL, POOL_STATUSES } from '@dta/shared'
import type { ActionRequest, BusinessRuleId, OrderAction, OrderStatus, Role } from '@dta/shared'
import { fail } from '../http/errors'

// ---------------------------------------------------------------------------------------------
// Mẫu State: bảng chuyển trạng thái của đơn hàng, khóa theo hành động.
// Mỗi dòng nói rõ: vai trò nào được làm, người đó phải có quan hệ gì với đơn, từ trạng thái nào,
// sang trạng thái nào, có cần lý do không và còn quy tắc nghiệp vụ nào chặn thêm (guard).
// Cùng bảng này tính ra `allowedActions` cho đúng người đang xem.
// ---------------------------------------------------------------------------------------------

/** Người thực hiện hành động. */
export interface MachineActor {
  id: number
  role: Role
  restaurantId: number | null
}

/** Những thông tin của đơn mà bảng chuyển trạng thái cần biết. */
export interface OrderFacts {
  status: OrderStatus
  customerId: number
  restaurantId: number
  shipperId: number | null
  /** đã tới quán chưa (BR06) */
  placedAt: string | null
}

export interface MachineContext {
  actor: MachineActor
  order: OrderFacts
  /** số đơn đang chạy của một shipper (BR10) */
  activeCountOf: (shipperId: number) => number
}

export interface TransitionRule {
  action: OrderAction
  actors: Role[]
  /** quan hệ của người làm với đơn (NFR04) */
  owns: (order: OrderFacts, actor: MachineActor) => boolean
  from: OrderStatus[]
  /** null nghĩa là giữ nguyên trạng thái (chỉ đổi người giao) */
  to: OrderStatus | null
  needsReason?: boolean
  /** khi sai trạng thái thì trả lỗi vi phạm quy tắc này thay vì lỗi chung */
  wrongStateRule?: { rule: BusinessRuleId; message: string }
  /** điều kiện bổ sung, có hiện trong allowedActions không */
  available?: (ctx: MachineContext) => boolean
  /** quy tắc nghiệp vụ chặn thêm, ném lỗi có `rule` */
  guard?: (ctx: MachineContext, input: ActionRequest) => void
}

const isCustomerOf = (o: OrderFacts, a: MachineActor) => o.customerId === a.id
// BR06: quán chỉ thấy và xử lý đơn đã tới quán
const isRestaurantOf = (o: OrderFacts, a: MachineActor) => a.restaurantId !== null && o.restaurantId === a.restaurantId && o.placedAt !== null
const isHolder = (o: OrderFacts, a: MachineActor) => o.shipperId === a.id
const anyone = () => true

const NOT_FINISHED: OrderStatus[] = ['pending_payment', 'placed', 'confirmed', 'preparing', 'ready', 'delivering']

export const TRANSITIONS: TransitionRule[] = [
  {
    action: 'cancel',
    actors: ['customer'],
    owns: isCustomerOf,
    from: ['pending_payment', 'placed'],
    to: 'cancelled',
    wrongStateRule: { rule: 'BR08', message: 'Quán đã xác nhận đơn nên bạn không hủy được nữa. Hãy gọi quán hoặc nhờ quản trị viên hỗ trợ.' },
  },
  { action: 'cancel', actors: ['admin'], owns: anyone, from: NOT_FINISHED, to: 'cancelled', needsReason: true },
  { action: 'confirm', actors: ['restaurant'], owns: isRestaurantOf, from: ['placed'], to: 'confirmed' },
  { action: 'reject', actors: ['restaurant'], owns: isRestaurantOf, from: ['placed'], to: 'rejected', needsReason: true },
  { action: 'prepare', actors: ['restaurant'], owns: isRestaurantOf, from: ['confirmed'], to: 'preparing' },
  { action: 'ready', actors: ['restaurant'], owns: isRestaurantOf, from: ['preparing'], to: 'ready' },
  {
    // BR09: một đơn chỉ một shipper; BR10: tối đa 3 đơn đang chạy
    action: 'accept',
    actors: ['shipper'],
    owns: anyone,
    from: POOL_STATUSES,
    to: null,
    available: (c) => c.order.shipperId === null && c.activeCountOf(c.actor.id) < MAX_ACTIVE_DELIVERIES,
    guard: (c) => {
      if (c.order.shipperId !== null) throw fail.conflict('Đơn này đã có shipper khác nhận.', 'BR09')
      if (c.activeCountOf(c.actor.id) >= MAX_ACTIVE_DELIVERIES)
        throw fail.rule('BR10', `Bạn đang giữ ${MAX_ACTIVE_DELIVERIES} đơn, hãy giao xong bớt rồi nhận thêm.`)
    },
  },
  { action: 'release', actors: ['shipper'], owns: isHolder, from: POOL_STATUSES, to: null },
  { action: 'pickup', actors: ['shipper'], owns: isHolder, from: ['ready'], to: 'delivering' },
  { action: 'deliver', actors: ['shipper'], owns: isHolder, from: ['delivering'], to: 'delivered' },
  { action: 'fail', actors: ['shipper'], owns: isHolder, from: ['delivering'], to: 'delivery_failed', needsReason: true },
  {
    action: 'assign',
    actors: ['admin'],
    owns: anyone,
    from: POOL_STATUSES,
    to: null,
    available: (c) => c.order.shipperId === null,
    guard: (c, input) => {
      if (!input.shipperId) throw fail.validation('Hãy chọn shipper để phân công.', { shipperId: 'Chọn một shipper.' })
      if (c.order.shipperId !== null) throw fail.conflict('Đơn này đã có shipper, hãy bỏ phân công trước.', 'BR09')
      if (c.activeCountOf(input.shipperId) >= MAX_ACTIVE_DELIVERIES)
        throw fail.rule('BR10', `Shipper này đang giữ ${MAX_ACTIVE_DELIVERIES} đơn, không nhận thêm được.`)
    },
  },
  {
    action: 'unassign',
    actors: ['admin'],
    owns: anyone,
    from: POOL_STATUSES,
    to: null,
    available: (c) => c.order.shipperId !== null,
    guard: (c) => {
      if (c.order.shipperId === null) throw fail.conflict('Đơn này chưa có shipper.')
    },
  },
]

export interface Evaluation {
  rule: TransitionRule
  /** trạng thái sau khi chuyển (bằng trạng thái cũ nếu chỉ đổi người giao) */
  to: OrderStatus
}

/** Kiểm tra một hành động có được phép không. Ném AppError với mã và quy tắc rõ ràng nếu không. */
export function evaluate(action: OrderAction, ctx: MachineContext, input: ActionRequest = {}): Evaluation {
  const label = ORDER_ACTION_LABEL[action]
  const byRole = TRANSITIONS.filter((r) => r.action === action && r.actors.includes(ctx.actor.role))
  if (byRole.length === 0) throw fail.forbidden(`Vai trò của bạn không được "${label.toLowerCase()}".`)
  const rule = byRole.find((r) => r.owns(ctx.order, ctx.actor))
  if (!rule) throw fail.forbidden('Đơn này không thuộc về bạn.')
  if (!rule.from.includes(ctx.order.status)) {
    if (rule.wrongStateRule) throw fail.rule(rule.wrongStateRule.rule, rule.wrongStateRule.message)
    throw fail.conflict(`Đơn đang ở trạng thái "${ORDER_STATUS_LABEL[ctx.order.status]}", không thể "${label.toLowerCase()}".`)
  }
  if (rule.needsReason && (input.reason ?? '').trim().length < 3)
    throw fail.validation('Vui lòng nhập lý do (ít nhất 3 ký tự).', { reason: 'Vui lòng nhập lý do.' })
  rule.guard?.(ctx, input)
  return { rule, to: rule.to ?? ctx.order.status }
}

/** Những hành động người xem được làm ở trạng thái hiện tại. */
export function allowedActions(ctx: MachineContext): OrderAction[] {
  const out: OrderAction[] = []
  for (const r of TRANSITIONS) {
    if (!r.actors.includes(ctx.actor.role)) continue
    if (!r.owns(ctx.order, ctx.actor)) continue
    if (!r.from.includes(ctx.order.status)) continue
    if (r.available && !r.available(ctx)) continue
    if (!out.includes(r.action)) out.push(r.action)
  }
  return out
}

/** Câu ghi chú mặc định cho dòng timeline và thông báo thời gian thực. */
export function defaultNote(action: OrderAction | 'pay' | 'expire'): string {
  switch (action) {
    case 'cancel': return 'Đơn đã bị hủy'
    case 'confirm': return 'Quán đã nhận đơn'
    case 'reject': return 'Quán từ chối đơn'
    case 'prepare': return 'Quán bắt đầu làm món'
    case 'ready': return 'Món đã xong, chờ shipper lấy'
    case 'accept': return 'Shipper nhận đơn'
    case 'release': return 'Shipper trả đơn về chợ đơn'
    case 'pickup': return 'Shipper đã lấy món'
    case 'deliver': return 'Đã giao thành công'
    case 'fail': return 'Giao không thành công'
    case 'assign': return 'Admin phân công shipper'
    case 'unassign': return 'Admin bỏ phân công shipper'
    case 'pay': return 'Thanh toán online thành công'
    case 'expire': return 'Đơn hết hạn'
  }
}

export const isTerminal = (s: OrderStatus) => s === 'delivered' || s === 'delivery_failed' || s === 'cancelled' || s === 'rejected'
