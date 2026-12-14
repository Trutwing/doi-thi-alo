import { getLang, t, type Lang } from '../i18n'
import { serverNow } from './serverTime'

const TZ = 'Asia/Ho_Chi_Minh'

/** Bộ định dạng theo ngôn ngữ, dựng một lần cho mỗi ngôn ngữ. Tiếng Anh dùng en-GB để giữ thứ tự ngày/tháng/năm và giờ 24h. */
const make = (lang: Lang) => {
  const locale = lang === 'vi' ? 'vi-VN' : 'en-GB'
  return {
    num: new Intl.NumberFormat(locale),
    km: new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }),
    rating: new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }),
    dateTime: new Intl.DateTimeFormat(locale, { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }),
    dateOnly: new Intl.DateTimeFormat(locale, { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' }),
    timeOnly: new Intl.DateTimeFormat(locale, { timeZone: TZ, hour: '2-digit', minute: '2-digit', hour12: false }),
    rtf: new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }),
  }
}
const fmts: Record<Lang, ReturnType<typeof make>> = { vi: make('vi'), en: make('en') }
const f = () => fmts[getLang()]

/** 45.000đ (Việt) hoặc ₫45,000 (Anh) */
export const formatVnd = (n: number) => (getLang() === 'vi' ? `${f().num.format(Math.round(n))}đ` : `₫${f().num.format(Math.round(n))}`)
export const formatNumber = (n: number) => f().num.format(n)
/** 1,2 km (Việt) hoặc 1.2 km (Anh) */
export const formatKm = (n: number) => `${f().km.format(n)}\u00A0km`
export const formatDateTime = (iso: string) => f().dateTime.format(new Date(iso))
export const formatDate = (iso: string) => f().dateOnly.format(new Date(iso))
export const formatTime = (iso: string) => f().timeOnly.format(new Date(iso))
export const formatRating = (n: number | null) => (n === null ? t('Chưa có') : f().rating.format(n))

export function timeAgo(iso: string, now = serverNow()): string {
  const s = Math.round((new Date(iso).getTime() - now) / 1000)
  const abs = Math.abs(s)
  if (abs < 45) return t('vừa xong')
  const { rtf } = f()
  if (abs < 3600) return rtf.format(Math.round(s / 60), 'minute')
  if (abs < 86400) return rtf.format(Math.round(s / 3600), 'hour')
  return rtf.format(Math.round(s / 86400), 'day')
}

/** YYYY-MM-DD theo giờ Việt Nam */
export function todayVn(offsetDays = 0): string {
  const d = new Date(serverNow() + offsetDays * 86_400_000)
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
  return parts
}

export const formatPhone = (p: string) => p.replace(/^(\d{4})(\d{3})(\d{3})$/, '$1 $2 $3')
