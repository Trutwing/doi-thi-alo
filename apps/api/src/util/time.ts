// Việt Nam dùng UTC+7 quanh năm, không có giờ mùa hè.
const VN_MS = 7 * 3600 * 1000
const p2 = (n: number) => String(n).padStart(2, '0')

export const iso = (d: Date) => d.toISOString()
export const addMinutes = (d: Date, n: number) => new Date(d.getTime() + n * 60_000)
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * 86_400_000)

/** YYYY-MM-DD theo giờ Việt Nam. */
export function vnDate(d: Date): string {
  const v = new Date(d.getTime() + VN_MS)
  return `${v.getUTCFullYear()}-${p2(v.getUTCMonth() + 1)}-${p2(v.getUTCDate())}`
}
export function vnHour(d: Date): number {
  return new Date(d.getTime() + VN_MS).getUTCHours()
}
export function vnMinutesOfDay(d: Date): number {
  const v = new Date(d.getTime() + VN_MS)
  return v.getUTCHours() * 60 + v.getUTCMinutes()
}
/** Thời điểm 00:00 (giờ VN) của ngày YYYY-MM-DD, trả về Date UTC. */
export function vnDayStart(date: string): Date {
  const [y, m, d] = date.split('-').map(Number)
  return new Date(Date.UTC(y, m - 1, d) - VN_MS)
}
export function vnDayEnd(date: string): Date {
  return new Date(vnDayStart(date).getTime() + 86_400_000)
}
export function vnDateTimeText(d: Date): string {
  const v = new Date(d.getTime() + VN_MS)
  return `${p2(v.getUTCDate())}/${p2(v.getUTCMonth() + 1)}/${v.getUTCFullYear()} ${p2(v.getUTCHours())}:${p2(v.getUTCMinutes())}`
}
export function eachVnDate(from: string, to: string): string[] {
  const out: string[] = []
  for (let t = vnDayStart(from).getTime(); t < vnDayEnd(to).getTime(); t += 86_400_000) out.push(vnDate(new Date(t)))
  return out
}
export function isDateText(s: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(vnDayStart(s).getTime())
}

export function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number)
  return h * 60 + m
}
/** Quán đang mở khi bật công tắc và giờ hiện tại nằm trong khung giờ (hỗ trợ khung qua nửa đêm). */
export function isOpenNow(isOpen: boolean, open: string, close: string, now: Date): boolean {
  if (!isOpen) return false
  const t = vnMinutesOfDay(now)
  const o = toMinutes(open)
  const c = toMinutes(close)
  return c > o ? t >= o && t < c : t >= o || t < c
}
