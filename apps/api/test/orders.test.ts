import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ADMIN, CUSTOMER, OWNER1, SHIPPER1, assertError, rows, setupApp, type Client, type TestApp } from './helpers'

const act = (c: Client, id: number, action: string, body: object = {}) => c.post(`/orders/${id}/actions/${action}`, body)
const stage = async (t: TestApp, status: 'confirmed' | 'preparing' | 'ready' | 'delivering', id: number) => {
  const o = await t.as(OWNER1)
  const s = await t.as(SHIPPER1)
  const steps = ['confirm', 'prepare', 'ready']
  const upto = status === 'delivering' ? 3 : steps.indexOf({ confirmed: 'confirm', preparing: 'prepare', ready: 'ready' }[status]) + 1
  for (const a of steps.slice(0, upto)) assert.equal((await act(o, id, a)).status, 200)
  if (status === 'delivering') {
    assert.equal((await act(s, id, 'accept')).status, 200)
    assert.equal((await act(s, id, 'pickup')).status, 200)
  }
}

test('BR03: một đơn chỉ gồm món của một quán', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const addr = (await c.get('/me/addresses')).body[0].id
    const r = await c.post('/orders', {
      restaurantId: 1, addressId: addr, paymentMethod: 'cod',
      items: [{ dishId: t.dish(1, 'Cơm tấm sườn nướng'), quantity: 1 }, { dishId: t.dish(3, 'Bánh mì chả lụa'), quantity: 1 }],
    })
    assertError(r, 422, 'BUSINESS_RULE', 'BR03')
    assert.equal(rows(t.db, 'select * from orders').length, 0, 'không được tạo đơn nào')
  } finally { await t.close() }
})

test('BR04: món hết, quán đóng cửa và địa chỉ ngoài bán kính đều bị chặn', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const addr = (await c.get('/me/addresses')).body[0].id
    const body = (dish: string) => ({ restaurantId: 1, addressId: addr, paymentMethod: 'cod', items: [{ dishId: t.dish(1, dish), quantity: 1 }] })
    assertError(await c.post('/orders', body('Canh khổ qua')), 422, 'BUSINESS_RULE', 'BR04')
    // địa chỉ ở Gò Vấp, quán ở Quận 8 bán kính 6 km
    const far = await t.as('khach4@doithialo.vn')
    const farAddr = (await far.get('/me/addresses')).body[0].id
    const r = await far.post('/orders', { ...body('Cơm tấm sườn nướng'), addressId: farAddr })
    assertError(r, 422, 'BUSINESS_RULE', 'BR04')
    assert.match(r.body.error.message, /bán kính/)
    t.clock.set('2026-12-04T16:30:00Z')
    const closed = await c.post('/orders', body('Cơm tấm sườn nướng'))
    assertError(closed, 422, 'BUSINESS_RULE', 'BR04')
    assert.match(closed.body.error.message, /đóng cửa/)
    // địa chỉ của người khác không dùng được
    t.clock.set('2026-12-04T05:00:00Z')
    const otherAddr = rows<{ id: number }>(t.db, 'select id from addresses where user_id = ?', t.userId('khach1@doithialo.vn'))[0].id
    assertError(await c.post('/orders', { ...body('Cơm tấm sườn nướng'), addressId: otherAddr }), 400, 'VALIDATION')
  } finally { await t.close() }
})

test('BR05: mã khuyến mãi phải hợp lệ; mỗi đơn một mã; lượt dùng tăng khi đặt và trả lại khi hủy', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const addr = (await c.get('/me/addresses')).body[0].id
    const quote = (code: string, qty = 2) => c.post('/orders/quote', { restaurantId: 1, addressId: addr, promoCode: code, items: [{ dishId: t.dish(1, 'Cơm tấm sườn bì chả'), quantity: qty }] })
    assertError(await quote('KHONGCO'), 422, 'BUSINESS_RULE', 'BR05')
    assertError(await quote('CHAOHE'), 422, 'BUSINESS_RULE', 'BR05')
    assertError(await quote('HETLUOT'), 422, 'BUSINESS_RULE', 'BR05')
    assertError(await quote('ALO10', 1), 422, 'BUSINESS_RULE', 'BR05') // 45.000đ chưa đủ tối thiểu 80.000đ
    const ok = await quote('alo10')
    assert.equal(ok.status, 200)
    assert.equal(ok.body.discount, 9000)
    assert.equal(ok.body.promo.code, 'ALO10')
    assert.equal(ok.body.total, 90000 + 15000 - 9000)
    const big = await quote('ALO10', 10) // 450.000đ giảm 10% = 45.000đ nhưng trần 30.000đ
    assert.equal(big.body.discount, 30000)
    const free = await quote('FREESHIP', 3)
    assert.equal(free.body.discount, free.body.deliveryFee)
    // đặt đơn dùng mã: lượt dùng tăng
    const used = () => rows<{ used_count: number }>(t.db, "select used_count from promotions where code = 'ALO10'")[0].used_count
    assert.equal(used(), 0)
    const order = await t.order(c, { promoCode: 'ALO10' })
    assert.equal(order.discount, 9000)
    assert.equal(used(), 1)
    // hủy đơn thì trả lại lượt dùng
    assert.equal((await act(c, order.id, 'cancel')).status, 200)
    assert.equal(used(), 0)
  } finally { await t.close() }
})

test('BR06: đơn online chỉ tới quán sau khi thanh toán thành công; COD tới quán ngay', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const online = await t.order(c, { method: 'online' })
    assert.equal(online.status, 'pending_payment')
    assert.equal(online.paymentStatus, 'pending')
    assert.equal((await o.get('/orders')).body.total, 0, 'quán chưa thấy đơn chưa thanh toán')
    assertError(await o.get(`/orders/${online.id}`), 404, 'NOT_FOUND')
    assertError(await act(o, online.id, 'confirm'), 404, 'NOT_FOUND')
    // thanh toán thất bại: vẫn chờ thanh toán, thử lại được
    const failed = await c.post(`/orders/${online.id}/pay-simulate`, { result: 'failed' })
    assert.equal(failed.body.status, 'pending_payment')
    assert.equal(failed.body.paymentStatus, 'failed')
    assert.equal((await o.get('/orders')).body.total, 0)
    // thanh toán thành công: tới quán, có hạn xác nhận 10 phút
    const paid = await c.post(`/orders/${online.id}/pay-simulate`, { result: 'success' })
    assert.equal(paid.body.status, 'placed')
    assert.equal(paid.body.paymentStatus, 'paid')
    const deadline = new Date(paid.body.confirmDeadline).getTime() - t.clock.now().getTime()
    assert.equal(deadline, 10 * 60_000)
    assert.equal((await o.get('/orders')).body.total, 1)
    assertError(await c.post(`/orders/${online.id}/pay-simulate`, { result: 'success' }), 409, 'CONFLICT', 'BR06')
    // COD: tới quán ngay, tiền chưa thu
    const cod = await t.order(c, { method: 'cod' })
    assert.equal(cod.status, 'placed')
    assert.equal(cod.paymentStatus, 'pending')
    // người khác không thanh toán hộ được
    const other = await t.as('khach1@doithialo.vn')
    const online2 = await t.order(c, { method: 'online' })
    assertError(await other.post(`/orders/${online2.id}/pay-simulate`, { result: 'success' }), 404, 'NOT_FOUND')
  } finally { await t.close() }
})

test('BR07: quán không xác nhận trong 10 phút thì đơn tự hủy, đơn đã trả online được hoàn tiền', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const cod = await t.order(c)
    const online = await t.order(c, { method: 'online' })
    await c.post(`/orders/${online.id}/pay-simulate`, { result: 'success' })
    t.clock.advanceMinutes(9)
    assert.equal(t.expire(), 0, 'chưa tới hạn thì chưa hủy')
    t.clock.advanceMinutes(2)
    assert.equal(t.expire(), 2)
    const a = (await c.get(`/orders/${cod.id}`)).body
    assert.equal(a.status, 'cancelled')
    assert.match(a.cancelReason, /10 phút/)
    const b = (await c.get(`/orders/${online.id}`)).body
    assert.equal(b.status, 'cancelled')
    assert.equal(b.paymentStatus, 'refunded', 'BR14')
    const last = b.timeline[b.timeline.length - 1]
    assert.equal(last.actorRole, 'system')
    assert.equal(t.expire(), 0, 'không hủy lại lần hai')
    // đơn chờ thanh toán quá 15 phút cũng hết hạn
    const stale = await t.order(c, { method: 'online' })
    t.clock.advanceMinutes(16)
    t.expire()
    const s = (await c.get(`/orders/${stale.id}`)).body
    assert.equal(s.status, 'cancelled')
    assert.equal(s.cancelReason, 'Hết hạn thanh toán')
  } finally { await t.close() }
})

test('BR07: đơn đã được xác nhận thì không bị tự hủy', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const order = await t.order(c)
    assert.equal((await act(o, order.id, 'confirm')).status, 200)
    t.clock.advanceMinutes(60)
    assert.equal(t.expire(), 0)
    assert.equal((await c.get(`/orders/${order.id}`)).body.status, 'confirmed')
  } finally { await t.close() }
})

test('BR08: khách chỉ hủy được trước khi quán xác nhận', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const a = await t.order(c)
    const cancelled = await act(c, a.id, 'cancel', { reason: 'Đặt nhầm' })
    assert.equal(cancelled.body.status, 'cancelled')
    assert.equal(cancelled.body.cancelReason, 'Đặt nhầm')
    assert.deepEqual(cancelled.body.allowedActions, [])
    const b = await t.order(c)
    assert.deepEqual((await c.get(`/orders/${b.id}`)).body.allowedActions, ['cancel'])
    await act(o, b.id, 'confirm')
    assert.deepEqual((await c.get(`/orders/${b.id}`)).body.allowedActions, [])
    assertError(await act(c, b.id, 'cancel'), 422, 'BUSINESS_RULE', 'BR08')
    // đơn đang chờ thanh toán thì hủy được
    const p = await t.order(c, { method: 'online' })
    assert.equal((await act(c, p.id, 'cancel')).body.status, 'cancelled')
  } finally { await t.close() }
})

test('BR09 và BR10: chỉ đơn đã xác nhận mới nhận được, một đơn một shipper, tối đa 3 đơn đang chạy', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const s1 = await t.as(SHIPPER1)
    const s2 = await t.as('shipper2@doithialo.vn')
    const first = await t.order(c)
    // chưa xác nhận: không nằm trong chợ đơn, không nhận được
    assert.equal((await s1.get('/shipper/pool')).body.length, 0)
    assertError(await act(s1, first.id, 'accept'), 404, 'NOT_FOUND')
    await act(o, first.id, 'confirm')
    assert.equal((await s1.get('/shipper/pool')).body.length, 1)
    assert.equal((await act(s1, first.id, 'accept')).status, 200)
    // một đơn một shipper
    assertError(await act(s2, first.id, 'accept'), 409, 'CONFLICT', 'BR09')
    assert.equal((await s2.get('/shipper/pool')).body.length, 0)
    // tối đa 3 đơn
    const ids = [first.id]
    for (let i = 0; i < 3; i++) {
      const x = await t.order(c)
      await act(o, x.id, 'confirm')
      ids.push(x.id)
    }
    assert.equal((await act(s1, ids[1], 'accept')).status, 200)
    assert.equal((await act(s1, ids[2], 'accept')).status, 200)
    assertError(await act(s1, ids[3], 'accept'), 422, 'BUSINESS_RULE', 'BR10')
    assert.equal((await s1.get('/shipper/summary')).body.activeCount, 3)
    // admin phân công cho shipper đầy cũng bị chặn
    const admin = await t.as(ADMIN)
    assertError(await act(admin, ids[3], 'assign', { shipperId: t.userId(SHIPPER1) }), 422, 'BUSINESS_RULE', 'BR10')
    assert.equal((await act(admin, ids[3], 'assign', { shipperId: t.userId('shipper2@doithialo.vn') })).body.shipper.name, 'Lương Đức Thắng')
    // trả đơn thì có chỗ nhận thêm
    assert.equal((await act(s1, ids[0], 'release')).status, 200)
    assert.equal((await s2.get('/shipper/pool')).body.length, 1)
    assert.equal((await act(s1, ids[0], 'accept')).status, 200)
  } finally { await t.close() }
})

test('BR11: giá món và phí giao được chụp lại, đổi giá sau đó không ảnh hưởng đơn cũ', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const order = await t.order(c)
    assert.equal(order.subtotal, 90000)
    assert.equal(order.total, 105000)
    const dishId = t.dish(1, 'Cơm tấm sườn bì chả')
    await o.patch(`/restaurant/dishes/${dishId}`, { price: 60000 })
    const after = (await c.get(`/orders/${order.id}`)).body
    assert.equal(after.items[0].unitPrice, 45000)
    assert.equal(after.total, 105000)
    // đơn mới lấy giá mới
    const next = await t.order(c)
    assert.equal(next.subtotal, 120000)
    // xóa món khỏi thực đơn thì đơn cũ vẫn còn tên món
    await o.del(`/restaurant/dishes/${dishId}`)
    assert.equal((await c.get(`/orders/${order.id}`)).body.items[0].name, 'Cơm tấm sườn bì chả')
  } finally { await t.close() }
})

test('BR12: chỉ đánh giá đơn đã giao, mỗi đơn một lần, món đánh giá phải thuộc đơn', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const s = await t.as(SHIPPER1)
    const order = await t.order(c, { dishes: [['Cơm tấm sườn bì chả', 1], ['Trà đá', 1]] })
    assertError(await c.post(`/orders/${order.id}/review`, { rating: 5 }), 422, 'BUSINESS_RULE', 'BR12')
    await stage(t, 'delivering', order.id)
    await act(s, order.id, 'deliver')
    const view = (await c.get(`/orders/${order.id}`)).body
    assert.equal(view.canReview, true)
    assertError(await c.post(`/orders/${order.id}/review`, { rating: 6 }), 400, 'VALIDATION')
    assertError(await c.post(`/orders/${order.id}/review`, { rating: 5, dishRatings: [{ dishId: t.dish(1, 'Cơm tấm gà nướng'), rating: 5 }] }), 400, 'VALIDATION')
    const r = await c.post(`/orders/${order.id}/review`, { rating: 4, comment: 'Ngon', dishRatings: [{ dishId: t.dish(1, 'Cơm tấm sườn bì chả'), rating: 5 }] })
    assert.equal(r.status, 201)
    assert.equal(r.body.customerName, 'Trần B.')
    assertError(await c.post(`/orders/${order.id}/review`, { rating: 3 }), 422, 'BUSINESS_RULE', 'BR12')
    assert.equal((await c.get(`/orders/${order.id}`)).body.canReview, false)
    // điểm hiện trên quán và món
    const detail = (await t.client().get('/restaurants/1')).body
    assert.equal(detail.rating, 4)
    assert.equal(detail.ratingCount, 1)
    assert.equal(detail.ratingDistribution['4'], 1)
    const dish = detail.menu.flatMap((x: { dishes: { name: string; rating: number }[] }) => x.dishes).find((d: { name: string }) => d.name === 'Cơm tấm sườn bì chả')
    assert.equal(dish.rating, 5)
    assert.equal((await t.client().get('/restaurants/1/reviews')).body.items[0].comment, 'Ngon')
    // người khác không đánh giá hộ được
    const other = await t.as('khach1@doithialo.vn')
    assertError(await other.post(`/orders/${order.id}/review`, { rating: 5 }), 404, 'NOT_FOUND')
  } finally { await t.close() }
})

test('BR14: hoàn tiền khi đơn đã trả online bị hủy hoặc bị từ chối; COD không có hoàn tiền', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const a = await t.order(c, { method: 'online' })
    await c.post(`/orders/${a.id}/pay-simulate`, { result: 'success' })
    assert.equal((await act(c, a.id, 'cancel')).body.paymentStatus, 'refunded')
    const b = await t.order(c, { method: 'online' })
    await c.post(`/orders/${b.id}/pay-simulate`, { result: 'success' })
    assertError(await act(o, b.id, 'reject', {}), 400, 'VALIDATION')
    const rej = await act(o, b.id, 'reject', { reason: 'Hết nguyên liệu' })
    assert.equal(rej.body.status, 'rejected')
    assert.equal(rej.body.rejectReason, 'Hết nguyên liệu')
    assert.equal(rej.body.paymentStatus, 'refunded')
    const refunds = rows<{ n: number }>(t.db, "select count(*) as n from payments where kind = 'refund'")[0].n
    assert.equal(refunds, 2)
    const cod = await t.order(c)
    assert.equal((await act(c, cod.id, 'cancel')).body.paymentStatus, 'pending')
    // đơn chưa thanh toán bị hủy thì không có gì để hoàn
    const unpaid = await t.order(c, { method: 'online' })
    assert.equal((await act(c, unpaid.id, 'cancel')).body.paymentStatus, 'pending')
    assert.equal(rows<{ n: number }>(t.db, "select count(*) as n from payments where kind = 'refund'")[0].n, 2)
  } finally { await t.close() }
})

test('luồng đầy đủ: đặt, xác nhận, làm món, nhận đơn, giao; COD thu tiền khi giao; nhật ký có người làm và giờ (NFR08)', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const s = await t.as(SHIPPER1)
    const order = await t.order(c)
    const id = order.id
    assert.deepEqual((await o.get(`/orders/${id}`)).body.allowedActions.sort(), ['confirm', 'reject'])
    t.clock.advanceMinutes(2)
    assert.equal((await act(o, id, 'confirm')).body.status, 'confirmed')
    assert.deepEqual((await o.get(`/orders/${id}`)).body.allowedActions, ['prepare'])
    assert.deepEqual((await s.get(`/orders/${id}`)).body.allowedActions, ['accept'])
    t.clock.advanceMinutes(2)
    assert.equal((await act(o, id, 'prepare')).body.status, 'preparing')
    t.clock.advanceMinutes(1)
    assert.equal((await act(s, id, 'accept')).body.shipper.name, 'Hoàng Văn Tâm')
    assert.deepEqual((await s.get(`/orders/${id}`)).body.allowedActions, ['release'])
    assertError(await act(s, id, 'pickup'), 409, 'CONFLICT') // món chưa xong
    t.clock.advanceMinutes(10)
    assert.equal((await act(o, id, 'ready')).body.status, 'ready')
    assert.deepEqual((await s.get(`/orders/${id}`)).body.allowedActions, ['release', 'pickup'])
    t.clock.advanceMinutes(3)
    assert.equal((await act(s, id, 'pickup')).body.status, 'delivering')
    assert.deepEqual((await s.get(`/orders/${id}`)).body.allowedActions.sort(), ['deliver', 'fail'])
    assert.equal((await c.get(`/orders/${id}`)).body.paymentStatus, 'pending', 'chưa giao thì chưa thu tiền')
    t.clock.advanceMinutes(15)
    const done = await act(s, id, 'deliver')
    assert.equal(done.body.status, 'delivered')
    assert.equal(done.body.paymentStatus, 'paid', 'COD: shipper thu tiền khi giao xong')
    assert.deepEqual(done.body.allowedActions, [])
    // NFR08: nhật ký
    const tl = done.body.timeline
    assert.deepEqual(tl.map((e: { status: string }) => e.status), ['placed', 'confirmed', 'preparing', 'preparing', 'ready', 'delivering', 'delivered'])
    assert.deepEqual(tl.map((e: { actorRole: string }) => e.actorRole), ['customer', 'restaurant', 'restaurant', 'shipper', 'restaurant', 'shipper', 'shipper'])
    for (const e of tl) { assert.ok(e.actorName); assert.ok(!Number.isNaN(Date.parse(e.at))) }
    const times = tl.map((e: { at: string }) => Date.parse(e.at))
    assert.deepEqual([...times].sort((a, b) => a - b), times, 'nhật ký theo thứ tự thời gian')
    assert.equal(rows<{ n: number }>(t.db, 'select count(*) as n from order_events where order_id = ?', id)[0].n, 7)
    // đơn kết thúc rồi thì không đổi được nữa
    assertError(await act(s, id, 'fail', { reason: 'Khách không nghe máy' }), 409, 'CONFLICT')
    assertError(await act(o, id, 'confirm'), 409, 'CONFLICT')
  } finally { await t.close() }
})

test('giao không thành công: bắt buộc lý do, đơn kết thúc ở delivery_failed', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const s = await t.as(SHIPPER1)
    const order = await t.order(c)
    await stage(t, 'delivering', order.id)
    assertError(await act(s, order.id, 'fail', {}), 400, 'VALIDATION')
    assertError(await act(s, order.id, 'fail', { reason: 'ok' }), 400, 'VALIDATION')
    const r = await act(s, order.id, 'fail', { reason: 'Khách không nghe máy' })
    assert.equal(r.body.status, 'delivery_failed')
    assert.equal(r.body.failReason, 'Khách không nghe máy')
    assert.equal(r.body.paymentStatus, 'pending')
    assert.equal((await s.get('/shipper/summary')).body.activeCount, 0, 'đơn kết thúc thì giải phóng chỗ của shipper')
  } finally { await t.close() }
})

test('chuyển trạng thái sai thứ tự hoặc sai người đều bị từ chối', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const o2 = await t.as('quan2@doithialo.vn')
    const s = await t.as(SHIPPER1)
    const s2 = await t.as('shipper2@doithialo.vn')
    const order = await t.order(c)
    const id = order.id
    assertError(await act(o, id, 'prepare'), 409, 'CONFLICT') // chưa xác nhận
    assertError(await act(o2, id, 'confirm'), 404, 'NOT_FOUND') // quán khác
    assertError(await act(c, id, 'confirm'), 403, 'FORBIDDEN') // khách không xác nhận hộ quán
    assertError(await act(s, id, 'deliver'), 404, 'NOT_FOUND')
    assertError(await act(o, id, 'bay'), 404, 'NOT_FOUND')
    await act(o, id, 'confirm')
    assertError(await act(o, id, 'confirm'), 409, 'CONFLICT')
    assertError(await act(c, id, 'ready'), 403, 'FORBIDDEN')
    await act(s, id, 'accept')
    assertError(await act(s2, id, 'pickup'), 404, 'NOT_FOUND') // shipper khác
    assertError(await act(s2, id, 'release'), 404, 'NOT_FOUND')
    assertError(await act(c, id, 'assign', { shipperId: 1 }), 403, 'FORBIDDEN')
    assertError(await t.client().post(`/orders/${id}/actions/confirm`, {}), 401, 'UNAUTHENTICATED')
  } finally { await t.close() }
})

test('NFR04: người ngoài cuộc không thấy đơn của người khác; danh sách đúng phạm vi', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const other = await t.as('khach1@doithialo.vn')
    const o = await t.as(OWNER1)
    const o2 = await t.as('quan2@doithialo.vn')
    const s = await t.as(SHIPPER1)
    const admin = await t.as(ADMIN)
    const order = await t.order(c)
    assertError(await other.get(`/orders/${order.id}`), 404, 'NOT_FOUND')
    assertError(await o2.get(`/orders/${order.id}`), 404, 'NOT_FOUND')
    assertError(await s.get(`/orders/${order.id}`), 404, 'NOT_FOUND')
    assert.equal((await other.get('/orders')).body.total, 0)
    assert.equal((await o2.get('/orders')).body.total, 0)
    assert.equal((await c.get('/orders')).body.total, 1)
    assert.equal((await o.get('/orders')).body.total, 1)
    assert.equal((await admin.get('/orders')).body.total, 1)
    assert.equal((await admin.get('/orders?status=placed')).body.total, 1)
    assert.equal((await admin.get('/orders?status=delivered')).body.total, 0)
    assert.equal((await admin.get(`/orders?q=${order.code}`)).body.total, 1)
    assert.equal((await admin.get('/orders?q=khong-co')).body.total, 0)
    assert.equal((await admin.get('/orders?status=active')).body.total, 1)
    assertError(await admin.get('/orders?status=bay'), 400, 'VALIDATION')
  } finally { await t.close() }
})

test('NFR05: số điện thoại và địa chỉ khách chỉ hiện với khách, quán của đơn, shipper đang giữ đơn và admin', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const s = await t.as(SHIPPER1)
    const s2 = await t.as('shipper2@doithialo.vn')
    const admin = await t.as(ADMIN)
    const order = await t.order(c)
    await act(o, order.id, 'confirm')
    const PHONE = '0901234502'
    const STREET = '180 Cao Lỗ'
    // chợ đơn: chưa lộ gì
    for (const sh of [s, s2]) {
      const pool = JSON.stringify((await sh.get('/shipper/pool')).body)
      assert.ok(!pool.includes(PHONE) && !pool.includes(STREET), 'chợ đơn không được lộ thông tin khách')
    }
    const peek = (await s.get(`/orders/${order.id}`)).body
    assert.equal(peek.delivery.phone, null)
    assert.equal(peek.delivery.street, null)
    assert.equal(peek.customer.phone, null)
    assert.equal(peek.customer.name, 'Trần B.')
    // quán của đơn thấy
    const mine = (await o.get(`/orders/${order.id}`)).body
    assert.equal(mine.delivery.phone, PHONE)
    assert.equal(mine.delivery.street, STREET)
    // shipper nhận đơn thì thấy, shipper khác vẫn không
    await act(s, order.id, 'accept')
    const held = (await s.get(`/orders/${order.id}`)).body
    assert.equal(held.delivery.phone, PHONE)
    assert.equal(held.customer.phone, PHONE)
    assert.equal(held.delivery.street, STREET)
    assertError(await s2.get(`/orders/${order.id}`), 404, 'NOT_FOUND')
    // khách và admin thấy
    assert.equal((await c.get(`/orders/${order.id}`)).body.delivery.phone, PHONE)
    assert.equal((await admin.get(`/orders/${order.id}`)).body.delivery.phone, PHONE)
  } finally { await t.close() }
})

test('FR26 và FR27: admin giám sát, hủy đơn có lý do, phân công và bỏ phân công shipper', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const admin = await t.as(ADMIN)
    const a = await t.order(c)
    await act(o, a.id, 'confirm')
    const sid = t.userId(SHIPPER1)
    assert.deepEqual((await admin.get(`/orders/${a.id}`)).body.allowedActions.sort(), ['assign', 'cancel'])
    assertError(await act(admin, a.id, 'assign', {}), 400, 'VALIDATION')
    assertError(await act(admin, a.id, 'assign', { shipperId: t.userId('khach1@doithialo.vn') }), 400, 'VALIDATION')
    const assigned = await act(admin, a.id, 'assign', { shipperId: sid })
    assert.equal(assigned.body.shipper.id, sid)
    assert.deepEqual(assigned.body.allowedActions.sort(), ['cancel', 'unassign'])
    assertError(await act(admin, a.id, 'assign', { shipperId: sid }), 409, 'CONFLICT')
    const shippers = (await admin.get('/admin/shippers')).body
    assert.equal(shippers.find((x: { id: number }) => x.id === sid).activeCount, 1)
    assert.equal((await act(admin, a.id, 'unassign')).body.shipper, null)
    assertError(await act(admin, a.id, 'cancel', {}), 400, 'VALIDATION')
    const cancelled = await act(admin, a.id, 'cancel', { reason: 'Khách yêu cầu qua điện thoại' })
    assert.equal(cancelled.body.status, 'cancelled')
    // hành động của admin được ghi vào nhật ký hệ thống
    const audit = (await admin.get('/admin/audit')).body.items.map((e: { action: string }) => e.action)
    assert.ok(audit.includes('order.assign') && audit.includes('order.cancel'))
  } finally { await t.close() }
})

test('FR06: báo giá kiểm tra số lượng, giỏ trống và món không tồn tại', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const addr = (await c.get('/me/addresses')).body[0].id
    assertError(await c.post('/orders/quote', { restaurantId: 1, addressId: addr, items: [] }), 400, 'VALIDATION')
    assertError(await c.post('/orders/quote', { restaurantId: 1, addressId: addr, items: [{ dishId: t.dish(1, 'Trà đá'), quantity: 0 }] }), 400, 'VALIDATION')
    assertError(await c.post('/orders/quote', { restaurantId: 1, addressId: addr, items: [{ dishId: 99999, quantity: 1 }] }), 422, 'BUSINESS_RULE', 'BR04')
    assertError(await c.post('/orders/quote', { restaurantId: 1, items: [{ dishId: t.dish(1, 'Trà đá'), quantity: 1 }] }), 400, 'VALIDATION')
    const withNote = await c.post('/orders/quote', { restaurantId: 1, areaId: 7, items: [{ dishId: t.dish(1, 'Trà đá'), quantity: 2, note: 'ít đá' }] })
    assert.equal(withNote.body.items[0].note, 'ít đá')
    assert.equal(withNote.body.items[0].lineTotal, 10000)
  } finally { await t.close() }
})

test('SSE: đúng người nhận đúng sự kiện thời gian thực', async () => {
  const t = await setupApp()
  const ctrls: AbortController[] = []
  try {
    const open = async (c: Client) => {
      const ctrl = new AbortController()
      ctrls.push(ctrl)
      const r = await fetch(`${t.base}/events`, { headers: { cookie: c.cookie }, signal: ctrl.signal })
      assert.equal(r.status, 200)
      assert.match(r.headers.get('content-type') ?? '', /text\/event-stream/)
      const reader = r.body!.getReader()
      const dec = new TextDecoder()
      let buf = ''
      const events: any[] = []
      const pump = (async () => {
        try {
          for (;;) {
            const { value, done } = await reader.read()
            if (done) return
            buf += dec.decode(value)
            for (const m of buf.matchAll(/data: (.*)\n\n/g)) events.push(JSON.parse(m[1]))
            buf = buf.slice(buf.lastIndexOf('\n\n') + 2 > 1 ? buf.lastIndexOf('\n\n') + 2 : 0)
          }
        } catch { /* đóng kết nối */ }
      })()
      return { events, pump }
    }
    assert.equal((await fetch(`${t.base}/events`)).status, 401)
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const o2 = await t.as('quan2@doithialo.vn')
    const s = await t.as(SHIPPER1)
    const sc = await open(c), so = await open(o), so2 = await open(o2), ss = await open(s)
    const wait = () => new Promise((r) => setTimeout(r, 120))
    await wait()
    const order = await t.order(c)
    await wait()
    assert.ok(so.events.some((e) => e.type === 'order.created' && e.orderId === order.id), 'quán nhận đơn mới')
    assert.equal(so2.events.length, 0, 'quán khác không nhận gì')
    await act(o, order.id, 'confirm')
    await wait()
    const upd = sc.events.find((e) => e.type === 'order.updated' && e.status === 'confirmed')
    assert.ok(upd && upd.orderId === order.id, 'khách nhận cập nhật trạng thái')
    assert.match(upd.message, /Quán đã nhận đơn/)
    assert.ok(ss.events.some((e) => e.type === 'order.available' && e.orderId === order.id), 'shipper nhận đơn mới vào chợ đơn')
    assert.equal(so2.events.length, 0)
  } finally {
    for (const c of ctrls) c.abort()
    await t.close()
  }
})

test('SSE: shipper chưa nhận đơn vẫn được báo khi đơn trong chợ đơn đổi trạng thái hoặc bị lấy mất', async () => {
  const t = await setupApp()
  const ctrls: AbortController[] = []
  try {
    const open = async (c: Client) => {
      const ctrl = new AbortController()
      ctrls.push(ctrl)
      const r = await fetch(`${t.base}/events`, { headers: { cookie: c.cookie }, signal: ctrl.signal })
      const reader = r.body!.getReader()
      const dec = new TextDecoder()
      const events: any[] = []
      void (async () => {
        try {
          for (;;) {
            const { value, done } = await reader.read()
            if (done) return
            for (const m of dec.decode(value).matchAll(/data: (.*)\n\n/g)) events.push(JSON.parse(m[1]))
          }
        } catch { /* đóng kết nối */ }
      })()
      return events
    }
    const wait = () => new Promise((r) => setTimeout(r, 120))
    const c = await t.as(CUSTOMER)
    const o = await t.as(OWNER1)
    const s1 = await t.as(SHIPPER1)
    const s2 = await t.as('shipper2@doithialo.vn')
    const e1 = await open(s1), e2 = await open(s2)
    await wait()

    const order = await t.order(c)
    assert.equal((await act(o, order.id, 'confirm')).status, 200)
    await wait()
    const poolEvents = (ev: any[]) => ev.filter((e) => e.type === 'pool.changed').length
    assert.equal(poolEvents(e1), 0, 'đơn mới vào chợ đã có order.available, không cần pool.changed')

    assert.equal((await act(o, order.id, 'prepare')).status, 200)
    await wait()
    assert.equal(poolEvents(e1), 1, 'đơn trong chợ chuyển sang đang làm: mọi shipper phải làm mới chợ đơn')
    assert.equal(poolEvents(e2), 1)

    assert.equal((await act(s2, order.id, 'accept')).status, 200)
    await wait()
    assert.equal(poolEvents(e1), 2, 'shipper khác nhận đơn: shipper còn lại phải thấy đơn biến mất')

    // đơn đã có shipper thì không còn là chuyện của chợ đơn
    assert.equal((await act(o, order.id, 'ready')).status, 200)
    await wait()
    assert.equal(poolEvents(e1), 2)

    // quản trị viên hủy đơn khi còn trong chợ đơn (khách chỉ hủy được lúc quán chưa xác nhận, BR08)
    const order2 = await t.order(c)
    assert.equal((await act(o, order2.id, 'confirm')).status, 200)
    await wait()
    const before = poolEvents(e1)
    assert.equal((await act(await t.as(ADMIN), order2.id, 'cancel', { reason: 'Khách gọi hủy' })).status, 200)
    await wait()
    assert.equal(poolEvents(e1), before + 1, 'đơn bị hủy khi còn trong chợ đơn: shipper phải thấy đơn biến mất')
  } finally {
    for (const c of ctrls) c.abort()
    await t.close()
  }
})

test('danh sách đơn: mới nhất ở trên theo ngày đặt, kể cả khi mã đơn không theo thứ tự thời gian', async () => {
  const t = await setupApp({ history: true, live: true })
  try {
    for (const [who, query] of [
      [SHIPPER1, '?status=delivered,delivery_failed,cancelled&pageSize=100'],
      [OWNER1, '?status=delivered,delivery_failed,cancelled,rejected,placed,delivering&pageSize=100'],
      [ADMIN, '?pageSize=100'],
    ] as const) {
      const c = await t.as(who)
      const r = await c.get(`/orders${query}`)
      assert.equal(r.status, 200)
      const times: string[] = r.body.items.map((o: any) => o.createdAt)
      assert.ok(times.length >= 3, `${who} phải có đủ đơn để kiểm tra`)
      assert.deepEqual(times, [...times].sort().reverse(), `${who}: danh sách phải xếp từ mới tới cũ`)
    }
  } finally { await t.close() }
})
