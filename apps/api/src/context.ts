import { afterCommit, type Db } from './db/connection'
import type { Config } from './config'
import type { Clock } from './domain/clock'
import { EventBus } from './events/eventBus'
import { SseHub } from './events/sseHub'
import { MockGatewayAdapter, type PaymentGateway } from './domain/payment'
import { attachAudit } from './events/auditSubscriber'

/** Mọi thứ dịch vụ cần, tạo một lần ở app.ts rồi truyền xuống (tiêm phụ thuộc, không dùng biến toàn cục). */
export interface Ctx {
  db: Db
  clock: Clock
  config: Config
  bus: EventBus
  sse: SseHub
  gateway: PaymentGateway
}

export function createCtx(opts: { db: Db; clock: Clock; config: Config; gateway?: PaymentGateway }): Ctx {
  const bus = new EventBus((fn) => afterCommit(opts.db, fn))
  const sse = new SseHub(opts.db, opts.clock)
  const ctx: Ctx = { db: opts.db, clock: opts.clock, config: opts.config, bus, sse, gateway: opts.gateway ?? new MockGatewayAdapter() }
  attachAudit(ctx)
  sse.attach(bus)
  return ctx
}
