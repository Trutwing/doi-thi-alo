import type { Promotion, PromoType } from '@dta/shared'
import { fail } from '../../http/errors'

// ---------------------------------------------------------------------------------------------
// Mẫu Strategy: mỗi kiểu khuyến mãi (phần trăm, số tiền, miễn phí giao) là một chiến lược tính giảm giá.
// BR05: mỗi đơn dùng tối đa một mã.
// ---------------------------------------------------------------------------------------------
export interface DiscountContext {
  subtotal: number
  deliveryFee: number
}

export interface DiscountStrategy {
  readonly type: PromoType
  discount(promo: Promotion, ctx: DiscountContext): number
}

class PercentDiscount implements DiscountStrategy {
  readonly type = 'percent' as const
  discount(promo: Promotion, ctx: DiscountContext) {
    const raw = Math.floor((ctx.subtotal * promo.value) / 100)
    return promo.maxDiscount != null ? Math.min(raw, promo.maxDiscount) : raw
  }
}

class AmountDiscount implements DiscountStrategy {
  readonly type = 'amount' as const
  discount(promo: Promotion, ctx: DiscountContext) {
    return Math.min(promo.value, ctx.subtotal)
  }
}

class FreeshipDiscount implements DiscountStrategy {
  readonly type = 'freeship' as const
  discount(_promo: Promotion, ctx: DiscountContext) {
    return ctx.deliveryFee
  }
}

const strategies: Record<PromoType, DiscountStrategy> = {
  percent: new PercentDiscount(),
  amount: new AmountDiscount(),
  freeship: new FreeshipDiscount(),
}

export const discountStrategyFor = (type: PromoType): DiscountStrategy => strategies[type]

const vnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`

/** BR05: mã phải đang bật, đã bắt đầu, chưa hết hạn, còn lượt dùng và đơn đủ mức tối thiểu. */
export function assertPromotionUsable(promo: Promotion, now: Date, subtotal: number): void {
  if (!promo.active) throw fail.rule('BR05', `Mã ${promo.code} đang tạm tắt.`)
  if (now < new Date(promo.startsAt)) throw fail.rule('BR05', `Mã ${promo.code} chưa tới ngày áp dụng.`)
  if (now >= new Date(promo.expiresAt)) throw fail.rule('BR05', `Mã ${promo.code} đã hết hạn.`)
  if (promo.usageLimit != null && promo.usedCount >= promo.usageLimit) throw fail.rule('BR05', `Mã ${promo.code} đã hết lượt sử dụng.`)
  if (subtotal < promo.minOrder) throw fail.rule('BR05', `Mã ${promo.code} áp dụng cho đơn từ ${vnd(promo.minOrder)}.`)
}
