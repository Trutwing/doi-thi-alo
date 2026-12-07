import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material'
import type { OrderDto } from '@dta/shared'
import { useMutation } from '@tanstack/react-query'
import { api } from '../../../api/client'
import { useInvalidateOrders } from '../../../api/hooks'
import { useToast } from '../../../components/Toast'
import { formatVnd } from '../../../lib/format'
import { color } from '../../../theme/tokens'

/**
 * Cổng thanh toán giả lập (FR09, BR06). Không có tiền thật đi qua: khách chọn kết quả để xem hệ thống xử lý.
 * Ở bản thật, hộp thoại này được thay bằng trang của cổng thanh toán, phần còn lại của luồng giữ nguyên (mẫu Adapter ở máy chủ).
 */
export function PayDialog({ order, open, onClose }: { order: OrderDto; open: boolean; onClose: () => void }) {
  const toast = useToast()
  const invalidate = useInvalidateOrders()
  const pay = useMutation({
    mutationFn: (result: 'success' | 'failed') => api.orders.pay(order.id, result),
    onSuccess: (o) => {
      invalidate()
      if (o.paymentStatus === 'paid') { toast.success('Đã thanh toán. Quán sẽ xác nhận đơn trong 10 phút.'); onClose() }
      else toast.error('Thanh toán chưa thành công. Đơn vẫn được giữ, bạn thử lại nhé.')
    },
    onError: (e: Error) => toast.error(e.message),
  })
  return (
    <Dialog open={open} onClose={pay.isPending ? undefined : onClose} maxWidth="xs" fullWidth aria-labelledby="pay-title">
      <DialogTitle id="pay-title">Thanh toán đơn {order.code}</DialogTitle>
      <DialogContent>
        <Box sx={{ textAlign: 'center', py: 1.5, mb: 1.5, bgcolor: color.su, borderRadius: '10px' }}>
          <Typography variant="body2" color="text.secondary">Số tiền cần trả</Typography>
          <Typography className="tnum" sx={{ fontFamily: 'var(--mui-typography-h1-fontFamily)', fontWeight: 800, fontSize: '2rem' }}>{formatVnd(order.total)}</Typography>
        </Box>
        <Alert severity="info">Đây là cổng thanh toán giả lập của đồ án, không trừ tiền thật. Chọn kết quả bạn muốn thử.</Alert>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2, flexWrap: 'wrap', gap: 1 }}>
        <Button color="inherit" onClick={onClose} disabled={pay.isPending}>Để sau</Button>
        <Box sx={{ flexGrow: 1 }} />
        <Button color="error" variant="outlined" onClick={() => pay.mutate('failed')} disabled={pay.isPending}>Giả lập thất bại</Button>
        <Button variant="contained" color="secondary" onClick={() => pay.mutate('success')} disabled={pay.isPending}>{pay.isPending ? 'Đang xử lý…' : `Thanh toán ${formatVnd(order.total)}`}</Button>
      </DialogActions>
    </Dialog>
  )
}
