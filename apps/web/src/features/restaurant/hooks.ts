import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api, qk, type OrderQuery } from '../../api/client'
import { useOrders } from '../../api/hooks'
import { serverNow } from '../../lib/serverTime'

import { t } from '../../i18n'
/** Đơn đang chạy trong bếp: dùng chung cho bảng đơn, huy hiệu điều hướng và tiêu đề tab. */
export const BOARD_QUERY: OrderQuery = { status: 'placed,confirmed,preparing,ready,delivering', pageSize: 100 }
export const useBoardOrders = () => useOrders(BOARD_QUERY)

export const useMyRestaurant = () => useQuery({ queryKey: qk.myRestaurant, queryFn: api.restaurant.me })
export const useMyMenu = () => useQuery({ queryKey: qk.myMenu, queryFn: api.restaurant.menu })

/** Thời điểm hiện tại, làm mới mỗi `ms` mili giây (dùng cho trạng thái "sắp hết hạn"). */
export function useNow(ms = 5000) {
  const [now, setNow] = useState(() => serverNow())
  useEffect(() => {
    const t = setInterval(() => setNow(serverNow()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

/** Đặt tiêu đề tab dạng "(2) Đơn mới · Đói Thì Alo" khi có đơn chờ xác nhận, khôi phục khi hết đơn hoặc rời trang. */
export function useNewOrderTitle(count: number) {
  useEffect(() => {
    if (count <= 0) return
    const base = document.title
    document.title = `(${count}) ${t('Đơn mới')} · Đói Thì Alo`
    return () => { document.title = base }
  }, [count])
}
