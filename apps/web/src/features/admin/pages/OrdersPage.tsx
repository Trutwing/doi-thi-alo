import { Alert, Box, Button, IconButton, InputAdornment, Link as MuiLink, MenuItem, Pagination, Skeleton, TextField, Typography, useMediaQuery, useTheme } from '@mui/material'
import ClearOutlined from '@mui/icons-material/ClearOutlined'
import SearchOutlined from '@mui/icons-material/SearchOutlined'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import type { OrderSummary } from '@dta/shared'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link as RouterLink, useNavigate, useSearchParams } from 'react-router-dom'
import { api, qk, type OrderQuery } from '../../../api/client'
import { StatusChip } from '../../../components/Bits'
import { EmptyState, ErrorState } from '../../../components/States'
import { formatDateTime, formatVnd } from '../../../lib/format'
import { color, radius } from '../../../theme/tokens'
import { PageHeader } from '../components/PageHeader'

import { t } from '../../../i18n'
import { useGridText, useGridColumns } from '../../../i18n/useGridText'
const PAGE_SIZE = 20
const STATUS_OPTIONS = [
  { v: '', l: 'Tất cả' },
  { v: 'active', l: 'Đang chạy' },
  { v: 'placed', l: 'Chờ quán xác nhận' },
  { v: 'confirmed,preparing,ready', l: 'Quán đang làm món' },
  { v: 'delivering', l: 'Đang giao' },
  { v: 'done', l: 'Đã kết thúc' },
  { v: 'delivered', l: 'Đã giao' },
  { v: 'delivery_failed', l: 'Giao không thành công' },
  { v: 'cancelled', l: 'Đã hủy' },
  { v: 'rejected', l: 'Quán từ chối' },
]

const itemText = (o: OrderSummary) => (o.itemCount > 1 ? t('{{name}} ({{count}} phần)', { name: o.firstItemName, count: o.itemCount }) : o.firstItemName)

const columns: GridColDef<OrderSummary>[] = [
  {
    field: 'code', headerName: 'Mã đơn', width: 130, sortable: false,
    renderCell: (p) => <MuiLink component={RouterLink} to={`/quan-tri/don-hang/${p.row.id}`} className="tnum" sx={{ fontWeight: 700 }}>{p.row.code}</MuiLink>,
  },
  { field: 'createdAt', headerName: 'Đặt lúc', width: 140, sortable: false, valueFormatter: (v: string) => formatDateTime(v), cellClassName: 'tnum' },
  { field: 'restaurantName', headerName: 'Quán', flex: 1.2, minWidth: 150, sortable: false },
  { field: 'customerName', headerName: 'Khách', flex: 1, minWidth: 120, sortable: false },
  { field: 'shipperName', headerName: 'Shipper', flex: 1, minWidth: 120, sortable: false, valueGetter: (_v, row) => row.shipperName ?? t('Chưa có') },
  { field: 'areaName', headerName: 'Giao tới', width: 110, sortable: false, valueFormatter: (v: string) => t(v) },
  { field: 'total', headerName: 'Tổng tiền', width: 112, type: 'number', align: 'right', headerAlign: 'right', sortable: false, valueFormatter: (v: number) => formatVnd(v), cellClassName: 'tnum' },
  { field: 'paymentMethod', headerName: 'Thanh toán', width: 100, sortable: false, valueGetter: (_v, row) => (row.paymentMethod === 'cod' ? t('Tiền mặt') : 'Online') },
  { field: 'status', headerName: 'Trạng thái', width: 178, sortable: false, renderCell: (p) => <StatusChip status={p.row.status} /> },
]

function MobileList({ rows }: { rows: OrderSummary[] }) {
  return (
    <Box component="ul" aria-label={t('Danh sách đơn')} sx={{ listStyle: 'none', m: 0, p: 0, bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px`, overflow: 'hidden' }}>
      {rows.map((o, i) => (
        <li key={o.id}>
          <Box component={RouterLink} to={`/quan-tri/don-hang/${o.id}`} sx={{ display: 'block', p: 2, color: 'inherit', textDecoration: 'none', borderTop: i === 0 ? 0 : `1px solid ${color.vien}`, '&:hover': { bgcolor: color.su } }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 1, mb: 0.5 }}>
              <Typography className="tnum" sx={{ fontWeight: 800 }}>{o.code}</Typography>
              <StatusChip status={o.status} />
            </Box>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2 }}>
              <Typography noWrap>{o.restaurantName} · {o.customerName}</Typography>
              <Typography className="tnum" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{formatVnd(o.total)}</Typography>
            </Box>
            <Typography variant="body2" color="text.secondary" noWrap>{itemText(o)} · {o.shipperName ?? t('chưa có shipper')}</Typography>
            <Typography variant="caption" color="text.secondary" className="tnum">{formatDateTime(o.createdAt)}</Typography>
          </Box>
        </li>
      ))}
    </Box>
  )
}

export default function OrdersPage() {
  const gridText = useGridText({ noRowsLabel: 'Không có đơn nào', noResultsOverlayLabel: 'Không tìm thấy đơn nào.' })
  const cols = useGridColumns(columns)
  const theme = useTheme()
  const table = useMediaQuery(theme.breakpoints.up('lg'))
  const nav = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = params.get('status') ?? ''
  const from = params.get('from') ?? ''
  const to = params.get('to') ?? ''
  const q = params.get('q') ?? ''
  const page = Math.max(1, Number(params.get('page')) || 1)
  const [text, setText] = useState(q)

  const update = (patch: Record<string, string>, keepPage = false) => setParams((p) => {
    const n = new URLSearchParams(p)
    for (const [k, v] of Object.entries(patch)) { if (v) n.set(k, v); else n.delete(k) }
    if (!keepPage) n.delete('page')
    return n
  }, { replace: true })

  // Ô tìm kiếm: chờ người dùng gõ xong rồi mới ghi lên URL.
  useEffect(() => {
    if (text === q) return
    const t = setTimeout(() => update({ q: text.trim() }), 350)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])
  useEffect(() => { setText(q) }, [q])

  const badRange = !!from && !!to && from > to
  const query: OrderQuery = { status: status || undefined, q: q || undefined, from: from || undefined, to: to || undefined, page, pageSize: PAGE_SIZE }
  const res = useQuery({ queryKey: qk.orders(query), queryFn: () => api.orders.list(query), placeholderData: keepPreviousData, enabled: !badRange })
  const filtered = !!(status || from || to || q)
  const clear = () => { setText(''); setParams({}, { replace: true }) }
  const total = res.data?.total ?? 0

  return (
    <>
      <PageHeader title={t('Đơn hàng')} subtitle={t('Giám sát đơn của toàn hệ thống. Mở một đơn để phân công shipper hoặc hủy đơn.')} />

      <Box component="form" role="search" aria-label={t('Lọc đơn')} onSubmit={(e) => e.preventDefault()} sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr', lg: '1.5fr 1fr 1fr 1fr' }, alignItems: 'start', mb: 2 }}>
        <TextField
          label={t('Mã đơn, quán hoặc tên khách')} size="small" value={text} onChange={(e) => setText(e.target.value)} sx={{ gridColumn: { sm: '1 / -1', lg: 'auto' } }}
          slotProps={{
            input: {
              startAdornment: <InputAdornment position="start"><SearchOutlined fontSize="small" /></InputAdornment>,
              endAdornment: text ? <InputAdornment position="end"><IconButton size="small" aria-label={t('Xóa ô tìm kiếm')} onClick={() => { setText(''); update({ q: '' }) }}><ClearOutlined fontSize="small" /></IconButton></InputAdornment> : undefined,
            },
          }}
        />
        <TextField select size="small" label={t('Trạng thái')} value={status} onChange={(e) => update({ status: e.target.value })}>
          {STATUS_OPTIONS.map((o) => <MenuItem key={o.v} value={o.v}>{t(o.l)}</MenuItem>)}
        </TextField>
        <TextField type="date" size="small" label={t('Từ ngày')} value={from} onChange={(e) => update({ from: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} />
        <TextField type="date" size="small" label={t('Đến ngày')} value={to} onChange={(e) => update({ to: e.target.value })} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: from || undefined } }} error={badRange} helperText={badRange ? t('Ngày kết thúc cần sau ngày bắt đầu.') : undefined} />
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, minHeight: 36, mb: 1.5 }}>
        <Typography variant="body2" color="text.secondary" role="status">{badRange ? '' : res.data ? t('{{count}} đơn', { count: total }) : t('Đang tải…')}</Typography>
        {filtered ? <Button size="small" color="inherit" onClick={clear}>{t('Xóa bộ lọc')}</Button> : null}
      </Box>

      {badRange ? (
        <Alert severity="warning">{t('Chọn lại khoảng ngày: ngày kết thúc cần sau ngày bắt đầu.')}</Alert>
      ) : res.isError ? (
        <ErrorState error={res.error} onRetry={() => res.refetch()} />
      ) : !res.data ? (
        <Skeleton variant="rounded" height={360} aria-label={t('Đang tải danh sách đơn')} />
      ) : res.data.total === 0 ? (
        <Box sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px` }}>
          <EmptyState
            title={filtered ? t('Không có đơn nào khớp bộ lọc') : t('Chưa có đơn nào')}
            hint={filtered ? t('Thử bỏ bớt bộ lọc hoặc chọn khoảng ngày rộng hơn.') : t('Đơn khách đặt sẽ hiện ở đây.')}
            action={filtered ? <Button variant="outlined" onClick={clear}>{t('Xóa bộ lọc')}</Button> : undefined}
          />
        </Box>
      ) : table ? (
        <DataGrid
          aria-label={t('Danh sách đơn')} autoHeight rows={res.data.items} columns={cols} loading={res.isFetching}
          paginationMode="server" rowCount={res.data.total} paginationModel={{ page: page - 1, pageSize: PAGE_SIZE }} pageSizeOptions={[PAGE_SIZE]}
          onPaginationModelChange={(m) => update({ page: m.page > 0 ? String(m.page + 1) : '' }, true)}
          disableColumnMenu disableColumnFilter disableColumnSelector disableRowSelectionOnClick hideFooterSelectedRowCount
          onRowClick={(p) => nav(`/quan-tri/don-hang/${p.row.id}`)} localeText={gridText}
          rowHeight={56} sx={{ bgcolor: color.trang, '& .MuiDataGrid-row': { cursor: 'pointer' }, '& .MuiDataGrid-columnHeaderTitle': { fontWeight: 700 } }}
        />
      ) : (
        <>
          <MobileList rows={res.data.items} />
          {res.data.total > PAGE_SIZE ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 2.5 }}>
              <Pagination count={Math.ceil(res.data.total / PAGE_SIZE)} page={page} siblingCount={0} shape="rounded" color="primary" onChange={(_, v) => update({ page: v > 1 ? String(v) : '' }, true)} />
            </Box>
          ) : null}
        </>
      )}
    </>
  )
}
