import { Alert, Box, Button, Link, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { CUISINES, type ArtKind } from '@dta/shared'
import { useState } from 'react'
import { Link as RouterLink, Navigate, useNavigate } from 'react-router-dom'
import { ApiError } from '../../../api/client'
import { useAuth } from '../../../auth/AuthProvider'
import { useI18n } from '../../../i18n'
import { useDeliveryArea } from '../../../location/LocationProvider'
import { roleHome } from '../../../lib/labels'
import { AuthShell } from '../components/AuthShell'
import { useTitle } from '../hooks'

/** FR14: chủ quán đăng ký tài khoản và quán cùng lúc. Quán ở trạng thái chờ duyệt tới khi quản trị viên duyệt. */
export default function RegisterRestaurantPage() {
  useTitle('Mở quán')
  const { t } = useI18n()
  const { user, signUpRestaurant } = useAuth()
  const { areas } = useDeliveryArea()
  const navigate = useNavigate()
  const [o, setO] = useState({ name: '', email: '', phone: '', password: '' })
  const [r, setR] = useState({ name: '', description: '', street: '', areaId: 0, phone: '', cuisine: 'rice' as ArtKind, openTime: '07:00', closeTime: '21:00', deliveryRadiusKm: 5, prepMinutes: 20 })
  const [fields, setFields] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={roleHome(user.role)} replace />
  const err = (k: string) => fields[k] ?? fields[`restaurant.${k}`]
  const digits = (v: string) => v.replace(/\D/g, '').slice(0, 10)

  const submit = async () => {
    setBusy(true); setError(null); setFields({})
    try {
      await signUpRestaurant({ ...o, name: o.name.trim(), email: o.email.trim(), restaurant: { ...r, name: r.name.trim(), street: r.street.trim(), description: r.description.trim() } })
      navigate('/quan-ly', { replace: true })
    } catch (e) { if (e instanceof ApiError) { if (e.fields) { setFields(e.fields); setError(t('Có vài ô chưa đúng, bạn xem các dòng màu đỏ bên dưới.')) } else setError(e.message) } else setError(t('Không đăng ký được. Bạn thử lại nhé.')) }
    finally { setBusy(false) }
  }

  return (
    <AuthShell width={640} title={t('Mở quán trên Đói Thì Alo')} lead={t('Điền thông tin chủ quán và quán. Quản trị viên duyệt xong là quán hiện cho khách đặt.')}
      footer={<Typography variant="body2" color="text.secondary">{t('Đã có tài khoản?')} <Link component={RouterLink} to="/dang-nhap">{t('Đăng nhập')}</Link></Typography>}>
      <Stack component="form" spacing={2.5} onSubmit={(e) => { e.preventDefault(); submit() }} noValidate>
        {error && <Alert severity="error" role="alert">{error}</Alert>}
        <Typography variant="h5" component="h2">{t('Chủ quán')}</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 1fr' }, gap: 2 }}>
          <TextField label={t('Họ và tên')} value={o.name} onChange={(e) => setO({ ...o, name: e.target.value })} error={!!fields.name} helperText={fields.name} autoComplete="name" required />
          <TextField label={t('Số điện thoại')} value={o.phone} onChange={(e) => setO({ ...o, phone: digits(e.target.value) })} error={!!fields.phone} helperText={fields.phone || t('10 số, bắt đầu bằng 0')} autoComplete="tel" required />
          <TextField label={t('Email đăng nhập')} type="email" value={o.email} onChange={(e) => setO({ ...o, email: e.target.value })} error={!!fields.email} helperText={fields.email} autoComplete="email" required />
          <TextField label={t('Mật khẩu')} type="password" value={o.password} onChange={(e) => setO({ ...o, password: e.target.value })} error={!!fields.password} helperText={fields.password || t('Ít nhất 8 ký tự, có chữ và số')} autoComplete="new-password" required />
        </Box>
        <Typography variant="h5" component="h2" sx={{ pt: 1 }}>{t('Quán của bạn')}</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: { sm: '1fr 1fr' }, gap: 2 }}>
          <TextField label={t('Tên quán')} value={r.name} onChange={(e) => setR({ ...r, name: e.target.value })} error={!!fields['restaurant.name']} helperText={fields['restaurant.name']} required sx={{ gridColumn: { sm: '1 / -1' } }} />
          <TextField label={t('Giới thiệu ngắn')} value={r.description} onChange={(e) => setR({ ...r, description: e.target.value })} multiline minRows={2} error={!!err('description')} helperText={err('description')} sx={{ gridColumn: { sm: '1 / -1' } }} slotProps={{ htmlInput: { maxLength: 300 } }} />
          <TextField label={t('Số nhà, tên đường')} value={r.street} onChange={(e) => setR({ ...r, street: e.target.value })} error={!!err('street')} helperText={err('street')} required />
          <TextField select label={t('Khu vực')} value={r.areaId || ''} onChange={(e) => setR({ ...r, areaId: Number(e.target.value) })} error={!!err('areaId')} helperText={err('areaId')} required>
            {areas.map((a) => <MenuItem key={a.id} value={a.id}>{t(a.name)}</MenuItem>)}
          </TextField>
          <TextField label={t('Số điện thoại quán')} value={r.phone} onChange={(e) => setR({ ...r, phone: digits(e.target.value) })} error={!!fields['restaurant.phone']} helperText={fields['restaurant.phone'] || t('10 số, khách và shipper sẽ gọi số này')} required />
          <TextField select label={t('Quán bán gì là chính?')} value={r.cuisine} onChange={(e) => setR({ ...r, cuisine: e.target.value as ArtKind })}>
            {CUISINES.map((c) => <MenuItem key={c.key} value={c.key}>{t(c.label)}</MenuItem>)}
          </TextField>
          <TextField label={t('Giờ mở cửa')} type="time" value={r.openTime} onChange={(e) => setR({ ...r, openTime: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} error={!!err('openTime')} helperText={err('openTime')} />
          <TextField label={t('Giờ đóng cửa')} type="time" value={r.closeTime} onChange={(e) => setR({ ...r, closeTime: e.target.value })} slotProps={{ inputLabel: { shrink: true } }} error={!!err('closeTime')} helperText={err('closeTime')} />
          <TextField label={t('Giao trong bán kính (km)')} type="number" value={r.deliveryRadiusKm} onChange={(e) => setR({ ...r, deliveryRadiusKm: Number(e.target.value) })} slotProps={{ htmlInput: { min: 1, max: 30, step: 0.5 } }} error={!!err('deliveryRadiusKm')} helperText={err('deliveryRadiusKm')} />
          <TextField label={t('Chuẩn bị món (phút)')} type="number" value={r.prepMinutes} onChange={(e) => setR({ ...r, prepMinutes: Number(e.target.value) })} slotProps={{ htmlInput: { min: 5, max: 120, step: 5 } }} error={!!err('prepMinutes')} helperText={err('prepMinutes')} />
        </Box>
        <Button type="submit" variant="contained" size="large" disabled={busy || !r.areaId}>{busy ? t('Đang gửi…') : t('Gửi đăng ký quán')}</Button>
      </Stack>
    </AuthShell>
  )
}
