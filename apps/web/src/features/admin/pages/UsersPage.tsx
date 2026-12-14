import { Box, Button, Chip, FormControlLabel, InputAdornment, Pagination, Skeleton, Stack, Switch, Tab, Tabs, TextField, Tooltip, Typography, useMediaQuery, useTheme } from '@mui/material'
import AddOutlined from '@mui/icons-material/AddOutlined'
import SearchOutlined from '@mui/icons-material/SearchOutlined'
import { DataGrid, type GridColDef } from '@mui/x-data-grid'
import { ROLE_LABEL, type AdminShipperRow, type AdminUserRow, type Role } from '@dta/shared'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, qk } from '../../../api/client'
import { useAuth } from '../../../auth/AuthProvider'
import { ConfirmDialog } from '../../../components/Dialogs'
import { ErrorState } from '../../../components/States'
import { useToast } from '../../../components/Toast'
import { formatDate } from '../../../lib/format'
import { color } from '../../../theme/tokens'
import { PageHeader } from '../components/PageHeader'
import { UserDialog } from '../components/UserDialog'

import { t } from '../../../i18n'
import { useGridText } from '../../../i18n/useGridText'
const PAGE_SIZE = 20
const TABS: Role[] = ['customer', 'restaurant', 'shipper', 'admin']
const TAB_LABEL: Record<Role, string> = { customer: 'Khách hàng', restaurant: 'Chủ quán', shipper: 'Shipper', admin: 'Quản trị' }

export default function UsersPage() {
  const gridText = useGridText({ noRowsLabel: 'Không có tài khoản nào khớp.' })
  const me = useAuth().user
  const table = useMediaQuery(useTheme().breakpoints.up('md'))
  const toast = useToast()
  const qc = useQueryClient()
  const [params, setParams] = useSearchParams()
  const roleParam = params.get('role') as Role | null
  const role: Role = roleParam && TABS.includes(roleParam) ? roleParam : 'customer'
  const q = params.get('q') ?? ''
  const locked = params.get('locked') === '1'
  const page = Math.max(1, Number(params.get('page')) || 1)
  const [text, setText] = useState(q)
  const [edit, setEdit] = useState<AdminUserRow | null>(null)
  const [dialog, setDialog] = useState(false)
  const [confirm, setConfirm] = useState<AdminUserRow | null>(null)

  const set = (patch: Record<string, string>, keepPage = false) => setParams((p) => { const n = new URLSearchParams(p); for (const [k, v] of Object.entries(patch)) { if (v) n.set(k, v); else n.delete(k) } if (!keepPage) n.delete('page'); return n }, { replace: true })
  useEffect(() => { if (text === q) return; const t = setTimeout(() => set({ q: text.trim() }), 350); return () => clearTimeout(t) /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [text])
  useEffect(() => setText(q), [q])

  const query = { role, q: q || undefined, locked: locked || undefined, page, pageSize: PAGE_SIZE }
  const users = useQuery({ queryKey: qk.adminUsers(query), queryFn: () => api.admin.users(query), placeholderData: keepPreviousData })
  const shippers = useQuery({ queryKey: qk.adminShippers, queryFn: api.admin.shippers, enabled: role === 'shipper' })
  const load = useMemo(() => new Map<number, AdminShipperRow>((shippers.data ?? []).map((s) => [s.id, s])), [shippers.data])

  const toggle = useMutation({
    mutationFn: (u: AdminUserRow) => (u.isLocked ? api.admin.unlockUser(u.id) : api.admin.lockUser(u.id)),
    onSuccess: (u) => { qc.invalidateQueries({ queryKey: ['admin-users'] }); qc.invalidateQueries({ queryKey: ['admin-shippers'] }); setConfirm(null); toast.success(u.isLocked ? t('Đã khóa {{name}}', { name: u.name }) : t('Đã mở khóa {{name}}', { name: u.name })) },
    onError: (e: Error) => { setConfirm(null); toast.error(e.message) },
  })

  const columns: GridColDef<AdminUserRow>[] = [
    { field: 'name', headerName: t('Họ và tên'), flex: 1.1, minWidth: 160, sortable: false, renderCell: (p) => <b>{p.row.name}</b> },
    { field: 'email', headerName: 'Email', flex: 1.3, minWidth: 210, sortable: false },
    { field: 'phone', headerName: t('Điện thoại'), width: 120, sortable: false, cellClassName: 'tnum' },
    { field: 'orderCount', headerName: t('Số đơn'), width: 80, type: 'number', sortable: false, cellClassName: 'tnum' },
    ...(role === 'shipper' ? [
      { field: 'active', headerName: t('Đang giao'), width: 92, type: 'number' as const, sortable: false, cellClassName: 'tnum', valueGetter: (_v: unknown, row: AdminUserRow) => load.get(row.id)?.activeCount ?? '' },
      { field: 'today', headerName: t('Giao hôm nay'), width: 116, type: 'number' as const, sortable: false, cellClassName: 'tnum', valueGetter: (_v: unknown, row: AdminUserRow) => load.get(row.id)?.deliveredToday ?? '' },
    ] : []),
    { field: 'createdAt', headerName: t('Ngày tạo'), width: 108, sortable: false, valueFormatter: (v: string) => formatDate(v), cellClassName: 'tnum' },
    { field: 'isLocked', headerName: t('Trạng thái'), width: 130, sortable: false, renderCell: (p) => <Chip size="small" label={p.row.isLocked ? t('Đã khóa') : t('Đang hoạt động')} sx={{ fontWeight: 700, color: p.row.isLocked ? color.ot : color.laDua, bgcolor: p.row.isLocked ? color.otNhat : color.laNhat }} /> },
    {
      field: 'actions', headerName: t('Thao tác'), width: 190, sortable: false,
      renderCell: (p) => {
        const self = p.row.id === me?.id
        return (
          <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center', height: '100%' }}>
            <Button size="small" onClick={() => { setEdit(p.row); setDialog(true) }}>{t('Sửa')}</Button>
            <Tooltip title={self ? t('Bạn không khóa được chính mình') : ''}>
              <span><Button size="small" color={p.row.isLocked ? 'primary' : 'error'} disabled={self} onClick={() => setConfirm(p.row)}>{p.row.isLocked ? t('Mở khóa') : t('Khóa')}</Button></span>
            </Tooltip>
          </Box>
        )
      },
    },
  ]

  return (
    <>
      <PageHeader title={t('Tài khoản')} subtitle={t('Khách hàng, chủ quán, shipper và quản trị viên.')}
        actions={role !== 'restaurant' ? <Button variant="contained" color="secondary" startIcon={<AddOutlined />} onClick={() => { setEdit(null); setDialog(true) }}>{t('Thêm {{role}}', { role: t(TAB_LABEL[role]).toLowerCase() })}</Button> : undefined} />
      <Tabs value={role} onChange={(_, v) => set({ role: v })} variant="scrollable" scrollButtons={false} aria-label={t('Lọc theo vai trò')} sx={{ borderBottom: `1px solid ${color.vien}`, mb: 2 }}>
        {TABS.map((r) => <Tab key={r} value={r} label={t(TAB_LABEL[r])} />)}
      </Tabs>
      <Box component="form" role="search" aria-label={t('Tìm tài khoản')} onSubmit={(e) => e.preventDefault()} sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap', mb: 2 }}>
        <TextField size="small" label={t('Tìm theo tên, email, điện thoại')} value={text} onChange={(e) => setText(e.target.value)} sx={{ minWidth: { sm: 320 }, flexGrow: { xs: 1, sm: 0 } }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchOutlined fontSize="small" /></InputAdornment> } }} />
        <FormControlLabel control={<Switch checked={locked} onChange={(e) => set({ locked: e.target.checked ? '1' : '' })} />} label={t('Chỉ tài khoản đã khóa')} />
        <Typography variant="body2" color="text.secondary" role="status" sx={{ ml: { sm: 'auto' } }}>{users.data ? `${users.data.total} ${t(ROLE_LABEL[role].toLowerCase())}` : ''}</Typography>
      </Box>
      {users.isError ? <ErrorState error={users.error} onRetry={() => users.refetch()} /> : table ? (
        <DataGrid
          aria-label={t('Danh sách {{role}}', { role: t(TAB_LABEL[role].toLowerCase()) })} autoHeight rows={users.data?.items ?? []} columns={columns} loading={users.isFetching}
          paginationMode="server" rowCount={users.data?.total ?? 0} paginationModel={{ page: page - 1, pageSize: PAGE_SIZE }} pageSizeOptions={[PAGE_SIZE]}
          onPaginationModelChange={(m) => set({ page: m.page > 0 ? String(m.page + 1) : '' }, true)}
          disableColumnMenu disableColumnFilter disableColumnSelector disableRowSelectionOnClick hideFooterSelectedRowCount localeText={gridText} rowHeight={56}
          sx={{ bgcolor: color.trang, '& .MuiDataGrid-columnHeaderTitle': { fontWeight: 700 } }}
        />
      ) : (
        <Stack component="ul" spacing={1.25} sx={{ listStyle: 'none', p: 0, m: 0 }} aria-label={t('Danh sách {{role}}', { role: t(TAB_LABEL[role].toLowerCase()) })}>
          {!users.data ? [0, 1, 2].map((i) => <Skeleton key={i} component="li" variant="rounded" height={116} />)
            : users.data.items.length === 0 ? <Typography component="li" color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>{gridText.noRowsLabel}</Typography>
            : users.data.items.map((u) => {
              const self = u.id === me?.id
              const l = load.get(u.id)
              return (
                <Box component="li" key={u.id} sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: 2, p: 1.75 }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography sx={{ fontWeight: 700 }}>{u.name}</Typography>
                      <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{u.email}</Typography>
                      <Typography variant="body2" color="text.secondary" className="tnum">{t('{{phone}} · {{count}} đơn · tạo {{date}}', { phone: u.phone, count: u.orderCount, date: formatDate(u.createdAt) })}</Typography>
                      {role === 'shipper' && l ? <Typography variant="body2" color="text.secondary">{t('{{active}}/3 đơn đang chạy · giao {{done}} đơn hôm nay', { active: l.activeCount, done: l.deliveredToday })}</Typography> : null}
                    </Box>
                    <Chip size="small" label={u.isLocked ? t('Đã khóa') : t('Hoạt động')} sx={{ fontWeight: 700, flexShrink: 0, color: u.isLocked ? color.ot : color.laDua, bgcolor: u.isLocked ? color.otNhat : color.laNhat }} />
                  </Box>
                  <Box sx={{ display: 'flex', gap: 1, mt: 1.25 }}>
                    <Button size="small" variant="outlined" onClick={() => { setEdit(u); setDialog(true) }}>{t('Sửa')}</Button>
                    <Button size="small" variant="outlined" color={u.isLocked ? 'primary' : 'error'} disabled={self} onClick={() => setConfirm(u)}>{u.isLocked ? t('Mở khóa') : t('Khóa')}</Button>
                    {self ? <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>{t('Bạn không khóa được chính mình')}</Typography> : null}
                  </Box>
                </Box>
              )
            })}
          {users.data && users.data.total > PAGE_SIZE ? (
            <Box component="li" sx={{ display: 'flex', justifyContent: 'center', pt: 1 }}>
              <Pagination count={Math.ceil(users.data.total / PAGE_SIZE)} page={page} siblingCount={0} shape="rounded" color="primary" onChange={(_, v) => set({ page: v > 1 ? String(v) : '' }, true)} />
            </Box>
          ) : null}
        </Stack>
      )}
      <UserDialog open={dialog} user={edit} defaultRole={role === 'shipper' || role === 'admin' ? role : 'customer'} onClose={() => setDialog(false)} />
      <ConfirmDialog
        open={!!confirm} busy={toggle.isPending} tone={confirm?.isLocked ? 'default' : 'danger'}
        title={confirm?.isLocked ? t('Mở khóa {{name}}?', { name: confirm.name }) : t('Khóa tài khoản {{name}}?', { name: confirm?.name ?? '' })}
        message={confirm?.isLocked ? t('Người này đăng nhập và dùng lại bình thường.') : t('Người này bị đăng xuất và không đăng nhập được nữa. Đơn đang chạy vẫn giữ nguyên.')}
        confirmLabel={confirm?.isLocked ? t('Mở khóa') : t('Khóa tài khoản')} onClose={() => setConfirm(null)} onConfirm={() => confirm && toggle.mutate(confirm)}
      />
    </>
  )
}
