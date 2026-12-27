import { test } from 'node:test'
import assert from 'node:assert/strict'
import { setupApp, CUSTOMER, ADMIN } from './helpers'
import { suggest } from '../src/services/alo'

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
