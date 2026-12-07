import { normalizeText } from '@dta/shared'

/** "Nguyễn Văn An" thành "Nguyễn A." để che bớt tên khi hiện công khai. */
export function maskName(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'Khách'
  if (parts.length === 1) return `${parts[0][0].toUpperCase()}.`
  return `${parts[0]} ${parts[parts.length - 1][0].toUpperCase()}.`
}

/** Chuỗi dùng cho LIKE, có escape ký tự đặc biệt. Dùng cùng `escape '\\'` trong câu SQL. */
export function likeParam(q: string): string {
  return `%${normalizeText(q).replace(/[\\%_]/g, (c) => `\\${c}`)}%`
}

export function hashString(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

export function orderCode(id: number): string {
  return `DTA-${String(id).padStart(6, '0')}`
}
