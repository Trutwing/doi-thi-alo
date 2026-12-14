import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Rating, Stack, TextField, Typography } from '@mui/material'
import type { OrderDto } from '@dta/shared'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../../api/client'
import { useInvalidateOrders } from '../../../api/hooks'
import { useToast } from '../../../components/Toast'
import { useI18n } from '../../../i18n'
import { color } from '../../../theme/tokens'

/** Đánh giá quán và từng món sau khi đơn đã giao, mỗi đơn một lần (FR13, BR12). */
export function ReviewDialog({ order, open, onClose }: { order: OrderDto; open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  const toast = useToast()
  const invalidate = useInvalidateOrders()
  const [rating, setRating] = useState<number | null>(null)
  const [comment, setComment] = useState('')
  const [dishes, setDishes] = useState<Record<number, number>>({})
  const dishItems = order.items.filter((i) => i.dishId !== null)
  const send = useMutation({
    mutationFn: () => api.orders.review(order.id, {
      rating: rating!, comment: comment.trim() || undefined,
      dishRatings: Object.entries(dishes).filter(([, v]) => v > 0).map(([k, v]) => ({ dishId: Number(k), rating: v })),
    }),
    onSuccess: () => { invalidate(); toast.success(t('Cảm ơn bạn. Đánh giá đã được gửi.')); onClose() },
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="rv-title">
      <DialogTitle id="rv-title">{t('Bạn thấy {{name}} thế nào?', { name: order.restaurant.name })}</DialogTitle>
      <DialogContent>
        <Stack spacing={2.5} sx={{ pt: 0.5 }}>
          <Box>
            <Typography id="rv-rating" variant="subtitle2" sx={{ mb: 0.5 }}>{t('Đánh giá chung')}</Typography>
            <Rating aria-labelledby="rv-rating" size="large" value={rating} onChange={(_, v) => setRating(v)} sx={{ color: color.nghe }} />
          </Box>
          {dishItems.length > 0 && (
            <Box>
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>{t('Từng món (không bắt buộc)')}</Typography>
              <Stack spacing={0.75}>
                {dishItems.map((it) => (
                  <Box key={it.dishId} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2 }}>
                    <Typography variant="body2" id={`rv-d-${it.dishId}`}>{it.name}</Typography>
                    <Rating aria-labelledby={`rv-d-${it.dishId}`} size="small" value={dishes[it.dishId!] ?? null} onChange={(_, v) => setDishes((d) => ({ ...d, [it.dishId!]: v ?? 0 }))} sx={{ color: color.nghe }} />
                  </Box>
                ))}
              </Stack>
            </Box>
          )}
          <TextField multiline minRows={2} label={t('Nhận xét (không bắt buộc)')} value={comment} onChange={(e) => setComment(e.target.value)} slotProps={{ htmlInput: { maxLength: 500 } }} />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose}>{t('Để sau')}</Button>
        <Button variant="contained" disabled={rating === null || send.isPending} onClick={() => send.mutate()}>{t('Gửi đánh giá')}</Button>
      </DialogActions>
    </Dialog>
  )
}
