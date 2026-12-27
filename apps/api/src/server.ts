import { existsSync } from 'node:fs'
import { API_ROOT } from './config'
import { createApp } from './app'
import { ShiftedClock, systemClock } from './domain/clock'
import { loadConfig } from './config'
import { isEmptyDb, openDb } from './db/connection'
import { seedDatabase } from './db/seed'
import { startBackups } from './jobs/backup'
import { startScheduler } from './jobs/scheduler'

if (existsSync(API_ROOT + "/.env")) process.loadEnvFile(API_ROOT + "/.env")
const config = loadConfig()
const db = openDb(config.dbPath)
if (config.seedOnEmpty && isEmptyDb(db)) {
  console.log('[seed] CSDL trống, đang nạp dữ liệu mẫu...')
  seedDatabase(db, { bcryptCost: config.bcryptCost, now: config.timeShiftHours ? new Date(Date.now() + config.timeShiftHours * 3_600_000) : undefined })
}
const clock = config.timeShiftHours ? new ShiftedClock(config.timeShiftHours * 3_600_000) : systemClock
if (config.timeShiftHours) console.warn(`[config] TIME_SHIFT_HOURS=${config.timeShiftHours}: giờ của ứng dụng lệch so với giờ thật (chỉ dùng khi trình diễn).`)
const { app, ctx } = createApp({ db, config, clock })
const stopScheduler = startScheduler(ctx)
const stopBackups = startBackups(db, config.backupDir)

const server = app.listen(config.port, () => {
  console.log(`Đói Thì Alo đang chạy tại http://localhost:${config.port}  (API: /api)`)
})

function shutdown() {
  console.log('\nĐang tắt máy chủ...')
  stopScheduler()
  stopBackups()
  ctx.sse.closeAll()
  server.close(() => process.exit(0))
  setTimeout(() => process.exit(0), 2000).unref()
}
process.on('SIGINT', shutdown)
process.on('SIGTERM', shutdown)
