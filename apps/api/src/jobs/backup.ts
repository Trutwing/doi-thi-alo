import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { loadConfig } from '../config'
import { openDb, type Db } from '../db/connection'
import { vnDate } from '../util/time'

const KEEP = 7

/** NFR09: sao lưu CSDL mỗi ngày bằng `vacuum into` (bản sao nhất quán, không cần dừng hệ thống), giữ 7 bản gần nhất. */
export function backupNow(db: Db, dir: string, now = new Date()): string {
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `dta-${vnDate(now).replace(/-/g, '')}.db`)
  if (fs.existsSync(file)) fs.rmSync(file)
  db.exec(`vacuum into '${file.replace(/'/g, "''")}'`)
  const old = fs.readdirSync(dir).filter((f) => /^dta-\d{8}\.db$/.test(f)).sort().reverse().slice(KEEP)
  for (const f of old) fs.rmSync(path.join(dir, f))
  return file
}

export function ensureTodayBackup(db: Db, dir: string, now = new Date()) {
  const today = path.join(dir, `dta-${vnDate(now).replace(/-/g, '')}.db`)
  if (!fs.existsSync(today)) backupNow(db, dir, now)
}

/** Sao lưu lúc khởi động nếu hôm nay chưa có, rồi lặp lại mỗi 24 giờ. */
export function startBackups(db: Db, dir: string): () => void {
  try {
    ensureTodayBackup(db, dir)
  } catch (e) {
    console.error('[backup] lỗi', e)
  }
  const timer = setInterval(() => {
    try {
      backupNow(db, dir)
    } catch (e) {
      console.error('[backup] lỗi', e)
    }
  }, 24 * 3600 * 1000)
  timer.unref()
  return () => clearInterval(timer)
}

// chạy tay: npm run backup
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = loadConfig()
  const db = openDb(config.dbPath)
  console.log(`Đã sao lưu vào ${backupNow(db, config.backupDir)}`)
}
