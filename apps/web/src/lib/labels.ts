import type { OrderStatus } from '@dta/shared'
import { color } from '../theme/tokens'

/** Màu và nền cho từng trạng thái đơn (mẫu Strategy phía giao diện: trạng thái nào hiện giao diện nào). */
export const STATUS_STYLE: Record<OrderStatus, { fg: string; bg: string }> = {
  pending_payment: { fg: color.mucNhat, bg: '#E8ECF3' },
  placed: { fg: '#7A5200', bg: color.ngheNhat },
  confirmed: { fg: color.lam, bg: color.lamNhat },
  preparing: { fg: color.lam, bg: color.lamNhat },
  ready: { fg: color.lam, bg: color.lamNhat },
  delivering: { fg: '#FFFFFF', bg: color.lam },
  delivered: { fg: color.laDua, bg: color.laNhat },
  delivery_failed: { fg: color.ot, bg: color.otNhat },
  cancelled: { fg: color.ot, bg: color.otNhat },
  rejected: { fg: color.ot, bg: color.otNhat },
}

/** Các bước hiển thị trên thanh tiến trình của khách (đơn bị hủy hoặc từ chối hiện riêng). */
export const PROGRESS_STEPS: { status: OrderStatus; label: string }[] = [
  { status: 'placed', label: 'Đã đặt' },
  { status: 'confirmed', label: 'Quán nhận đơn' },
  { status: 'preparing', label: 'Đang làm món' },
  { status: 'ready', label: 'Món xong' },
  { status: 'delivering', label: 'Đang giao' },
  { status: 'delivered', label: 'Đã giao' },
]

export const roleHome = (role: string) =>
  role === 'restaurant' ? '/quan-ly' : role === 'shipper' ? '/giao-hang' : role === 'admin' ? '/quan-tri' : '/'
