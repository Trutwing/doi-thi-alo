import { Box, Button, Pagination, Tab, Tabs, Typography } from '@mui/material'
import { useSearchParams, Link as RouterLink } from 'react-router-dom'
import { StatusChip } from '../../../components/Bits'
import { useOrders } from '../../../api/hooks'
import { EmptyState, ErrorState, ListSkeleton } from '../../../components/States'
import { useI18n } from '../../../i18n'
import { formatDateTime, formatTime, formatVnd } from '../../../lib/format'
import { color } from '../../../theme/tokens'
import { useReorder } from '../useReorder'
import { useTitle } from '../hooks'

const PAGE_SIZE = 10

export default function OrdersPage() {
  const { t } = useI18n()
  useTitle('Đơn hàng của tôi')
  const [params, setParams] = useSearchParams()
  const tab = params.get('tab') === 'done' ? 'done' : 'active'
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  const q = useOrders({ status: tab, page, pageSize: PAGE_SIZE })
  const reorder = useReorder()
  const pages = q.data ? Math.max(1, Math.ceil(q.data.total / PAGE_SIZE)) : 1

  return (
    <Box sx={{ maxWidth: 860, mx: 'auto', px: { xs: 2, md: 4 }, py: { xs: 3, md: 4 } }}>
      <Typography variant="h2" component="h1" sx={{ mb: 2 }}>{t('Đơn hàng của tôi')}</Typography>
      <Tabs value={tab} onChange={(_, v) => setParams(v === 'done' ? { tab: 'done' } : {}, { replace: true })} aria-label={t('Lọc đơn hàng')} sx={{ mb: 2, borderBottom: `1px solid ${color.vien}` }}>
        <Tab value="active" label={t('Đang chạy')} />
        <Tab value="done" label={t('Đã xong')} />
      </Tabs>

      {q.isLoading ? <ListSkeleton rows={4} height={96} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data && q.data.items.length === 0 ? (
        tab === 'active'
          ? <EmptyState title={t('Không có đơn nào đang chạy')} hint={t('Đơn bạn vừa đặt sẽ hiện ở đây cho tới khi giao xong.')} action={<Button component={RouterLink} to="/" variant="contained">{t('Tìm món ngon')}</Button>} />
          : <EmptyState title={t('Chưa có đơn nào đã xong')} hint={t('Các đơn đã giao, đã hủy hoặc bị từ chối nằm ở đây.')} />
      ) : (
        <>
          <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5 }}>
            {q.data?.items.map((o) => (
              <Box component="li" key={o.id} sx={{ position: 'relative', bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: '14px', p: 2, display: 'grid', gridTemplateColumns: '1fr auto', gap: 1, '&:hover': { borderColor: color.lam } }}>
                <Box sx={{ minWidth: 0 }}>
                  <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 700 }}>
                    <Box component={RouterLink} to={`/don-hang/${o.id}`} sx={{ color: 'inherit', textDecoration: 'none', '&::after': { content: '""', position: 'absolute', inset: 0, borderRadius: '14px' } }}>{o.restaurantName}</Box>
                  </Typography>
                  <Typography variant="body2" color="text.secondary" noWrap>{o.itemCount > 1 ? t('{{name}} và {{count}} món khác', { name: o.firstItemName, count: o.itemCount - 1 }) : o.firstItemName}</Typography>
                  <Typography variant="caption" className="tnum" color="text.secondary">{o.code} · {formatDateTime(o.createdAt)}</Typography>
                  {o.confirmDeadline && <Typography variant="caption" sx={{ display: 'block', color: color.mucNhat }}>{t('Quán xác nhận trước {{time}}', { time: formatTime(o.confirmDeadline) })}</Typography>}
                </Box>
                <Box sx={{ textAlign: 'right', display: 'grid', gap: 0.75, justifyItems: 'end', alignContent: 'start' }}>
                  <StatusChip status={o.status} />
                  <Typography className="tnum" sx={{ fontWeight: 800 }}>{formatVnd(o.total)}</Typography>
                  {tab === 'done' && (
                    <Button size="small" variant="outlined" disabled={reorder.isPending} onClick={() => reorder.mutate(o.id)} sx={{ position: 'relative', zIndex: 1 }}>{t('Đặt lại')}</Button>
                  )}
                </Box>
              </Box>
            ))}
          </Box>
          {pages > 1 && <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}><Pagination count={pages} page={page} color="primary" onChange={(_, p) => { const n = new URLSearchParams(params); n.set('page', String(p)); setParams(n, { replace: true }) }} /></Box>}
        </>
      )}
    </Box>
  )
}
