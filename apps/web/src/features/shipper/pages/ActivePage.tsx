import { Box, Button, Skeleton, Stack, Typography } from '@mui/material'
import type { OrderStatus, OrderSummary } from '@dta/shared'
import { Link } from 'react-router-dom'
import { useOrder, useOrders } from '../../../api/hooks'
import { StatusChip } from '../../../components/Bits'
import { OrderActions } from '../../../components/OrderViews'
import { EmptyState, ErrorState, QueryBoundary } from '../../../components/States'
import { Ticket, TicketBody, TicketHead, TicketRow, TicketRule } from '../../../components/Ticket'
import { formatKm, formatVnd } from '../../../lib/format'
import { color, radius } from '../../../theme/tokens'
import { PageTitle, PhoneLink, STEP_HINT } from '../components/Bits'
import { useShipperSummary } from '../hooks'
import { useTitle } from '../../../lib/useTitle'

import { t, tx, localAddress } from '../../../i18n'
const DASH = '#B8C2D8'

/** Dải tóm tắt: 3 ô chỗ (BR10), số đơn đã giao hôm nay, tiền phí giao hôm nay. */
function SummaryStrip() {
  const q = useShipperSummary()
  if (q.isLoading) return <Skeleton variant="rounded" height={132} sx={{ mb: 3 }} />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const s = q.data
  if (!s) return null
  const free = s.maxActive - s.activeCount
  return (
    <Box component="section" aria-label={t('Tóm tắt hôm nay')} sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px`, p: 2, mb: 3 }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          <Typography sx={{ fontWeight: 700 }}>{t('Đang giữ')}</Typography>
          <Box role="img" aria-label={t('Đang giữ {{active}} trên {{max}} đơn', { active: s.activeCount, max: s.maxActive })} sx={{ display: 'flex', gap: 0.75 }}>
            {Array.from({ length: s.maxActive }, (_, i) => (
              <Box key={i} aria-hidden sx={{ width: 30, height: 22, borderRadius: '5px', ...(i < s.activeCount ? { bgcolor: color.lam } : { border: `2px dashed ${DASH}` }) }} />
            ))}
          </Box>
        </Box>
        <Typography className="tnum" sx={{ fontWeight: 700, textAlign: 'right' }}>
          {t('{{active}}/{{max}} đơn', { active: s.activeCount, max: s.maxActive })}
          <Typography component="span" variant="caption" color={free > 0 ? 'text.secondary' : 'error'} sx={{ display: 'block', fontWeight: 500 }}>
            {free > 0 ? t('Còn trống {{count}} chỗ', { count: free }) : t('Đã đủ đơn')}
          </Typography>
        </Typography>
      </Box>
      <Box role="presentation" sx={{ borderTop: `1.5px dashed ${DASH}`, my: 1.5 }} />
      <Box sx={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2 }}>
        <Typography>{tx('Hôm nay đã giao {{count}} đơn', { count: <b className="tnum">{s.deliveredToday}</b> }, s.deliveredToday)}</Typography>
        <Box sx={{ textAlign: 'right' }}>
          <Typography className="tnum" sx={{ fontFamily: 'var(--mui-typography-h1-fontFamily)', fontWeight: 800, fontSize: '1.5rem', lineHeight: 1.1, letterSpacing: '-0.02em' }}>{formatVnd(s.earningsToday)}</Typography>
          <Typography variant="caption" color="text.secondary">{t('tiền phí giao, chưa gồm tiền món')}</Typography>
        </Box>
      </Box>
    </Box>
  )
}

function Block({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <Box sx={{ py: 0.75 }}>
      <Typography variant="subtitle2" color="text.secondary">{label}</Typography>
      {children}
    </Box>
  )
}

/** Phiếu giao hàng: một đơn đang giữ, nút hành động chính cao 48px ở cuối phiếu. */
function ActiveTicket({ summary }: { summary: OrderSummary }) {
  const q = useOrder(summary.id)
  if (q.isLoading) return <Skeleton variant="rounded" height={340} aria-label={t('Đang tải đơn')} />
  if (q.isError) return <ErrorState error={q.error} onRetry={() => q.refetch()} />
  const o = q.data
  if (!o) return null
  const delivering = o.status === 'delivering'
  const collect = o.paymentMethod === 'cod' && o.paymentStatus !== 'paid'

  return (
    <Ticket aria-label={t('Đơn giao {{code}}', { code: o.code })}>
      <TicketHead title={o.restaurant.name} meta={o.code} action={<StatusChip status={o.status} size="medium" />} />
      <TicketRule />
      <TicketBody>
        <Typography sx={{ fontWeight: 600, mb: 0.5 }}>{t(STEP_HINT[o.status] ?? '')}</Typography>
        <Block label={t('Lấy món tại')}>
          <Typography>{localAddress(o.restaurant.street)}, {t(o.restaurant.areaName)}</Typography>
          <PhoneLink phone={o.restaurant.phone} label={t('quán')} />
        </Block>
        <Block label={t('Giao tới')}>
          {delivering && o.delivery.phone ? (
            <>
              <Typography sx={{ fontWeight: 600 }}>{o.delivery.recipientName}</Typography>
              <Typography>{localAddress(o.delivery.street)}, {t(o.delivery.areaName)}</Typography>
              <PhoneLink phone={o.delivery.phone} label={t('khách')} />
            </>
          ) : (
            <>
              <Typography sx={{ fontWeight: 600 }}>{t(o.delivery.areaName)}</Typography>
              <Typography variant="body2" color="text.secondary">{t('Địa chỉ và số điện thoại của khách sẽ hiện sau khi bạn lấy món.')}</Typography>
            </>
          )}
        </Block>
        <TicketRow label={t('Quãng đường')} value={formatKm(o.delivery.distanceKm)} tone="muted" />
        <TicketRow label={t('Phí giao bạn nhận')} value={formatVnd(o.deliveryFee)} tone="muted" />
      </TicketBody>
      <TicketRule solid />
      <Box sx={{ px: 2.5, pb: 1.5 }}>
        {collect ? (
          <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2 }}>
            <Typography sx={{ fontWeight: 700 }}>{t('Thu của khách')}</Typography>
            <Typography className="tnum" sx={{ fontFamily: 'var(--mui-typography-h1-fontFamily)', fontWeight: 800, fontSize: '2.1rem', letterSpacing: '-0.02em', lineHeight: 1.1 }}>{formatVnd(o.total)}</Typography>
          </Box>
        ) : (
          <Box>
            <Typography sx={{ fontWeight: 700 }}>{t('Không thu tiền mặt')}</Typography>
            <Typography variant="body2" color="text.secondary">{t('Khách đã thanh toán online.')}</Typography>
          </Box>
        )}
      </Box>
      <Box sx={{ px: 2.5, pb: 1 }}>
        <OrderActions order={o} size="large" direction="column" />
        <Button component={Link} to={`/giao-hang/don/${o.id}`} color="inherit" fullWidth sx={{ mt: 1, minHeight: 44 }}>{t('Xem chi tiết đơn')}</Button>
      </Box>
    </Ticket>
  )
}

const RANK: Partial<Record<OrderStatus, number>> = { delivering: 0, ready: 1, preparing: 2, confirmed: 3 }

export default function ActivePage() {
  useTitle('Đơn đang giao')
  const orders = useOrders({ status: 'active', pageSize: 20 })
  const sorted = (items: OrderSummary[]) => [...items].sort((a, b) => (RANK[a.status] ?? 9) - (RANK[b.status] ?? 9) || a.createdAt.localeCompare(b.createdAt))
  return (
    <>
      <PageTitle title={t('Đang giao')} subtitle={t('Các đơn bạn đang giữ, đơn cần làm ngay nằm trên cùng.')} />
      <SummaryStrip />
      <QueryBoundary
        query={orders} skeleton={<Stack spacing={3}><Skeleton variant="rounded" height={340} /><Skeleton variant="rounded" height={340} /></Stack>}
        isEmpty={(d) => d.items.length === 0}
        empty={<EmptyState title={t('Bạn chưa giữ đơn nào')} hint={t('Vào Đơn mới để chọn đơn gần bạn. Mỗi lần bạn giữ được tối đa 3 đơn.')} action={<Button component={Link} to="/giao-hang/don-moi" variant="contained" size="large">{t('Xem đơn mới')}</Button>} />}
      >
        {(d) => (
          <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'repeat(2, minmax(0, 1fr))', xl: 'repeat(3, minmax(0, 1fr))' }, alignItems: 'start' }}>
            {sorted(d.items).map((s) => <ActiveTicket key={s.id} summary={s} />)}
          </Box>
        )}
      </QueryBoundary>
    </>
  )
}
