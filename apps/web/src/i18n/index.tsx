import { Fragment, useMemo, useSyncExternalStore, type ReactNode } from 'react'
import { dicts, en } from './en'

/**
 * Chuyển đổi tiếng Việt ⇄ tiếng Anh.
 *
 * Cách làm: chuỗi gốc tiếng Việt chính là khóa. Tiếng Việt trả về nguyên khóa, tiếng Anh tra trong `en`.
 * Khóa chưa có bản dịch thì hiện lại tiếng Việt (không bao giờ hiện khóa rỗng), và được ghi vào
 * `window.__i18nMissing` ở bản dev để dò.
 *
 * Quy ước dùng:
 *  - Trong component: `const { t } = useI18n()`. Component nào đọc `t` sẽ tự vẽ lại khi đổi ngôn ngữ.
 *  - Ngoài component (hàm tiện ích, trình xử lý sự kiện): `import { t } from '../i18n'`.
 *  - Không gọi `t()` ở phạm vi module (lúc nạp file, ngôn ngữ chưa chắc đã đúng). Hằng số giữ nhãn tiếng Việt,
 *    dịch lúc vẽ: `t(ORDER_STATUS_LABEL[status])`.
 *  - Biến chèn: `t('Còn {{n}} món', { n })`. Số nhiều (chỉ tiếng Anh cần): thêm khóa `<khóa>_one` và `<khóa>_other`.
 *  - Câu có thành phần JSX xen giữa: `tx('Đã giao {{n}} đơn', { n: <b>{n}</b> })`.
 *  - Chuỗi do máy chủ gửi (lỗi, thông báo, ghi chú dòng thời gian): `translateText(chuỗi)`.
 */

export type Lang = 'vi' | 'en'
export const LANGS: readonly Lang[] = ['vi', 'en']
export type Vars = Record<string, string | number>

const STORAGE_KEY = 'dta-lang'

function readInitial(): Lang {
  try {
    const saved = localStorage.getItem(STORAGE_KEY)
    if (saved === 'vi' || saved === 'en') return saved
  } catch { /* trình duyệt chặn lưu trữ: dùng mặc định */ }
  return 'vi'
}

let current: Lang = typeof window === 'undefined' ? 'vi' : readInitial()
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }

function applyToDocument(lang: Lang) {
  if (typeof document !== 'undefined') document.documentElement.lang = lang
}
applyToDocument(current)

export const getLang = (): Lang => current

export function setLang(lang: Lang) {
  if (lang === current) return
  current = lang
  try { localStorage.setItem(STORAGE_KEY, lang) } catch { /* bỏ qua */ }
  applyToDocument(lang)
  listeners.forEach((fn) => fn())
}

// ---------------------------------------------------------------------------------------------------------------------

declare global { interface Window { __i18nMissing?: Set<string> } }
const reportMissing = (key: string) => {
  if (!import.meta.env.DEV || typeof window === 'undefined') return
  ;(window.__i18nMissing ??= new Set()).add(key)
}

const VAR = /\{\{\s*(\w+)\s*\}\}/g
const fill = (s: string, vars?: Vars) => (vars ? s.replace(VAR, (m, k: string) => (k in vars ? String(vars[k]) : m)) : s)
const plural = new Intl.PluralRules('en')

function translate(lang: Lang, key: string, vars?: Vars): string {
  if (lang === 'vi') return fill(key, vars)
  let text: string | undefined
  if (vars && typeof vars.count === 'number') {
    text = en[`${key}_${plural.select(vars.count) === 'one' ? 'one' : 'other'}`]
  }
  text ??= en[key]
  if (text === undefined) {
    if (key.trim()) reportMissing(key)
    return fill(key, vars)
  }
  return fill(text, vars)
}

/** Dùng ngoài component. Đọc ngôn ngữ hiện tại tại thời điểm gọi. */
export const t = (key: string, vars?: Vars): string => translate(current, key, vars)

function nodes(lang: Lang, key: string, vars: Record<string, ReactNode>, count?: number): ReactNode {
  const text = translate(lang, key, count === undefined ? undefined : { count })
  const out: ReactNode[] = []
  let last = 0
  for (const m of text.matchAll(VAR)) {
    out.push(text.slice(last, m.index))
    out.push(m[1] in vars ? <Fragment key={out.length}>{vars[m[1]]}</Fragment> : m[0])
    last = m.index + m[0].length
  }
  out.push(text.slice(last))
  return out.length === 1 ? out[0] : out
}

/** Như `t` nhưng cho phép chèn phần tử JSX vào chỗ `{{biến}}`. Dùng ngoài component. */
export const tx = (key: string, vars: Record<string, ReactNode>, count?: number): ReactNode => nodes(current, key, vars, count)

// ---------------------------------------------------------------------------------------------------------------------
// Chuỗi do máy chủ gửi (đã chèn sẵn số liệu): khớp nguyên văn hoặc khớp theo mẫu có {{biến}}.

interface Pattern { re: RegExp; template: string; names: string[] }
let patterns: Pattern[] | null = null

/** Chỉ các khóa có {{biến}} trong từ điển chuỗi máy chủ mới thành mẫu, để câu do người dùng gõ không bị khớp nhầm. */
function buildPatterns(): Pattern[] {
  const out: Pattern[] = []
  for (const key of Object.keys(dicts.server)) {
    if (!key.includes('{{') || /_(one|other)$/.test(key)) continue
    const names: string[] = []
    const src = key
      .split(VAR)
      .map((part, i) => {
        if (i % 2 === 1) { names.push(part); return '([\\s\\S]+?)' }
        return part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      })
      .join('')
    out.push({ re: new RegExp(`^${src}$`), template: en[key], names })
  }
  // Mẫu có nhiều chữ cố định (cụ thể hơn) thử trước.
  return out.sort((a, b) => b.re.source.replace(/\(\[\\s\\S\]\+\?\)/g, '').length - a.re.source.replace(/\(\[\\s\\S\]\+\?\)/g, '').length)
}

const formatMoney = (n: number) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(n)

/** Tiền do máy chủ viết kiểu Việt ("50.000đ") đổi sang kiểu đang dùng. */
function localizeMoney(v: string): string {
  return /^-?\d{1,3}(\.\d{3})*đ$/.test(v) ? formatMoney(Number(v.replace(/[^\d-]/g, ''))) : v
}

/** Khớp nguyên văn hoặc theo mẫu. Trả undefined nếu không biết. Biến lấy được cũng được dịch nếu biết nghĩa. */
function lookup(text: string): string | undefined {
  const exact = en[text]
  if (exact !== undefined) return exact
  patterns ??= buildPatterns()
  for (const p of patterns) {
    const m = p.re.exec(text)
    if (!m) continue
    const vars: Vars = {}
    p.names.forEach((n, i) => { vars[n] = lookupVar(m[i + 1]) })
    return fill(p.template, vars)
  }
  return undefined
}

/** Biến chèn trong câu: nhãn có thể viết thường ("hủy đơn" cho "Hủy đơn") hoặc là tiền kiểu Việt. */
function lookupVar(v: string): string {
  const money = localizeMoney(v)
  if (money !== v) return money
  const hit = lookup(v)
  if (hit !== undefined) return hit
  const cap = v.charAt(0).toUpperCase() + v.slice(1)
  if (cap !== v) {
    const low = lookup(cap)
    if (low !== undefined) return low.charAt(0).toLowerCase() + low.slice(1)
  }
  return v
}

/** Câu ghép bằng dấu phân cách ("DH01: Đã giao (Khách đổi ý)"): dịch từng đoạn đã biết. */
const SEGMENT = /(: | \(|\)|, | · )/
function translateSegments(text: string): string {
  const parts = text.split(SEGMENT)
  if (parts.length < 3) return text
  let changed = false
  const out = parts.map((part, i) => {
    if (i % 2 === 1 || !part) return part
    const hit = lookup(part)
    if (hit === undefined) return part
    changed = true
    return hit
  })
  return changed ? out.join('') : text
}

/**
 * Dịch một chuỗi chưa biết trước (lỗi, thông báo, ghi chú do máy chủ viết). Không khớp thì trả nguyên văn,
 * nên nội dung người dùng tự gõ (lý do hủy, ghi chú) đi qua đây vẫn an toàn.
 */
export function translateText(text: string | null | undefined, lang: Lang = current): string {
  if (!text) return text ?? ''
  if (lang === 'vi') return text
  return lookup(text) ?? translateSegments(text)
}

/**
 * Địa chỉ người dùng nhập ("212 Quang Trung, Phường 10, Gò Vấp"): giữ tên đường, đổi chữ Phường/Quận và tên quận
 * sang dạng tiếng Anh để khớp với tên khu vực hiển thị bên cạnh.
 */
const DISTRICT_NAMES = ['Phú Nhuận', 'Bình Thạnh', 'Tân Bình', 'Gò Vấp', 'TP. Thủ Đức']
const districtRe = new RegExp(`(?<![\\p{L}])(${DISTRICT_NAMES.map((n) => n.replace('.', '\\.')).join('|')})(?![\\p{L}])`, 'gu')
export function localAddress(text: string | null | undefined): string {
  if (!text) return text ?? ''
  if (current === 'vi') return text
  return text
    .replace(/\bPhường (\d+)/g, 'Ward $1')
    .replace(/\bQuận (\d+)/g, 'District $1')
    .replace(districtRe, (m) => en[m] ?? m)
}

// ---------------------------------------------------------------------------------------------------------------------

export interface I18n {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: string, vars?: Vars) => string
  /** `count` chọn dạng số ít/số nhiều khi biến `{{count}}` là phần tử JSX chứ không phải số. */
  tx: (key: string, vars: Record<string, ReactNode>, count?: number) => ReactNode
  /** Dịch chuỗi do máy chủ gửi. */
  tr: (text: string | null | undefined) => string
}

export function useI18n(): I18n {
  const lang = useSyncExternalStore(subscribe, getLang, () => 'vi' as Lang)
  // `t` đổi danh tính theo ngôn ngữ, để useMemo/useEffect phụ thuộc vào nó tính lại đúng lúc.
  return useMemo<I18n>(() => ({
    lang,
    setLang,
    t: (key, vars) => translate(lang, key, vars),
    tx: (key, vars, count) => nodes(lang, key, vars, count),
    tr: (text) => translateText(text, lang),
  }), [lang])
}
