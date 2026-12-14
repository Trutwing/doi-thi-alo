import { Alert, Box, Button, Chip, FormControl, FormControlLabel, Radio, RadioGroup, TextField, Typography } from '@mui/material'
import AddOutlined from '@mui/icons-material/AddOutlined'
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined'
import { PAYMENT_METHOD_LABEL, type Address, type PaymentMethod } from '@dta/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type ReactNode } from 'react'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { api, ApiError, qk } from '../../../api/client'
import { useCart } from '../../../cart/CartProvider'
import { EmptyState, ErrorState, ListSkeleton } from '../../../components/States'
import { Ticket, TicketBody, TicketHead, TicketRow, TicketRule, TicketTotal } from '../../../components/Ticket'
import { useToast } from '../../../components/Toast'
import { formatKm, formatVnd } from '../../../lib/format'
import { color } from '../../../theme/tokens'
import { AddressDialog } from '../components/AddressDialog'
import { usePromotions, useTitle } from '../hooks'

import { t, translateText, localAddress } from '../../../i18n'
const wrap = { maxWidth: 1180, mx: 'auto', px: { xs: 2, md: 4 }, py: { xs: 3, md: 4 } } as const

function Block({ title, hint, action, children }: { title: string; hint?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <Box component="section" sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: '14px', p: { xs: 2, md: 2.5 } }}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 2, mb: 1.5 }}>
        <Box><Typography variant="h5" component="h2">{title}</Typography>{hint && <Typography variant="body2" color="text.secondary">{hint}</Typography>}</Box>
        {action}
      </Box>
      {children}
    </Box>
  )
}

function optionSx(selected: boolean) {
  return { m: 0, mb: 1, alignItems: 'flex-start', border: `1.5px solid ${selected ? color.lam : color.vien}`, bgcolor: selected ? color.lamNhat : 'transparent', borderRadius: '10px', pr: 1.5, py: 0.5, width: '100%', '&:last-of-type': { mb: 0 } } as const
}

export default function CheckoutPage() {
  useTitle('Đặt hàng')
  const cart = useCart()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const toast = useToast()
  const addresses = useQuery({ queryKey: qk.addresses, queryFn: api.me.addresses.list })
  const promos = usePromotions()
  const [addressId, setAddressId] = useState<number | null>(null)
  const [payment, setPayment] = useState<PaymentMethod>('cod')
  const [promoText, setPromoText] = useState('')
  const [promo, setPromo] = useState<string | undefined>()
  const [promoError, setPromoError] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [addOpen, setAddOpen] = useState(false)

  useEffect(() => {
    if (addressId === null && addresses.data?.length) setAddressId((addresses.data.find((a) => a.isDefault) ?? addresses.data[0]).id)
  }, [addresses.data, addressId])

  const items = cart.lines.map((l) => ({ dishId: l.dishId, quantity: l.quantity, note: l.note || undefined }))
  const quote = useQuery({
    queryKey: ['quote', cart.restaurantId, items, addressId, promo],
    queryFn: () => api.orders.quote({ restaurantId: cart.restaurantId!, items, addressId: addressId!, promoCode: promo }),
    enabled: cart.restaurantId !== null && addressId !== null && items.length > 0,
    retry: false,
  })

  const applyPromo = useMutation({
    mutationFn: (code: string) => api.orders.quote({ restaurantId: cart.restaurantId!, items, addressId: addressId!, promoCode: code }),
    onSuccess: (r, code) => { setPromo(r.promo?.code ?? code.toUpperCase()); setPromoError(null); setPromoText('') },
    onError: (e: Error) => setPromoError(e.message),
  })

  const place = useMutation({
    mutationFn: () => api.orders.create({ restaurantId: cart.restaurantId!, items, addressId: addressId!, paymentMethod: payment, promoCode: promo, note: note.trim() || undefined }),
    onSuccess: (o) => {
      cart.clear()
      for (const k of ['orders', 'promotions']) qc.invalidateQueries({ queryKey: [k] })
      navigate(`/don-hang/${o.id}${o.status === 'pending_payment' ? '?pay=1' : ''}`, { replace: true })
    },
    onError: (e: Error) => toast.error(e.message),
  })

  if (cart.lines.length === 0) {
    return <Box sx={wrap}><EmptyState as="h1" title={t('Giỏ hàng đang trống')} hint={t('Chọn một quán và vài món, rồi quay lại đây để đặt.')} action={<Button component={RouterLink} to="/" variant="contained">{t('Xem các quán')}</Button>} /></Box>
  }

  const quoteErr = quote.error as ApiError | null
  const promoBroken = !!promo && quote.isError
  const addressList = addresses.data ?? []
  const q = quote.data

  return (
    <Box sx={wrap}>
      <Typography variant="h2" component="h1" sx={{ mb: 0.5 }}>{t('Đặt hàng')}</Typography>
      <Typography color="text.secondary" sx={{ mb: 3 }}>{t('Từ {{name}}', { name: cart.restaurantName })}</Typography>

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 400px' }, gap: 3, alignItems: 'start' }}>
        <Box sx={{ display: 'grid', gap: 2 }}>
          <Block title={t('Giao tới đâu?')} action={addressList.length > 0 ? <Button size="small" startIcon={<AddOutlined />} onClick={() => setAddOpen(true)}>{t('Thêm địa chỉ')}</Button> : undefined}>
            {addresses.isLoading ? <ListSkeleton rows={2} height={64} /> : addresses.isError ? <ErrorState error={addresses.error} onRetry={() => addresses.refetch()} /> : addressList.length === 0 ? (
              <Box>
                <Typography color="text.secondary" sx={{ mb: 1.5 }}>{t('Bạn chưa lưu địa chỉ nào. Thêm một địa chỉ để mình tính phí giao.')}</Typography>
                <Button variant="contained" startIcon={<AddOutlined />} onClick={() => setAddOpen(true)}>{t('Thêm địa chỉ giao hàng')}</Button>
              </Box>
            ) : (
              <FormControl fullWidth component="fieldset">
                <RadioGroup aria-label={t('Địa chỉ giao hàng')} value={addressId ?? ''} onChange={(e) => setAddressId(Number(e.target.value))}>
                  {addressList.map((a: Address) => (
                    <FormControlLabel key={a.id} value={a.id} sx={optionSx(a.id === addressId)} control={<Radio />}
                      label={<Box sx={{ py: 0.5 }}>
                        <Typography component="div" sx={{ fontWeight: 700 }}>{translateText(a.label)}{a.isDefault && <Chip size="small" label={t('Mặc định')} sx={{ ml: 1, height: 20 }} />}</Typography>
                        <Typography variant="body2">{a.recipientName} · <span className="tnum">{a.phone}</span></Typography>
                        <Typography variant="body2" color="text.secondary">{localAddress(a.street)}, {t(a.areaName)}</Typography>
                      </Box>} />
                  ))}
                </RadioGroup>
              </FormControl>
            )}
          </Block>

          <Block title={t('Trả tiền thế nào?')}>
            <FormControl fullWidth component="fieldset">
              <RadioGroup aria-label={t('Hình thức thanh toán')} value={payment} onChange={(e) => setPayment(e.target.value as PaymentMethod)}>
                <FormControlLabel value="cod" sx={optionSx(payment === 'cod')} control={<Radio />} label={<Box sx={{ py: 0.5 }}><Typography sx={{ fontWeight: 700 }}>{t(PAYMENT_METHOD_LABEL.cod)}</Typography><Typography variant="body2" color="text.secondary">{t('Bạn trả tiền mặt cho shipper lúc nhận món.')}</Typography></Box>} />
                <FormControlLabel value="online" sx={optionSx(payment === 'online')} control={<Radio />} label={<Box sx={{ py: 0.5 }}><Typography sx={{ fontWeight: 700 }}>{t(PAYMENT_METHOD_LABEL.online)}</Typography><Typography variant="body2" color="text.secondary">{t('Trả ngay sau khi đặt, đơn sang quán khi thanh toán xong. Đây là cổng giả lập của đồ án, không trừ tiền thật.')}</Typography></Box>} />
              </RadioGroup>
            </FormControl>
          </Block>

          <Block title={t('Mã giảm giá')} hint={t('Mỗi đơn dùng một mã.')}>
            {promo && !promoBroken ? (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                <Chip icon={<CheckCircleOutlined />} label={t('{{code}} đang áp dụng', { code: promo })} color="success" variant="outlined" sx={{ fontWeight: 700 }} />
                {q?.promo && <Typography variant="body2" color="text.secondary">{translateText(q.promo.description)}</Typography>}
                <Button size="small" color="inherit" onClick={() => setPromo(undefined)}>{t('Bỏ mã')}</Button>
              </Box>
            ) : (
              <>
                <Box component="form" onSubmit={(e) => { e.preventDefault(); if (promoText.trim() && addressId) applyPromo.mutate(promoText.trim()) }} sx={{ display: 'flex', gap: 1 }}>
                  <TextField size="small" fullWidth label={t('Nhập mã')} value={promoText} onChange={(e) => { setPromoText(e.target.value.toUpperCase()); setPromoError(null) }} error={!!promoError} helperText={promoError || (addressId ? ' ' : t('Chọn địa chỉ giao trước khi áp mã.'))} autoComplete="off" slotProps={{ htmlInput: { maxLength: 20, style: { textTransform: 'uppercase' } } }} />
                  <Button type="submit" variant="outlined" disabled={!promoText.trim() || !addressId || applyPromo.isPending} sx={{ flexShrink: 0, height: 40 }}>{t('Áp dụng')}</Button>
                </Box>
                {(promos.data ?? []).length > 0 && (
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 0.5 }}>
                    {(promos.data ?? []).map((p) => <Chip key={p.code} label={p.code} variant="outlined" onClick={() => setPromoText(p.code)} sx={{ fontWeight: 700 }} />)}
                  </Box>
                )}
              </>
            )}
            {promoBroken && <Alert severity="error" sx={{ mt: 1.5 }} action={<Button color="inherit" size="small" onClick={() => setPromo(undefined)}>{t('Bỏ mã')}</Button>}>{quoteErr?.message}</Alert>}
          </Block>

          <Block title={t('Ghi chú cho quán')}>
            <TextField fullWidth multiline minRows={2} label={t('Ví dụ: gọi trước khi tới, để ở bảo vệ')} value={note} onChange={(e) => setNote(e.target.value)} slotProps={{ htmlInput: { maxLength: 200 } }} helperText={`${note.length}/200`} />
          </Block>
        </Box>

        <Box sx={{ position: { md: 'sticky' }, top: { md: 92 } }}>
          <Ticket aria-label={t('Tóm tắt đơn hàng')}>
            <TicketHead title={t('Đơn của bạn')} meta={cart.restaurantName} action={<Button component={RouterLink} to={`/quan/${cart.restaurantId}`} size="small">{t('Sửa giỏ')}</Button>} />
            <TicketRule />
            <TicketBody>
              {(q?.items ?? cart.lines.map((l) => ({ ...l, lineTotal: l.price * l.quantity, unitPrice: l.price }))).map((it, i) => (
                <TicketRow key={i} label={`${it.quantity} × ${it.name}`} value={formatVnd(it.lineTotal)} sub={it.note ? t('Ghi chú: {{note}}', { note: it.note }) : undefined} />
              ))}
            </TicketBody>
            <TicketRule />
            <TicketBody>
              <TicketRow label={t('Tạm tính')} value={formatVnd(q?.subtotal ?? cart.subtotal)} tone="muted" />
              <TicketRow label={q ? t('Phí giao ({{km}})', { km: formatKm(q.distanceKm) }) : t('Phí giao')} value={q ? formatVnd(q.deliveryFee) : t('Chọn địa chỉ')} tone="muted" />
              {q && q.discount > 0 && <TicketRow label={t('Giảm giá ({{code}})', { code: q.promo?.code ?? '' })} value={`-${formatVnd(q.discount)}`} tone="discount" />}
            </TicketBody>
            {q ? <TicketTotal amount={q.total} /> : <Box sx={{ pb: 2 }} />}
            <Box sx={{ px: 2.5, pb: 2, display: 'grid', gap: 1.5 }}>
              {quote.isError && !promoBroken && <Alert severity="error">{quoteErr?.message}</Alert>}
              <Button variant="contained" color="secondary" size="large" fullWidth disabled={!q || place.isPending} onClick={() => place.mutate()}>
                {place.isPending ? t('Đang đặt…') : q ? t('Đặt đơn · {{amount}}', { amount: formatVnd(q.total) }) : t('Đặt đơn')}
              </Button>
              <Typography variant="caption" color="text.secondary">
                {payment === 'cod' ? t('Quán có 10 phút để xác nhận. Quá giờ, đơn tự hủy và bạn không mất gì.') : t('Sau khi đặt, bạn thanh toán ở màn hình theo dõi đơn. Đơn chỉ sang quán khi thanh toán xong.')}
              </Typography>
            </Box>
          </Ticket>
        </Box>
      </Box>
      <AddressDialog open={addOpen} onClose={() => setAddOpen(false)} onSaved={(a) => setAddressId(a.id)} />
    </Box>
  )
}
