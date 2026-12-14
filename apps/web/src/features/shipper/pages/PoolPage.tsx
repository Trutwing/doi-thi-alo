import { Alert, Box, Button, Typography } from '@mui/material'
import type { PoolOrder } from '@dta/shared'
import { useMutation } from '@tanstack/react-query'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { api, ApiError } from '../../../api/client'
import { useInvalidateOrders } from '../../../api/hooks'
import { StatusChip } from '../../../components/Bits'
import { EmptyState, ListSkeleton, QueryBoundary } from '../../../components/States'
import { Ticket } from '../../../components/Ticket'
import { useToast } from '../../../components/Toast'
import { formatKm, formatVnd } from '../../../lib/format'
import { PageTitle } from '../components/Bits'
import { usePool, useShipperSummary } from '../hooks'
import { useTitle } from '../../../lib/useTitle'

import { t, tx, localAddress } from '../../../i18n'
const DASH = '#B8C2D8'

function Entry({ o, full, busy, onAccept }: { o: PoolOrder; full: boolean; busy: boolean; onAccept: () => void }) {
  return (
    <Box component="article" aria-label={t('Đơn {{code}}', { code: o.code })}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 1.5 }}>
        <Box>
          <Typography className="tnum" sx={{ fontFamily: 'var(--mui-typography-h1-fontFamily)', fontWeight: 800, fontSize: '2rem', lineHeight: 1.1, letterSpacing: '-0.02em' }}>{formatVnd(o.shipFee)}</Typography>
          <Typography variant="body2" color="text.secondary">{tx('phí giao bạn nhận, quãng đường {{km}}', { km: <span className="tnum">{formatKm(o.distanceKm)}</span> })}</Typography>
        </Box>
        <StatusChip status={o.status} />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: 'max-content minmax(0, 1fr)', columnGap: 1.5, rowGap: 0.75, mt: 1.75 }}>
        <Typography variant="subtitle2" color="text.secondary">{t('Lấy')}</Typography>
        <Box>
          <Typography sx={{ fontWeight: 600 }}>{o.restaurantName}</Typography>
          <Typography variant="body2" color="text.secondary">{localAddress(o.restaurantStreet)}, {t(o.restaurantAreaName)}</Typography>
        </Box>
        <Typography variant="subtitle2" color="text.secondary">{t('Giao')}</Typography>
        <Typography sx={{ fontWeight: 600 }}>{t(o.deliveryAreaName)}</Typography>
      </Box>

      <Typography sx={{ mt: 1.5 }}>
        {o.collectAmount > 0 ? tx('Thu tiền mặt {{amount}}', { amount: <b className="tnum">{formatVnd(o.collectAmount)}</b> }) : t('Khách đã trả online, không thu tiền mặt')}
        <Typography component="span" color="text.secondary"> {t('({{count}} phần)', { count: o.itemCount })}</Typography>
      </Typography>

      <Button
        variant="contained" color="secondary" size="large" fullWidth disabled={full || busy} onClick={onAccept}
        aria-describedby={full ? 'pool-full-note' : undefined} sx={{ mt: 1.75 }}
      >
        {t('Nhận đơn này')}
      </Button>
      {full ? <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>{t('Đã đủ 3 đơn, chưa nhận thêm được.')}</Typography> : null}
      <Button component={Link} to={`/giao-hang/don/${o.id}`} color="inherit" fullWidth sx={{ mt: 0.5, minHeight: 44 }}>{t('Xem phiếu order')}</Button>
    </Box>
  )
}

export default function PoolPage() {
  useTitle('Chợ đơn')
  const pool = usePool()
  const summary = useShipperSummary()
  const invalidate = useInvalidateOrders()
  const toast = useToast()

  const accept = useMutation({
    mutationFn: (o: PoolOrder) => api.orders.act(o.id, 'accept'),
    onSuccess: (_d, o) => { invalidate(); toast.success(t('Đã nhận đơn {{code}}. Bạn xem đơn ở mục Đang giao.', { code: o.code })) },
    onError: (e: Error) => {
      invalidate()
      // Đơn bị shipper khác nhận trước là chuyện thường: nói nhẹ nhàng, chợ đơn đã được làm mới.
      toast.error(e instanceof ApiError && e.rule === 'BR09' ? t('Đơn này vừa có shipper khác nhận trước. Bạn chọn đơn khác nhé.') : e.message)
    },
  })

  const full = !!summary.data && summary.data.activeCount >= summary.data.maxActive
  const sorted = useMemo(() => [...(pool.data ?? [])].sort((a, b) => (Number(b.status === 'ready') - Number(a.status === 'ready')) || a.createdAt.localeCompare(b.createdAt)), [pool.data])

  return (
    <>
      <PageTitle title={t('Đơn mới')} subtitle={pool.data ? t('{{count}} đơn đang chờ shipper nhận. Đơn mới vào sẽ tự hiện ở đây.', { count: pool.data.length }) : t('Đang tải chợ đơn…')} />
      {full ? (
        <Alert id="pool-full-note" severity="info" sx={{ mb: 2.5 }} action={<Button component={Link} to="/giao-hang" color="inherit" size="small">{t('Xem đơn đang giữ')}</Button>}>
          {t('Bạn đang giữ đủ 3 đơn. Giao xong hoặc trả một đơn để nhận thêm.')}
        </Alert>
      ) : null}
      <QueryBoundary
        query={pool} skeleton={<ListSkeleton rows={3} height={220} />} isEmpty={(d) => d.length === 0}
        empty={<EmptyState title={t('Chưa có đơn nào trong chợ đơn')} hint={t('Khi quán nhận đơn của khách, đơn hiện ở đây ngay. Bạn không cần tải lại trang.')} />}
      >
        {() => (
          <Box sx={{ maxWidth: 720 }}>
            <Ticket aria-label={t('Danh sách đơn đang chờ shipper')}>
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
                {sorted.map((o, i) => (
                  <Box component="li" key={o.id} sx={{ px: 2.5, py: 2.25, borderTop: i === 0 ? 0 : `1.5px dashed ${DASH}` }}>
                    <Entry o={o} full={full} busy={accept.isPending} onAccept={() => accept.mutate(o)} />
                  </Box>
                ))}
              </Box>
            </Ticket>
          </Box>
        )}
      </QueryBoundary>
    </>
  )
}
