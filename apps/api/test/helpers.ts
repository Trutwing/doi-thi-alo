import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { createApp } from '../src/app'
import { loadConfig } from '../src/config'
import { openDb, get, all, run, type Db } from '../src/db/connection'
import { seedDatabase } from '../src/db/seed'
import { FakeClock } from '../src/domain/clock'
import { resetLoginLimiter } from '../src/services/authService'
import { runExpiry } from '../src/services/orderService'
import { DEMO_PASSWORD } from '@dta/shared'

export interface Res<T = any> { status: number; body: T; headers: Headers }

export class Client {
  cookie = ''
  constructor(private base: string) {}
  async req<T = any>(method: string, path: string, body?: unknown): Promise<Res<T>> {
    const r = await fetch(this.base + path, {
      method,
      headers: { 'content-type': 'application/json', ...(this.cookie ? { cookie: this.cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    const set = r.headers.getSetCookie?.() ?? []
    for (const c of set) {
      const kv = c.split(';')[0]
      if (kv.endsWith('=')) this.cookie = ''
      else this.cookie = kv
    }
    const text = await r.text()
    let parsed: unknown = text
    try { parsed = text ? JSON.parse(text) : null } catch { /* csv hoặc rỗng */ }
    return { status: r.status, body: parsed as T, headers: r.headers }
  }
  get = <T = any>(p: string) => this.req<T>('GET', p)
  post = <T = any>(p: string, b?: unknown) => this.req<T>('POST', p, b ?? {})
  patch = <T = any>(p: string, b?: unknown) => this.req<T>('PATCH', p, b ?? {})
  del = <T = any>(p: string) => this.req<T>('DELETE', p)
  async login(email: string, password = DEMO_PASSWORD) {
    const r = await this.post('/auth/login', { identifier: email, password })
    assert.equal(r.status, 200, `đăng nhập ${email} phải thành công: ${JSON.stringify(r.body)}`)
    return r.body.user
  }
}

export interface TestApp {
  db: Db
  clock: FakeClock
  base: string
  ctx: ReturnType<typeof createApp>['ctx']
  client: () => Client
  as: (email: string) => Promise<Client>
  close: () => Promise<void>
  expire: () => number
  userId: (email: string) => number
  dish: (restaurantId: number, name: string) => number
  /** tạo đơn nhanh bằng API; trả về OrderDto */
  order: (c: Client, opts?: { restaurantId?: number; dishes?: [string, number][]; addressId?: number; method?: 'cod' | 'online'; promoCode?: string }) => Promise<any>
}

export const NOON = '2026-12-04T05:00:00Z' // 12:00 giờ Việt Nam, mọi quán (trừ Bún Bò O Hà) đang mở

export async function setupApp(opts: { history?: boolean; live?: boolean } = {}): Promise<TestApp> {
  resetLoginLimiter()
  const db = openDb(':memory:')
  const clock = new FakeClock(NOON)
  const config = loadConfig({ NODE_ENV: 'test' } as NodeJS.ProcessEnv, [])
  seedDatabase(db, { now: clock.now(), bcryptCost: 4, history: opts.history ?? false, live: opts.live ?? false })
  const { app, ctx } = createApp({ db, config, clock })
  const server = app.listen(0)
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
  const t: TestApp = {
    db, clock, base, ctx,
    client: () => new Client(base),
    as: async (email) => { const c = new Client(base); await c.login(email); return c },
    close: () => new Promise((res) => { ctx.sse.closeAll(); server.closeAllConnections?.(); server.close(() => res()) }),
    expire: () => runExpiry(ctx),
    userId: (email) => get<{ id: number }>(db, 'select id from users where email = ?', email)!.id,
    dish: (rid, name) => get<{ id: number }>(db, 'select id from dishes where restaurant_id = ? and name = ? and deleted_at is null', rid, name)!.id,
    order: async (c, o = {}) => {
      const rid = o.restaurantId ?? 1
      const dishes = o.dishes ?? [['Cơm tấm sườn bì chả', 2]]
      const addressId = o.addressId ?? get<{ id: number }>(db, 'select a.id from addresses a join users u on u.id = a.user_id where a.is_default = 1 and u.email = ?', 'khach2@doithialo.vn')!.id
      const r = await c.post('/orders', {
        restaurantId: rid, addressId, paymentMethod: o.method ?? 'cod', promoCode: o.promoCode,
        items: dishes.map(([n, q]) => ({ dishId: t.dish(rid, n), quantity: q })),
      })
      assert.equal(r.status, 201, `tạo đơn phải thành công: ${JSON.stringify(r.body)}`)
      return r.body
    },
  }
  return t
}

export const rows = <T>(db: Db, sql: string, ...p: (string | number)[]) => all<T>(db, sql, ...p)
export const exec = (db: Db, sql: string, ...p: (string | number)[]) => run(db, sql, ...p)

/** Khách 2 (Trần Quốc Bảo) ở Quận 8, gần quán số 1 (Cơm Tấm Cô Ba). */
export const CUSTOMER = 'khach2@doithialo.vn'
export const OWNER1 = 'quan1@doithialo.vn'
export const SHIPPER1 = 'shipper1@doithialo.vn'
export const ADMIN = 'admin@doithialo.vn'

export function assertError(r: Res, status: number, code: string, rule?: string) {
  assert.equal(r.status, status, `mong đợi HTTP ${status}, nhận ${r.status}: ${JSON.stringify(r.body)}`)
  assert.equal(r.body?.error?.code, code, JSON.stringify(r.body))
  if (rule) assert.equal(r.body.error.rule, rule, JSON.stringify(r.body))
  assert.ok(typeof r.body.error.message === 'string' && r.body.error.message.length > 3)
}
