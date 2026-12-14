import { Button, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, InputAdornment, MenuItem, Stack, Switch, TextField } from '@mui/material'
import { PROMO_TYPE_LABEL, type Promotion, type PromoType } from '@dta/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api, ApiError } from '../../../api/client'
import { useToast } from '../../../components/Toast'
import { serverNow } from '../../../lib/serverTime'

import { t } from '../../../i18n'
const VN = 7 * 3_600_000
/** `datetime-local` không có múi giờ: hiểu là giờ Việt Nam rồi đổi sang ISO UTC. */
const toIso = (local: string) => new Date(`${local}:00+07:00`).toISOString()
const toLocal = (iso: string) => new Date(new Date(iso).getTime() + VN).toISOString().slice(0, 16)
const digits = (v: string) => v.replace(/\D/g, '')

interface Form { code: string; description: string; type: PromoType; value: string; maxDiscount: string; minOrder: string; usageLimit: string; startsAt: string; expiresAt: string; active: boolean }

function blank(): Form {
  const now = serverNow()
  return { code: '', description: '', type: 'percent', value: '10', maxDiscount: '30000', minOrder: '0', usageLimit: '', startsAt: toLocal(new Date(now).toISOString()), expiresAt: toLocal(new Date(now + 30 * 86_400_000).toISOString()), active: true }
}
const fromPromo = (p: Promotion): Form => ({ code: p.code, description: p.description, type: p.type, value: String(p.value), maxDiscount: p.maxDiscount === null ? '' : String(p.maxDiscount), minOrder: String(p.minOrder), usageLimit: p.usageLimit === null ? '' : String(p.usageLimit), startsAt: toLocal(p.startsAt), expiresAt: toLocal(p.expiresAt), active: p.active })

/** Tạo hoặc sửa một mã khuyến mãi (FR25). Trường nhập thay đổi theo loại mã. */
export function PromotionDialog({ open, promo, onClose }: { open: boolean; promo: Promotion | null; onClose: () => void }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [f, setF] = useState<Form>(blank)
  const [fields, setFields] = useState<Record<string, string>>({})
  useEffect(() => { if (open) { setFields({}); setF(promo ? fromPromo(promo) : blank()) } }, [open, promo])
  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF((s) => ({ ...s, [k]: v })); setFields((x) => ({ ...x, [k]: '' })) }

  const save = useMutation({
    mutationFn: () => {
      const body = {
        code: f.code.trim().toUpperCase(), description: f.description.trim(), type: f.type,
        value: f.type === 'freeship' ? 0 : Number(f.value || 0),
        maxDiscount: f.type === 'percent' && f.maxDiscount !== '' ? Number(f.maxDiscount) : null,
        minOrder: Number(f.minOrder || 0), usageLimit: f.usageLimit === '' ? null : Number(f.usageLimit),
        startsAt: toIso(f.startsAt), expiresAt: toIso(f.expiresAt), active: f.active,
      }
      return promo ? api.admin.updatePromotion(promo.id, body) : api.admin.createPromotion(body)
    },
    onSuccess: (p) => { qc.invalidateQueries({ queryKey: ['admin-promotions'] }); qc.invalidateQueries({ queryKey: ['promotions'] }); toast.success(promo ? t('Đã lưu mã {{code}}', { code: p.code }) : t('Đã tạo mã {{code}}', { code: p.code })); onClose() },
    onError: (e: Error) => { if (e instanceof ApiError && e.fields) setFields(e.fields); else toast.error(e.message) },
  })
  const e = (k: string) => fields[k]
  const money = (k: 'value' | 'maxDiscount' | 'minOrder') => ({ value: f[k], onChange: (ev: React.ChangeEvent<HTMLInputElement>) => set(k, digits(ev.target.value)), error: !!e(k), slotProps: { input: { endAdornment: <InputAdornment position="end">{t('đ')}</InputAdornment> }, htmlInput: { inputMode: 'numeric' as const } } })

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth aria-labelledby="promo-title">
      <DialogTitle id="promo-title">{promo ? t('Sửa mã {{code}}', { code: promo.code }) : t('Tạo khuyến mãi')}</DialogTitle>
      <DialogContent>
        <Stack component="form" id="promo-form" spacing={2} sx={{ pt: 1 }} onSubmit={(ev) => { ev.preventDefault(); save.mutate() }} noValidate>
          <TextField label={t('Mã')} value={f.code} onChange={(ev) => set('code', ev.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} error={!!e('code')} helperText={e('code') || t('Chữ và số, không dấu cách, tự viết hoa. Không trùng mã khác.')} slotProps={{ htmlInput: { maxLength: 20 } }} autoComplete="off" />
          <TextField label={t('Mô tả cho khách')} value={f.description} onChange={(ev) => set('description', ev.target.value)} error={!!e('description')} helperText={e('description') || t('Ví dụ: Giảm 10% tối đa 30.000đ cho đơn từ 80.000đ')} />
          <TextField select label={t('Loại')} value={f.type} onChange={(ev) => set('type', ev.target.value as PromoType)}>
            {(Object.keys(PROMO_TYPE_LABEL) as PromoType[]).map((k) => <MenuItem key={k} value={k}>{t(PROMO_TYPE_LABEL[k])}</MenuItem>)}
          </TextField>
          {f.type === 'percent' && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField label={t('Phần trăm giảm')} fullWidth value={f.value} onChange={(ev) => set('value', digits(ev.target.value).slice(0, 3))} error={!!e('value')} helperText={e('value') || t('Từ 1 đến 100')} slotProps={{ input: { endAdornment: <InputAdornment position="end">%</InputAdornment> }, htmlInput: { inputMode: 'numeric' } }} />
              <TextField label={t('Giảm tối đa (để trống nếu không giới hạn)')} fullWidth {...money('maxDiscount')} helperText={e('maxDiscount') || ' '} />
            </Stack>
          )}
          {f.type === 'amount' && <TextField label={t('Số tiền giảm')} {...money('value')} helperText={e('value') || t('Tối thiểu 1.000đ')} />}
          {f.type === 'freeship' && <TextField label={t('Số tiền giảm')} value={t('Miễn toàn bộ phí giao')} disabled />}
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label={t('Đơn tối thiểu')} fullWidth {...money('minOrder')} helperText={e('minOrder') || t('0 nếu áp dụng cho mọi đơn')} />
            <TextField label={t('Giới hạn số lượt')} fullWidth value={f.usageLimit} onChange={(ev) => set('usageLimit', digits(ev.target.value))} error={!!e('usageLimit')} helperText={e('usageLimit') || t('Để trống nếu không giới hạn')} slotProps={{ htmlInput: { inputMode: 'numeric' } }} />
          </Stack>
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField type="datetime-local" label={t('Bắt đầu (giờ Việt Nam)')} fullWidth value={f.startsAt} onChange={(ev) => set('startsAt', ev.target.value)} error={!!e('startsAt')} helperText={e('startsAt')} slotProps={{ inputLabel: { shrink: true } }} />
            <TextField type="datetime-local" label={t('Hết hạn (giờ Việt Nam)')} fullWidth value={f.expiresAt} onChange={(ev) => set('expiresAt', ev.target.value)} error={!!e('expiresAt')} helperText={e('expiresAt')} slotProps={{ inputLabel: { shrink: true } }} />
          </Stack>
          <FormControlLabel control={<Switch checked={f.active} onChange={(ev) => set('active', ev.target.checked)} />} label={f.active ? t('Đang bật, khách dùng được trong thời hạn') : t('Đang tắt, khách chưa dùng được')} />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose}>{t('Không, quay lại')}</Button>
        <Button type="submit" form="promo-form" variant="contained" color="secondary" disabled={save.isPending}>{promo ? t('Lưu khuyến mãi') : t('Tạo khuyến mãi')}</Button>
      </DialogActions>
    </Dialog>
  )
}
