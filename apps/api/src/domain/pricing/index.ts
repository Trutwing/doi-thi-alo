import { calcDeliveryFee } from '@dta/shared'

// ---------------------------------------------------------------------------------------------
// Mẫu Strategy: cách tính phí giao. Hiện dùng công thức theo khoảng cách của BR13 (calcDeliveryFee
// trong gói shared), sau này thêm cách tính khác (giờ cao điểm, mưa) chỉ cần thêm một lớp mới.
// ---------------------------------------------------------------------------------------------
export interface DeliveryFeeStrategy {
  readonly name: string
  fee(distanceKm: number): number
}

export class DistanceDeliveryFee implements DeliveryFeeStrategy {
  readonly name = 'distance'
  fee(distanceKm: number) {
    return calcDeliveryFee(distanceKm)
  }
}

export const defaultDeliveryFee: DeliveryFeeStrategy = new DistanceDeliveryFee()

export interface Totals {
  subtotal: number
  deliveryFee: number
  discount: number
  total: number
}

/** Tổng tiền không bao giờ âm, giảm giá không vượt quá tiền món cộng phí giao. */
export function computeTotals(subtotal: number, deliveryFee: number, discount: number): Totals {
  const d = Math.max(0, Math.min(discount, subtotal + deliveryFee))
  return { subtotal, deliveryFee, discount: d, total: subtotal + deliveryFee - d }
}
