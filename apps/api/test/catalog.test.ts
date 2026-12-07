import { test } from 'node:test'
import assert from 'node:assert/strict'
import { calcDeliveryFee } from '@dta/shared'
import { ADMIN, CUSTOMER, OWNER1, assertError, setupApp } from './helpers'

const NEW_RESTAURANT = {
  name: 'Quán Nhà Nam', email: 'nam@example.com', phone: '0988777666', password: 'Matkhau123',
  restaurant: { name: 'Quán Nhà Nam', description: 'Cơm nhà nấu', street: '10 Nguyễn Trãi', areaId: 1, phone: '0283333444', cuisine: 'rice', openTime: '08:00', closeTime: '21:00', deliveryRadiusKm: 5, prepMinutes: 15 },
}

test('BR02: quán chỉ hiện công khai sau khi admin duyệt', async () => {
  const t = await setupApp()
  try {
    const owner = t.client()
    const reg = await owner.post('/auth/register-restaurant', NEW_RESTAURANT)
    const id = reg.body.user.restaurantId
    const guest = t.client()
    const names = async () => (await guest.get('/restaurants?pageSize=50')).body.items.map((r: { name: string }) => r.name)
    assert.ok(!(await names()).includes('Quán Nhà Nam'))
    assertError(await guest.get(`/restaurants/${id}`), 404, 'NOT_FOUND')
    // chủ quán và admin xem được dù chưa duyệt
    assert.equal((await owner.get(`/restaurants/${id}`)).status, 200)
    const admin = await t.as(ADMIN)
    assert.equal((await admin.get(`/restaurants/${id}`)).status, 200)
    // quán chưa duyệt không đặt được món
    const cust = await t.as(CUSTOMER)
    assertError(await cust.post('/orders/quote', { restaurantId: id, items: [{ dishId: 1, quantity: 1 }], addressId: 3 }), 404, 'NOT_FOUND')
    // duyệt xong thì hiện
    assert.equal((await admin.post(`/admin/restaurants/${id}/approve`)).body.status, 'approved')
    assert.ok((await names()).includes('Quán Nhà Nam'))
    // tạm ngưng thì biến mất, cần lý do
    assertError(await admin.post(`/admin/restaurants/${id}/suspend`, {}), 400, 'VALIDATION')
    await admin.post(`/admin/restaurants/${id}/suspend`, { reason: 'Khách phản ánh vệ sinh' })
    assert.ok(!(await names()).includes('Quán Nhà Nam'))
  } finally { await t.close() }
})

test('FR24: từ chối quán cần lý do, quán bị từ chối thấy lý do', async () => {
  const t = await setupApp()
  try {
    const owner = t.client()
    const id = (await owner.post('/auth/register-restaurant', NEW_RESTAURANT)).body.user.restaurantId
    const admin = await t.as(ADMIN)
    assertError(await admin.post(`/admin/restaurants/${id}/reject`, { reason: 'x' }), 400, 'VALIDATION')
    await admin.post(`/admin/restaurants/${id}/reject`, { reason: 'Thiếu giấy phép kinh doanh' })
    const me = await owner.get('/restaurant/me')
    assert.equal(me.body.status, 'rejected')
    assert.equal(me.body.rejectReason, 'Thiếu giấy phép kinh doanh')
    const pending = (await admin.get('/admin/restaurants?status=pending')).body
    assert.ok(pending.every((r: { status: string }) => r.status === 'pending'))
  } finally { await t.close() }
})

test('FR04: tìm quán và món không phân biệt dấu, kèm món trùng từ khóa', async () => {
  const t = await setupApp()
  try {
    const c = t.client()
    const pho = (await c.get('/restaurants?q=pho')).body.items.map((r: { name: string }) => r.name)
    assert.ok(pho.includes('Phở Hẻm 24'))
    const suon = (await c.get('/restaurants?q=' + encodeURIComponent('sườn'))).body.items
    const comTam = suon.find((r: { name: string }) => r.name === 'Cơm Tấm Cô Ba')
    assert.ok(comTam?.matchedDishes?.length > 0)
    const byDish = (await c.get('/restaurants?q=tra%20sua')).body.items
    assert.ok(byDish.some((r: { name: string }) => r.name === 'Trà Sữa Mây'))
    assert.equal((await c.get('/restaurants?cuisine=veg')).body.items[0].name, 'Bếp Chay An Lạc')
    assert.equal((await c.get('/restaurants?q=zzzkhongco')).body.total, 0)
    // ký tự đặc biệt của LIKE không làm hỏng truy vấn
    assert.equal((await c.get('/restaurants?q=' + encodeURIComponent('%'))).body.total, 0)
    assertError(await c.get('/restaurants?cuisine=pizza'), 400, 'VALIDATION')
  } finally { await t.close() }
})

test('FR04, BR04: lọc quán đang mở, quán đóng cửa không xuất hiện khi lọc', async () => {
  const t = await setupApp()
  try {
    const c = t.client()
    const noon = (await c.get('/restaurants?openNow=true&pageSize=50')).body.items.map((r: { name: string }) => r.name)
    assert.ok(noon.includes('Cơm Tấm Cô Ba'))
    assert.ok(!noon.includes('Bún Bò O Hà'), 'Bún Bò O Hà chỉ bán 05:30 đến 11:30')
    t.clock.set('2026-12-04T16:30:00Z') // 23:30 giờ Việt Nam
    assert.equal((await c.get('/restaurants?openNow=true')).body.total, 0)
    const all = (await c.get('/restaurants?pageSize=50')).body.items
    assert.ok(all.every((r: { isOpenNow: boolean }) => r.isOpenNow === false))
  } finally { await t.close() }
})

test('BR13: phí giao tính theo khoảng cách và hiện trước khi đặt', async () => {
  const t = await setupApp()
  try {
    const list = (await t.client().get('/restaurants?deliverAreaId=7&pageSize=50')).body.items
    const near = list.find((r: { id: number }) => r.id === 1)
    assert.equal(near.deliverable, true)
    assert.equal(near.deliveryFee, calcDeliveryFee(near.distanceKm))
    assert.equal(near.deliveryFee, 15000)
    const far = list.filter((r: { deliverable: boolean }) => r.deliverable === false)
    assert.ok(far.length > 0, 'phải có quán ngoài bán kính giao')
    for (const r of far) assert.ok(r.distanceKm > r.deliveryRadiusKm)
    // quán ngoài bán kính xếp cuối
    const firstFar = list.findIndex((r: { deliverable: boolean }) => r.deliverable === false)
    assert.ok(list.slice(firstFar).every((r: { deliverable: boolean }) => r.deliverable === false))
    // báo giá khớp công thức
    const c = await t.as(CUSTOMER)
    const addr = (await c.get('/me/addresses')).body[0]
    const q = await c.post('/orders/quote', { restaurantId: 1, addressId: addr.id, items: [{ dishId: t.dish(1, 'Cơm tấm sườn nướng'), quantity: 1 }] })
    assert.equal(q.status, 200)
    assert.equal(q.body.deliveryFee, calcDeliveryFee(q.body.distanceKm))
    assert.equal(q.body.total, q.body.subtotal + q.body.deliveryFee - q.body.discount)
  } finally { await t.close() }
  assert.equal(calcDeliveryFee(0), 15000)
  assert.equal(calcDeliveryFee(2), 15000)
  assert.equal(calcDeliveryFee(2.1), 20000)
  assert.equal(calcDeliveryFee(4.6), 30000)
})

test('BR17: tên danh mục và tên món không trùng (không phân biệt hoa thường và dấu)', async () => {
  const t = await setupApp()
  try {
    const o = await t.as(OWNER1)
    assertError(await o.post('/restaurant/categories', { name: 'CƠM TẤM' }), 409, 'CONFLICT', 'BR17')
    assertError(await o.post('/restaurant/categories', { name: 'com tam' }), 409, 'CONFLICT', 'BR17')
    const cat = await o.post('/restaurant/categories', { name: 'Món mới' })
    assert.equal(cat.status, 201)
    const menu = (await o.get('/restaurant/menu')).body
    const comTam = menu.find((c: { name: string }) => c.name === 'Cơm tấm')
    const dish = { categoryId: comTam.id, name: 'Cơm Tấm Sườn Nướng', price: 40000, artKind: 'rice' }
    assertError(await o.post('/restaurant/dishes', dish), 409, 'CONFLICT', 'BR17')
    // cùng tên ở danh mục khác thì được
    assert.equal((await o.post('/restaurant/dishes', { ...dish, categoryId: cat.body.id })).status, 201)
    // đổi tên trùng cũng bị chặn
    const d = comTam.dishes.find((x: { name: string }) => x.name === 'Cơm tấm gà nướng')
    assertError(await o.patch(`/restaurant/dishes/${d.id}`, { name: 'Cơm tấm sườn bì chả' }), 409, 'CONFLICT', 'BR17')
    assertError(await o.patch(`/restaurant/categories/${cat.body.id}`, { name: 'Món thêm' }), 409, 'CONFLICT', 'BR17')
    // quán khác có thể dùng cùng tên
    const o2 = await t.as('quan2@doithialo.vn')
    assert.equal((await o2.post('/restaurant/categories', { name: 'Cơm tấm' })).status, 201)
  } finally { await t.close() }
})

test('FR16: sửa món, ẩn món hết hàng, xóa mềm, không động vào món của quán khác (NFR04)', async () => {
  const t = await setupApp()
  try {
    const o = await t.as(OWNER1)
    const id = t.dish(1, 'Cơm tấm sườn nướng')
    const r = await o.patch(`/restaurant/dishes/${id}`, { price: 42000, isAvailable: false })
    assert.equal(r.body.price, 42000)
    assert.equal(r.body.isAvailable, false)
    const o2 = await t.as('quan2@doithialo.vn')
    assertError(await o2.patch(`/restaurant/dishes/${id}`, { price: 1000 }), 404, 'NOT_FOUND')
    assertError(await o2.del(`/restaurant/dishes/${id}`), 404, 'NOT_FOUND')
    assert.equal((await o.del(`/restaurant/dishes/${id}`)).status, 204)
    const detail = (await t.client().get('/restaurants/1')).body
    assert.ok(!detail.menu.flatMap((c: { dishes: { name: string }[] }) => c.dishes).some((d: { name: string }) => d.name === 'Cơm tấm sườn nướng'))
    // danh mục còn món thì không xóa được
    const menu = (await o.get('/restaurant/menu')).body
    assertError(await o.del(`/restaurant/categories/${menu[0].id}`), 422, 'BUSINESS_RULE')
    assertError(await o.post('/restaurant/dishes', { categoryId: menu[0].id, name: 'Món rẻ', price: 500, artKind: 'rice' }), 400, 'VALIDATION')
    // danh mục từng có món (đã xóa mềm) vẫn xóa được, và tạo lại cùng tên được (BR17 chỉ tính danh mục còn dùng)
    const tmp = (await o.post('/restaurant/categories', { name: 'Món thử' })).body
    const dish = await o.post('/restaurant/dishes', { categoryId: tmp.id, name: 'Món thử một', price: 30000, artKind: 'rice' })
    assert.equal(dish.status, 201)
    assert.equal((await o.del(`/restaurant/dishes/${dish.body.id}`)).status, 204)
    assert.equal((await o.del(`/restaurant/categories/${tmp.id}`)).status, 204)
    assert.ok(!(await o.get('/restaurant/menu')).body.some((c: { id: number }) => c.id === tmp.id))
    assertError(await o.patch(`/restaurant/categories/${tmp.id}`, { name: 'Đã xóa' }), 404, 'NOT_FOUND')
    assert.equal((await o.post('/restaurant/categories', { name: 'Món thử' })).status, 201)
  } finally { await t.close() }
})

test('FR15: chủ quán sửa thông tin và bật tắt mở cửa; quán tắt thì không đặt được (BR04)', async () => {
  const t = await setupApp()
  try {
    const o = await t.as(OWNER1)
    const r = await o.patch('/restaurant/me', { prepMinutes: 20, isOpen: false })
    assert.equal(r.body.prepMinutes, 20)
    assert.equal((await t.client().get('/restaurants/1')).body.isOpenNow, false)
    const c = await t.as(CUSTOMER)
    const addr = (await c.get('/me/addresses')).body[0]
    assertError(await c.post('/orders/quote', { restaurantId: 1, addressId: addr.id, items: [{ dishId: t.dish(1, 'Cơm tấm sườn nướng'), quantity: 1 }] }), 422, 'BUSINESS_RULE', 'BR04')
    assertError(await o.patch('/restaurant/me', { openTime: '8h sáng' }), 400, 'VALIDATION')
  } finally { await t.close() }
})

test('BR16: mã khuyến mãi duy nhất, không phân biệt hoa thường; mã đã dùng không xóa được (FR25)', async () => {
  const t = await setupApp()
  try {
    const a = await t.as(ADMIN)
    const promo = { code: 'newyear', description: 'Mừng năm mới', type: 'percent', value: 20, maxDiscount: 40000, minOrder: 50000, usageLimit: 100, startsAt: '2026-12-01T00:00:00.000Z', expiresAt: '2027-01-31T00:00:00.000Z', active: true }
    const r = await a.post('/admin/promotions', promo)
    assert.equal(r.status, 201)
    assert.equal(r.body.code, 'NEWYEAR')
    assertError(await a.post('/admin/promotions', { ...promo, code: 'NEWYEAR' }), 409, 'CONFLICT', 'BR16')
    assertError(await a.post('/admin/promotions', { ...promo, code: 'NewYear' }), 409, 'CONFLICT', 'BR16')
    assertError(await a.post('/admin/promotions', { ...promo, code: 'OVER', value: 150 }), 400, 'VALIDATION')
    assertError(await a.post('/admin/promotions', { ...promo, code: 'LATE', expiresAt: '2026-11-01T00:00:00.000Z' }), 400, 'VALIDATION')
    assertError(await a.patch(`/admin/promotions/${r.body.id}`, { ...promo, code: 'ALO10' }), 409, 'CONFLICT', 'BR16')
    assert.equal((await a.patch(`/admin/promotions/${r.body.id}`, { ...promo, value: 25 })).body.value, 25)
    assert.equal((await a.del(`/admin/promotions/${r.body.id}`)).status, 204)
    const used = (await a.get('/admin/promotions')).body.find((p: { code: string }) => p.code === 'HETLUOT')
    assertError(await a.del(`/admin/promotions/${used.id}`), 422, 'BUSINESS_RULE')
    // đơn hủy trả lại lượt dùng nhưng vẫn tham chiếu mã: xóa phải báo 422 chứ không được lỗi 500
    const c = await t.as(CUSTOMER)
    const o = await t.order(c, { dishes: [['Cơm tấm sườn bì chả', 3]], promoCode: 'ALO10' })
    assert.equal((await c.post(`/orders/${o.id}/actions/cancel`, {})).status, 200)
    const alo = (await a.get('/admin/promotions')).body.find((p: { code: string }) => p.code === 'ALO10')
    assert.equal(alo.usedCount, 0)
    assertError(await a.del(`/admin/promotions/${alo.id}`), 422, 'BUSINESS_RULE')
  } finally { await t.close() }
})

test('khuyến mãi công khai chỉ gồm mã còn hiệu lực và còn lượt', async () => {
  const t = await setupApp()
  try {
    const codes = (await t.client().get('/promotions/active')).body.map((p: { code: string }) => p.code)
    for (const c of ['ALO10', 'FREESHIP', 'GIAM20K', 'SINHVIEN']) assert.ok(codes.includes(c), c)
    assert.ok(!codes.includes('CHAOHE'), 'mã hết hạn không hiện')
    assert.ok(!codes.includes('HETLUOT'), 'mã hết lượt không hiện')
  } finally { await t.close() }
})

test('dữ liệu chung: khu vực và loại món', async () => {
  const t = await setupApp()
  try {
    const c = t.client()
    assert.equal((await c.get('/areas')).body.length, 13)
    assert.equal((await c.get('/cuisines')).body.length, 8)
    assertError(await c.get('/khong-co'), 404, 'NOT_FOUND')
    assertError(await c.get('/restaurants/abc'), 404, 'NOT_FOUND')
  } finally { await t.close() }
})
