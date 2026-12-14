import { Alert, Button, Link, Stack, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import { Link as RouterLink, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '../../../api/client'
import { useAuth } from '../../../auth/AuthProvider'
import { useI18n } from '../../../i18n'
import { roleHome } from '../../../lib/labels'
import { AuthShell, safeNext } from '../components/AuthShell'
import { useTitle } from '../hooks'

export default function RegisterPage() {
  useTitle('Đăng ký')
  const { t } = useI18n()
  const { user, signUp } = useAuth()
  const navigate = useNavigate()
  const next = safeNext(useSearchParams()[0].get('next'))
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', confirm: '' })
  const [fields, setFields] = useState<Record<string, string>>({})
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { setF((s) => ({ ...s, [k]: k === 'phone' ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value })); setFields((x) => ({ ...x, [k]: '' })) }

  if (user) return <Navigate to={next ?? roleHome(user.role)} replace />

  const submit = async () => {
    if (f.password !== f.confirm) { setFields({ confirm: t('Hai mật khẩu chưa giống nhau.') }); return }
    setBusy(true); setError(null); setFields({})
    try { await signUp({ name: f.name.trim(), email: f.email.trim(), phone: f.phone, password: f.password }); navigate(next ?? '/', { replace: true }) }
    catch (e) { if (e instanceof ApiError) { if (e.fields) setFields(e.fields); else setError(e.message) } else setError(t('Không đăng ký được. Bạn thử lại nhé.')) }
    finally { setBusy(false) }
  }

  return (
    <AuthShell title={t('Tạo tài khoản')} lead={t('Có tài khoản để đặt món, lưu địa chỉ và xem lại đơn.')}
      footer={<Typography variant="body2" color="text.secondary">{t('Đã có tài khoản?')} <Link component={RouterLink} to="/dang-nhap">{t('Đăng nhập')}</Link></Typography>}>
      <Stack component="form" spacing={2} onSubmit={(e) => { e.preventDefault(); submit() }} noValidate>
        {error && <Alert severity="error" role="alert">{error}</Alert>}
        <TextField label={t('Họ và tên')} value={f.name} onChange={set('name')} error={!!fields.name} helperText={fields.name} autoComplete="name" required />
        <TextField label={t('Email')} type="email" value={f.email} onChange={set('email')} error={!!fields.email} helperText={fields.email} autoComplete="email" required />
        <TextField label={t('Số điện thoại')} value={f.phone} onChange={set('phone')} error={!!fields.phone} helperText={fields.phone || t('10 số, bắt đầu bằng 0')} autoComplete="tel" slotProps={{ htmlInput: { inputMode: 'tel' } }} required />
        <TextField label={t('Mật khẩu')} type="password" value={f.password} onChange={set('password')} error={!!fields.password} helperText={fields.password || t('Ít nhất 8 ký tự, có chữ và số')} autoComplete="new-password" required />
        <TextField label={t('Nhập lại mật khẩu')} type="password" value={f.confirm} onChange={set('confirm')} error={!!fields.confirm} helperText={fields.confirm} autoComplete="new-password" required />
        <Button type="submit" variant="contained" size="large" disabled={busy}>{busy ? t('Đang tạo…') : t('Tạo tài khoản')}</Button>
      </Stack>
    </AuthShell>
  )
}
