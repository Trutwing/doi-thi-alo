import type { AdminStats, OrderStatus, RestaurantStats } from '@dta/shared'
import type { Ctx } from '../context'
import { all, scalar } from '../db/connection'
import { fail } from '../http/errors'
import { statRows, topDishes } from '../repositories/orders'
import { addDays, eachVnDate, isDateText, iso, vnDate, vnDateTimeText, vnDayEnd, vnDayStart, vnHour } from '../util/time'
import { listOrders } from '../repositories/orders'
import type { Viewer } from './common'

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0)

/** FR19: doanh thu quán theo ngày hoặc tháng. Doanh thu là tổng tiền món của đơn đã giao, chưa gồm phí giao. */
export function restaurantStats(ctx: Ctx, v: Viewer, range: 'day' | 'month', date?: string): RestaurantStats {
  if (v.restaurantId === null) throw fail.notFound('Tài khoản này chưa có quán.')
  const d = date ?? vnDate(ctx.clock.now())
  if (!isDateText(d)) throw fail.validation('Ngày không hợp lệ.', { date: 'Dùng định dạng YYYY-MM-DD.' })
  const monthStart = `${d.slice(0, 7)}-01`
  const from = range === 'day' ? d : monthStart
  const toExclusive = range === 'day' ? vnDayEnd(d) : vnDayEnd(lastDayOfMonth(monthStart))
  const rows = statRows(ctx.db, iso(vnDayStart(from)), iso(toExclusive), v.restaurantId)
  const delivered = rows.filter((r) => r.status === 'delivered')

  const buckets = range === 'day' ? Array.from({ length: 24 }, (_, i) => `${i}h`) : eachVnDate(from, lastDayOfMonth(monthStart)).map((x) => String(Number(x.slice(8))))
  const series = buckets.map((label) => ({ label, revenue: 0, orders: 0 }))
  for (const r of rows) {
    const at = new Date(r.created_at)
    const i = range === 'day' ? vnHour(at) : Number(vnDate(at).slice(8)) - 1
    series[i].orders += 1
    if (r.status === 'delivered') series[i].revenue += r.subtotal
  }
  const revenue = sum(delivered.map((r) => r.subtotal))
  return {
    range, date: d, revenue, orderCount: rows.length, deliveredCount: delivered.length,
    cancelledCount: rows.filter((r) => r.status === 'cancelled' || r.status === 'rejected').length,
    avgOrderValue: delivered.length ? Math.round(revenue / delivered.length) : 0, series,
    topDishes: topDishes(ctx.db, v.restaurantId, iso(vnDayStart(from)), iso(toExclusive), 5).map((t) => ({ dishId: t.dish_id, name: t.name, quantity: t.quantity, revenue: t.revenue })),
  }
}

function lastDayOfMonth(monthStart: string): string {
  const [y, m] = monthStart.split('-').map(Number)
  return vnDate(addDays(vnDayStart(`${y}-${String(m).padStart(2, '0')}-01`), new Date(Date.UTC(y, m, 0)).getUTCDate() - 1))
}

function resolveRange(ctx: Ctx, from?: string, to?: string) {
  const today = vnDate(ctx.clock.now())
  const toD = to ?? today
  const fromD = from ?? vnDate(addDays(vnDayStart(toD), -29))
  if (!isDateText(fromD) || !isDateText(toD)) throw fail.validation('Khoảng ngày không hợp lệ.', { from: 'Dùng định dạng YYYY-MM-DD.' })
  if (fromD > toD) throw fail.validation('Ngày bắt đầu phải trước ngày kết thúc.', { from: 'Ngày bắt đầu phải trước ngày kết thúc.' })
  return { fromD, toD }
}

/** FR28: thống kê toàn hệ thống theo thời gian và theo quán. Doanh thu là tổng thanh toán của đơn đã giao. */
export function adminStats(ctx: Ctx, from?: string, to?: string): AdminStats {
  const { fromD, toD } = resolveRange(ctx, from, to)
  const rows = statRows(ctx.db, iso(vnDayStart(fromD)), iso(vnDayEnd(toD)))
  const delivered = rows.filter((r) => r.status === 'delivered')
  const names = new Map(all<{ id: number; name: string }>(ctx.db, 'select id, name from restaurants').map((r) => [r.id, r.name]))
  const ratings = new Map(all<{ restaurant_id: number; avg: number }>(ctx.db, 'select restaurant_id, round(avg(rating), 1) as avg from reviews group by restaurant_id').map((r) => [r.restaurant_id, r.avg]))

  const byDay = eachVnDate(fromD, toD).map((date) => ({ date, orders: 0, revenue: 0 }))
  const dayIndex = new Map(byDay.map((d, i) => [d.date, i]))
  for (const r of rows) {
    const i = dayIndex.get(vnDate(new Date(r.created_at)))
    if (i === undefined) continue
    byDay[i].orders += 1
    if (r.status === 'delivered') byDay[i].revenue += r.total
  }
  const per = new Map<number, { orders: number; revenue: number }>()
  for (const r of rows) {
    const p = per.get(r.restaurant_id) ?? { orders: 0, revenue: 0 }
    p.orders += 1
    if (r.status === 'delivered') p.revenue += r.total
    per.set(r.restaurant_id, p)
  }
  const statusCount = new Map<OrderStatus, number>()
  for (const r of rows) statusCount.set(r.status, (statusCount.get(r.status) ?? 0) + 1)

  return {
    from: fromD, to: toD,
    totals: {
      revenue: sum(delivered.map((r) => r.total)), orders: rows.length, delivered: delivered.length,
      cancelled: rows.filter((r) => r.status === 'cancelled' || r.status === 'rejected').length,
      restaurants: scalar(ctx.db, "select count(*) from restaurants where status = 'approved'"),
      customers: scalar(ctx.db, "select count(*) from users where role = 'customer'"),
      shippers: scalar(ctx.db, "select count(*) from users where role = 'shipper'"),
    },
    byDay,
    byRestaurant: [...per].map(([id, p]) => ({ restaurantId: id, name: names.get(id) ?? `Quán #${id}`, orders: p.orders, revenue: p.revenue, rating: ratings.get(id) ?? null })).sort((a, b) => b.revenue - a.revenue),
    byStatus: [...statusCount].map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count),
    paymentSplit: { cod: rows.filter((r) => r.payment_method === 'cod').length, online: rows.filter((r) => r.payment_method === 'online').length },
  }
}

const csvCell = (x: string | number) => {
  const s = String(x)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Xuất đơn hàng ra CSV (có BOM để Excel đọc đúng tiếng Việt). */
export function ordersCsv(ctx: Ctx, from?: string, to?: string): string {
  const { fromD, toD } = resolveRange(ctx, from, to)
  const { rows } = listOrders(ctx.db, { fromIso: iso(vnDayStart(fromD)), toIso: iso(vnDayEnd(toD)), limit: 100000, offset: 0 })
  const head = ['Mã đơn', 'Thời gian', 'Quán', 'Khách', 'Shipper', 'Trạng thái', 'Thanh toán', 'Tổng tiền']
  const lines = rows.map((r) => [r.code, vnDateTimeText(new Date(r.created_at)), r.restaurant_name, r.customer_name, r.shipper_name ?? '', r.status, `${r.payment_method}/${r.payment_status}`, r.total].map(csvCell).join(','))
  return `﻿${[head.map(csvCell).join(','), ...lines].join('\r\n')}\r\n`
}

export type { Viewer }
