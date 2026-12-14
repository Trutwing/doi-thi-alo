import { Box, Button, Chip, FormControlLabel, InputAdornment, MenuItem, Pagination, Switch, TextField, Typography } from '@mui/material'
import SearchOutlined from '@mui/icons-material/SearchOutlined'
import { CUISINES, DELIVERY_FEE, type ArtKind } from '@dta/shared'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { RestaurantQuery } from '../../../api/client'
import { EmptyState, ErrorState, ListSkeleton } from '../../../components/States'
import { useI18n } from '../../../i18n'
import { useDeliveryArea } from '../../../location/LocationProvider'
import { formatVnd } from '../../../lib/format'
import { color } from '../../../theme/tokens'
import { RestaurantGrid } from '../components/RestaurantCard'
import { useRestaurants, useTitle } from '../hooks'

const PAGE_SIZE = 12
type Sort = NonNullable<RestaurantQuery['sort']>
const SORTS: { value: Sort; label: string; needsArea?: boolean }[] = [
  { value: 'rating', label: 'Đánh giá cao nhất' },
  { value: 'distance', label: 'Gần bạn nhất', needsArea: true },
  { value: 'fee', label: 'Phí giao thấp nhất', needsArea: true },
  { value: 'new', label: 'Mới mở' },
]

export default function SearchPage() {
  const { t } = useI18n()
  const { area, areaId } = useDeliveryArea()
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const cuisine = (params.get('cuisine') as ArtKind | null) ?? undefined
  const openNow = params.get('open') === '1'
  const sortParam = params.get('sort') as Sort | null
  const sort: Sort = sortParam && SORTS.some((s) => s.value === sortParam) ? sortParam : areaId ? 'distance' : 'rating'
  const page = Math.max(1, Number(params.get('page') ?? 1) || 1)
  useTitle(q ? t('Tìm "{{q}}"', { q }) : 'Tìm quán')

  const update = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) { if (v === null || v === '') next.delete(k); else next.set(k, v) }
    if (!('page' in patch)) next.delete('page')
    setParams(next, { replace: true })
  }

  const [text, setText] = useState(q)
  useEffect(() => setText(q), [q])
  useEffect(() => {
    if (text === q) return
    const timer = setTimeout(() => update({ q: text.trim() || null }), 350)
    return () => clearTimeout(timer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text])

  const query = useRestaurants({ q: q || undefined, cuisine, openNow: openNow || undefined, sort, deliverAreaId: areaId ?? undefined, page, pageSize: PAGE_SIZE })
  const data = query.data
  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1
  const filtered = !!(q || cuisine || openNow)

  return (
    <Box sx={{ maxWidth: 1320, mx: 'auto', px: { xs: 2, md: 4 }, py: { xs: 3, md: 4 } }}>
      <Typography variant="h2" component="h1" sx={{ mb: 2 }}>{t('Tìm quán và món')}</Typography>
      <Box component="form" role="search" aria-label={t('Tìm và lọc quán')} onSubmit={(e) => { e.preventDefault(); update({ q: text.trim() || null }) }} sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr 240px' }, gap: 1.5, mb: 2 }}>
        <TextField
          type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Gõ tên món hoặc tên quán, không cần dấu')} fullWidth autoComplete="off"
          slotProps={{ htmlInput: { 'aria-label': t('Tìm món hoặc tên quán') }, input: { startAdornment: <InputAdornment position="start"><SearchOutlined /></InputAdornment> } }}
        />
        <TextField select label={t('Sắp xếp')} value={sort} onChange={(e) => update({ sort: e.target.value })}>
          {SORTS.map((s) => <MenuItem key={s.value} value={s.value} disabled={s.needsArea && !areaId}>{s.needsArea && !areaId ? t('{{label}} (chọn khu vực trước)', { label: t(s.label) }) : t(s.label)}</MenuItem>)}
        </TextField>
      </Box>

      <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center', mb: 2 }}>
        <Chip label={t('Tất cả')} onClick={() => update({ cuisine: null })} color={cuisine ? 'default' : 'primary'} variant={cuisine ? 'outlined' : 'filled'} />
        {CUISINES.map((c) => (
          <Chip key={c.key} label={t(c.label)} onClick={() => update({ cuisine: cuisine === c.key ? null : c.key })} color={cuisine === c.key ? 'primary' : 'default'} variant={cuisine === c.key ? 'filled' : 'outlined'} aria-pressed={cuisine === c.key} />
        ))}
        <FormControlLabel sx={{ ml: { md: 'auto' }, mr: 0 }} control={<Switch checked={openNow} onChange={(e) => update({ open: e.target.checked ? '1' : null })} />} label={t('Chỉ quán đang mở')} />
      </Box>

      <Typography role="status" variant="body2" color="text.secondary" sx={{ mb: 2, minHeight: 21 }}>
        {data ? (area ? t('{{count}} quán, tính khoảng cách tới {{area}}', { count: data.total, area: t(area.name) }) : t('{{count}} quán', { count: data.total })) : ''}
      </Typography>

      {query.isLoading ? <ListSkeleton rows={3} height={240} /> : query.isError ? <ErrorState error={query.error} onRetry={() => query.refetch()} /> : data && data.items.length === 0 ? (
        <EmptyState
          title={filtered ? t('Không có quán nào khớp') : t('Chưa có quán nào')}
          hint={filtered ? t('Bạn thử gõ ít chữ hơn, bỏ bớt bộ lọc, hoặc tắt "Chỉ quán đang mở".') : t('Quán mới sẽ hiện ở đây sau khi được duyệt.')}
          action={filtered ? <Button variant="outlined" onClick={() => setParams({}, { replace: true })}>{t('Xóa bộ lọc')}</Button> : undefined}
        />
      ) : data ? (
        <>
          <Box sx={{ opacity: query.isPlaceholderData ? 0.6 : 1, transition: 'opacity .15s' }}><RestaurantGrid items={data.items} level={2} /></Box>
          {pages > 1 && (
            <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
              <Pagination count={pages} page={page} color="primary" onChange={(_, p) => { update({ page: String(p) }); window.scrollTo({ top: 0 }) }} />
            </Box>
          )}
        </>
      ) : null}
      <Box sx={{ borderTop: `1px solid ${color.vien}`, mt: 6, pt: 2 }}>
        <Typography variant="caption" color="text.secondary">{t('Khoảng cách là ước lượng theo tâm khu vực, phí giao tính từ khoảng cách đó ({{base}} trong {{km}} km đầu, thêm {{extra}} mỗi km sau).', { base: formatVnd(DELIVERY_FEE.baseFee), km: DELIVERY_FEE.baseKm, extra: formatVnd(DELIVERY_FEE.perKm) })}</Typography>
      </Box>
    </Box>
  )
}
