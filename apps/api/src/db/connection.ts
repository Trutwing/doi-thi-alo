import fs from 'node:fs'
import path from 'node:path'
import { DatabaseSync, type SQLInputValue } from 'node:sqlite'
import { applySchema } from './schema'

export type Db = DatabaseSync
/** Tham số truyền vào câu SQL: boolean đổi thành 0/1, undefined đổi thành null. */
export type Param = SQLInputValue | boolean | undefined

// ---------- Singleton: một kết nối SQLite cho mỗi tệp trong cả tiến trình ----------
// openDb(path) trả lại đúng kết nối đã mở trước đó cho cùng một đường dẫn.
// ':memory:' luôn tạo CSDL mới để mỗi bài test có dữ liệu riêng.
const pool = new Map<string, Db>()

export function openDb(file: string): Db {
  const isMemory = file === ':memory:'
  if (!isMemory) {
    const cached = pool.get(file)
    if (cached) return cached
    fs.mkdirSync(path.dirname(file), { recursive: true })
  }
  const db = new DatabaseSync(file)
  db.exec('pragma foreign_keys = on')
  db.exec('pragma busy_timeout = 5000')
  if (!isMemory) {
    db.exec('pragma journal_mode = wal')
    db.exec('pragma synchronous = normal')
  }
  applySchema(db)
  if (!isMemory) pool.set(file, db)
  return db
}

export function closeDb(db: Db) {
  for (const [k, v] of pool) if (v === db) pool.delete(k)
  try {
    db.close()
  } catch {
    // đã đóng rồi thì thôi
  }
}

// ---------- Truy vấn gọn: cache câu lệnh đã chuẩn bị theo từng kết nối ----------
const stmtCache = new WeakMap<Db, Map<string, ReturnType<Db['prepare']>>>()

function prepared(db: Db, sql: string) {
  let m = stmtCache.get(db)
  if (!m) stmtCache.set(db, (m = new Map()))
  let s = m.get(sql)
  if (!s) m.set(sql, (s = db.prepare(sql)))
  return s
}

const norm = (params: Param[]): SQLInputValue[] =>
  params.map((p) => (p === undefined ? null : typeof p === 'boolean' ? (p ? 1 : 0) : p))

export function all<T>(db: Db, sql: string, ...params: Param[]): T[] {
  return prepared(db, sql).all(...norm(params)) as unknown as T[]
}
export function get<T>(db: Db, sql: string, ...params: Param[]): T | undefined {
  return prepared(db, sql).get(...norm(params)) as unknown as T | undefined
}
export function run(db: Db, sql: string, ...params: Param[]): { changes: number; id: number } {
  const r = prepared(db, sql).run(...norm(params))
  return { changes: Number(r.changes), id: Number(r.lastInsertRowid) }
}
/** Lấy một giá trị đơn (ví dụ count). */
export function scalar<T = number>(db: Db, sql: string, ...params: Param[]): T {
  const row = prepared(db, sql).get(...norm(params)) as Record<string, T>
  return Object.values(row)[0]
}

// ---------- Giao dịch: BEGIN IMMEDIATE, lồng nhau dùng lại giao dịch ngoài ----------
interface TxState {
  depth: number
  afterCommit: (() => void)[]
}
const txStates = new WeakMap<Db, TxState>()
const stateOf = (db: Db): TxState => {
  let s = txStates.get(db)
  if (!s) txStates.set(db, (s = { depth: 0, afterCommit: [] }))
  return s
}

/** Chạy fn trong một giao dịch. Mọi ghi nhiều bước của nghiệp vụ đều đi qua đây. */
export function transaction<T>(db: Db, fn: () => T): T {
  const st = stateOf(db)
  if (st.depth > 0) {
    st.depth++
    try {
      return fn()
    } finally {
      st.depth--
    }
  }
  db.exec('begin immediate')
  st.depth = 1
  try {
    const result = fn()
    db.exec('commit')
    st.depth = 0
    const hooks = st.afterCommit
    st.afterCommit = []
    for (const h of hooks) {
      try {
        h()
      } catch (e) {
        console.error('[tx] lỗi trong hook sau commit', e)
      }
    }
    return result
  } catch (e) {
    st.depth = 0
    st.afterCommit = []
    try {
      db.exec('rollback')
    } catch {
      // giao dịch đã tự hủy
    }
    throw e
  }
}

/** Đăng ký việc chạy sau khi giao dịch hiện tại commit (không có giao dịch thì chạy ngay). SSE dùng cái này. */
export function afterCommit(db: Db, fn: () => void) {
  const st = stateOf(db)
  if (st.depth > 0) st.afterCommit.push(fn)
  else fn()
}

export function isEmptyDb(db: Db): boolean {
  return scalar(db, 'select count(*) from users') === 0
}
