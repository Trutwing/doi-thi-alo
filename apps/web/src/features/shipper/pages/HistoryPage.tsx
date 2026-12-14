import { Box, Button, Typography } from '@mui/material'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useOrders } from '../../../api/hooks'
import { StatusChip } from '../../../components/Bits'
import { EmptyState, ErrorState, ListSkeleton } from '../../../components/States'
import { formatDate, formatTime, formatVnd } from '../../../lib/format'
import { color, radius } from '../../../theme/tokens'
import { PageTitle } from '../components/Bits'
import { vnDay } from '../hooks'
import { useTitle } from '../../../lib/useTitle'

import { t, tx } from '../../../i18n'
const STEP = 20

/** Các đơn đã giao hoặc giao không thành công, nhóm theo ngày giao, mới nhất ở trên. */
export default function HistoryPage() {
  useTitle('Lịch sử giao hàng')
  const [limit, setLimit] = useState(STEP)
  const q = useOrders({ status: 'delivered,delivery_failed,cancelled', pageSize: limit })
  const groups = useMemo(() => {
    const m = new Map<string, NonNullable<typeof q.data>['items']>()
    for (const o of q.data?.items ?? []) { const d = vnDay(o.createdAt); m.set(d, [...(m.get(d) ?? []), o]) }
    return [...m.entries()]
  }, [q.data])
  const total = q.data?.total ?? 0

  return (
    <>
      <PageTitle title={t('Lịch sử giao hàng')} subtitle={t('Các đơn bạn đã nhận và đã xong.')} />
      {q.isLoading ? <ListSkeleton rows={4} height={72} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : groups.length === 0 ? (
        <EmptyState title={t('Chưa có đơn nào đã xong')} hint={t('Đơn bạn giao xong sẽ hiện ở đây, kèm ngày giờ.')} />
      ) : (
        <Box sx={{ display: 'grid', gap: 3 }}>
          {groups.map(([day, items]) => (
            <Box key={day} component="section" aria-labelledby={`h-${day}`}>
              <Typography id={`h-${day}`} variant="h6" component="h2" sx={{ mb: 1 }}>{formatDate(items[0].createdAt)}</Typography>
              <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px`, overflow: 'hidden' }}>
                {items.map((o, i) => (
                  <li key={o.id}>
                    <Box component={Link} to={`/giao-hang/don/${o.id}`} sx={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 0.5, p: 2, minHeight: 64, color: 'inherit', textDecoration: 'none', borderTop: i ? `1px solid ${color.vien}` : 0, '&:hover': { bgcolor: color.su } }}>
                      <Box sx={{ minWidth: 0 }}>
                        <Typography sx={{ fontWeight: 700 }} noWrap>{o.restaurantName}</Typography>
                        <Typography variant="body2" color="text.secondary" noWrap>{tx('Giao tới {{area}} · {{code}} · {{time}}', { area: t(o.areaName), code: <span className="tnum">{o.code}</span>, time: <span className="tnum">{formatTime(o.createdAt)}</span> })}</Typography>
                      </Box>
                      <Box sx={{ display: 'grid', justifyItems: 'end', gap: 0.5 }}>
                        <StatusChip status={o.status} />
                        <Typography variant="body2" className="tnum" sx={{ fontWeight: 600 }}>{formatVnd(o.total)}</Typography>
                      </Box>
                    </Box>
                  </li>
                ))}
              </Box>
            </Box>
          ))}
          {limit < total && limit < 100 && <Box sx={{ display: 'flex', justifyContent: 'center' }}><Button variant="outlined" onClick={() => setLimit((l) => Math.min(100, l + STEP))}>{t('Xem thêm')}</Button></Box>}
          <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center' }}>{t('Đang hiện {{shown}} trên {{total}} đơn.', { shown: Math.min(limit, total), total })}</Typography>
        </Box>
      )}
    </>
  )
}
