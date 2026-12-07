import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { OrderAction, ActionRequest } from '@dta/shared'
import { api, qk, type OrderQuery } from './client'
import { useToast } from '../components/Toast'

export const useAreas = () => useQuery({ queryKey: qk.areas, queryFn: api.catalog.areas, staleTime: Infinity })
export const useCuisines = () => useQuery({ queryKey: qk.cuisines, queryFn: api.catalog.cuisines, staleTime: Infinity })
export const useOrders = (q: OrderQuery, enabled = true) => useQuery({ queryKey: qk.orders(q), queryFn: () => api.orders.list(q), enabled })
export const useOrder = (id: number) => useQuery({ queryKey: qk.order(id), queryFn: () => api.orders.get(id), enabled: Number.isFinite(id) })

/** Làm mới mọi danh sách và chi tiết đơn sau khi có thay đổi. */
export function useInvalidateOrders() {
  const qc = useQueryClient()
  return () => {
    for (const key of ['orders', 'order', 'pool', 'shipper-summary', 'my-stats', 'admin-stats', 'admin-shippers']) qc.invalidateQueries({ queryKey: [key] })
  }
}

/** Thực hiện một hành động trên đơn (nút trong State machine). */
export function useOrderAction() {
  const invalidate = useInvalidateOrders()
  const toast = useToast()
  return useMutation({
    mutationFn: (v: { id: number; action: OrderAction; body?: ActionRequest }) => api.orders.act(v.id, v.action, v.body),
    onSuccess: () => invalidate(),
    onError: (e: Error) => toast.error(e.message),
  })
}
