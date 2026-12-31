import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { backupNow } from '../src/jobs/backup'
import { openDb, scalar } from '../src/db/connection'
import { ADMIN, CUSTOMER, OWNER1, SHIPPER1, assertError, rows, setupApp } from './helpers'

test('FR19: doanh thu quán theo ngày và theo tháng khớp với đơn đã giao', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const s = await t.as(SHIPPER1)
    const deliver = async (dishes: [string, number][]) => {
      const order = await t.order(c, { dishes })
      for (const a of ['confirm', 'prepare', 'ready']) await o.post(`/orders/${order.id}/actions/${a}`)
      await s.post(`/orders/${order.id}/actions/accept`)
      await s.post(`/orders/${order.id}/actions/pickup`)
      await s.post(`/orders/${order.id}/actions/deliver`)
    }
    await deliver([['Cơm tấm sườn bì chả', 2]]) // 90.000đ
    await deliver([['Cơm tấm gà nướng', 1], ['Trà đá', 2]]) // 52.000đ
    const cancelled = await t.order(c)
    await c.post(`/orders/${cancelled.id}/actions/cancel`)
    const day = (await o.get('/restaurant/stats?range=day&date=2026-12-04')).body
    assert.equal(day.revenue, 142000, 'doanh thu = tổng tiền món của đơn đã giao, chưa gồm phí giao')
    assert.equal(day.deliveredCount, 2)
    assert.equal(day.cancelledCount, 1)
    assert.equal(day.orderCount, 3)
    assert.equal(day.avgOrderValue, 71000)
    assert.equal(day.series.length, 24)
    assert.equal(day.series[12].revenue, 142000, 'giờ 12 theo giờ Việt Nam')
    assert.equal(day.topDishes[0].name, 'Cơm tấm sườn bì chả')
    assert.equal(day.topDishes[0].quantity, 2)
    const month = (await o.get('/restaurant/stats?range=month&date=2026-12-15')).body
    assert.equal(month.revenue, 142000)
    assert.equal(month.series.length, 31)
    assert.equal(month.series[3].revenue, 142000, 'ngày 4')
    const other = (await o.get('/restaurant/stats?range=day&date=2026-12-03')).body
    assert.equal(other.revenue, 0)
    assertError(await o.get('/restaurant/stats?range=day&date=hom-nay'), 400, 'VALIDATION')
    // quán khác không thấy doanh thu của quán này
    const o2 = await t.as('quan2@doithialo.vn')
    assert.equal((await o2.get('/restaurant/stats?range=day&date=2026-12-04')).body.revenue, 0)
  } finally { await t.close() }
})

test('FR28: thống kê toàn hệ thống theo thời gian, theo quán, theo trạng thái; xuất CSV', async () => {
  const t = await setupApp({ history: true, live: true })
  try {
    const a = await t.as(ADMIN)
    const st = (await a.get('/admin/stats')).body
    const total = scalar(t.db, 'select count(*) from orders where placed_at is not null')
    assert.equal(st.totals.orders, total)
    assert.equal(st.byStatus.reduce((n: number, x: { count: number }) => n + x.count, 0), total)
    assert.equal(st.byRestaurant.reduce((n: number, x: { orders: number }) => n + x.orders, 0), total)
    assert.equal(st.byDay.reduce((n: number, x: { orders: number }) => n + x.orders, 0), total)
    assert.equal(st.byDay.length, 30)
    const delivered = rows<{ s: number }>(t.db, "select coalesce(sum(total), 0) as s from orders where status = 'delivered'")[0].s
    assert.equal(st.totals.revenue, delivered)
    assert.equal(st.byRestaurant.reduce((n: number, x: { revenue: number }) => n + x.revenue, 0), delivered)
    assert.equal(st.paymentSplit.cod + st.paymentSplit.online, total)
    assert.ok(st.totals.delivered > 30, 'dữ liệu mẫu có đủ đơn đã giao')
    assert.equal(st.totals.restaurants, 10)
    assert.equal(st.totals.shippers, 4)
    const sorted = st.byRestaurant.map((r: { revenue: number }) => r.revenue)
    assert.deepEqual([...sorted].sort((x: number, y: number) => y - x), sorted)
    // khoảng ngày
    const one = (await a.get('/admin/stats?from=2026-12-04&to=2026-12-04')).body
    assert.equal(one.byDay.length, 1)
    assertError(await a.get('/admin/stats?from=2026-12-05&to=2026-12-01'), 400, 'VALIDATION')
    // CSV
    const csv = await fetch(`${t.base}/admin/export/orders.csv`, { headers: { cookie: a.cookie } })
    assert.equal(csv.status, 200)
    assert.match(csv.headers.get('content-type') ?? '', /text\/csv/)
    const bytes = new Uint8Array(await csv.arrayBuffer())
    assert.deepEqual([...bytes.slice(0, 3)], [0xef, 0xbb, 0xbf], 'có BOM để Excel đọc tiếng Việt')
    const text = new TextDecoder().decode(bytes)
    assert.ok(text.split('\r\n')[0].includes('Mã đơn'))
    assert.ok(text.split('\r\n').length > total)
  } finally { await t.close() }
})

test('dữ liệu mẫu: đủ vai trò, quán ở mọi trạng thái, đơn ở mọi trạng thái, đăng nhập được mọi tài khoản demo', async () => {
  const t = await setupApp({ history: true, live: true })
  try {
    const n = (sql: string) => scalar(t.db, sql)
    assert.equal(n("select count(*) from users where role = 'customer'"), 5)
    assert.equal(n("select count(*) from users where role = 'shipper'"), 4)
    assert.equal(n("select count(*) from users where role = 'restaurant'"), 12)
    assert.equal(n("select count(*) from restaurants where status = 'approved'"), 10)
    assert.equal(n("select count(*) from restaurants where status = 'pending'"), 1)
    assert.equal(n("select count(*) from restaurants where status = 'rejected'"), 1)
    assert.ok(n('select count(*) from dishes') >= 80)
    assert.ok(n('select count(*) from orders') >= 70)
    const statuses = rows<{ status: string }>(t.db, 'select distinct status from orders').map((r) => r.status)
    for (const s of ['placed', 'confirmed', 'preparing', 'ready', 'delivering', 'delivered', 'cancelled', 'rejected', 'delivery_failed']) assert.ok(statuses.includes(s), `thiếu đơn ${s}`)
    assert.equal(n('select count(distinct cuisine) from restaurants where status = \'approved\''), 8, 'đủ 8 loại món')
    for (const email of ['admin', 'khach1', 'khach5', 'shipper1', 'shipper4', 'quan1', 'quan10', 'quan11', 'quan12']) await t.as(`${email}@doithialo.vn`)
    // mọi đơn đều có nhật ký, mọi đơn đã tới quán có hạn xác nhận hoặc đã qua bước đó
    assert.equal(n('select count(*) from orders o where not exists (select 1 from order_events e where e.order_id = o.id)'), 0)
    assert.equal(n("select count(*) from orders where total != subtotal + delivery_fee - discount"), 0)
    // tài khoản demo của quán đang chờ duyệt và bị từ chối đều đăng nhập được và thấy trạng thái
    const pending = await t.as('quan11@doithialo.vn')
    assert.equal((await pending.get('/restaurant/me')).body.status, 'pending')
    const rej = await t.as('quan12@doithialo.vn')
    assert.match((await rej.get('/restaurant/me')).body.rejectReason, /giấy phép/i)
  } finally { await t.close() }
})

test('NFR09: sao lưu CSDL ra tệp dùng được, chỉ giữ 7 bản gần nhất', async () => {
  const t = await setupApp()
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dta-backup-'))
  try {
    const file = backupNow(t.db, dir, new Date('2026-12-04T03:00:00Z'))
    assert.ok(fs.existsSync(file))
    assert.match(path.basename(file), /^dta-20261204\.db$/)
    const copy = openDb(file)
    try {
      assert.equal(scalar(copy, 'select count(*) from users'), scalar(t.db, 'select count(*) from users'))
    } finally {
      copy.close()
    }
    for (let d = 5; d <= 14; d++) backupNow(t.db, dir, new Date(`2026-12-${String(d).padStart(2, '0')}T03:00:00Z`))
    const kept = fs.readdirSync(dir).filter((f) => f.endsWith('.db'))
    assert.equal(kept.length, 7)
    assert.ok(kept.includes('dta-20261214.db') && !kept.includes('dta-20261204.db'))
  } finally {
    await t.close()
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

test('FR22: đơn của nhiều shipper tính riêng, tóm tắt shipper theo ngày', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const s = await t.as(SHIPPER1)
    const order = await t.order(c)
    for (const a of ['confirm', 'prepare', 'ready']) await o.post(`/orders/${order.id}/actions/${a}`)
    await s.post(`/orders/${order.id}/actions/accept`)
    assert.deepEqual((await s.get('/shipper/summary')).body, { activeCount: 1, maxActive: 3, deliveredToday: 0, earningsToday: 0 })
    await s.post(`/orders/${order.id}/actions/pickup`)
    await s.post(`/orders/${order.id}/actions/deliver`)
    assert.deepEqual((await s.get('/shipper/summary')).body, { activeCount: 0, maxActive: 3, deliveredToday: 1, earningsToday: 15000 })
    assert.equal((await s.get('/orders?status=done')).body.total, 1)
    assert.equal((await t.as('shipper2@doithialo.vn').then((x) => x.get('/orders'))).body.total, 0)
  } finally { await t.close() }
})
