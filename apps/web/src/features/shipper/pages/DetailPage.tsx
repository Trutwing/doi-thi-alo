import { Box, Button, Typography } from '@mui/material'
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useOrder } from '../../../api/hooks'
import { OrderActions, OrderInfo, OrderReasons, OrderStatusLine, OrderTicket, OrderTimeline } from '../../../components/OrderViews'
import { ListSkeleton, QueryBoundary } from '../../../components/States'
import { color, radius } from '../../../theme/tokens'
import { PhoneLink } from '../components/Bits'
import { useTitle } from '../../../lib/useTitle'

import { t } from '../../../i18n'
const panel = { bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px`, p: 2.5, minWidth: 0 } as const

// Trên điện thoại hai nút nằm cạnh nhau trong thanh dính đáy, không tự xuống dòng.
const stickyButtons = {
  '& .MuiStack-root': { flexWrap: 'nowrap' },
  '& .MuiStack-root > *': { flex: '1 1 0', minWidth: 0 },
} as const

export default function DetailPage() {
  const { id } = useParams()
  const order = useOrder(Number(id))
  useTitle(order.data ? t('Đơn {{code}}', { code: order.data.code }) : t('Chi tiết đơn'))
  const nav = useNavigate()
  const loc = useLocation()
  const back = (e: React.MouseEvent) => { if (loc.key !== 'default') { e.preventDefault(); nav(-1) } }

  return (
    <>
      <Button component={Link} to="/giao-hang" onClick={back} color="inherit" startIcon={<ArrowBackOutlined />} sx={{ mb: 1, ml: -1 }}>{t('Quay lại')}</Button>
      <QueryBoundary query={order} skeleton={<ListSkeleton rows={3} height={160} />}>
        {(o) => {
          const hasActions = o.allowedActions.length > 0
          const customerPhone = o.status === 'delivering' ? o.delivery.phone : null
          return (
            <>
              <Box sx={{ mb: 2.5 }}>
                <Typography variant="h2" component="h1" className="tnum" sx={{ mb: 1 }}>{t('Đơn {{code}}', { code: o.code })}</Typography>
                <OrderStatusLine order={o} />
              </Box>
              <Box
                sx={{
                  display: 'grid', gap: { xs: 2.5, lg: 3 }, alignItems: 'start', gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 7fr) minmax(0, 5fr)' },
                  gridTemplateAreas: { xs: '"info" "ticket" "actions" "timeline"', lg: '"ticket info" "ticket actions" "ticket timeline"' },
                }}
              >
                <Box sx={{ gridArea: 'info', ...panel }} component="section" aria-labelledby="info-title">
                  <Typography id="info-title" variant="h5" component="h2" sx={{ mb: 1.5 }}>{t('Giao nhận')}</Typography>
                  <OrderInfo order={o} />
                  <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: 3, mt: 1 }}>
                    <PhoneLink phone={o.restaurant.phone} label={t('quán')} />
                    {customerPhone ? <PhoneLink phone={customerPhone} label={t('khách')} /> : null}
                  </Box>
                </Box>
                <Box sx={{ gridArea: 'ticket', minWidth: 0 }}>
                  <OrderReasons order={o} />
                  <OrderTicket order={o} />
                </Box>
                {hasActions ? (
                  // Điện thoại: nút dính đáy, nằm trên thanh điều hướng. Máy tính: nằm trong dòng.
                  <Box
                    component="section" aria-label={t('Thao tác với đơn')}
                    sx={{
                      gridArea: 'actions', ...stickyButtons,
                      position: { xs: 'fixed', md: 'static' }, left: 0, right: 0, bottom: { xs: 64, md: 'auto' }, zIndex: 1050,
                      bgcolor: color.trang, borderTop: { xs: `1px solid ${color.vien}`, md: 'none' }, p: { xs: 1.5, md: 0 },
                    }}
                  >
                    <OrderActions order={o} />
                  </Box>
                ) : <Box sx={{ gridArea: 'actions', display: 'none' }} />}
                <Box sx={{ gridArea: 'timeline', ...panel }} component="section" aria-labelledby="tl-title">
                  <Typography id="tl-title" variant="h5" component="h2" sx={{ mb: 1.5 }}>{t('Lịch sử đơn')}</Typography>
                  <OrderTimeline order={o} />
                </Box>
              </Box>
              {hasActions ? <Box aria-hidden sx={{ height: { xs: 96, md: 0 } }} /> : null}
            </>
          )
        }}
      </QueryBoundary>
    </>
  )
}
