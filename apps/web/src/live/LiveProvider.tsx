import { useQueryClient } from '@tanstack/react-query'
import type { LiveEvent } from '@dta/shared'
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '../auth/AuthProvider'
import { useToast } from '../components/Toast'
import { t, translateText } from '../i18n'

const Ctx = createContext(false)
/** true khi đang nhận được sự kiện thời gian thực. */
export const useLiveConnected = () => useContext(Ctx)

/**
 * Mẫu Observer phía giao diện: đăng nhập xong mở một luồng SSE tới /api/events.
 * Mỗi sự kiện làm mới đúng phần dữ liệu liên quan và hiện thông báo ngắn.
 */
export function LiveProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const qc = useQueryClient()
  const toast = useToast()
  const [connected, setConnected] = useState(false)
  const userId = user?.id
  const role = user?.role

  useEffect(() => {
    if (!userId) { setConnected(false); return }
    const es = new EventSource('/api/events')
    es.onopen = () => setConnected(true)
    es.onerror = () => setConnected(false)
    es.onmessage = (m) => {
      let ev: LiveEvent
      try { ev = JSON.parse(m.data) as LiveEvent } catch { return }
      const refresh = (...keys: string[]) => keys.forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
      switch (ev.type) {
        case 'order.created':
          refresh('orders', 'my-stats', 'admin-stats')
          if (role === 'restaurant') toast.info(t('Có đơn mới {{code}}. Mở đơn để xác nhận trong 10 phút.', { code: ev.code }))
          break
        case 'order.updated':
          refresh('orders', 'pool', 'shipper-summary', 'my-stats', 'admin-stats', 'admin-shippers')
          qc.invalidateQueries({ queryKey: ['order', ev.orderId] })
          toast.info(translateText(ev.message))
          break
        case 'order.available':
          refresh('pool')
          if (role === 'shipper') toast.info(t('Có đơn mới {{code}} trong chợ đơn.', { code: ev.code }))
          break
        case 'pool.changed':
          refresh('pool')
          break
        case 'restaurant.updated':
          refresh('my-restaurant', 'admin-restaurants')
          toast.info(ev.status === 'approved' ? t('Quán của bạn đã được duyệt. Khách đã thấy quán trên Đói Thì Alo.') : t('Trạng thái quán của bạn vừa thay đổi.'))
          break
      }
    }
    return () => { es.close(); setConnected(false) }
  }, [userId, role, qc, toast])

  return <Ctx.Provider value={connected}>{children}</Ctx.Provider>
}
