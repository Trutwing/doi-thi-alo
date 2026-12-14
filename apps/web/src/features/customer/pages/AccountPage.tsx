import { Alert, Box, Button, Chip, IconButton, Stack, Tab, Tabs, TextField, Typography } from '@mui/material'
import AddOutlined from '@mui/icons-material/AddOutlined'
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import type { Address } from '@dta/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, ApiError, qk } from '../../../api/client'
import { useAuth } from '../../../auth/AuthProvider'
import { ConfirmDialog } from '../../../components/Dialogs'
import { EmptyState, ErrorState, ListSkeleton } from '../../../components/States'
import { useToast } from '../../../components/Toast'
import { color } from '../../../theme/tokens'
import { AddressDialog } from '../components/AddressDialog'
import { useTitle } from '../hooks'

import { t, translateText, localAddress } from '../../../i18n'
const TABS = ['thong-tin', 'dia-chi', 'mat-khau'] as const
type Tab = (typeof TABS)[number]

function ProfileForm() {
  const { user, setUser } = useAuth()
  const toast = useToast()
  const [f, setF] = useState({ name: user?.name ?? '', email: user?.email ?? '', phone: user?.phone ?? '' })
  const [fields, setFields] = useState<Record<string, string>>({})
  const save = useMutation({
    mutationFn: () => api.me.update({ name: f.name.trim(), email: f.email.trim(), phone: f.phone }),
    onSuccess: (u) => { setUser(u); setFields({}); toast.success(t('Đã lưu thông tin')) },
    onError: (e: Error) => { if (e instanceof ApiError && e.fields) setFields(e.fields); else toast.error(e.message) },
  })
  const dirty = f.name !== user?.name || f.email !== user?.email || f.phone !== user?.phone
  return (
    <Stack component="form" spacing={2} sx={{ maxWidth: 480 }} onSubmit={(e) => { e.preventDefault(); save.mutate() }} noValidate>
      <TextField label={t('Họ và tên')} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} error={!!fields.name} helperText={fields.name} autoComplete="name" />
      <TextField label="Email" type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} error={!!fields.email} helperText={fields.email} autoComplete="email" />
      <TextField label={t('Số điện thoại')} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 10) })} error={!!fields.phone} helperText={fields.phone || t('10 số, bắt đầu bằng 0')} autoComplete="tel" />
      <Box><Button type="submit" variant="contained" disabled={!dirty || save.isPending}>{t('Lưu thông tin')}</Button></Box>
    </Stack>
  )
}

function Addresses() {
  const q = useQuery({ queryKey: qk.addresses, queryFn: api.me.addresses.list })
  const qc = useQueryClient()
  const toast = useToast()
  const [edit, setEdit] = useState<Address | null>(null)
  const [open, setOpen] = useState(false)
  const [del, setDel] = useState<Address | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: qk.addresses })
  const makeDefault = useMutation({ mutationFn: (a: Address) => api.me.addresses.update(a.id, { isDefault: true }), onSuccess: () => { refresh(); toast.success(t('Đã đặt làm địa chỉ mặc định')) }, onError: (e: Error) => toast.error(e.message) })
  const remove = useMutation({ mutationFn: (a: Address) => api.me.addresses.remove(a.id), onSuccess: () => { refresh(); setDel(null); toast.success(t('Đã xóa địa chỉ')) }, onError: (e: Error) => { setDel(null); toast.error(e.message) } })

  return (
    <Box>
      <Box sx={{ mb: 2 }}><Button variant="contained" startIcon={<AddOutlined />} onClick={() => { setEdit(null); setOpen(true) }}>{t('Thêm địa chỉ')}</Button></Box>
      {q.isLoading ? <ListSkeleton rows={2} height={92} /> : q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : q.data?.length === 0 ? (
        <EmptyState title={t('Chưa có địa chỉ nào')} hint={t('Lưu địa chỉ một lần, những lần đặt sau chỉ cần chọn.')} />
      ) : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 1.5, maxWidth: 640 }}>
          {q.data?.map((a) => (
            <Box component="li" key={a.id} sx={{ bgcolor: color.trang, border: `1px solid ${a.isDefault ? color.lam : color.vien}`, borderRadius: '14px', p: 2, display: 'grid', gridTemplateColumns: '1fr auto', gap: 1 }}>
              <Box sx={{ minWidth: 0 }}>
                <Typography component="div" sx={{ fontWeight: 700 }}>{translateText(a.label)}{a.isDefault && <Chip size="small" label={t('Mặc định')} color="primary" variant="outlined" sx={{ ml: 1, height: 22 }} />}</Typography>
                <Typography variant="body2">{a.recipientName} · <span className="tnum">{a.phone}</span></Typography>
                <Typography variant="body2" color="text.secondary">{localAddress(a.street)}, {t(a.areaName)}</Typography>
                {!a.isDefault && <Button size="small" onClick={() => makeDefault.mutate(a)} disabled={makeDefault.isPending} sx={{ mt: 0.5, ml: -1 }}>{t('Đặt làm mặc định')}</Button>}
              </Box>
              <Box sx={{ display: 'flex', alignItems: 'flex-start' }}>
                <IconButton aria-label={t('Sửa địa chỉ {{label}}', { label: translateText(a.label) })} onClick={() => { setEdit(a); setOpen(true) }}><EditOutlined /></IconButton>
                <IconButton aria-label={t('Xóa địa chỉ {{label}}', { label: translateText(a.label) })} onClick={() => setDel(a)}><DeleteOutlineOutlined /></IconButton>
              </Box>
            </Box>
          ))}
        </Box>
      )}
      <AddressDialog open={open} address={edit} onClose={() => setOpen(false)} />
      <ConfirmDialog open={!!del} title={t('Xóa địa chỉ "{{label}}"?', { label: translateText(del?.label)  })} message={t('Các đơn đã đặt vẫn giữ nguyên địa chỉ lúc đó.')} confirmLabel={t('Xóa địa chỉ')} tone="danger" busy={remove.isPending} onClose={() => setDel(null)} onConfirm={() => del && remove.mutate(del)} />
    </Box>
  )
}

function PasswordForm() {
  const toast = useToast()
  const [f, setF] = useState({ current: '', next: '', confirm: '' })
  const [errors, setErrors] = useState<Partial<Record<'current' | 'next' | 'confirm', string>>>({})
  const [error, setError] = useState<string | null>(null)
  const save = useMutation({
    mutationFn: () => api.me.changePassword(f.current, f.next),
    onSuccess: () => { setF({ current: '', next: '', confirm: '' }); setErrors({}); setError(null); toast.success(t('Đã đổi mật khẩu')) },
    onError: (e: Error) => {
      const fe = e instanceof ApiError ? e.fields : undefined
      if (fe) setErrors({ current: fe.currentPassword, next: fe.newPassword })
      else setError(e.message)
    },
  })
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => { setF({ ...f, [k]: e.target.value }); setErrors({ ...errors, [k]: undefined }) }
  const submit = () => {
    const next: typeof errors = {}
    if (!f.current) next.current = t('Nhập mật khẩu hiện tại.')
    if (f.next.length < 8 || !/[A-Za-z]/.test(f.next) || !/\d/.test(f.next)) next.next = t('Mật khẩu mới cần ít nhất 8 ký tự, có cả chữ và số.')
    if (f.confirm !== f.next) next.confirm = t('Hai mật khẩu chưa giống nhau.')
    setErrors(next); setError(null)
    if (Object.keys(next).length === 0) save.mutate()
  }
  return (
    <Stack component="form" spacing={2} sx={{ maxWidth: 480 }} onSubmit={(e) => { e.preventDefault(); submit() }} noValidate>
      {error && <Alert severity="error" role="alert">{error}</Alert>}
      <TextField label={t('Mật khẩu hiện tại')} type="password" value={f.current} onChange={set('current')} error={!!errors.current} helperText={errors.current || ' '} autoComplete="current-password" />
      <TextField label={t('Mật khẩu mới')} type="password" value={f.next} onChange={set('next')} error={!!errors.next} helperText={errors.next || t('Ít nhất 8 ký tự, có chữ và số')} autoComplete="new-password" />
      <TextField label={t('Nhập lại mật khẩu mới')} type="password" value={f.confirm} onChange={set('confirm')} error={!!errors.confirm} helperText={errors.confirm || ' '} autoComplete="new-password" />
      <Box><Button type="submit" variant="contained" disabled={save.isPending}>{t('Đổi mật khẩu')}</Button></Box>
    </Stack>
  )
}

export default function AccountPage() {
  useTitle('Tài khoản')
  const [params, setParams] = useSearchParams()
  const raw = params.get('tab') as Tab | null
  const tab: Tab = raw && TABS.includes(raw) ? raw : 'thong-tin'
  const { user } = useAuth()
  return (
    <Box sx={{ maxWidth: 860, mx: 'auto', px: { xs: 2, md: 4 }, py: { xs: 3, md: 4 } }}>
      <Typography variant="h2" component="h1">{t('Tài khoản')}</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>{user?.name} · {user?.email}</Typography>
      <Tabs value={tab} onChange={(_, v: Tab) => setParams(v === 'thong-tin' ? {} : { tab: v }, { replace: true })} aria-label={t('Mục tài khoản')} sx={{ mb: 3, borderBottom: `1px solid ${color.vien}` }}>
        <Tab value="thong-tin" label={t('Thông tin')} />
        <Tab value="dia-chi" label={t('Địa chỉ')} />
        <Tab value="mat-khau" label={t('Mật khẩu')} />
      </Tabs>
      {tab === 'thong-tin' ? <ProfileForm /> : tab === 'dia-chi' ? <Addresses /> : <PasswordForm />}
    </Box>
  )
}
