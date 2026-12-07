import { z } from 'zod'
import { ART_KINDS } from '@dta/shared'

export const phone = z.string('Vui lòng nhập số điện thoại.').trim().regex(/^0\d{9}$/, 'Số điện thoại gồm 10 số và bắt đầu bằng 0.')
export const email = z.string('Vui lòng nhập email.').trim().toLowerCase().max(120).regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Email chưa đúng định dạng.')
export const password = z.string('Vui lòng nhập mật khẩu.').min(8, 'Mật khẩu có ít nhất 8 ký tự.').max(72, 'Mật khẩu tối đa 72 ký tự.')
  .regex(/[A-Za-z]/, 'Mật khẩu cần có chữ cái.').regex(/\d/, 'Mật khẩu cần có chữ số.')
export const name = z.string('Vui lòng nhập họ tên.').trim().min(2, 'Họ tên có ít nhất 2 ký tự.').max(80)
export const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ có dạng HH:MM, ví dụ 08:30.')
export const artKind = z.enum(ART_KINDS as [string, ...string[]], 'Chọn loại món trong danh sách.') as unknown as z.ZodType<(typeof ART_KINDS)[number]>
export const id = z.coerce.number().int().positive()
export const dateText = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày có dạng YYYY-MM-DD.')

export const pageQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
})
export const boolQuery = z.enum(['true', 'false']).transform((v) => v === 'true')

export const registerBody = z.object({ name, email, phone, password })
export const restaurantBody = z.object({
  name: z.string().trim().min(2, 'Tên quán có ít nhất 2 ký tự.').max(80),
  description: z.string().trim().max(300).optional(),
  street: z.string().trim().min(5, 'Hãy nhập địa chỉ quán.').max(160),
  areaId: id,
  phone,
  cuisine: artKind,
  openTime: hhmm,
  closeTime: hhmm,
  deliveryRadiusKm: z.coerce.number().min(1, 'Bán kính giao tối thiểu 1 km.').max(15, 'Bán kính giao tối đa 15 km.'),
  prepMinutes: z.coerce.number().int('Nhập số phút nguyên.').min(5, 'Thời gian làm món tối thiểu 5 phút.').max(90, 'Thời gian làm món tối đa 90 phút.'),
})
export const registerRestaurantBody = registerBody.extend({ restaurant: restaurantBody })
export const loginBody = z.object({ identifier: z.string('Vui lòng nhập email hoặc số điện thoại.').trim().min(3), password: z.string('Vui lòng nhập mật khẩu.').min(1) })

export const addressBody = z.object({
  label: z.string().trim().min(1, 'Đặt tên cho địa chỉ, ví dụ Nhà.').max(30),
  recipientName: name, phone, street: z.string().trim().min(5, 'Hãy nhập số nhà và tên đường.').max(160), areaId: id, isDefault: z.boolean().optional(),
})

export const cartItem = z.object({ dishId: id, quantity: z.number().int().min(1, 'Số lượng tối thiểu là 1.').max(50, 'Mỗi món đặt tối đa 50 phần.'), note: z.string().trim().max(120).optional() })
export const quoteBody = z.object({
  restaurantId: id, items: z.array(cartItem).min(1, 'Giỏ hàng đang trống.').max(40), addressId: id.optional(), areaId: id.optional(), promoCode: z.string().trim().max(30).optional(),
})
export const createOrderBody = z.object({
  restaurantId: id, items: z.array(cartItem).min(1, 'Giỏ hàng đang trống.').max(40), addressId: id,
  paymentMethod: z.enum(['cod', 'online'], 'Chọn cách thanh toán.'), promoCode: z.string().trim().max(30).optional(), note: z.string().trim().max(200).optional(),
})
export const reviewBody = z.object({
  rating: z.number().int().min(1, 'Chọn từ 1 đến 5 sao.').max(5, 'Chọn từ 1 đến 5 sao.'), comment: z.string().trim().max(500).optional(),
  dishRatings: z.array(z.object({ dishId: id.pipe(z.number()), rating: z.number().int().min(1).max(5) })).max(30).optional(),
})
export const promotionBody = z.object({
  code: z.string().trim().min(3, 'Mã có ít nhất 3 ký tự.').max(20).regex(/^[A-Za-z0-9]+$/, 'Mã chỉ gồm chữ và số, không dấu cách.'),
  description: z.string().trim().min(3).max(160),
  type: z.enum(['percent', 'amount', 'freeship']), value: z.number().int().min(0), maxDiscount: z.number().int().min(0).nullable(),
  minOrder: z.number().int().min(0), usageLimit: z.number().int().nullable(), startsAt: z.iso.datetime(), expiresAt: z.iso.datetime(), active: z.boolean(),
})
