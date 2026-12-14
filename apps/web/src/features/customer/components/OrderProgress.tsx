import { Box, Typography } from '@mui/material'
import CheckOutlined from '@mui/icons-material/CheckOutlined'
import type { OrderStatus } from '@dta/shared'
import { ORDER_STATUS_LABEL } from '@dta/shared'
import { useI18n } from '../../../i18n'
import { PROGRESS_STEPS } from '../../../lib/labels'
import { color } from '../../../theme/tokens'

/** Thanh tiến trình của đơn đang chạy. Đơn đã kết thúc không thành công thì không vẽ thanh này. */
export function OrderProgress({ status }: { status: OrderStatus }) {
  const { t } = useI18n()
  const idx = PROGRESS_STEPS.findIndex((s) => s.status === status)
  if (idx < 0) return null
  const pct = (idx / (PROGRESS_STEPS.length - 1)) * 100
  return (
    <Box aria-label={t('Tiến trình đơn: {{status}}, bước {{step}} trên {{total}}', { status: t(ORDER_STATUS_LABEL[status]), step: idx + 1, total: PROGRESS_STEPS.length })} role="group" sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: '14px', p: { xs: 2, md: 3 } }}>
      <Box component="ol" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gridTemplateColumns: `repeat(${PROGRESS_STEPS.length}, 1fr)`, position: 'relative' }}>
        <Box aria-hidden sx={{ position: 'absolute', top: 13, left: `${50 / PROGRESS_STEPS.length}%`, right: `${50 / PROGRESS_STEPS.length}%`, height: 3, bgcolor: color.vien, borderRadius: 2 }}>
          <Box sx={{ width: `${pct}%`, height: '100%', bgcolor: color.lam, borderRadius: 2, transition: 'width .4s ease' }} />
        </Box>
        {PROGRESS_STEPS.map((s, i) => {
          const done = i < idx
          const now = i === idx
          return (
            <Box component="li" key={s.status} aria-current={now ? 'step' : undefined} sx={{ display: 'grid', justifyItems: 'center', gap: 0.75, position: 'relative', textAlign: 'center' }}>
              <Box sx={{ width: 28, height: 28, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: done || now ? color.lam : color.trang, border: `3px solid ${done || now ? color.lam : color.vien}`, color: '#fff', boxShadow: now ? `0 0 0 5px ${color.lamNhat}` : 'none' }}>
                {done ? <CheckOutlined sx={{ fontSize: 16 }} /> : now ? <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#fff' }} /> : null}
              </Box>
              <Typography variant="caption" sx={{ fontWeight: now ? 700 : 500, color: now ? 'text.primary' : done ? 'text.primary' : 'text.secondary', lineHeight: 1.25, px: 0.25, fontSize: { xs: '0.6875rem', sm: '0.8125rem' } }}>{t(s.label)}</Typography>
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}
