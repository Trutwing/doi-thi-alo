import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, InputAdornment, MenuItem, TextField, Typography, useMediaQuery, useTheme } from '@mui/material'
import type { ArtKind, Dish, MenuCategory } from '@dta/shared'
import { CUISINES } from '@dta/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState, type ChangeEvent, type FormEvent } from 'react'
import { api, ApiError, qk, type DishInput } from '../../../api/client'
import { DishArt } from '../../../components/DishArt'
import { useToast } from '../../../components/Toast'
import { formatNumber } from '../../../lib/format'
import { color, radius } from '../../../theme/tokens'

import { t } from '../../../i18n'
interface Props {
  open: boolean
  /** Có `dish` là sửa món, không có là thêm món mới. */
  dish: Dish | null
  categories: MenuCategory[]
  defaultCategoryId: number
  defaultArtKind: ArtKind
  onClose: () => void
  onDone: (categoryId: number) => void
}

/** Cùng công thức với máy chủ (FNV-1a mod 997) để hình xem trước giống hình sẽ lưu. */
function seedOf(name: string): number {
  let h = 2166136261
  for (let i = 0; i < name.length; i++) { h ^= name.charCodeAt(i); h = Math.imul(h, 16777619) }
  return (h >>> 0) % 997
}

const MAX_PRICE = 5_000_000
const digitsOf = (s: string) => s.replace(/\D/g, '')

function Form({ dish, categories, defaultCategoryId, defaultArtKind, onClose, onDone }: Omit<Props, 'open'>) {
  const qc = useQueryClient()
  const toast = useToast()
  const [name, setName] = useState(dish?.name ?? '')
  const [description, setDescription] = useState(dish?.description ?? '')
  const [priceText, setPriceText] = useState(dish ? formatNumber(dish.price) : '')
  const [categoryId, setCategoryId] = useState(dish?.categoryId ?? defaultCategoryId)
  const [artKind, setArtKind] = useState<ArtKind>(dish?.artKind ?? defaultArtKind)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')

  const save = useMutation({
    mutationFn: (b: DishInput) => (dish ? api.restaurant.updateDish(dish.id, b) : api.restaurant.createDish(b)),
    onSuccess: (d) => {
      qc.invalidateQueries({ queryKey: qk.myMenu })
      toast.success(dish ? t('Đã lưu món {{name}}', { name: d.name }) : t('Đã thêm món {{name}}', { name: d.name }))
      onDone(d.categoryId)
    },
    onError: (e: Error) => {
      if (e instanceof ApiError && e.fields) { setErrors(e.fields); setFormError(Object.keys(e.fields).length > 1 ? e.message : '') }
      else setFormError(e.message)
    },
  })

  // Gõ giá: chỉ giữ chữ số, hiện dấu chấm ngăn nghìn ngay khi gõ và giữ con trỏ đúng chỗ.
  const onPrice = (e: ChangeEvent<HTMLInputElement>) => {
    const el = e.target
    const caret = el.selectionStart ?? el.value.length
    const digitsBefore = digitsOf(el.value.slice(0, caret)).length
    const digits = digitsOf(el.value).slice(0, 7)
    const text = digits ? formatNumber(Number(digits)) : ''
    setPriceText(text)
    setErrors((x) => ({ ...x, price: '' }))
    requestAnimationFrame(() => {
      let seen = 0
      let pos = 0
      while (pos < text.length && seen < digitsBefore) { if (/\d/.test(text[pos])) seen++; pos++ }
      el.setSelectionRange(pos, pos)
    })
  }

  const submit = (e: FormEvent) => {
    e.preventDefault()
    const price = Number(digitsOf(priceText))
    const next: Record<string, string> = {}
    if (name.trim().length < 2) next.name = t('Tên món có ít nhất 2 ký tự.')
    if (!price) next.price = t('Hãy nhập giá món.')
    else if (price < 1000) next.price = t('Giá món tối thiểu 1.000đ.')
    else if (price > MAX_PRICE) next.price = t('Giá món tối đa 5.000.000đ.')
    setErrors(next)
    setFormError('')
    if (Object.keys(next).length) return
    save.mutate({ categoryId, name: name.trim(), description: description.trim(), price, artKind })
  }

  const clear = (k: string) => setErrors((x) => ({ ...x, [k]: '' }))
  const previewSeed = dish?.artSeed ?? seedOf(name.trim())

  return (
    <form onSubmit={submit} noValidate>
      <DialogTitle id="dish-title">{dish ? t('Sửa món') : t('Thêm món')}</DialogTitle>
      <DialogContent>
        <Box sx={{ display: 'grid', gap: 2.25, pt: 1 }}>
          {formError ? <Alert severity="error">{formError}</Alert> : null}
          <TextField
            autoFocus fullWidth label={t('Tên món')} value={name} onChange={(e) => { setName(e.target.value); clear('name') }}
            error={!!errors.name} helperText={errors.name || ' '} slotProps={{ htmlInput: { maxLength: 80 } }}
          />
          <TextField
            fullWidth multiline minRows={2} label={t('Mô tả ngắn')} value={description} onChange={(e) => { setDescription(e.target.value); clear('description') }}
            error={!!errors.description} helperText={errors.description || t('Khách thấy dòng này dưới tên món.')} slotProps={{ htmlInput: { maxLength: 300 } }}
          />
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' } }}>
            <TextField
              label={t('Giá')} value={priceText} onChange={onPrice} error={!!errors.price} helperText={errors.price || t('Giá bán, tính bằng đồng.')}
              slotProps={{ htmlInput: { inputMode: 'numeric', autoComplete: 'off', className: 'tnum' }, input: { endAdornment: <InputAdornment position="end">{t('đ')}</InputAdornment> } }}
            />
            <TextField select label={t('Danh mục')} value={categoryId} onChange={(e) => { setCategoryId(Number(e.target.value)); clear('categoryId') }} error={!!errors.categoryId} helperText={errors.categoryId || ' '}>
              {categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
            </TextField>
          </Box>
          <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: '1fr auto' }, alignItems: 'start' }}>
            <TextField select label={t('Loại món')} value={artKind} onChange={(e) => { setArtKind(e.target.value as ArtKind); clear('artKind') }} error={!!errors.artKind} helperText={errors.artKind || t('Loại món quyết định hình minh họa khách thấy.')}>
              {CUISINES.map((c) => <MenuItem key={c.key} value={c.key}>{c.label}</MenuItem>)}
            </TextField>
            <Box>
              <Box sx={{ width: 148, aspectRatio: '4 / 3', borderRadius: `${radius.sm}px`, overflow: 'hidden', border: `1px solid ${color.vien}` }}>
                <DishArt kind={artKind} seed={previewSeed} />
              </Box>
              <Typography variant="caption" color="text.secondary">{t('Hình xem trước')}</Typography>
            </Box>
          </Box>
        </Box>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose}>{t('Đóng')}</Button>
        <Button type="submit" variant="contained" disabled={save.isPending}>{dish ? t('Lưu món') : t('Thêm món')}</Button>
      </DialogActions>
    </form>
  )
}

export function DishDialog({ open, ...rest }: Props) {
  const theme = useTheme()
  const full = useMediaQuery(theme.breakpoints.down('sm'))
  return (
    <Dialog open={open} onClose={rest.onClose} maxWidth="sm" fullWidth fullScreen={full} aria-labelledby="dish-title">
      <Form {...rest} />
    </Dialog>
  )
}
