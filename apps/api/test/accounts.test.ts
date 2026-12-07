import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ADMIN, CUSTOMER, OWNER1, assertError, setupApp, rows } from './helpers'

const NEW_USER = { name: 'Lê Hoàng Nam', email: 'nam@example.com', phone: '0988777666', password: 'Matkhau123' }

test('đăng ký khách: tạo tài khoản, đăng nhập luôn và không lưu mật khẩu dạng thô (NFR03)', async () => {
  const t = await setupApp()
  try {
    const c = t.client()
    const r = await c.post('/auth/register', NEW_USER)
    assert.equal(r.status, 201)
    assert.equal(r.body.user.role, 'customer')
    assert.ok(c.cookie.startsWith('dta_token='))
    assert.ok(/httponly/i.test(r.headers.getSetCookie().join(';')), 'cookie phải httpOnly')
    const [row] = rows<{ password_hash: string }>(t.db, 'select password_hash from users where email = ?', NEW_USER.email)
    assert.ok(row.password_hash.startsWith('$2'), 'mật khẩu phải được băm bằng bcrypt')
    assert.notEqual(row.password_hash, NEW_USER.password)
    assert.equal((await c.get('/auth/me')).body.user.email, NEW_USER.email)
    assert.equal((await c.get('/auth/session')).body.user.email, NEW_USER.email)
    const guest = t.client()
    const g = await guest.get('/auth/session')
    assert.equal(g.status, 200, 'khách vãng lai không bị 401 khi hỏi phiên')
    assert.equal(g.body.user, null)
  } finally { await t.close() }
})

test('BR15: email và số điện thoại không được trùng', async () => {
  const t = await setupApp()
  try {
    const c = t.client()
    assertError(await c.post('/auth/register', { ...NEW_USER, email: CUSTOMER }), 409, 'CONFLICT', 'BR15')
    const r = await c.post('/auth/register', { ...NEW_USER, phone: '0901234502' })
    assertError(r, 409, 'CONFLICT', 'BR15')
    assert.ok(r.body.error.fields.phone)
    // email trùng nhưng khác hoa thường vẫn bị chặn
    assertError(await c.post('/auth/register', { ...NEW_USER, email: CUSTOMER.toUpperCase() }), 409, 'CONFLICT', 'BR15')
    // admin tạo tài khoản cũng bị chặn
    const a = await t.as(ADMIN)
    assertError(await a.post('/admin/users', { ...NEW_USER, email: CUSTOMER, role: 'shipper' }), 409, 'CONFLICT', 'BR15')
  } finally { await t.close() }
})

test('kiểm tra dữ liệu đăng ký trả lỗi theo từng ô, bằng tiếng Việt', async () => {
  const t = await setupApp()
  try {
    const r = await t.client().post('/auth/register', { name: 'A', email: 'khong-phai-email', phone: '123', password: 'abc' })
    assertError(r, 400, 'VALIDATION')
    for (const f of ['name', 'email', 'phone', 'password']) assert.ok(r.body.error.fields[f], `thiếu lỗi cho ô ${f}`)
    assert.match(r.body.error.fields.phone, /10 số/)
    assertError(await t.client().post('/auth/register', { ...NEW_USER, password: 'chicoChuCai' }), 400, 'VALIDATION')
  } finally { await t.close() }
})

test('đăng nhập bằng email hoặc số điện thoại; sai mật khẩu và tài khoản lạ cùng một thông báo', async () => {
  const t = await setupApp()
  try {
    const c = t.client()
    assert.equal((await c.post('/auth/login', { identifier: '0901234502', password: 'Alo@12345' })).status, 200)
    const wrong = await t.client().post('/auth/login', { identifier: CUSTOMER, password: 'saimatkhau1' })
    const ghost = await t.client().post('/auth/login', { identifier: 'khongco@example.com', password: 'saimatkhau1' })
    assertError(wrong, 401, 'UNAUTHENTICATED')
    assertError(ghost, 401, 'UNAUTHENTICATED')
    assert.equal(wrong.body.error.message, ghost.body.error.message)
    // đăng xuất xóa phiên
    await c.post('/auth/logout')
    assertError(await c.get('/auth/me'), 401, 'UNAUTHENTICATED')
  } finally { await t.close() }
})

test('đăng nhập sai quá 10 lần bị giới hạn', async () => {
  const t = await setupApp()
  try {
    const c = t.client()
    for (let i = 0; i < 10; i++) assert.equal((await c.post('/auth/login', { identifier: CUSTOMER, password: 'saimatkhau1' })).status, 401)
    assertError(await c.post('/auth/login', { identifier: CUSTOMER, password: 'Alo@12345' }), 429, 'RATE_LIMITED')
  } finally { await t.close() }
})

test('FR23: khóa tài khoản có hiệu lực ngay, kể cả phiên đang đăng nhập; không tự khóa mình', async () => {
  const t = await setupApp()
  try {
    const cust = await t.as(CUSTOMER)
    const admin = await t.as(ADMIN)
    const id = t.userId(CUSTOMER)
    assert.equal((await cust.get('/auth/me')).status, 200)
    assert.equal((await admin.post(`/admin/users/${id}/lock`)).body.isLocked, true)
    assertError(await cust.get('/auth/me'), 401, 'UNAUTHENTICATED')
    assertError(await t.client().post('/auth/login', { identifier: CUSTOMER, password: 'Alo@12345' }), 403, 'FORBIDDEN')
    await admin.post(`/admin/users/${id}/unlock`)
    assert.equal((await t.client().post('/auth/login', { identifier: CUSTOMER, password: 'Alo@12345' })).status, 200)
    assertError(await admin.post(`/admin/users/${t.userId(ADMIN)}/lock`), 422, 'BUSINESS_RULE')
    assertError(await admin.patch(`/admin/users/${t.userId(ADMIN)}`, { role: 'customer' }), 422, 'BUSINESS_RULE')
  } finally { await t.close() }
})

test('FR14: đăng ký quán tạo chủ quán và quán ở trạng thái chờ duyệt', async () => {
  const t = await setupApp()
  try {
    const c = t.client()
    const r = await c.post('/auth/register-restaurant', {
      ...NEW_USER, restaurant: { name: 'Quán Nhà Nam', description: 'Cơm nhà nấu', street: '10 Nguyễn Trãi', areaId: 1, phone: '0283333444', cuisine: 'rice', openTime: '08:00', closeTime: '21:00', deliveryRadiusKm: 5, prepMinutes: 15 },
    })
    assert.equal(r.status, 201)
    assert.equal(r.body.user.role, 'restaurant')
    assert.ok(r.body.user.restaurantId)
    const me = await c.get('/restaurant/me')
    assert.equal(me.body.status, 'pending')
  } finally { await t.close() }
})

test('FR03: đổi hồ sơ, trùng số điện thoại bị chặn (BR15), đổi mật khẩu', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    assert.equal((await c.patch('/me', { name: 'Trần Quốc Bảo B' })).body.user.name, 'Trần Quốc Bảo B')
    assertError(await c.patch('/me', { phone: '0901234501' }), 409, 'CONFLICT', 'BR15')
    assertError(await c.post('/me/password', { currentPassword: 'saimatkhau1', newPassword: 'Moimatkhau1' }), 400, 'VALIDATION')
    assert.equal((await c.post('/me/password', { currentPassword: 'Alo@12345', newPassword: 'Moimatkhau1' })).status, 204)
    assert.equal((await t.client().post('/auth/login', { identifier: CUSTOMER, password: 'Moimatkhau1' })).status, 200)
  } finally { await t.close() }
})

test('FR03: sổ địa chỉ, địa chỉ đầu tiên là mặc định, người khác không sửa được (NFR04)', async () => {
  const t = await setupApp()
  try {
    const c = t.client()
    await c.post('/auth/register', NEW_USER)
    const a1 = await c.post('/me/addresses', { label: 'Nhà', recipientName: 'Nam', phone: '0988777666', street: '12 Lê Lợi', areaId: 1 })
    assert.equal(a1.status, 201)
    assert.equal(a1.body.isDefault, true)
    const a2 = await c.post('/me/addresses', { label: 'Công ty', recipientName: 'Nam', phone: '0988777666', street: '99 Hai Bà Trưng', areaId: 2, isDefault: true })
    assert.equal(a2.body.isDefault, true)
    const list = (await c.get('/me/addresses')).body
    assert.equal(list.filter((x: { isDefault: boolean }) => x.isDefault).length, 1)
    assert.equal(list[0].id, a2.body.id)
    const other = await t.as(CUSTOMER)
    assertError(await other.patch(`/me/addresses/${a1.body.id}`, { label: 'Hack' }), 404, 'NOT_FOUND')
    assertError(await other.del(`/me/addresses/${a1.body.id}`), 404, 'NOT_FOUND')
    assert.equal((await c.del(`/me/addresses/${a2.body.id}`)).status, 204)
    assert.equal((await c.get('/me/addresses')).body[0].isDefault, true, 'xóa địa chỉ mặc định thì địa chỉ còn lại thành mặc định')
  } finally { await t.close() }
})

test('BR01: khách vãng lai chỉ được xem, đặt món cần đăng nhập và đúng vai trò khách', async () => {
  const t = await setupApp()
  try {
    const guest = t.client()
    assert.equal((await guest.get('/restaurants')).status, 200)
    assert.equal((await guest.get('/restaurants/1')).status, 200)
    const body = { restaurantId: 1, items: [{ dishId: 1, quantity: 1 }], addressId: 1, paymentMethod: 'cod' }
    assertError(await guest.post('/orders/quote', body), 401, 'UNAUTHENTICATED', 'BR01')
    assertError(await guest.post('/orders', body), 401, 'UNAUTHENTICATED', 'BR01')
    assertError(await guest.get('/orders'), 401, 'UNAUTHENTICATED')
    const owner = await t.as(OWNER1)
    assertError(await owner.post('/orders', body), 403, 'FORBIDDEN')
  } finally { await t.close() }
})

test('NFR04: phân quyền theo vai trò', async () => {
  const t = await setupApp()
  try {
    const cust = await t.as(CUSTOMER)
    assertError(await cust.get('/admin/users'), 403, 'FORBIDDEN')
    assertError(await cust.get('/restaurant/me'), 403, 'FORBIDDEN')
    assertError(await cust.get('/shipper/pool'), 403, 'FORBIDDEN')
    assertError(await t.client().get('/admin/users'), 401, 'UNAUTHENTICATED')
    const owner = await t.as(OWNER1)
    assertError(await owner.get('/admin/stats'), 403, 'FORBIDDEN')
    assertError(await owner.get('/me/addresses'), 403, 'FORBIDDEN')
  } finally { await t.close() }
})
