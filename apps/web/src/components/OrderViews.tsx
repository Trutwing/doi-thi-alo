import { Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Divider, Radio, RadioGroup, FormControlLabel, Stack, Typography } from '@mui/material'
import type { OrderAction, OrderDto } from '@dta/shared'
import { ACTIONS_NEED_REASON, ORDER_ACTION_DONE, ORDER_ACTION_LABEL, PAYMENT_METHOD_LABEL } from '@dta/shared'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api, qk } from '../api/client'
import { useOrderAction } from '../api/hooks'
import { useAuth } from '../auth/AuthProvider'
import { useToast } from './Toast'
import { ConfirmDialog, ReasonDialog } from './Dialogs'
import { Countdown, StatusChip } from './Bits'
import { Ticket, TicketBody, TicketHead, TicketRow, TicketRule, TicketTotal } from './Ticket'
import { formatDateTime, formatKm, formatTime, formatVnd } from '../lib/format'
import { color } from '../theme/tokens'
import { ORDER_STATUS_LABEL } from '@dta/shared'

import { t, tx, translateText, localAddress } from '../i18n'
/** Dòng thời gian của đơn (NFR08): ai làm gì, lúc nào. Dòng mới nhất nằm trên cùng. */
export function OrderTimeline({ order }: { order: OrderDto }) {
  const rows = [...order.timeline].reverse()
  return (
    <Box component="ol" aria-label={t('Lịch sử đơn hàng')} sx={{ listStyle: 'none', m: 0, p: 0 }}>
      {rows.map((e, i) => (
        <Box component="li" key={`${e.at}-${i}`} sx={{ display: 'grid', gridTemplateColumns: '18px 1fr', columnGap: 1.5, pb: 1.75, position: 'relative' }}>
          <Box aria-hidden sx={{ position: 'relative', display: 'flex', justifyContent: 'center' }}>
            <Box sx={{ width: 10, height: 10, mt: '6px', borderRadius: '50%', bgcolor: i === 0 ? color.lam : color.vien, boxShadow: i === 0 ? `0 0 0 4px ${color.lamNhat}` : 'none', zIndex: 1 }} />
            {i < rows.length - 1 && <Box sx={{ position: 'absolute', top: 16, bottom: -14, width: 2, bgcolor: color.vien }} />}
          </Box>
          <Box>
            <Typography variant="body2" sx={{ fontWeight: i === 0 ? 700 : 500 }}>{e.note ? translateText(e.note) : t(ORDER_STATUS_LABEL[e.status])}</Typography>
            <Typography variant="caption" color="text.secondary" className="tnum">
              {formatDateTime(e.at)} · {e.actorRole === 'system' ? t('Hệ thống') : (e.actorName ?? '')}
            </Typography>
          </Box>
        </Box>
      ))}
    </Box>
  )
}

/** Phiếu order của một đơn: món, ghi chú, tạm tính, phí giao, giảm giá, tổng. */
export function OrderTicket({ order, title = t('Phiếu order') }: { order: OrderDto; title?: string }) {
  return (
    <Ticket aria-label={`${title} ${order.code}`}>
      <TicketHead title={title} meta={`${order.code} · ${formatDateTime(order.createdAt)}`} action={<StatusChip status={order.status} />} />
      <TicketRule />
      <TicketBody>
        {order.items.map((it, i) => (
          <TicketRow key={i} label={`${it.quantity} × ${it.name}`} sub={it.note ? t('Ghi chú: {{note}}', { note: it.note }) : undefined} value={formatVnd(it.lineTotal)} />
        ))}
      </TicketBody>
      <TicketRule />
      <TicketBody>
        <TicketRow label={t('Tạm tính')} value={formatVnd(order.subtotal)} tone="muted" />
        <TicketRow label={t('Phí giao ({{km}})', { km: formatKm(order.delivery.distanceKm) })} value={formatVnd(order.deliveryFee)} tone="muted" />
        {order.discount > 0 && <TicketRow label={order.promoCode ? t('Giảm giá ({{code}})', { code: order.promoCode }) : t('Giảm giá')} value={`-${formatVnd(order.discount)}`} tone="discount" />}
        <TicketRow label={t('Thanh toán')} value={t(PAYMENT_METHOD_LABEL[order.paymentMethod])} tone="muted" sub={order.paymentStatus === 'paid' ? t('Đã thanh toán') : order.paymentStatus === 'refunded' ? t('Đã hoàn tiền') : order.paymentStatus === 'failed' ? t('Thanh toán chưa thành công') : order.paymentMethod === 'cod' ? t('Thu tiền khi giao') : t('Chờ thanh toán')} />
      </TicketBody>
      <TicketTotal amount={order.total} />
    </Ticket>
  )
}

/** Quán, người nhận, shipper, ghi chú. Thông tin khách bị ẩn theo NFR05 sẽ có câu giải thích. */
export function OrderInfo({ order }: { order: OrderDto }) {
  const hidden = order.delivery.phone === null
  return (
    <Stack spacing={1.75} divider={<Divider flexItem />}>
      <Box>
        <Typography variant="subtitle2" color="text.secondary">{t('Quán')}</Typography>
        <Typography sx={{ fontWeight: 600 }}>{order.restaurant.name}</Typography>
        <Typography variant="body2" color="text.secondary">{localAddress(order.restaurant.street)}, {t(order.restaurant.areaName)}</Typography>
        <Typography variant="body2" className="tnum">{order.restaurant.phone}</Typography>
      </Box>
      <Box>
        <Typography variant="subtitle2" color="text.secondary">{t('Giao tới')}</Typography>
        {hidden ? (
          <>
            <Typography sx={{ fontWeight: 600 }}>{t('{{area}}, cách quán {{km}}', { area: t(order.delivery.areaName), km: formatKm(order.delivery.distanceKm) })}</Typography>
            <Typography variant="body2" color="text.secondary">{t('Số điện thoại và địa chỉ chi tiết của khách chỉ hiện với shipper đã nhận đơn.')}</Typography>
          </>
        ) : (
          <>
            <Typography sx={{ fontWeight: 600 }}>{order.delivery.recipientName} · <span className="tnum">{order.delivery.phone}</span></Typography>
            <Typography variant="body2" color="text.secondary">{t('{{street}}, {{area}} (cách quán {{km}})', { street: localAddress(order.delivery.street), area: t(order.delivery.areaName), km: formatKm(order.delivery.distanceKm) })}</Typography>
          </>
        )}
      </Box>
      <Box>
        <Typography variant="subtitle2" color="text.secondary">{t('Shipper')}</Typography>
        {order.shipper ? (
          <Typography sx={{ fontWeight: 600 }}>{order.shipper.name}{order.shipper.phone ? <> · <span className="tnum">{order.shipper.phone}</span></> : null}</Typography>
        ) : (
          <Typography color="text.secondary">{t('Chưa có shipper nhận đơn')}</Typography>
        )}
      </Box>
      {order.note ? (
        <Box>
          <Typography variant="subtitle2" color="text.secondary">{t('Ghi chú của khách')}</Typography>
          <Typography>{order.note}</Typography>
        </Box>
      ) : null}
    </Stack>
  )
}

export function OrderReasons({ order }: { order: OrderDto }) {
  const items: [string, string | null][] = [[t('Lý do hủy'), order.cancelReason], [t('Quán từ chối vì'), order.rejectReason], [t('Giao không thành công vì'), order.failReason]]
  return (
    <>
      {items.filter(([, v]) => v).map(([k, v]) => (
        <Alert key={k} severity="error" sx={{ mb: 1.5 }}><strong>{k}:</strong> {v}</Alert>
      ))}
    </>
  )
}

// Các hành động tạo tiền hoặc đẩy đơn đi tiếp: nút đặc. Các hành động dừng hoặc trả lại: nút viền.
const FORWARD: OrderAction[] = ['confirm', 'prepare', 'ready', 'accept', 'pickup', 'deliver', 'assign']
const NEEDS_CONFIRM: OrderAction[] = ['cancel', 'deliver', 'release', 'unassign']

/** Nút hành động lấy thẳng từ `allowedActions` của máy chủ (kết quả State machine), giao diện không tự suy luận quyền. */
export function OrderActions({ order, size = 'large', direction = 'row' }: { order: OrderDto; size?: 'medium' | 'large'; direction?: 'row' | 'column' }) {
  const { user } = useAuth()
  const run = useOrderAction()
  const toast = useToast()
  const [pending, setPending] = useState<OrderAction | null>(null)
  const [assignOpen, setAssignOpen] = useState(false)
  const actions = order.allowedActions
  if (actions.length === 0) return null

  const go = (action: OrderAction, body?: { reason?: string; shipperId?: number }) =>
    run.mutate({ id: order.id, action, body }, { onSuccess: () => { setPending(null); setAssignOpen(false); toast.success(t(ORDER_ACTION_DONE[action])) } })
  const click = (a: OrderAction) => (a === 'assign' ? setAssignOpen(true) : setPending(a))
  const firstForward = actions.find((a) => FORWARD.includes(a))
  const reasonNeeded = (a: OrderAction) => ACTIONS_NEED_REASON.includes(a) || (a === 'cancel' && user?.role === 'admin')

  return (
    <>
      <Stack direction={direction} spacing={1.25} sx={{ flexWrap: 'wrap', '& > *': { flex: direction === 'row' ? '1 1 160px' : undefined } }}>
        {actions.map((a) => {
          const forward = FORWARD.includes(a)
          return (
            <Button
              key={a} size={size} fullWidth disabled={run.isPending}
              variant={forward ? 'contained' : 'outlined'}
              color={a === firstForward ? 'secondary' : forward ? 'primary' : 'error'}
              onClick={() => (reasonNeeded(a) || NEEDS_CONFIRM.includes(a) || a === 'assign' ? click(a) : go(a))}
            >
              {t(ORDER_ACTION_LABEL[a])}
            </Button>
          )
        })}
      </Stack>

      <ReasonDialog
        open={pending !== null && reasonNeeded(pending)} busy={run.isPending}
        title={pending === 'reject' ? t('Từ chối đơn này?') : pending === 'fail' ? t('Giao không thành công?') : t('Hủy đơn này?')}
        label={pending === 'fail' ? t('Vì sao giao không được?') : t('Lý do')} confirmLabel={pending ? t(ORDER_ACTION_LABEL[pending]) : t('Xác nhận')}
        onClose={() => setPending(null)} onConfirm={(reason) => pending && go(pending, { reason })}
      />
      <ConfirmDialog
        open={pending !== null && !reasonNeeded(pending)} busy={run.isPending} tone={pending === 'deliver' ? 'default' : 'danger'}
        title={pending === 'cancel' ? t('Hủy đơn này?') : pending === 'deliver' ? t('Xác nhận đã giao xong?') : pending === 'release' ? t('Trả đơn về chợ đơn?') : t('Bỏ phân công shipper?')}
        message={pending === 'deliver' && order.paymentMethod === 'cod' ? t('Bạn đã thu {{amount}} tiền mặt từ khách chưa?', { amount: formatVnd(order.total) }) : pending === 'cancel' ? t('Đơn đã hủy không khôi phục được. Nếu đã thanh toán online, tiền sẽ được hoàn lại.') : undefined}
        confirmLabel={pending ? t(ORDER_ACTION_LABEL[pending]) : t('Xác nhận')} onClose={() => setPending(null)} onConfirm={() => pending && go(pending)}
      />
      <AssignDialog open={assignOpen} busy={run.isPending} onClose={() => setAssignOpen(false)} onPick={(shipperId) => go('assign', { shipperId })} />
    </>
  )
}

function AssignDialog({ open, busy, onClose, onPick }: { open: boolean; busy: boolean; onClose: () => void; onPick: (id: number) => void }) {
  const q = useQuery({ queryKey: qk.adminShippers, queryFn: api.admin.shippers, enabled: open })
  const [sel, setSel] = useState<number | null>(null)
  useEffect(() => { if (open) setSel(null) }, [open])
  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth aria-labelledby="assign-title">
      <DialogTitle id="assign-title">{t('Chọn shipper cho đơn này')}</DialogTitle>
      <DialogContent>
        {q.isLoading ? <Typography color="text.secondary">{t('Đang tải…')}</Typography> : (
          <RadioGroup value={sel ?? ''} onChange={(e) => setSel(Number(e.target.value))}>
            {(q.data ?? []).map((s) => {
              const full = s.activeCount >= 3
              return (
                <FormControlLabel key={s.id} value={s.id} disabled={full || s.isLocked} control={<Radio />}
                  label={<Box><Typography sx={{ fontWeight: 600 }}>{s.name}</Typography><Typography variant="caption" color="text.secondary">{t('{{active}}/3 đơn đang chạy · đã giao {{done}} đơn hôm nay', { active: s.activeCount, done: s.deliveredToday })}{full ? t(' · đã đủ đơn') : ''}</Typography></Box>} sx={{ py: 0.5, alignItems: 'flex-start' }} />
              )
            })}
          </RadioGroup>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button color="inherit" onClick={onClose}>{t('Không, quay lại')}</Button>
        <Button variant="contained" disabled={sel === null || busy} onClick={() => sel !== null && onPick(sel)}>{t('Phân công')}</Button>
      </DialogActions>
    </Dialog>
  )
}

/** Dải trạng thái đầu trang chi tiết: trạng thái, đồng hồ đếm ngược nếu đang chờ quán xác nhận. */
export function OrderStatusLine({ order }: { order: OrderDto }) {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
      <StatusChip status={order.status} size="medium" />
      {order.confirmDeadline ? <Typography variant="body2" color="text.secondary">{tx('Quán cần xác nhận trước {{time}} · {{countdown}}', { time: <b>{formatTime(order.confirmDeadline)}</b>, countdown: <Countdown to={order.confirmDeadline} /> })}</Typography> : null}
    </Box>
  )
}
