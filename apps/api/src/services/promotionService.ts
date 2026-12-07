import type { Promotion, PromotionInput, PublicPromotion } from '@dta/shared'
import type { Ctx } from '../context'
import { fail } from '../http/errors'
import { activePromotions, deletePromotion, insertPromotion, listPromotions, promotionByCode, promotionById, promotionOrderCount, updatePromotion } from '../repositories/promotions'
import { iso } from '../util/time'
import type { Viewer } from './common'

export const publicPromotions = (ctx: Ctx): PublicPromotion[] =>
  activePromotions(ctx.db, iso(ctx.clock.now())).map((p) => ({
    code: p.code, description: p.description, type: p.type, value: p.value, maxDiscount: p.maxDiscount, minOrder: p.minOrder, expiresAt: p.expiresAt,
  }))

export const adminListPromotions = (ctx: Ctx): Promotion[] => listPromotions(ctx.db)

function checkInput(input: PromotionInput) {
  const f: Record<string, string> = {}
  if (input.type === 'percent' && (input.value < 1 || input.value > 100)) f.value = 'Phần trăm giảm từ 1 đến 100.'
  if (input.type === 'amount' && input.value < 1000) f.value = 'Số tiền giảm tối thiểu 1.000đ.'
  if (new Date(input.expiresAt) <= new Date(input.startsAt)) f.expiresAt = 'Ngày hết hạn phải sau ngày bắt đầu.'
  if (input.usageLimit !== null && input.usageLimit < 1) f.usageLimit = 'Giới hạn lượt dùng tối thiểu là 1.'
  if (Object.keys(f).length) throw fail.validation('Thông tin khuyến mãi chưa hợp lệ.', f)
}

export function createPromotion(ctx: Ctx, admin: Viewer, input: PromotionInput): Promotion {
  checkInput(input)
  // BR16: mã khuyến mãi duy nhất, không phân biệt hoa thường
  if (promotionByCode(ctx.db, input.code)) throw fail.conflict(`Mã ${input.code.toUpperCase()} đã tồn tại.`, 'BR16', { code: 'Mã này đã tồn tại.' })
  const id = insertPromotion(ctx.db, input)
  ctx.bus.emit({ type: 'audit', at: iso(ctx.clock.now()), actor: { id: admin.id, role: 'admin', name: admin.name }, action: 'promotion.create', entity: 'promotion', entityId: id, detail: input.code.toUpperCase() })
  return promotionById(ctx.db, id)!
}

export function editPromotion(ctx: Ctx, admin: Viewer, id: number, input: PromotionInput): Promotion {
  const cur = promotionById(ctx.db, id)
  if (!cur) throw fail.notFound('Không tìm thấy mã khuyến mãi.')
  checkInput(input)
  const clash = promotionByCode(ctx.db, input.code)
  if (clash && clash.id !== id) throw fail.conflict(`Mã ${input.code.toUpperCase()} đã tồn tại.`, 'BR16', { code: 'Mã này đã tồn tại.' })
  updatePromotion(ctx.db, id, input)
  ctx.bus.emit({ type: 'audit', at: iso(ctx.clock.now()), actor: { id: admin.id, role: 'admin', name: admin.name }, action: 'promotion.update', entity: 'promotion', entityId: id, detail: input.code.toUpperCase() })
  return promotionById(ctx.db, id)!
}

export function removePromotion(ctx: Ctx, admin: Viewer, id: number) {
  const cur = promotionById(ctx.db, id)
  if (!cur) throw fail.notFound('Không tìm thấy mã khuyến mãi.')
  // đơn đã hủy trả lại lượt dùng (usedCount giảm) nhưng vẫn giữ promo_id để đối chiếu, nên phải đếm cả đơn
  if (cur.usedCount > 0 || promotionOrderCount(ctx.db, id) > 0) throw fail.business('Mã này đã gắn với đơn hàng nên không xóa được. Bạn có thể tắt mã.')
  deletePromotion(ctx.db, id)
  ctx.bus.emit({ type: 'audit', at: iso(ctx.clock.now()), actor: { id: admin.id, role: 'admin', name: admin.name }, action: 'promotion.delete', entity: 'promotion', entityId: id, detail: cur.code })
}
