import { Box, Drawer, IconButton, Typography } from '@mui/material'
import CloseOutlined from '@mui/icons-material/CloseOutlined'
import { CartTicket } from './CartTicket'
import { useI18n } from '../../../i18n'
import { color } from '../../../theme/tokens'

export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useI18n()
  return (
    <Drawer anchor="right" open={open} onClose={onClose} slotProps={{ paper: { sx: { width: { xs: '100%', sm: 420 }, bgcolor: color.su } } }}>
      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 2, py: 1.5, bgcolor: color.trang, borderBottom: `1px solid ${color.vien}` }}>
        <Typography variant="h6" component="p">{t('Giỏ hàng của bạn')}</Typography>
        <IconButton aria-label={t('Đóng giỏ hàng')} onClick={onClose}><CloseOutlined /></IconButton>
      </Box>
      <Box sx={{ p: 2, overflowY: 'auto' }}><CartTicket onNavigate={onClose} /></Box>
    </Drawer>
  )
}
