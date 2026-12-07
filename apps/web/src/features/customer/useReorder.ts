import { useMutation } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { api } from '../../api/client'
import { useCart } from '../../cart/CartProvider'
import { useToast } from '../../components/Toast'

/** "Đặt lại": đưa các món của đơn cũ vào giỏ theo giá và tình trạng hiện tại của quán. */
export function useReorder() {
  const cart = useCart()
  const toast = useToast()
  const navigate = useNavigate()
  return useMutation({
    mutationFn: async (orderId: number) => {
      const order = await api.orders.get(orderId)
      const r = await api.catalog.restaurant(order.restaurant.id)
      const dishes = new Map(r.menu.flatMap((c) => c.dishes).map((d) => [d.id, d]))
      const lines = order.items.flatMap((it) => {
        const d = it.dishId ? dishes.get(it.dishId) : undefined
        return d && d.isAvailable ? [{ dishId: d.id, name: d.name, price: d.price, artKind: d.artKind, artSeed: d.artSeed, quantity: it.quantity, note: it.note ?? '' }] : []
      })
      return { r, lines, skipped: order.items.length - lines.length }
    },
    onSuccess: ({ r, lines, skipped }) => {
      if (lines.length === 0) { toast.error('Quán đã hết các món này nên chưa đặt lại được. Bạn xem thực đơn hiện tại nhé.'); navigate(`/quan/${r.id}`); return }
      cart.setAll({ id: r.id, name: r.name }, lines)
      if (skipped > 0) toast.info(`Đã đưa ${lines.length} món vào giỏ. ${skipped} món đã hết hoặc đã bị gỡ.`)
      navigate('/dat-hang')
    },
    onError: (e: Error) => toast.error(e.message),
  })
}
