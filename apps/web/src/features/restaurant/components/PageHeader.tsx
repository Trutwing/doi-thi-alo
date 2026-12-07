import { Box, Typography } from '@mui/material'
import type { ReactNode } from 'react'
import { useTitle } from '../../../lib/useTitle'

/** Tiêu đề trang của cổng quán: đúng một h1, phụ đề ngắn và vùng hành động bên phải. */
export function PageHeader({ title, subtitle, actions }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode }) {
  useTitle(typeof title === 'string' ? title : null)
  return (
    <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 2, mb: 3 }}>
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="h2" component="h1">{title}</Typography>
        {subtitle ? <Typography color="text.secondary" sx={{ mt: 0.5 }}>{subtitle}</Typography> : null}
      </Box>
      {actions}
    </Box>
  )
}

/** Chữ chỉ dành cho trình đọc màn hình. */
export const srOnly = {
  position: 'absolute', width: '1px', height: '1px', p: 0, m: '-1px', overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0,
} as const
