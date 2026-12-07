import { Alert, Button, Link, Stack, TextField, Typography } from '@mui/material'
import { useState } from 'react'
import { Link as RouterLink, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '../../../api/client'
import { useAuth } from '../../../auth/AuthProvider'
import { roleHome } from '../../../lib/labels'
import { AuthShell, safeNext } from '../components/AuthShell'
import { useTitle } from '../hooks'

export default function RegisterPage() {
  useTitle('Đăng ký')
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
    if (f.password !== f.confirm) { setFields({ confirm: 'Hai mật khẩu chưa giống nhau.' }); return }
    setBusy(true); setError(null); setFields({})
    try { await signUp({ name: f.name.trim(), email: f.email.trim(), phone: f.phone, password: f.password }); navigate(next ?? '/', { replace: true }) }
    catch (e) { if (e instanceof ApiError) { if (e.fields) setFields(e.fields); else setError(e.message) } else setError('Không đăng ký được. Bạn thử lại nhé.') }
    finally { setBusy(false) }
  }

  return (
    <AuthShell title="Tạo tài khoản" lead="Có tài khoản để đặt món, lưu địa chỉ và xem lại đơn."
      footer={<Typography variant="body2" color="text.secondary">Đã có tài khoản? <Link component={RouterLink} to="/dang-nhap">Đăng nhập</Link></Typography>}>
      <Stack component="form" spacing={2} onSubmit={(e) => { e.preventDefault(); submit() }} noValidate>
        {error && <Alert severity="error" role="alert">{error}</Alert>}
        <TextField label="Họ và tên" value={f.name} onChange={set('name')} error={!!fields.name} helperText={fields.name} autoComplete="name" required />
        <TextField label="Email" type="email" value={f.email} onChange={set('email')} error={!!fields.email} helperText={fields.email} autoComplete="email" required />
        <TextField label="Số điện thoại" value={f.phone} onChange={set('phone')} error={!!fields.phone} helperText={fields.phone || '10 số, bắt đầu bằng 0'} autoComplete="tel" slotProps={{ htmlInput: { inputMode: 'tel' } }} required />
        <TextField label="Mật khẩu" type="password" value={f.password} onChange={set('password')} error={!!fields.password} helperText={fields.password || 'Ít nhất 8 ký tự, có chữ và số'} autoComplete="new-password" required />
        <TextField label="Nhập lại mật khẩu" type="password" value={f.confirm} onChange={set('confirm')} error={!!fields.confirm} helperText={fields.confirm} autoComplete="new-password" required />
        <Button type="submit" variant="contained" size="large" disabled={busy}>{busy ? 'Đang tạo…' : 'Tạo tài khoản'}</Button>
      </Stack>
    </AuthShell>
  )
}
