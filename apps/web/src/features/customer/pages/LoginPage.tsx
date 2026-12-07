import { Alert, Box, Button, Divider, IconButton, InputAdornment, Link, Stack, TextField, Typography } from '@mui/material'
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined'
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined'
import { DEMO_PASSWORD } from '@dta/shared'
import { useState } from 'react'
import { Link as RouterLink, Navigate, useNavigate, useSearchParams } from 'react-router-dom'
import { ApiError } from '../../../api/client'
import { useAuth } from '../../../auth/AuthProvider'
import { roleHome } from '../../../lib/labels'
import { AuthShell, safeNext } from '../components/AuthShell'
import { useTitle } from '../hooks'

const DEMO = [
  { label: 'Khách hàng', id: 'khach1@doithialo.vn' },
  { label: 'Chủ quán', id: 'quan1@doithialo.vn' },
  { label: 'Shipper', id: 'shipper1@doithialo.vn' },
  { label: 'Quản trị', id: 'admin@doithialo.vn' },
]

export default function LoginPage() {
  useTitle('Đăng nhập')
  const { user, signIn } = useAuth()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'))
  const [identifier, setIdentifier] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  if (user) return <Navigate to={next ?? roleHome(user.role)} replace />

  const submit = async (id = identifier, pw = password) => {
    setBusy(true); setError(null)
    try { const u = await signIn(id.trim(), pw); navigate(next ?? roleHome(u.role), { replace: true }) }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Không đăng nhập được. Bạn thử lại sau ít phút nhé.') }
    finally { setBusy(false) }
  }

  return (
    <AuthShell title="Đăng nhập" lead="Dùng email hoặc số điện thoại đã đăng ký."
      footer={<Typography variant="body2" color="text.secondary">Chưa có tài khoản? <Link component={RouterLink} to={`/dang-ky${next ? `?next=${encodeURIComponent(next)}` : ''}`}>Đăng ký</Link> · <Link component={RouterLink} to="/dang-ky-quan">Mở quán</Link></Typography>}>
      <Stack component="form" spacing={2} onSubmit={(e) => { e.preventDefault(); submit() }} noValidate>
        {error && <Alert severity="error" role="alert">{error}</Alert>}
        <TextField label="Email hoặc số điện thoại" value={identifier} onChange={(e) => setIdentifier(e.target.value)} autoComplete="username" autoFocus required />
        <TextField label="Mật khẩu" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required
          slotProps={{ input: { endAdornment: <InputAdornment position="end"><IconButton aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setShow((s) => !s)} edge="end">{show ? <VisibilityOffOutlined /> : <VisibilityOutlined />}</IconButton></InputAdornment> } }} />
        <Button type="submit" variant="contained" size="large" disabled={busy || !identifier.trim() || !password}>{busy ? 'Đang đăng nhập…' : 'Đăng nhập'}</Button>
      </Stack>
      <Divider sx={{ my: 3 }} />
      <Box>
        <Typography variant="subtitle2" component="p" sx={{ mb: 0.5 }}>Xem thử bằng tài khoản mẫu</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>Dữ liệu mẫu của đồ án, mật khẩu chung <span className="tnum">{DEMO_PASSWORD}</span>. Bấm một vai trò để vào luôn.</Typography>
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
          {DEMO.map((d) => <Button key={d.id} variant="outlined" disabled={busy} onClick={() => submit(d.id, DEMO_PASSWORD)}>{d.label}</Button>)}
        </Box>
      </Box>
    </AuthShell>
  )
}
