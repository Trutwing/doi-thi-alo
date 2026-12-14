import { Alert, Box, Button, Chip, InputAdornment, Link as MuiLink, Tab, Tabs, TextField, Typography } from '@mui/material'
import SearchOutlined from '@mui/icons-material/SearchOutlined'
import { CUISINES, RESTAURANT_STATUS_LABEL, type RestaurantManage, type RestaurantStatus } from '@dta/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, qk } from '../../../api/client'
import { DishArt, artTint } from '../../../components/DishArt'
import { ReasonDialog } from '../../../components/Dialogs'
import { EmptyState, ErrorState, ListSkeleton } from '../../../components/States'
import { useToast } from '../../../components/Toast'
import { formatDate, formatKm } from '../../../lib/format'
import { color, radius } from '../../../theme/tokens'
import { PageHeader } from '../components/PageHeader'

import { t, tx, localAddress } from '../../../i18n'
const TABS: RestaurantStatus[] = ['pending', 'approved', 'rejected', 'suspended']
const TAB_LABEL: Record<RestaurantStatus, string> = { pending: 'Chờ duyệt', approved: 'Đang hoạt động', rejected: 'Bị từ chối', suspended: 'Tạm ngưng' }
const EMPTY: Record<RestaurantStatus, string> = {
  pending: 'Không có quán nào chờ duyệt. Quán mới đăng ký sẽ hiện ở đây.',
  approved: 'Chưa có quán nào đang hoạt động.',
  rejected: 'Chưa có quán nào bị từ chối.',
  suspended: 'Chưa có quán nào bị tạm ngưng.',
}
const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd')

type Pending = { r: RestaurantManage; kind: 'reject' | 'suspend' } | null

function RestaurantRow({ r, onAction, busy }: { r: RestaurantManage; onAction: (kind: 'approve' | 'reject' | 'suspend') => void; busy: boolean }) {
  const cuisine = t(CUISINES.find((c) => c.key === r.cuisine)?.label ?? '')
  return (
    <Box component="li" sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px`, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '150px minmax(0, 1fr) auto' }, gap: { xs: 1.5, md: 2.5 }, p: 2, alignItems: 'center' }}>
      <Box sx={{ aspectRatio: { xs: '16 / 7', md: '4 / 3' }, borderRadius: '10px', overflow: 'hidden', bgcolor: artTint(r.cuisine) }}><DishArt kind={r.cuisine} seed={r.artSeed} /></Box>
      <Box sx={{ minWidth: 0, display: 'grid', gap: 0.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
          <Typography variant="h5" component="h2">{r.name}</Typography>
          <Chip size="small" label={t(RESTAURANT_STATUS_LABEL[r.status])} sx={{ fontWeight: 700, color: r.status === 'approved' ? color.laDua : r.status === 'pending' ? '#7A5200' : color.ot, bgcolor: r.status === 'approved' ? color.laNhat : r.status === 'pending' ? color.ngheNhat : color.otNhat }} />
        </Box>
        <Typography variant="body2" color="text.secondary">{cuisine} · {localAddress(r.street)}, {t(r.areaName)} · <span className="tnum">{r.phone}</span></Typography>
        <Typography variant="body2" className="tnum">{t('Mở {{open}} đến {{close}}, giao trong {{radius}}, chuẩn bị khoảng {{minutes}} phút', { open: r.openTime, close: r.closeTime, radius: formatKm(r.deliveryRadiusKm), minutes: r.prepMinutes })}</Typography>
        <Typography variant="body2" color="text.secondary">{tx('Chủ quán: {{name}} · {{email}} · {{phone}} · đăng ký {{date}}', { name: <b>{r.owner.name}</b>, email: r.owner.email, phone: <span className="tnum">{r.owner.phone}</span>, date: formatDate(r.createdAt) })}</Typography>
        {r.description && <Typography variant="body2" color="text.secondary" sx={{ fontStyle: 'italic' }}>{r.description}</Typography>}
        {r.rejectReason && <Typography variant="body2" sx={{ color: color.ot }}>{t('Lý do: {{reason}}', { reason: r.rejectReason })}</Typography>}
        {r.status === 'approved' && <MuiLink href={`/quan/${r.id}`} target="_blank" rel="noopener" variant="body2" sx={{ justifySelf: 'start' }}>{t('Xem như khách (mở tab mới)')}</MuiLink>}
      </Box>
      <Box sx={{ display: 'flex', gap: 1, flexDirection: { xs: 'row', md: 'column' }, flexWrap: 'wrap', minWidth: { md: 150 } }}>
        {r.status === 'pending' && <>
          <Button variant="contained" color="secondary" disabled={busy} onClick={() => onAction('approve')} sx={{ flex: 1 }}>{t('Duyệt quán')}</Button>
          <Button variant="outlined" color="error" disabled={busy} onClick={() => onAction('reject')} sx={{ flex: 1 }}>{t('Từ chối')}</Button>
        </>}
        {r.status === 'approved' && <Button variant="outlined" color="error" disabled={busy} onClick={() => onAction('suspend')} sx={{ flex: 1 }}>{t('Tạm ngưng quán')}</Button>}
        {(r.status === 'rejected' || r.status === 'suspended') && <Button variant="outlined" disabled={busy} onClick={() => onAction('approve')} sx={{ flex: 1 }}>{t('Duyệt lại')}</Button>}
      </Box>
    </Box>
  )
}

export default function RestaurantsPage() {
  const toast = useToast()
  const qc = useQueryClient()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const all = useQuery({ queryKey: qk.adminRestaurants({}), queryFn: () => api.admin.restaurants({}) })
  const [pending, setPending] = useState<Pending>(null)

  const counts = Object.fromEntries(TABS.map((t) => [t, all.data?.filter((r) => r.status === t).length ?? 0])) as Record<RestaurantStatus, number>
  const requested = params.get('status') as RestaurantStatus | null
  const tab: RestaurantStatus = requested && TABS.includes(requested) ? requested : counts.pending > 0 ? 'pending' : 'approved'
  const rows = (all.data ?? []).filter((r) => r.status === tab && (!q || norm(`${r.name} ${r.owner.name} ${r.areaName}`).includes(norm(q))))

  const done = (msg: string) => { qc.invalidateQueries({ queryKey: ['admin-restaurants'] }); qc.invalidateQueries({ queryKey: ['admin-stats'] }); toast.success(msg) }
  const approve = useMutation({ mutationFn: (r: RestaurantManage) => api.admin.approve(r.id), onSuccess: (r) => done(t('Đã duyệt {{name}}. Khách thấy quán ngay.', { name: r.name })), onError: (e: Error) => toast.error(e.message) })
  const reason = useMutation({
    mutationFn: (v: { r: RestaurantManage; kind: 'reject' | 'suspend'; reason: string }) => (v.kind === 'reject' ? api.admin.reject(v.r.id, v.reason) : api.admin.suspend(v.r.id, v.reason)),
    onSuccess: (r, v) => { setPending(null); done(v.kind === 'reject' ? t('Đã từ chối {{name}}', { name: r.name }) : t('Đã tạm ngưng {{name}}', { name: r.name })) },
    onError: (e: Error) => toast.error(e.message),
  })
  const set = (patch: Record<string, string>) => setParams((p) => { const n = new URLSearchParams(p); for (const [k, v] of Object.entries(patch)) { if (v) n.set(k, v); else n.delete(k) } return n }, { replace: true })

  return (
    <>
      <PageHeader title={t('Quán ăn')} subtitle={t('Duyệt quán mới đăng ký và theo dõi quán đang bán.')} />
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'space-between', borderBottom: `1px solid ${color.vien}`, mb: 2.5 }}>
        <Tabs value={tab} onChange={(_, v) => set({ status: v })} variant="scrollable" scrollButtons={false} aria-label={t('Lọc quán theo trạng thái')}>
          {TABS.map((s) => <Tab key={s} value={s} label={`${t(TAB_LABEL[s])} (${counts[s]})`} />)}
        </Tabs>
        <TextField size="small" label={t('Tìm theo tên quán, chủ quán, khu vực')} value={q} onChange={(e) => set({ q: e.target.value })} sx={{ minWidth: { sm: 300 }, mb: 1 }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><SearchOutlined fontSize="small" /></InputAdornment> } }} />
      </Box>
      {tab === 'pending' && counts.pending > 0 && <Alert severity="info" sx={{ mb: 2 }}>{t('Quán chỉ hiện cho khách sau khi bạn duyệt.')}</Alert>}
      {all.isLoading ? <ListSkeleton rows={3} height={150} /> : all.isError ? <ErrorState error={all.error} onRetry={() => all.refetch()} /> : rows.length === 0 ? (
        <EmptyState title={q ? t('Không có quán nào khớp') : t(EMPTY[tab])} hint={q ? t('Thử gõ ít chữ hơn hoặc xóa ô tìm kiếm.') : undefined} />
      ) : (
        <Box component="ul" aria-label={t(TAB_LABEL[tab])} sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 2 }}>
          {rows.map((r) => <RestaurantRow key={r.id} r={r} busy={approve.isPending || reason.isPending} onAction={(k) => (k === 'approve' ? approve.mutate(r) : setPending({ r, kind: k }))} />)}
        </Box>
      )}
      <ReasonDialog
        open={!!pending} busy={reason.isPending} onClose={() => setPending(null)}
        title={pending?.kind === 'reject' ? t('Từ chối quán {{name}}?', { name: pending.r.name }) : t('Tạm ngưng quán {{name}}?', { name: pending?.r.name ?? '' })}
        label={pending?.kind === 'reject' ? t('Lý do từ chối (chủ quán sẽ đọc)') : t('Lý do tạm ngưng (chủ quán sẽ đọc)')}
        confirmLabel={pending?.kind === 'reject' ? t('Từ chối quán') : t('Tạm ngưng quán')}
        onConfirm={(text) => pending && reason.mutate({ r: pending.r, kind: pending.kind, reason: text })}
      />
    </>
  )
}
