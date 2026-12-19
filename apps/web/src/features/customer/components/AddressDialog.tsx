import { Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, MenuItem, Stack, TextField } from '@mui/material'
import type { Address } from '@dta/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api, ApiError, qk, type AddressInput } from '../../../api/client'
import { useToast } from '../../../components/Toast'
import { t as tNow, useI18n } from '../../../i18n'
import { useDeliveryArea } from '../../../location/LocationProvider'
import { useAuth } from '../../../auth/AuthProvider'
import { MAPS_ENABLED, MapPicker, nearestArea } from './MapPicker'

const blank = (name: string, areaId: number | null): AddressInput => ({ label: tNow('Nhà'), recipientName: name, phone: '', street: '', areaId: areaId ?? 0, isDefault: false })

/** Thêm hoặc sửa một địa chỉ giao hàng (FR03). `onSaved` nhận địa chỉ vừa lưu. */
export function AddressDialog({ open, address, onClose, onSaved }: { open: boolean; address?: Address | null; onClose: () => void; onSaved?: (a: Address) => void }) {
  const { t } = useI18n()
  const { user } = useAuth()
  const { areas, areaId } = useDeliveryArea()
  const qc = useQueryClient()
  const toast = useToast()
  const [form, setForm] = useState<AddressInput>(blank(user?.name ?? '', areaId))
  const [fields, setFields] = useState<Record<string, string>>({})

  useEffect(() => {
    if (!open) return
    setFields({})
    setForm(address
      ? { label: address.label, recipientName: address.recipientName, phone: address.phone, street: address.street, areaId: address.areaId, isDefault: address.isDefault }
      : { ...blank(user?.name ?? '', areaId), phone: user?.phone ?? '' })
  }, [open, address, user, areaId])

  const save = useMutation({
    mutationFn: () => (address ? api.me.addresses.update(address.id, form) : api.me.addresses.create(form)),
    onSuccess: (a) => { qc.invalidateQueries({ queryKey: qk.addresses }); toast.success(address ? t('Đã lưu địa chỉ') : t('Đã thêm địa chỉ')); onSaved?.(a); onClose() },
    onError: (e: Error) => { if (e instanceof ApiError && e.fields) setFields(e.fields); else toast.error(e.message) },
  })
  const set = <K extends keyof AddressInput>(k: K, v: AddressInput[K]) => setForm((f) => ({ ...f, [k]: v }))
  const err = (k: string) => fields[k]

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="addr-title">
      <DialogTitle id="addr-title">{address ? t('Sửa địa chỉ') : t('Thêm địa chỉ giao hàng')}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }} component="form" id="addr-form" onSubmit={(e) => { e.preventDefault(); save.mutate() }}>
          <TextField label={t('Tên gọi')} value={form.label} onChange={(e) => set('label', e.target.value)} error={!!err('label')} helperText={err('label') || t('Ví dụ: Nhà, Công ty')} slotProps={{ htmlInput: { maxLength: 30 } }} />
          <TextField label={t('Tên người nhận')} value={form.recipientName} onChange={(e) => set('recipientName', e.target.value)} error={!!err('recipientName')} helperText={err('recipientName')} autoComplete="name" />
          <TextField label={t('Số điện thoại người nhận')} value={form.phone} onChange={(e) => set('phone', e.target.value.replace(/\D/g, '').slice(0, 10))} error={!!err('phone')} helperText={err('phone') || t('10 số, bắt đầu bằng 0')} autoComplete="tel" slotProps={{ htmlInput: { inputMode: 'tel' } }} />
          {MAPS_ENABLED && (
            <MapPicker
              center={areas.find((a) => a.id === form.areaId) ?? null}
              onPick={(p) => {
                const near = nearestArea(areas, p)
                setForm((f) => ({ ...f, street: p.street || f.street, areaId: near?.id ?? f.areaId }))
                setFields((x) => ({ ...x, street: '', areaId: '' }))
                toast.success(t('Đã điền địa chỉ từ bản đồ, bạn có thể sửa lại.'))
              }}
            />
          )}
          <TextField label={t('Số nhà, tên đường')} value={form.street} onChange={(e) => set('street', e.target.value)} error={!!err('street')} helperText={err('street')} autoComplete="street-address" />
          <TextField select label={t('Khu vực')} value={form.areaId || ''} onChange={(e) => set('areaId', Number(e.target.value))} error={!!err('areaId')} helperText={err('areaId') || t('Phí giao tính theo khoảng cách tới khu vực này')}>
            {areas.map((a) => <MenuItem key={a.id} value={a.id}>{t(a.name)}</MenuItem>)}
          </TextField>
          <FormControlLabel control={<Checkbox checked={!!form.isDefault} onChange={(e) => set('isDefault', e.target.checked)} />} label={t('Dùng làm địa chỉ mặc định')} />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose}>{t('Không, quay lại')}</Button>
        <Button type="submit" form="addr-form" variant="contained" disabled={save.isPending}>{address ? t('Lưu địa chỉ') : t('Thêm địa chỉ')}</Button>
      </DialogActions>
    </Dialog>
  )
}
