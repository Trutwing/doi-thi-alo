import { useQuery } from '@tanstack/react-query'
import { api, qk } from '../../api/client'

export const usePendingRestaurants = () =>
  useQuery({ queryKey: qk.adminRestaurants({ status: 'pending' }), queryFn: () => api.admin.restaurants({ status: 'pending' }) })

/** Chữ số gọn cho trục biểu đồ: 1,2tr, 450k. */
export function compactVnd(v: number): string {
  if (v >= 1_000_000) return `${new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(v / 1_000_000)}tr`
  if (v >= 1000) return `${Math.round(v / 1000)}k`
  return String(v)
}
