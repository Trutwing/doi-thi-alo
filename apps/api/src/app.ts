import { aloRoutes } from './routes/alo'
import fs from 'node:fs'
import path from 'node:path'
import cors from 'cors'
import express from 'express'
import type { Config } from './config'
import { WEB_DIST } from './config'
import { createCtx, type Ctx } from './context'
import type { Db } from './db/connection'
import type { Clock } from './domain/clock'
import { systemClock } from './domain/clock'
import type { PaymentGateway } from './domain/payment'
import { attachViewer } from './middleware/auth'
import { errorHandler, notFoundHandler } from './middleware/errorHandler'
import { adminRoutes } from './routes/admin'
import { authRoutes } from './routes/auth'
import { eventRoutes } from './routes/events'
import { orderRoutes } from './routes/orders'
import { restaurantPortalRoutes, shipperRoutes } from './routes/portals'
import { publicRoutes } from './routes/public'

export interface AppDeps { db: Db; config: Config; clock?: Clock; gateway?: PaymentGateway }

export function createApp(deps: AppDeps): { app: express.Express; ctx: Ctx } {
  const ctx = createCtx({ db: deps.db, config: deps.config, clock: deps.clock ?? systemClock, gateway: deps.gateway })
  const app = express()
  app.disable('x-powered-by')
  app.set('trust proxy', 'loopback')
  if (deps.config.corsOrigin) app.use(cors({ origin: deps.config.corsOrigin, credentials: true }))
  app.use(express.json({ limit: '100kb' }))
  app.use((_req, res, next) => {
    res.set({ 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin', 'X-Frame-Options': 'DENY' })
    next()
  })

  // Chuỗi trách nhiệm: attachViewer -> requireAuth/requireRole -> validate -> handler -> errorHandler
  const api = express.Router()
  // Giờ của máy chủ theo đồng hồ của ứng dụng: giao diện dùng để đếm ngược đúng dù đồng hồ máy khách lệch.
  api.use((_req, res, next) => { res.set('X-Server-Time', ctx.clock.now().toISOString()); next() })
  api.use(attachViewer(ctx))
  api.use(aloRoutes(ctx))
  api.use(publicRoutes(ctx))
  api.use(authRoutes(ctx))
  api.use(orderRoutes(ctx))
  api.use(restaurantPortalRoutes(ctx))
  api.use(shipperRoutes(ctx))
  api.use(adminRoutes(ctx))
  api.use(eventRoutes(ctx))
  api.use(notFoundHandler)
  app.use('/api', api)

  // Chạy thật: Express phục vụ luôn bản build của giao diện (SPA, mọi đường dẫn ngoài /api trả về index.html)
  const index = path.join(WEB_DIST, 'index.html')
  if (deps.config.serveStatic && fs.existsSync(index)) {
    // file trong /assets có hash trong tên nên giữ lâu được; index.html thì luôn hỏi lại để nhận bản build mới
    app.use('/assets', express.static(path.join(WEB_DIST, 'assets'), { immutable: true, maxAge: '1y' }))
    app.use(express.static(WEB_DIST, { index: false, maxAge: '1h' }))
    app.use((req, res, next) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') return next()
      if (path.extname(req.path)) return res.status(404).type('text').send('Không tìm thấy tệp.') // tệp thiếu thì báo 404, không trả trang chủ
      res.set('Cache-Control', 'no-cache').sendFile(index)
    })
  }
  app.use(errorHandler)
  return { app, ctx }
}
