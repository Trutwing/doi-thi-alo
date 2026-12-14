import { Box, Link as MuiLink, Typography } from '@mui/material'
import CallOutlined from '@mui/icons-material/CallOutlined'
import type { ReactNode } from 'react'
import { formatPhone } from '../../../lib/format'

import { t } from '../../../i18n'
/** Tiêu đề trang của cổng shipper: đúng một h1. */
export function PageTitle({ title, subtitle, children }: { title: string; subtitle?: ReactNode; children?: ReactNode }) {
  return (
    <Box sx={{ mb: 2.5 }}>
      <Typography variant="h2" component="h1">{title}</Typography>
      {subtitle ? <Typography color="text.secondary" sx={{ mt: 0.5 }}>{subtitle}</Typography> : null}
      {children}
    </Box>
  )
}

/** Số điện thoại bấm để gọi (`tel:`), vùng bấm cao 44px cho thao tác một tay. */
export function PhoneLink({ phone, label }: { phone: string; label?: string }) {
  return (
    <MuiLink href={`tel:${phone}`} aria-label={label ? t('{{phone}}, gọi {{label}}', { phone: formatPhone(phone), label }) : t('{{phone}}, bấm để gọi', { phone: formatPhone(phone) })} className="tnum" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, minHeight: 44, fontSize: '1rem', fontWeight: 700 }}>
      <CallOutlined fontSize="small" aria-hidden />
      {formatPhone(phone)}
    </MuiLink>
  )
}

/** Dòng ghi chú ngắn cho từng trạng thái: việc shipper cần làm lúc này. */
export const STEP_HINT: Record<string, string> = {
  confirmed: 'Quán vừa nhận đơn. Chờ món xong rồi đến lấy.',
  preparing: 'Quán đang làm món. Bạn có thể đến sớm và đợi.',
  ready: 'Món đã xong. Đến lấy ngay.',
  delivering: 'Đang trên đường giao cho khách.',
}
