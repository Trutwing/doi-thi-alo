import { Box, Typography, type SxProps, type Theme } from '@mui/material'
import type { ReactNode } from 'react'
import { color } from '../theme/tokens'
import { formatVnd } from '../lib/format'

import { t } from '../i18n'
/**
 * "Phiếu order": điểm nhấn duy nhất của giao diện. Quán vỉa hè ghi món lên tập phiếu giấy,
 * nên giỏ hàng, tóm tắt thanh toán, xác nhận và theo dõi đơn đều dùng cùng một mảnh giấy:
 * mép dưới răng cưa, đường kẻ nét đứt, số tiền căn phải bằng chữ số đều nét.
 */
export function Ticket({ children, sx, component = 'section', ...rest }: { children: ReactNode; sx?: SxProps<Theme>; component?: 'section' | 'div' | 'aside'; 'aria-label'?: string; id?: string }) {
  const tooth = 14
  return (
    <Box
      component={component}
      {...rest}
      sx={[{
        position: 'relative', bgcolor: color.trang, borderRadius: '14px 14px 0 0', border: `1px solid ${color.vien}`, borderBottom: 0,
        pb: `${tooth / 2}px`, mb: `${tooth}px`,
        filter: 'drop-shadow(0 1px 0 rgba(20,33,61,.06)) drop-shadow(0 8px 14px rgba(20,33,61,.06))',
        '&::after': {
          content: '""', position: 'absolute', left: -1, right: -1, bottom: `-${tooth - 1}px`, height: tooth,
          background: `linear-gradient(135deg, ${color.trang} 50%, transparent 50%) 0 0 / ${tooth}px ${tooth}px repeat-x, linear-gradient(225deg, ${color.trang} 50%, transparent 50%) 0 0 / ${tooth}px ${tooth}px repeat-x`,
        },
      }, ...(Array.isArray(sx) ? sx : [sx])]}
    >
      {children}
    </Box>
  )
}

export function TicketHead({ title, meta, action }: { title: ReactNode; meta?: ReactNode; action?: ReactNode }) {
  return (
    <Box sx={{ px: 2.5, pt: 2.25, pb: 1.5, display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 2 }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h5" component="h2">{title}</Typography>
        {meta ? <Typography variant="caption" color="text.secondary" className="tnum" sx={{ display: 'block', mt: 0.25 }}>{meta}</Typography> : null}
      </Box>
      {action}
    </Box>
  )
}

export const TicketRule = ({ solid = false }: { solid?: boolean }) => (
  <Box role="presentation" sx={{ mx: 2.5, borderTop: `${solid ? 2 : 1.5}px ${solid ? 'solid' : 'dashed'} ${solid ? color.muc : '#B8C2D8'}`, my: 1.25 }} />
)

export function TicketBody({ children, sx }: { children: ReactNode; sx?: SxProps<Theme> }) {
  return <Box sx={{ px: 2.5, py: 0.5, ...(sx as object) }}>{children}</Box>
}

/** Một dòng: nhãn bên trái, giá trị bên phải. */
export function TicketRow({ label, value, strong, tone, sub }: { label: ReactNode; value: ReactNode; strong?: boolean; tone?: 'discount' | 'muted'; sub?: ReactNode }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2, py: 0.5 }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant={strong ? 'subtitle1' : 'body2'} sx={{ color: tone === 'muted' ? 'text.secondary' : 'text.primary', fontWeight: strong ? 700 : 400 }}>{label}</Typography>
        {sub ? <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{sub}</Typography> : null}
      </Box>
      <Typography variant={strong ? 'subtitle1' : 'body2'} className="tnum" sx={{ whiteSpace: 'nowrap', fontWeight: strong ? 800 : 500, color: tone === 'discount' ? color.ot : 'text.primary' }}>
        {value}
      </Typography>
    </Box>
  )
}

/** Dòng tổng tiền cuối phiếu: chữ lớn, đường kẻ liền phía trên. */
export function TicketTotal({ amount, label = t('Tổng cộng') }: { amount: number; label?: string }) {
  return (
    <>
      <TicketRule solid />
      <Box sx={{ px: 2.5, pb: 2, pt: 0.5, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
        <Typography variant="subtitle1" sx={{ fontWeight: 700 }}>{label}</Typography>
        <Typography className="tnum" sx={{ fontFamily: 'var(--mui-typography-h1-fontFamily)', fontWeight: 800, fontSize: '1.65rem', letterSpacing: '-0.02em' }}>{formatVnd(amount)}</Typography>
      </Box>
    </>
  )
}
