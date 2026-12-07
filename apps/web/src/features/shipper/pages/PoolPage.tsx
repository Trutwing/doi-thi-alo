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

const DASH = '#B8C2D8'

function Entry({ o, full, busy, onAccept }: { o: PoolOrder; full: boolean; busy: boolean; onAccept: () => void }) {
  return (
    <Box component="article" aria-label={`Đơn ${o.code}`}>
      <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 1.5 }}>
        <Box>
          <Typography className="tnum" sx={{ fontFamily: 'var(--mui-typography-h1-fontFamily)', fontWeight: 800, fontSize: '2rem', lineHeight: 1.1, letterSpacing: '-0.02em' }}>{formatVnd(o.shipFee)}</Typography>
          <Typography variant="body2" color="text.secondary">phí giao bạn nhận, quãng đường <span className="tnum">{formatKm(o.distanceKm)}</span></Typography>
        </Box>
        <StatusChip status={o.status} />
      </Box>

      <Box sx={{ display: 'grid', gridTemplateColumns: '40px minmax(0, 1fr)', rowGap: 0.75, mt: 1.75 }}>
        <Typography variant="subtitle2" color="text.secondary">Lấy</Typography>
        <Box>
          <Typography sx={{ fontWeight: 600 }}>{o.restaurantName}</Typography>
          <Typography variant="body2" color="text.secondary">{o.restaurantStreet}, {o.restaurantAreaName}</Typography>
        </Box>
        <Typography variant="subtitle2" color="text.secondary">Giao</Typography>
        <Typography sx={{ fontWeight: 600 }}>{o.deliveryAreaName}</Typography>
      </Box>

      <Typography sx={{ mt: 1.5 }}>
        {o.collectAmount > 0 ? <>Thu tiền mặt <b className="tnum">{formatVnd(o.collectAmount)}</b></> : 'Khách đã trả online, không thu tiền mặt'}
        <Typography component="span" color="text.secondary"> ({o.itemCount} phần)</Typography>
      </Typography>

      <Button
        variant="contained" color="secondary" size="large" fullWidth disabled={full || busy} onClick={onAccept}
        aria-describedby={full ? 'pool-full-note' : undefined} sx={{ mt: 1.75 }}
      >
        Nhận đơn này
      </Button>
      {full ? <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>Đã đủ 3 đơn, chưa nhận thêm được.</Typography> : null}
      <Button component={Link} to={`/giao-hang/don/${o.id}`} color="inherit" fullWidth sx={{ mt: 0.5, minHeight: 44 }}>Xem phiếu order</Button>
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
    onSuccess: (_d, o) => { invalidate(); toast.success(`Đã nhận đơn ${o.code}. Bạn xem đơn ở mục Đang giao.`) },
    onError: (e: Error) => {
      invalidate()
      // Đơn bị shipper khác nhận trước là chuyện thường: nói nhẹ nhàng, chợ đơn đã được làm mới.
      toast.error(e instanceof ApiError && e.rule === 'BR09' ? 'Đơn này vừa có shipper khác nhận trước. Bạn chọn đơn khác nhé.' : e.message)
    },
  })

  const full = !!summary.data && summary.data.activeCount >= summary.data.maxActive
  const sorted = useMemo(() => [...(pool.data ?? [])].sort((a, b) => (Number(b.status === 'ready') - Number(a.status === 'ready')) || a.createdAt.localeCompare(b.createdAt)), [pool.data])

  return (
    <>
      <PageTitle title="Đơn mới" subtitle={pool.data ? `${pool.data.length} đơn đang chờ shipper nhận. Đơn mới vào sẽ tự hiện ở đây.` : 'Đang tải chợ đơn…'} />
      {full ? (
        <Alert id="pool-full-note" severity="info" sx={{ mb: 2.5 }} action={<Button component={Link} to="/giao-hang" color="inherit" size="small">Xem đơn đang giữ</Button>}>
          Bạn đang giữ đủ 3 đơn. Giao xong hoặc trả một đơn để nhận thêm.
        </Alert>
      ) : null}
      <QueryBoundary
        query={pool} skeleton={<ListSkeleton rows={3} height={220} />} isEmpty={(d) => d.length === 0}
        empty={<EmptyState title="Chưa có đơn nào trong chợ đơn" hint="Khi quán nhận đơn của khách, đơn hiện ở đây ngay. Bạn không cần tải lại trang." />}
      >
        {() => (
          <Box sx={{ maxWidth: 720 }}>
            <Ticket aria-label="Danh sách đơn đang chờ shipper">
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
