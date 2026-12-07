import { Alert, Box, Button, Rating, Typography } from '@mui/material'
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined'
import { useEffect, useState } from 'react'
import { Link as RouterLink, useParams, useSearchParams } from 'react-router-dom'
import { PAYMENT_TIMEOUT_MIN } from '@dta/shared'
import { ApiError } from '../../../api/client'
import { useOrder } from '../../../api/hooks'
import { Countdown } from '../../../components/Bits'
import { EmptyState, ErrorState, PageLoading } from '../../../components/States'
import { OrderActions, OrderInfo, OrderReasons, OrderStatusLine, OrderTicket, OrderTimeline } from '../../../components/OrderViews'
import { formatDateTime, formatVnd } from '../../../lib/format'
import { color } from '../../../theme/tokens'
import { OrderProgress } from '../components/OrderProgress'
import { PayDialog } from '../components/PayDialog'
import { ReviewDialog } from '../components/ReviewDialog'
import { useReorder } from '../useReorder'
import { useTitle } from '../hooks'

const wrap = { maxWidth: 1100, mx: 'auto', px: { xs: 2, md: 4 }, py: { xs: 3, md: 4 } } as const

export default function OrderPage() {
  const id = Number(useParams().id)
  const [params, setParams] = useSearchParams()
  const q = useOrder(id)
  const o = q.data
  useTitle(o ? `Đơn ${o.code}` : 'Đơn hàng')
  const reorder = useReorder()
  const [payOpen, setPayOpen] = useState(false)
  const [reviewOpen, setReviewOpen] = useState(false)

  // Vừa đặt đơn online xong thì mở sẵn hộp thoại thanh toán, rồi bỏ cờ trên địa chỉ để tải lại không mở lại.
  useEffect(() => {
    if (o && params.get('pay') === '1') {
      if (o.status === 'pending_payment') setPayOpen(true)
      const next = new URLSearchParams(params); next.delete('pay'); setParams(next, { replace: true })
    }
  }, [o, params, setParams])

  if (q.isLoading) return <Box sx={wrap}><PageLoading label="Đang mở đơn…" /></Box>
  if (q.isError) {
    const gone = q.error instanceof ApiError && q.error.status === 404
    return <Box sx={wrap}>{gone ? <EmptyState title="Không tìm thấy đơn này" hint="Đơn không có hoặc không thuộc tài khoản của bạn." action={<Button component={RouterLink} to="/don-hang" variant="outlined">Về danh sách đơn</Button>} /> : <ErrorState error={q.error} onRetry={() => q.refetch()} />}</Box>
  }
  if (!o) return null

  const payDeadline = new Date(new Date(o.createdAt).getTime() + PAYMENT_TIMEOUT_MIN * 60_000).toISOString()
  const terminal = ['delivered', 'cancelled', 'rejected', 'delivery_failed'].includes(o.status)

  return (
    <Box sx={wrap}>
      <Button component={RouterLink} to="/don-hang" startIcon={<ArrowBackOutlined />} color="inherit" sx={{ mb: 1, ml: -1, color: 'text.secondary' }}>Đơn hàng của tôi</Button>
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 2, flexWrap: 'wrap', mb: 1 }}>
        <Typography variant="h2" component="h1" className="tnum">{o.code}</Typography>
        <Typography color="text.secondary">{o.restaurant.name} · đặt lúc {formatDateTime(o.createdAt)}</Typography>
      </Box>
      <Box sx={{ mb: 2.5 }}><OrderStatusLine order={o} /></Box>

      <Box sx={{ display: 'grid', gap: 2, mb: 3 }}>
        {o.status === 'pending_payment' && (
          <Alert severity="warning" action={<Button variant="contained" color="secondary" onClick={() => setPayOpen(true)}>Thanh toán {formatVnd(o.total)}</Button>} sx={{ alignItems: 'center' }}>
            Đơn chưa sang quán vì chưa thanh toán. <Countdown to={payDeadline} label="Còn" /> để thanh toán, quá giờ đơn tự hủy.
            {o.paymentStatus === 'failed' && ' Lần thanh toán trước chưa thành công, bạn thử lại nhé.'}
          </Alert>
        )}
        <OrderReasons order={o} />
        {o.paymentStatus === 'refunded' && <Alert severity="info">Tiền của đơn này đã được hoàn lại.</Alert>}
        <OrderProgress status={o.status} />
        {o.allowedActions.length > 0 && <Box sx={{ maxWidth: 360 }}><OrderActions order={o} size="medium" /></Box>}
        {o.status === 'delivered' && o.canReview && (
          <Alert severity="success" action={<Button variant="contained" color="secondary" onClick={() => setReviewOpen(true)}>Đánh giá đơn này</Button>} sx={{ alignItems: 'center' }}>Đơn đã giao xong. Bạn thấy bữa này thế nào?</Alert>
        )}
        {o.review && (
          <Box sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: '14px', p: 2 }}>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>Đánh giá của bạn</Typography>
            <Rating value={o.review.rating} readOnly size="small" sx={{ color: color.nghe }} aria-label={`${o.review.rating} sao`} />
            {o.review.comment && <Typography sx={{ mt: 0.5 }}>{o.review.comment}</Typography>}
          </Box>
        )}
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, gap: 4, alignItems: 'start' }}>
        <Box>
          <OrderTicket order={o} />
          {terminal && (
            <Button variant="outlined" fullWidth disabled={reorder.isPending} onClick={() => reorder.mutate(o.id)}>{reorder.isPending ? 'Đang chuẩn bị giỏ…' : 'Đặt lại đơn này'}</Button>
          )}
        </Box>
        <Box sx={{ display: 'grid', gap: 3 }}>
          <Box><Typography variant="h5" component="h2" sx={{ mb: 1.5 }}>Thông tin giao hàng</Typography><OrderInfo order={o} /></Box>
          <Box><Typography variant="h5" component="h2" sx={{ mb: 1.5 }}>Diễn biến đơn</Typography><OrderTimeline order={o} /></Box>
        </Box>
      </Box>

      <PayDialog order={o} open={payOpen} onClose={() => setPayOpen(false)} />
      <ReviewDialog order={o} open={reviewOpen} onClose={() => setReviewOpen(false)} />
    </Box>
  )
}
