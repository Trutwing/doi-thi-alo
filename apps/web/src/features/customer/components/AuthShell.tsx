import { Box, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { Logo } from '../../../components/Logo'
import { useI18n } from '../../../i18n'
import { color } from '../../../theme/tokens'

export function AuthShell({ title, lead, children, footer, width = 460 }: { title: string; lead?: string; children: ReactNode; footer?: ReactNode; width?: number }) {
  const { t } = useI18n()
  return (
    <Box sx={{ minHeight: '70dvh', display: 'grid', placeItems: 'start center', px: 2, py: { xs: 3, md: 6 } }}>
      <Box sx={{ width: '100%', maxWidth: width }}>
        <Box component={RouterLink} to="/" aria-label={t('Đói Thì Alo, về trang chủ')} sx={{ display: 'inline-flex', textDecoration: 'none', mb: 2 }}><Logo size={30} /></Box>
        <Box sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: '14px', p: { xs: 2.5, md: 3.5 } }}>
          <Typography variant="h2" component="h1" sx={{ fontSize: '1.75rem', mb: lead ? 0.5 : 2 }}>{title}</Typography>
          {lead && <Typography color="text.secondary" sx={{ mb: 2.5 }}>{lead}</Typography>}
          {children}
        </Box>
        {footer && <Box sx={{ mt: 2, textAlign: 'center' }}>{footer}</Box>}
      </Box>
    </Box>
  )
}

/** Chỉ cho quay về đường dẫn nội bộ, tránh bị chuyển hướng sang trang lạ sau khi đăng nhập. */
export const safeNext = (next: string | null) => (next && next.startsWith('/') && !next.startsWith('//') ? next : null)
