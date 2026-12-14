import { Box, Button, Link as MuiLink, Pagination, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography, useMediaQuery, useTheme } from '@mui/material'
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined'
import { useQuery } from '@tanstack/react-query'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { api, qk } from '../../../api/client'
import { EmptyState, ErrorState, ListSkeleton } from '../../../components/States'
import { formatDateTime } from '../../../lib/format'
import { color, radius } from '../../../theme/tokens'
import { PageHeader } from '../components/PageHeader'

import { t, translateText } from '../../../i18n'
const PAGE_SIZE = 30
const ACTION: Record<string, string> = {
  'user.create': 'Tạo tài khoản', 'user.update': 'Sửa tài khoản', 'user.lock': 'Khóa tài khoản', 'user.unlock': 'Mở khóa tài khoản',
  'promotion.create': 'Tạo khuyến mãi', 'promotion.update': 'Sửa khuyến mãi', 'promotion.delete': 'Xóa khuyến mãi',
  'restaurant.approved': 'Duyệt quán', 'restaurant.rejected': 'Từ chối quán', 'restaurant.suspended': 'Tạm ngưng quán', 'restaurant.pending': 'Quán đăng ký mới',
  'order.cancel': 'Hủy đơn', 'order.assign': 'Phân công shipper', 'order.unassign': 'Bỏ phân công shipper',
}
const ENTITY: Record<string, string> = { user: 'Tài khoản', promotion: 'Khuyến mãi', restaurant: 'Quán', order: 'Đơn hàng' }

export default function AuditPage() {
  const [params, setParams] = useSearchParams()
  const page = Math.max(1, Number(params.get('page')) || 1)
  const wide = useMediaQuery(useTheme().breakpoints.up('md'))
  const q = useQuery({ queryKey: qk.adminAudit(page), queryFn: () => api.admin.audit(page) })
  const pages = q.data ? Math.max(1, Math.ceil(q.data.total / PAGE_SIZE)) : 1
  return (
    <>
      <PageHeader title={t('Nhật ký thao tác')} subtitle={t('Ai đã làm gì và lúc nào với tài khoản, quán, khuyến mãi và đơn hàng. Diễn biến từng đơn nằm trong trang chi tiết đơn.')}
        actions={<Button component="a" href={api.admin.ordersCsvUrl()} download variant="outlined" startIcon={<FileDownloadOutlined />}>{t('Xuất đơn hàng (CSV)')}</Button>} />
      {q.isLoading ? <ListSkeleton rows={6} height={48} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data && q.data.items.length === 0 ? (
        <EmptyState title={t('Chưa có thao tác nào được ghi lại')} hint={t('Khi quản trị viên duyệt quán, khóa tài khoản hay phân công shipper, dòng nhật ký sẽ hiện ở đây.')} />
      ) : q.data ? (
        <>
          {!wide ? (
            <Box component="ul" aria-label={t('Nhật ký thao tác')} sx={{ listStyle: 'none', p: 0, m: 0, display: 'grid', gap: 1.25 }}>
              {q.data.items.map((a) => (
                <Box component="li" key={a.id} sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px`, p: 1.75 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1.5, alignItems: 'baseline' }}>
                    <Typography sx={{ fontWeight: 700 }}>{t(ACTION[a.action] ?? a.action)}</Typography>
                    <Typography variant="caption" color="text.secondary" className="tnum" sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(a.at)}</Typography>
                  </Box>
                  <Typography variant="body2" color="text.secondary">
                    {a.actorName ?? t('Hệ thống')} · {t(ENTITY[a.entity] ?? a.entity)}
                    {a.entityId !== null && (a.entity === 'order' ? <> <MuiLink component={RouterLink} to={`/quan-tri/don-hang/${a.entityId}`}>#{a.entityId}</MuiLink></> : <span className="tnum"> #{a.entityId}</span>)}
                  </Typography>
                  {a.detail ? <Typography variant="body2" sx={{ mt: 0.5, overflowWrap: 'anywhere' }}>{translateText(a.detail)}</Typography> : null}
                </Box>
              ))}
            </Box>
          ) : (
          <TableContainer sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px` }}>
            <Table size="small" aria-label={t('Nhật ký thao tác')} sx={{ minWidth: 760 }}>
              <TableHead><TableRow sx={{ '& th': { fontWeight: 700 } }}><TableCell>{t('Thời gian')}</TableCell><TableCell>{t('Người làm')}</TableCell><TableCell>{t('Việc đã làm')}</TableCell><TableCell>{t('Đối tượng')}</TableCell><TableCell>{t('Chi tiết')}</TableCell></TableRow></TableHead>
              <TableBody>
                {q.data.items.map((a) => (
                  <TableRow key={a.id} hover>
                    <TableCell className="tnum" sx={{ whiteSpace: 'nowrap' }}>{formatDateTime(a.at)}</TableCell>
                    <TableCell>{a.actorName ?? t('Hệ thống')}</TableCell>
                    <TableCell sx={{ fontWeight: 600 }}>{t(ACTION[a.action] ?? a.action)}</TableCell>
                    <TableCell>{t(ENTITY[a.entity] ?? a.entity)}{a.entityId !== null && (a.entity === 'order'
                      ? <> <MuiLink component={RouterLink} to={`/quan-tri/don-hang/${a.entityId}`}>#{a.entityId}</MuiLink></>
                      : <span className="tnum"> #{a.entityId}</span>)}</TableCell>
                    <TableCell sx={{ color: 'text.secondary' }}>{translateText(a.detail)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
          )}
          {pages > 1 && <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2.5 }}><Pagination count={pages} page={page} shape="rounded" color="primary" siblingCount={0} onChange={(_, v) => setParams(v > 1 ? { page: String(v) } : {}, { replace: true })} /></Box>}
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>{t('{{count}} dòng nhật ký, mới nhất ở trên.', { count: q.data.total })}</Typography>
        </>
      ) : null}
    </>
  )
}
