import { useQuery } from '@tanstack/react-query'
import { api, qk } from '../../api/client'

/** Chợ đơn: đơn chưa ai nhận (BR09). SSE tự làm mới khóa `pool`. */
export const usePool = () => useQuery({ queryKey: qk.pool, queryFn: api.shipper.pool })
export const useShipperSummary = () => useQuery({ queryKey: qk.shipperSummary, queryFn: api.shipper.summary })

const TZ = 'Asia/Ho_Chi_Minh'
const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
/** YYYY-MM-DD theo giờ Việt Nam của một mốc ISO. */
export const vnDay = (iso: string) => dayFmt.format(new Date(iso))
