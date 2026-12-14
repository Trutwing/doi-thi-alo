import { Box, Button, Typography } from '@mui/material'
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useOrder } from '../../../api/hooks'
import { OrderActions, OrderInfo, OrderReasons, OrderStatusLine, OrderTicket, OrderTimeline } from '../../../components/OrderViews'
import { ListSkeleton, QueryBoundary } from '../../../components/States'
import { color, radius } from '../../../theme/tokens'
import { useTitle } from '../../../lib/useTitle'

import { t } from '../../../i18n'
const panel = { bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px`, p: 2.5 } as const

export default function OrderDetailPage() {
  const { id } = useParams()
  const order = useOrder(Number(id))
  useTitle(order.data ? t('Đơn {{code}}', { code: order.data.code }) : t('Chi tiết đơn'))
  const nav = useNavigate()
  const loc = useLocation()
  // Vào từ danh sách đơn thì quay lại đúng chỗ đó (giữ nguyên bộ lọc), vào thẳng bằng liên kết thì về bảng đơn.
  const back = (e: React.MouseEvent) => { if (loc.key !== 'default') { e.preventDefault(); nav(-1) } }

  return (
    <>
      <Button component={Link} to="/quan-tri/don-hang" onClick={back} color="inherit" startIcon={<ArrowBackOutlined />} sx={{ mb: 1.5, ml: -1 }}>{t('Quay lại')}</Button>
      <QueryBoundary query={order} skeleton={<ListSkeleton rows={3} height={160} />}>
        {(o) => (
          <>
            <Box sx={{ mb: 2.5 }}>
              <Typography variant="h2" component="h1" className="tnum" sx={{ mb: 1 }}>{t('Đơn {{code}}', { code: o.code })}</Typography>
              <OrderStatusLine order={o} />
            </Box>
            <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 7fr) minmax(0, 5fr)' }, alignItems: 'start' }}>
              <Box sx={{ minWidth: 0 }}>
                <OrderReasons order={o} />
                <OrderTicket order={o} />
              </Box>
              <Box sx={{ display: 'grid', gap: 2.5, minWidth: 0 }}>
                <Box component="section" aria-labelledby="info-title" sx={panel}>
                  <Typography id="info-title" variant="h5" component="h2" sx={{ mb: 1.5 }}>{t('Giao nhận')}</Typography>
                  <OrderInfo order={o} />
                </Box>
                {o.allowedActions.length > 0 ? (
                  <Box component="section" aria-labelledby="act-title" sx={panel}>
                    <Typography id="act-title" variant="h5" component="h2" sx={{ mb: 1.5 }}>{t('Xử lý đơn')}</Typography>
                    <OrderActions order={o} />
                  </Box>
                ) : null}
                <Box component="section" aria-labelledby="tl-title" sx={panel}>
                  <Typography id="tl-title" variant="h5" component="h2" sx={{ mb: 1.5 }}>{t('Lịch sử đơn')}</Typography>
                  <OrderTimeline order={o} />
                </Box>
              </Box>
            </Box>
          </>
        )}
      </QueryBoundary>
    </>
  )
}
