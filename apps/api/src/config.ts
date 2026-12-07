import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
export const API_ROOT = path.resolve(here, '..')
export const WEB_DIST = path.resolve(API_ROOT, '../web/dist')

export interface Config {
  env: 'development' | 'production' | 'test'
  port: number
  dbPath: string
  backupDir: string
  jwtSecret: string
  cookieSecure: boolean
  corsOrigin: string | null
  bcryptCost: number
  seedOnEmpty: boolean
  serveStatic: boolean
  /** Lệch giờ so với giờ thật, đơn vị giờ. Chỉ dùng khi trình diễn. */
  timeShiftHours: number
}

/** Đọc cấu hình từ biến môi trường, có giá trị mặc định cho chạy thử trên máy cá nhân. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env, argv: string[] = process.argv): Config {
  const nodeEnv = (env.NODE_ENV === 'production' || env.NODE_ENV === 'test' ? env.NODE_ENV : 'development') as Config['env']
  const dbPath = env.DB_PATH ? path.resolve(API_ROOT, env.DB_PATH) : path.join(API_ROOT, 'data', 'dta.db')
  let jwtSecret = env.JWT_SECRET ?? ''
  if (!jwtSecret) {
    jwtSecret = 'dev-only-secret-doi-thi-alo'
    if (nodeEnv !== 'test') console.warn('[config] Chưa đặt JWT_SECRET, đang dùng khóa mặc định. Chỉ dùng cho máy cá nhân.')
  }
  return {
    env: nodeEnv,
    port: Number(env.PORT ?? 4000),
    dbPath,
    backupDir: env.BACKUP_DIR ? path.resolve(API_ROOT, env.BACKUP_DIR) : path.join(path.dirname(dbPath), 'backups'),
    jwtSecret,
    cookieSecure: env.COOKIE_SECURE === 'true',
    corsOrigin: env.CORS_ORIGIN ?? null,
    bcryptCost: nodeEnv === 'test' ? 4 : 10,
    seedOnEmpty: env.SEED_ON_EMPTY === 'true' || argv.includes('--seed-on-empty'),
    serveStatic: true,
    timeShiftHours: Number(env.TIME_SHIFT_HOURS ?? 0) || 0,
  }
}
