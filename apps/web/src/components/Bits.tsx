import { Box, Chip, Rating, Typography } from '@mui/material'
import type { OrderStatus } from '@dta/shared'
import { ORDER_STATUS_LABEL } from '@dta/shared'
import { useEffect, useState } from 'react'
import { STATUS_STYLE } from '../lib/labels'
import { color } from '../theme/tokens'
import { formatRating, formatVnd } from '../lib/format'
import { serverNow } from '../lib/serverTime'

import { t } from '../i18n'
export function StatusChip({ status, size = 'small' }: { status: OrderStatus; size?: 'small' | 'medium' }) {
  const s = STATUS_STYLE[status]
  return <Chip size={size} label={t(ORDER_STATUS_LABEL[status])} sx={{ color: s.fg, bgcolor: s.bg, fontWeight: 700 }} />
}

export const Money = ({ value, discount = false, strong = false }: { value: number; discount?: boolean; strong?: boolean }) => (
  <Box component="span" className="tnum" sx={{ color: discount ? color.ot : 'inherit', fontWeight: strong ? 700 : 'inherit', whiteSpace: 'nowrap' }}>
    {discount ? '-' : ''}{formatVnd(value)}
  </Box>
)

/** Điểm sao: số đứng trước để quét nhanh, sao chỉ là phụ. */
export function RatingBadge({ rating, count }: { rating: number | null; count?: number }) {
  if (rating === null) return <Typography variant="caption" color="text.secondary">{t('Chưa có đánh giá')}</Typography>
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      <Rating value={1} max={1} readOnly size="small" aria-hidden sx={{ color: color.nghe }} />
      <Typography variant="body2" className="tnum" sx={{ fontWeight: 700 }}>{formatRating(rating)}</Typography>
      {count !== undefined && <Typography variant="caption" color="text.secondary">({count})</Typography>}
    </Box>
  )
}

/** Đếm ngược tới một thời điểm (BR07: 10 phút để quán xác nhận). */
export function Countdown({ to, label = t('Còn') }: { to: string; label?: string }) {
  const [now, setNow] = useState(() => serverNow())
  useEffect(() => { const t = setInterval(() => setNow(serverNow()), 1000); return () => clearInterval(t) }, [])
  const left = Math.max(0, new Date(to).getTime() - now)
  const m = Math.floor(left / 60000)
  const s = Math.floor((left % 60000) / 1000)
  const urgent = left < 2 * 60000
  return (
    <Typography component="span" variant="body2" className="tnum" sx={{ fontWeight: 700, color: urgent ? color.ot : 'text.primary' }}>
      {label} {m}:{String(s).padStart(2, '0')}
    </Typography>
  )
}
