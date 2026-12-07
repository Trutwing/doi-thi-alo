import { Box, Typography } from '@mui/material'
import { color } from '../theme/tokens'

/** Dấu hiệu: bát sứ lam có khói bốc lên, tên viết liền như tiếng gọi "Đói thì alo". */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      <rect width="64" height="64" rx="14" fill={color.lam} />
      <ellipse cx="32" cy="38" rx="20" ry="9" fill="#FFFDF7" />
      <path d="M12 36c2-14 38-14 40 0z" fill={color.nghe} />
      <path d="M26 17c-3 4 3 6 0 10M34 15c-3 4 3 6 0 10" stroke="#FFFDF7" strokeWidth="3" fill="none" strokeLinecap="round" />
    </svg>
  )
}

export function Logo({ size = 36, hideText = false }: { size?: number; hideText?: boolean }) {
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1.25 }}>
      <LogoMark size={size} />
      {!hideText && (
        <Typography translate="no" component="span" sx={{ fontFamily: 'var(--mui-typography-h1-fontFamily)', fontWeight: 800, fontSize: size * 0.58, letterSpacing: '-0.03em', color: color.lam, lineHeight: 1 }}>
          Đói Thì Alo
        </Typography>
      )}
    </Box>
  )
}
