import { DELIVERY_FEE } from './constants'

export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371
  const toRad = (d: number) => (d * Math.PI) / 180
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/** Khoảng cách làm tròn 1 chữ số thập phân. */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  return Math.round(haversineKm(a, b) * 10) / 10
}

/** BR13: 15.000đ cho 2 km đầu, mỗi km tiếp theo (làm tròn lên) cộng 5.000đ. */
export function calcDeliveryFee(km: number): number {
  const extra = Math.max(0, Math.ceil(km - DELIVERY_FEE.baseKm))
  return DELIVERY_FEE.baseFee + extra * DELIVERY_FEE.perKm
}

/** Bỏ dấu tiếng Việt để tìm kiếm không phân biệt dấu. */
export function normalizeText(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}
