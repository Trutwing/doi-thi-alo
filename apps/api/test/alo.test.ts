import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setupApp, CUSTOMER, ADMIN } from './helpers'
import type { AloChoice } from '@dta/shared'
import { interpret, suggest } from '../src/services/alo'

const input = { areaId: 7, text: 'Cơm tấm dưới 45k', ai: true }

test('Alo chỉ cho khách đã đăng nhập truy vấn và kiểm tra dữ liệu', async () => {
  const t = await setupApp()
  try {
    assert.equal((await t.client().post('/alo',input)).status,401)
    assert.equal((await (await t.as(ADMIN)).post('/alo',input)).status,403)
    const c = await t.as(CUSTOMER)
    assert.equal((await c.post('/alo',{ ...input,text:'' })).status,400)
    assert.equal((await c.post('/alo',{ ...input,areaId:99999 })).status,400)
    assert.equal((await c.post('/alo',{ ...input,customerId:2 })).status,400)
  } finally { await t.close() }
})

test('Alo lọc giá, khoảng cách, quán đóng cửa và giữ ngữ cảnh khi thiếu khóa', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const { body } = await c.post('/alo',input)
    assert.equal(body.source,'Dự phòng')
    assert.ok(body.choices.length)
    for (const item of body.choices) {
      assert.equal(item.restaurant.id,1)
      assert.ok(item.dish.price < 45000 && item.dish.isAvailable)
    }
    const cheaper = await c.post('/alo',{ ...input, previous: input.text, text:'Rẻ hơn?', below:40000 })
    assert.ok(cheaper.body.choices.length)
    for (const item of cheaper.body.choices) assert.ok(item.dish.price < 40000 && item.dish.name.includes('Cơm tấm'))
    const closed = await c.post('/alo',{ areaId:2,text:'Bún bò' })
    assert.ok(closed.body.choices.every((i: {restaurant:{name:string}}) => i.restaurant.name !== 'Bún Bò O Hà'))
    assert.deepEqual((await c.post('/alo',{...input,text:'3 người ăn với 10k'})).body.choices,[])
  } finally { await t.close() }
})

test('Gemini chỉ chọn ID hợp lệ, dự phòng khi lỗi hoặc ID lạ', async () => {
  const t = await setupApp()
  try {
    const local = await suggest(t.ctx,input)
    const id = local.choices[0].dish.id
    const mock = (n: number) => async () => Response.json({ candidates:[{ content:{ parts:[{ text:JSON.stringify([n,n]) }] } }] })
    const ok = await suggest(t.ctx,input,'test',mock(id))
    assert.equal(ok.source,'Gemini')
    assert.deepEqual(ok.choices,[local.choices[0]])
    assert.deepEqual(await suggest(t.ctx,input,'test',mock(-1)),local)
    assert.deepEqual(await suggest(t.ctx,input,'test',async()=>new Response('',{status:429})),local)
    assert.deepEqual(await suggest(t.ctx,input,'test',async()=>{throw Error('offline')}),local)
  } finally { await t.close() }
})

test('Từ khóa khớp nguyên từ và đúng dấu, từ lạ được báo thay vì bị bỏ qua', () => {
  const pool = ['Phở gà', 'Bún bò Huế', 'Trái cây dầm', 'Trà đào', 'Cơm tấm sườn', 'Gà nướng', 'Ngan nướng', 'Nấm nướng bơ tỏi', 'Bánh cuốn nóng'].map((name, id) => ({
    dish: { id, name }, restaurant: { id: 1, name: 'Quán thử' }, distanceKm: 1,
  })) as unknown as AloChoice[]
  const names = (text: string) => interpret(text, pool).matches.map(c => c.dish.name)
  assert.deepEqual(names('phở'), ['Phở gà'])
  assert.deepEqual(names('pho'), ['Phở gà'])
  assert.deepEqual(names('phô mai'), [], 'gõ có dấu "phô" thì không được hiểu là phở')
  assert.deepEqual(names('bơ'), ['Nấm nướng bơ tỏi'], '"bơ" chỉ khớp món có "bơ", không khớp "bò"')
  assert.deepEqual(names('bò'), ['Bún bò Huế'])
  assert.deepEqual(names('tra'), ['Trà đào'], '"tra" không khớp giữa chữ "trái"')
  assert.deepEqual(names('ga'), ['Phở gà', 'Gà nướng'], '"ga" không khớp giữa chữ "ngan"')
  assert.deepEqual(names('sườn'), ['Cơm tấm sườn'], 'từ có trong tên món nhưng không nằm trong danh sách từ khóa vẫn lọc được')
  assert.deepEqual(names('nấm nướng'), ['Nấm nướng bơ tỏi'], 'FILLER không được nuốt chữ "nấm" có dấu')
  assert.deepEqual(names('bánh cuốn nóng'), ['Bánh cuốn nóng'], 'FILLER không được nuốt chữ "nóng"')
  assert.deepEqual(names('cơm tấm dưới 50k'), ['Cơm tấm sườn'])
  assert.deepEqual(names('Hôm nay ăn gì?'), pool.map(c => c.dish.name), 'câu chỉ có từ đệm thì gợi ý chung')
  assert.deepEqual(names('ăn ngan nướng'), ['Ngan nướng'], 'mọi từ khóa đều phải khớp trong cùng một món')
  const noNgan = interpret('ăn ngan nướng', pool.filter(c => c.dish.name !== 'Ngan nướng'))
  assert.deepEqual(noNgan.ignored, ['ngan'], 'từ không có món nào mang tên thì được báo là chưa hiểu')
  assert.deepEqual(noNgan.matches.map(c => c.dish.name), ['Gà nướng', 'Nấm nướng bơ tỏi'])
  const unknown = interpret('hamburger phô mai', pool)
  assert.deepEqual(unknown.matches, [])
  assert.deepEqual(unknown.ignored, ['hamburger', 'phô', 'mai'])
  assert.deepEqual(interpret('pizza dưới 50k', pool).ignored, [], 'từ món quen thuộc nhưng chưa có trong thực đơn thì không báo chưa hiểu')
})

test('Nhóm món nước uống và kiểm tra từ khóa trước khi cắt giá', () => {
  const full = [
    { dish: { id: 1, name: 'Trà đá', price: 5000 }, restaurant: { id: 1, name: 'Cơm Tấm Cô Ba' }, distanceKm: 1.2 },
    { dish: { id: 2, name: 'Trà vải', price: 25000 }, restaurant: { id: 1, name: 'Cơm Tấm Cô Ba' }, distanceKm: 1.2 },
    { dish: { id: 3, name: 'Trứng ốp la', price: 8000 }, restaurant: { id: 1, name: 'Cơm Tấm Cô Ba' }, distanceKm: 1.2 },
  ] as unknown as AloChoice[]
  const categories = new Map([[1, 'Đồ uống'], [2, 'Đồ uống'], [3, 'Món ăn kèm']])
  const under10k = full.filter(c => c.dish.price < 10000)

  const drinks = interpret('nước uống dưới 10000', under10k, { knownPool: full, categories })
  assert.deepEqual(drinks.matches.map(c => c.dish.name), ['Trà đá'])
  assert.deepEqual(drinks.ignored, [])

  const overBudget = interpret('trà vải dưới 10k', under10k, { knownPool: full, categories })
  assert.deepEqual(overBudget.matches, [])
  assert.deepEqual(overBudget.ignored, [], 'từ có trong thực đơn trước khi cắt giá không bị báo chưa hiểu')
})

test('Alo hiểu nước uống, giá 10.000đ và gọi Gemini khi matches rỗng', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    const { body } = await c.post('/alo', { areaId: 7, text: 'hamburger', ai: false })
    assert.deepEqual(body.choices, [])
    assert.deepEqual(body.ignored, ['hamburger'])

    const plain = await c.post('/alo', { areaId: 7, text: 'Cơm tấm dưới 50k', ai: false })
    assert.ok(plain.body.choices.length)
    assert.equal(plain.body.ignored, undefined)

    const drinks = await c.post('/alo', { areaId: 7, text: 'nước uống dưới 10.000đ', ai: false })
    assert.ok(drinks.body.choices.length, 'tìm thấy đồ uống dưới 10.000đ')
    assert.equal(drinks.body.ignored, undefined)
    for (const item of drinks.body.choices) assert.ok(item.dish.price < 10000)

    const anyUnder10k = await suggest(t.ctx, { areaId: 7, text: 'dưới 10.000đ', ai: false })
    assert.ok(anyUnder10k.choices.length)
    for (const item of anyUnder10k.choices) assert.ok(item.dish.price < 10000)

    const pickFirst = async (_url: string | URL | Request, init?: RequestInit) => {
      const payload = JSON.parse(String(init?.body))
      const data = JSON.parse(payload.contents[0].parts[0].text)
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify([data.menu[0][0]]) }] } }] })
    }
    const aiFallback = await suggest(t.ctx, { areaId: 7, text: 'món đặc biệt lạ', ai: true }, 'test', pickFirst)
    assert.equal(aiFallback.source, 'Gemini')
    assert.equal(aiFallback.choices.length, 1)
    assert.equal(aiFallback.ignored, undefined)
  } finally { await t.close() }
})

test('Alo giới hạn 15 lượt mỗi phút và trả mã lỗi RATE_LIMITED', async () => {
  const t = await setupApp()
  try {
    const c = await t.as(CUSTOMER)
    for (let i = 0; i < 15; i++) {
      assert.equal((await c.post('/alo', { areaId: 7, text: 'Cơm tấm', ai: false })).status, 200)
    }
    const blocked = await c.post('/alo', { areaId: 7, text: 'Cơm tấm', ai: false })
    assert.equal(blocked.status, 429)
    assert.equal(blocked.body.error.code, 'RATE_LIMITED')
  } finally { await t.close() }
})
