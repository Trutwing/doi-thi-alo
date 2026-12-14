import { Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField } from '@mui/material'
import { ROLE_LABEL, type AdminUserRow } from '@dta/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api, ApiError } from '../../../api/client'
import { useAuth } from '../../../auth/AuthProvider'
import { useToast } from '../../../components/Toast'

import { t } from '../../../i18n'
type R = 'customer' | 'shipper' | 'admin'
const ROLES: R[] = ['customer', 'shipper', 'admin']

/** Tạo tài khoản mới (khi `user` rỗng) hoặc sửa tên, số điện thoại, vai trò. Email không đổi được ở đây. */
export function UserDialog({ open, user, defaultRole, onClose }: { open: boolean; user: AdminUserRow | null; defaultRole: R; onClose: () => void }) {
  const me = useAuth().user
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState({ name: '', email: '', phone: '', password: '', role: defaultRole as R })
  const [fields, setFields] = useState<Record<string, string>>({})
  useEffect(() => {
    if (!open) return
    setFields({})
    setF(user ? { name: user.name, email: user.email, phone: user.phone, password: '', role: (ROLES.includes(user.role as R) ? user.role : 'customer') as R } : { name: '', email: '', phone: '', password: '', role: defaultRole })
  }, [open, user, defaultRole])

  const save = useMutation({
    mutationFn: () => (user
      ? api.admin.updateUser(user.id, { name: f.name.trim(), phone: f.phone, ...(user.role !== 'restaurant' && user.id !== me?.id ? { role: f.role } : {}) })
      : api.admin.createUser({ name: f.name.trim(), email: f.email.trim(), phone: f.phone, password: f.password, role: f.role })),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['admin-users'] }); qc.invalidateQueries({ queryKey: ['admin-shippers'] }); toast.success(user ? t('Đã lưu tài khoản') : t('Đã tạo tài khoản')); onClose() },
    onError: (e: Error) => { if (e instanceof ApiError && e.fields) setFields(e.fields); else toast.error(e.message) },
  })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { setF((s) => ({ ...s, [k]: k === 'phone' ? e.target.value.replace(/\D/g, '').slice(0, 10) : e.target.value })); setFields((x) => ({ ...x, [k]: '' })) }
  const canPickRole = !user || (user.role !== 'restaurant' && user.id !== me?.id)

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="user-title">
      <DialogTitle id="user-title">{user ? t('Sửa tài khoản {{name}}', { name: user.name }) : t('Thêm tài khoản')}</DialogTitle>
      <DialogContent>
        <Stack component="form" id="user-form" spacing={2} sx={{ pt: 1 }} onSubmit={(e) => { e.preventDefault(); save.mutate() }} noValidate>
          <TextField label={t('Họ và tên')} value={f.name} onChange={set('name')} error={!!fields.name} helperText={fields.name} autoComplete="off" />
          <TextField label="Email" type="email" value={f.email} onChange={set('email')} disabled={!!user} error={!!fields.email} helperText={fields.email || (user ? t('Email không đổi được') : undefined)} autoComplete="off" />
          <TextField label={t('Số điện thoại')} value={f.phone} onChange={set('phone')} error={!!fields.phone} helperText={fields.phone || t('10 số, bắt đầu bằng 0')} autoComplete="off" />
          {!user && <TextField label={t('Mật khẩu ban đầu')} type="password" value={f.password} onChange={set('password')} error={!!fields.password} helperText={fields.password || t('Ít nhất 8 ký tự, có chữ và số. Người dùng nên đổi sau khi đăng nhập.')} autoComplete="new-password" />}
          <TextField select label={t('Vai trò')} value={user && !canPickRole ? user.role : f.role} disabled={!canPickRole} onChange={(e) => setF((s) => ({ ...s, role: e.target.value as R }))} helperText={user?.id === me?.id ? t('Bạn không đổi được vai trò của chính mình') : user?.role === 'restaurant' ? t('Chủ quán gắn với quán nên không đổi vai trò') : undefined}>
            {(user && !canPickRole ? [user.role] : ROLES).map((r) => <MenuItem key={r} value={r}>{t(ROLE_LABEL[r as keyof typeof ROLE_LABEL])}</MenuItem>)}
          </TextField>
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose}>{t('Không, quay lại')}</Button>
        <Button type="submit" form="user-form" variant="contained" color="secondary" disabled={save.isPending}>{user ? t('Lưu tài khoản') : t('Tạo tài khoản')}</Button>
      </DialogActions>
    </Dialog>
  )
}
