import { Alert, Box, Button, Chip, InputAdornment, MenuItem, Skeleton, TextField, Typography } from '@mui/material'
import type { ArtKind, RestaurantManage, RestaurantStatus } from '@dta/shared'
import { CUISINES, RESTAURANT_STATUS_LABEL } from '@dta/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api, ApiError, qk, type RestaurantInput } from '../../../api/client'
import { useAreas } from '../../../api/hooks'
import { DishArt } from '../../../components/DishArt'
import { QueryBoundary } from '../../../components/States'
import { useToast } from '../../../components/Toast'
import { formatDate } from '../../../lib/format'
import { useUnsavedGuard } from '../../../lib/useUnsavedGuard'
import { color, radius } from '../../../theme/tokens'
import { PageHeader } from '../components/PageHeader'
import { useMyRestaurant } from '../hooks'

import { t } from '../../../i18n'
const STATUS_CHIP: Record<RestaurantStatus, { fg: string; bg: string }> = {
  approved: { fg: color.laDua, bg: color.laNhat },
  pending: { fg: '#7A5200', bg: color.ngheNhat },
  rejected: { fg: color.ot, bg: color.otNhat },
  suspended: { fg: color.ot, bg: color.otNhat },
}

function statusText(r: RestaurantManage): string {
  switch (r.status) {
    case 'approved': return t('Khách đang thấy quán trên Đói Thì Alo. Sửa thông tin ở dưới có hiệu lực ngay sau khi lưu.')
    case 'pending': return t('Quán đang chờ quản trị viên duyệt. Khách chưa thấy quán, nhưng bạn vẫn sửa thông tin và thực đơn được.')
    case 'rejected': return `${r.rejectReason ? `${t('Lý do: {{reason}}.', { reason: r.rejectReason })} ` : ''}${t('Bạn sửa thông tin theo lý do trên rồi liên hệ quản trị viên để được xem xét lại.')}`
    case 'suspended': return `${r.rejectReason ? `${t('Lý do: {{reason}}.', { reason: r.rejectReason })} ` : ''}${t('Khách không thấy quán cho tới khi quản trị viên mở lại.')}`
  }
}

interface Form {
  name: string; description: string; street: string; areaId: number; phone: string; cuisine: ArtKind
  openTime: string; closeTime: string; deliveryRadiusKm: string; prepMinutes: string
}
const toForm = (r: RestaurantManage): Form => ({
  name: r.name, description: r.description, street: r.street, areaId: r.areaId, phone: r.phone, cuisine: r.cuisine,
  openTime: r.openTime, closeTime: r.closeTime, deliveryRadiusKm: String(r.deliveryRadiusKm), prepMinutes: String(r.prepMinutes),
})

const timeProps = { inputLabel: { shrink: true } } as const

function StoreForm({ r }: { r: RestaurantManage }) {
  const qc = useQueryClient()
  const toast = useToast()
  const areas = useAreas()
  const [f, setF] = useState<Form>(() => toForm(r))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const dirty = JSON.stringify(f) !== JSON.stringify(toForm(r))
  useUnsavedGuard(dirty)

  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF((x) => ({ ...x, [k]: v })); setErrors((x) => ({ ...x, [k]: '' })) }

  const save = useMutation({
    mutationFn: (b: RestaurantInput) => api.restaurant.update(b),
    onSuccess: (data) => {
      qc.setQueryData(qk.myRestaurant, data)
      setF(toForm(data))
      setErrors({})
      setFormError('')
      toast.success(t('Đã lưu thông tin cửa hàng'))
    },
    onError: (e: Error) => {
      if (e instanceof ApiError && e.fields) { setErrors(e.fields); setFormError(Object.keys(e.fields).length > 1 ? e.message : '') }
      else setFormError(e.message)
    },
  })

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const next: Record<string, string> = {}
    const radiusKm = Number(f.deliveryRadiusKm.replace(',', '.'))
    const prep = Number(f.prepMinutes)
    if (!f.deliveryRadiusKm.trim() || Number.isNaN(radiusKm)) next.deliveryRadiusKm = t('Nhập bán kính giao bằng số, ví dụ 5.')
    if (!f.prepMinutes.trim() || Number.isNaN(prep)) next.prepMinutes = t('Nhập thời gian làm món bằng số phút, ví dụ 15.')
    if (!f.openTime) next.openTime = t('Chọn giờ mở cửa.')
    if (!f.closeTime) next.closeTime = t('Chọn giờ đóng cửa.')
    setErrors(next)
    setFormError('')
    if (Object.keys(next).length) return
    save.mutate({
      name: f.name.trim(), description: f.description.trim(), street: f.street.trim(), areaId: f.areaId, phone: f.phone.trim(), cuisine: f.cuisine,
      openTime: f.openTime, closeTime: f.closeTime, deliveryRadiusKm: radiusKm, prepMinutes: prep,
    })
  }

  const areaOptions = areas.data ?? [{ id: r.areaId, name: r.areaName, lat: 0, lng: 0 }]
  const field = (k: keyof Form) => ({ error: !!errors[k], value: f[k] })

  return (
    <Box component="form" onSubmit={submit} noValidate sx={{ display: 'grid', gap: 3, maxWidth: 780 }}>
      <Box sx={{ display: 'flex', gap: 2.5, alignItems: 'center', flexWrap: 'wrap' }}>
        <Box sx={{ width: 112, aspectRatio: '4 / 3', borderRadius: `${radius.sm}px`, overflow: 'hidden', border: `1px solid ${color.vien}`, flexShrink: 0 }}>
          <DishArt kind={f.cuisine} seed={r.artSeed} />
        </Box>
        <Box sx={{ flex: '1 1 260px', minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mb: 0.5 }}>
            <Typography variant="h4" component="h2">{r.name}</Typography>
            <Chip label={t(RESTAURANT_STATUS_LABEL[r.status])} sx={{ color: STATUS_CHIP[r.status].fg, bgcolor: STATUS_CHIP[r.status].bg, fontWeight: 700 }} />
          </Box>
          <Typography color="text.secondary" sx={{ textWrap: 'pretty' }}>{statusText(r)}</Typography>
          <Typography variant="caption" color="text.secondary">{t('Quán tham gia từ {{date}}', { date: formatDate(r.createdAt) })}</Typography>
        </Box>
      </Box>

      {formError ? <Alert severity="error">{formError}</Alert> : null}

      <Box component="section" aria-labelledby="sec-info" sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px`, p: { xs: 2, sm: 3 }, display: 'grid', gap: 2.25 }}>
        <Typography id="sec-info" variant="h5" component="h2">{t('Thông tin quán')}</Typography>
        <TextField label={t('Tên quán')} {...field('name')} onChange={(e) => set('name', e.target.value)} helperText={errors.name || ' '} slotProps={{ htmlInput: { maxLength: 80 } }} />
        <TextField label={t('Mô tả')} multiline minRows={3} {...field('description')} onChange={(e) => set('description', e.target.value)} helperText={errors.description || t('Khách thấy đoạn này ở đầu trang quán. Tối đa 300 ký tự.')} slotProps={{ htmlInput: { maxLength: 300 } }} />
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '3fr 2fr' } }}>
          <TextField label={t('Địa chỉ')} {...field('street')} onChange={(e) => set('street', e.target.value)} helperText={errors.street || t('Số nhà, tên đường, phường.')} slotProps={{ htmlInput: { maxLength: 160 } }} />
          <TextField select label={t('Khu vực')} value={f.areaId} error={!!errors.areaId} onChange={(e) => set('areaId', Number(e.target.value))} helperText={errors.areaId || ' '}>
            {areaOptions.map((a) => <MenuItem key={a.id} value={a.id}>{t(a.name)}</MenuItem>)}
          </TextField>
        </Box>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
          <TextField label={t('Số điện thoại')} type="tel" {...field('phone')} onChange={(e) => set('phone', e.target.value)} helperText={errors.phone || t('Số quán nhận cuộc gọi, 10 số.')} slotProps={{ htmlInput: { inputMode: 'tel', className: 'tnum' } }} />
          <TextField select label={t('Loại món chính')} value={f.cuisine} error={!!errors.cuisine} onChange={(e) => set('cuisine', e.target.value as ArtKind)} helperText={errors.cuisine || ' '}>
            {CUISINES.map((c) => <MenuItem key={c.key} value={c.key}>{t(c.label)}</MenuItem>)}
          </TextField>
        </Box>
      </Box>

      <Box component="section" aria-labelledby="sec-ops" sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px`, p: { xs: 2, sm: 3 }, display: 'grid', gap: 2.25 }}>
        <Typography id="sec-ops" variant="h5" component="h2">{t('Giờ bán và giao hàng')}</Typography>
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(4, 1fr)' } }}>
          <TextField label={t('Giờ mở cửa')} type="time" {...field('openTime')} onChange={(e) => set('openTime', e.target.value)} helperText={errors.openTime || ' '} slotProps={timeProps} />
          <TextField label={t('Giờ đóng cửa')} type="time" {...field('closeTime')} onChange={(e) => set('closeTime', e.target.value)} helperText={errors.closeTime || ' '} slotProps={timeProps} />
          <TextField
            label={t('Bán kính giao')} type="number" {...field('deliveryRadiusKm')} onChange={(e) => set('deliveryRadiusKm', e.target.value)} helperText={errors.deliveryRadiusKm || t('1 đến 15 km')}
            slotProps={{ htmlInput: { min: 1, max: 15, step: 0.5, inputMode: 'decimal' }, input: { endAdornment: <InputAdornment position="end">km</InputAdornment> } }}
          />
          <TextField
            label={t('Thời gian làm món')} type="number" {...field('prepMinutes')} onChange={(e) => set('prepMinutes', e.target.value)} helperText={errors.prepMinutes || t('5 đến 90 phút')}
            slotProps={{ htmlInput: { min: 5, max: 90, step: 1, inputMode: 'numeric' }, input: { endAdornment: <InputAdornment position="end">{t('phút')}</InputAdornment> } }}
          />
        </Box>
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Button type="submit" variant="contained" size="large" disabled={!dirty || save.isPending}>{t('Lưu thay đổi')}</Button>
        <Button color="inherit" disabled={!dirty || save.isPending} onClick={() => { setF(toForm(r)); setErrors({}); setFormError('') }}>{t('Bỏ thay đổi')}</Button>
        <Typography variant="body2" color="text.secondary" role="status">{dirty ? t('Có thay đổi chưa lưu.') : t('Chưa có thay đổi nào.')}</Typography>
      </Box>
    </Box>
  )
}

export default function StorePage() {
  const q = useMyRestaurant()
  return (
    <>
      <PageHeader title={t('Cửa hàng')} subtitle={t('Thông tin khách thấy trên trang quán và cách quán nhận đơn.')} />
      <QueryBoundary query={q} skeleton={<Skeleton variant="rounded" height={480} sx={{ maxWidth: 780 }} />}>
        {(r) => <StoreForm key={r.id} r={r} />}
      </QueryBoundary>
    </>
  )
}
