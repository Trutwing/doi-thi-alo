import { Box, Button, IconButton, TextField, Typography } from '@mui/material'
import AddOutlined from '@mui/icons-material/AddOutlined'
import RemoveOutlined from '@mui/icons-material/RemoveOutlined'
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined'
import { useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
import { useCart } from '../../../cart/CartProvider'
import { Ticket, TicketBody, TicketHead, TicketRow, TicketRule } from '../../../components/Ticket'
import { ConfirmDialog } from '../../../components/Dialogs'
import { formatVnd } from '../../../lib/format'
import { color } from '../../../theme/tokens'

export function Stepper({ value, onChange, name }: { value: number; onChange: (n: number) => void; name: string }) {
  return (
    <Box role="group" aria-label={`Số lượng ${name}`} sx={{ display: 'inline-flex', alignItems: 'center', border: `1px solid ${color.vien}`, borderRadius: 999, bgcolor: color.trang }}>
      <IconButton size="small" aria-label={value <= 1 ? `Bỏ ${name}` : `Giảm ${name}`} onClick={() => onChange(value - 1)} sx={{ borderRadius: 999, width: 36, height: 36 }}><RemoveOutlined fontSize="small" /></IconButton>
      <Typography component="span" className="tnum" aria-live="polite" sx={{ minWidth: 28, textAlign: 'center', fontWeight: 700 }}>{value}</Typography>
      <IconButton size="small" aria-label={`Thêm ${name}`} onClick={() => onChange(value + 1)} disabled={value >= 50} sx={{ borderRadius: 999, width: 36, height: 36 }}><AddOutlined fontSize="small" /></IconButton>
    </Box>
  )
}

/** Giỏ hàng dạng phiếu order, dùng ở cột bên của trang quán và trong ngăn kéo giỏ. */
export function CartTicket({ onNavigate, showCheckout = true }: { onNavigate?: () => void; showCheckout?: boolean }) {
  const cart = useCart()
  const [noteFor, setNoteFor] = useState<number | null>(null)
  const [clearing, setClearing] = useState(false)

  if (cart.lines.length === 0) {
    return (
      <Ticket aria-label="Giỏ hàng">
        <TicketHead title="Giỏ hàng" />
        <TicketRule />
        <Box sx={{ px: 2.5, py: 2 }}>
          <Typography color="text.secondary">Chưa có món nào. Chọn món ở thực đơn, mình giữ giúp bạn ở đây.</Typography>
        </Box>
      </Ticket>
    )
  }

  return (
    <Ticket aria-label="Giỏ hàng">
      <TicketHead
        title="Giỏ hàng"
        meta={cart.restaurantName}
        action={<Button size="small" color="inherit" onClick={() => setClearing(true)} sx={{ color: 'text.secondary' }}>Xóa giỏ</Button>}
      />
      <TicketRule />
      <TicketBody>
        {cart.lines.map((l) => (
          <Box key={l.dishId} sx={{ py: 1.1, display: 'grid', gap: 0.75 }}>
            <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, alignItems: 'baseline' }}>
              <Typography sx={{ fontWeight: 600 }}>{l.name}</Typography>
              <Typography className="tnum" sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>{formatVnd(l.price * l.quantity)}</Typography>
            </Box>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <Stepper value={l.quantity} onChange={(n) => cart.setQuantity(l.dishId, n)} name={l.name} />
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <Typography variant="caption" className="tnum" color="text.secondary">{formatVnd(l.price)} / phần</Typography>
                <IconButton size="small" aria-label={`Xóa ${l.name} khỏi giỏ`} onClick={() => cart.remove(l.dishId)}><DeleteOutlineOutlined fontSize="small" /></IconButton>
              </Box>
            </Box>
            {noteFor === l.dishId || l.note ? (
              <TextField
                size="small" fullWidth label="Ghi chú cho quán" value={l.note} onChange={(e) => cart.setNote(l.dishId, e.target.value)}
                slotProps={{ htmlInput: { maxLength: 120 } }} placeholder="Ví dụ: ít cay, không hành"
              />
            ) : (
              <Button size="small" onClick={() => setNoteFor(l.dishId)} sx={{ justifySelf: 'start', px: 0.5, minHeight: 28 }}>Thêm ghi chú</Button>
            )}
          </Box>
        ))}
      </TicketBody>
      <TicketRule />
      <TicketBody>
        <TicketRow label="Tạm tính" value={formatVnd(cart.subtotal)} strong />
        <Typography variant="caption" color="text.secondary">Phí giao và mã giảm giá tính ở bước đặt hàng.</Typography>
      </TicketBody>
      {showCheckout && (
        <Box sx={{ px: 2.5, pt: 1.5, pb: 2 }}>
          <Button component={RouterLink} to="/dat-hang" onClick={onNavigate} variant="contained" color="secondary" size="large" fullWidth>
            Đặt hàng · {formatVnd(cart.subtotal)}
          </Button>
        </Box>
      )}
      <ConfirmDialog open={clearing} title="Xóa hết món trong giỏ?" confirmLabel="Xóa giỏ" tone="danger" onClose={() => setClearing(false)} onConfirm={() => { cart.clear(); setClearing(false) }} />
    </Ticket>
  )
}
