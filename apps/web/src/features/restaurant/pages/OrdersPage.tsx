import { Alert, Box, Button, Skeleton, Stack, Switch, Tab, Tabs, Typography, useMediaQuery, useTheme } from '@mui/material'
import type { OrderDto, OrderSummary, RestaurantManage } from '@dta/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { api, qk } from '../../../api/client'
import { useOrder } from '../../../api/hooks'
import { Countdown, StatusChip } from '../../../components/Bits'
import { ConfirmDialog } from '../../../components/Dialogs'
import { OrderActions } from '../../../components/OrderViews'
import { EmptyState, QueryBoundary } from '../../../components/States'
import { useToast } from '../../../components/Toast'
import { formatVnd, timeAgo } from '../../../lib/format'
import { color, radius } from '../../../theme/tokens'
import { PageHeader } from '../components/PageHeader'
import { useBoardOrders, useMyRestaurant, useNow } from '../hooks'

const DASH = '#B8C2D8'
const URGENT_MS = 2 * 60_000

type ColumnKey = 'fresh' | 'making' | 'waiting'

/** Đơn quán chưa duyệt, bị từ chối hoặc tạm ngưng: nói rõ chuyện gì và việc nên làm. */
function StatusBanner({ r }: { r: RestaurantManage }) {
  if (r.status === 'approved') return null
  const edit = (
    <Button component={Link} to="/quan-ly/cua-hang" color="inherit" size="small">Sửa thông tin</Button>
  )
  if (r.status === 'pending') {
    return (
      <Alert severity="info" sx={{ mb: 3 }} action={edit}>
        <strong>Quán đang chờ duyệt.</strong> Khách chưa thấy quán trên Đói Thì Alo cho tới khi quản trị viên duyệt. Trong lúc chờ, bạn vẫn sửa được thông tin cửa hàng và thực đơn.
      </Alert>
    )
  }
  if (r.status === 'rejected') {
    return (
      <Alert severity="error" sx={{ mb: 3 }} action={edit}>
        <strong>Quán chưa được duyệt.</strong>{' '}
        {r.rejectReason ? `Lý do: ${r.rejectReason}. ` : ''}Bạn sửa thông tin theo lý do trên rồi liên hệ quản trị viên để được xem xét lại.
      </Alert>
    )
  }
  return (
    <Alert severity="warning" sx={{ mb: 3 }} action={edit}>
      <strong>Quán đang tạm ngưng.</strong>{' '}
      {r.rejectReason ? `Lý do: ${r.rejectReason}. ` : ''}Khách không thấy quán và không đặt được món cho tới khi quản trị viên mở lại. Các đơn đang làm bạn vẫn xử lý như bình thường.
    </Alert>
  )
}

/** Công tắc mở/đóng quán (PATCH isOpen). Đóng cửa lúc còn đơn đang làm thì hỏi lại. */
function OpenToggle({ r, busyOrders }: { r: RestaurantManage; busyOrders: number }) {
  const qc = useQueryClient()
  const toast = useToast()
  const [confirm, setConfirm] = useState(false)
  const m = useMutation({
    mutationFn: (isOpen: boolean) => api.restaurant.update({ isOpen }),
    onSuccess: (data) => {
      qc.setQueryData(qk.myRestaurant, data)
      setConfirm(false)
      toast.success(data.isOpen ? 'Đã mở cửa nhận đơn' : 'Đã tạm đóng quán')
    },
    onError: (e: Error) => toast.error(e.message),
  })
  const approved = r.status === 'approved'
  const label = r.isOpen ? 'Đang mở cửa' : 'Tạm đóng'
  return (
    <>
      <Box sx={{ display: 'inline-flex', alignItems: 'center', gap: 1, bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.pill}px`, pl: 2, pr: 0.75 }}>
        <Typography component="span" sx={{ fontWeight: 700, color: r.isOpen ? color.laDua : color.ot }}>{label}</Typography>
        <Switch
          color="success" checked={r.isOpen} disabled={m.isPending || !approved}
          onChange={(e) => { if (!e.target.checked && busyOrders > 0) setConfirm(true); else m.mutate(e.target.checked) }}
          slotProps={{ input: { 'aria-label': 'Mở cửa nhận đơn' } }}
        />
      </Box>
      <ConfirmDialog
        open={confirm} busy={m.isPending} title="Tạm đóng quán?" confirmLabel="Tạm đóng quán"
        message={`Còn ${busyOrders} đơn đang làm. Các đơn này vẫn cần làm xong và giao, nhưng khách sẽ không đặt thêm được cho tới khi bạn mở cửa lại.`}
        onClose={() => setConfirm(false)} onConfirm={() => m.mutate(false)}
      />
    </>
  )
}

// Bảng đơn: chỉ cột "Mới" dùng nút nghệ (đơn đang có đồng hồ 10 phút). Hai cột sau dùng nút lam để bếp đông đơn không bị nút vàng bao quanh.
const quietButtons = {
  '& .MuiButton-containedSecondary': {
    bgcolor: color.lam, color: '#FFFFFF',
    '&:hover': { bgcolor: color.lamDam },
    '&.Mui-disabled': { bgcolor: 'action.disabledBackground', color: 'action.disabled' },
  },
} as const

function ItemLines({ summary, order }: { summary: OrderSummary; order?: OrderDto }) {
  if (!order) {
    return (
      <Box>
        <Typography sx={{ fontWeight: 600 }}>{summary.firstItemName}</Typography>
        <Typography variant="caption" color="text.secondary">Tổng {summary.itemCount} phần</Typography>
      </Box>
    )
  }
  const shown = order.items.slice(0, 4)
  const more = order.items.length - shown.length
  return (
    <Box>
      <Box component="ul" aria-label="Các món trong đơn" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 0.25 }}>
        {shown.map((it, i) => (
          <li key={i}>
            <Typography component="span" sx={{ fontWeight: 600 }}>
              <span className="tnum">{it.quantity}</span> × {it.name}
            </Typography>
            {it.note ? <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>Ghi chú: {it.note}</Typography> : null}
          </li>
        ))}
        {more > 0 ? <Typography component="li" variant="caption" color="text.secondary">và {more} món khác</Typography> : null}
      </Box>
      {order.note ? <Typography variant="caption" sx={{ display: 'block', mt: 0.75, color: color.mucNhat }}>Khách dặn: {order.note}</Typography> : null}
    </Box>
  )
}

function BoardCard({ summary, column, now }: { summary: OrderSummary; column: ColumnKey; now: number }) {
  const detail = useOrder(summary.id)
  const order = detail.data
  const fresh = summary.status === 'placed'
  const gone = summary.status === 'delivering'
  const urgent = fresh && summary.confirmDeadline !== null && new Date(summary.confirmDeadline).getTime() - now < URGENT_MS

  return (
    <Box
      component="article" aria-label={`Đơn ${summary.code}`}
      sx={{
        bgcolor: color.trang, border: `1px solid ${urgent ? color.ot : color.vien}`, borderLeft: urgent ? `4px solid ${color.ot}` : undefined,
        borderRadius: `${radius.sm}px`, overflow: 'hidden', opacity: gone ? 0.78 : 1,
      }}
    >
      <Box
        component={Link} to={`/quan-ly/don/${summary.id}`}
        sx={{ display: 'block', color: 'inherit', textDecoration: 'none', p: 1.75, pb: 1.5, '&:hover': { bgcolor: color.su } }}
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1 }}>
          <Typography className="tnum" sx={{ fontWeight: 800, letterSpacing: '0.01em' }}>{summary.code}</Typography>
          <Typography variant="caption" color="text.secondary">{timeAgo(summary.createdAt, now)}</Typography>
        </Box>
        <Box sx={{ mt: 0.5, mb: 1.25, minHeight: 24, display: 'flex', alignItems: 'center' }}>
          {fresh && summary.confirmDeadline ? (
            <Typography variant="body2" component="span">Cần xác nhận, <Countdown to={summary.confirmDeadline} /></Typography>
          ) : (
            <StatusChip status={summary.status} />
          )}
        </Box>
        <Box role="presentation" sx={{ borderTop: `1.5px dashed ${DASH}`, mb: 1.25 }} />
        <ItemLines summary={summary} order={order} />
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 1.5, mt: 1.25 }}>
          <Typography variant="body2" color="text.secondary" noWrap>{summary.customerName}</Typography>
          <Typography className="tnum" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{formatVnd(summary.total)}</Typography>
        </Box>
        {column === 'waiting' ? (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
            {summary.shipperName ? (gone ? `Đã giao cho shipper ${summary.shipperName}` : `Shipper ${summary.shipperName} đã nhận, sắp tới lấy`) : 'Chưa có shipper nhận đơn'}
          </Typography>
        ) : summary.shipperName ? (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>Shipper {summary.shipperName} đã nhận đơn</Typography>
        ) : null}
      </Box>
      {column !== 'waiting' ? (
        <Box sx={{ px: 1.75, pb: 1.75, ...(column === 'fresh' ? {} : quietButtons) }}>
          {detail.isLoading ? <Skeleton variant="rounded" height={40} aria-label="Đang tải nút thao tác" />
            : detail.isError ? <Button size="small" onClick={() => detail.refetch()}>Tải lại nút thao tác</Button>
            : order ? <OrderActions order={order} size="medium" /> : null}
        </Box>
      ) : null}
    </Box>
  )
}

function Column({ title, hint, count, accent, empty, hideHead, grid, children }: {
  title: string; hint: string; count: number; accent: string; empty: string; hideHead?: boolean; grid?: boolean; children: ReactNode
}) {
  return (
    <Box component="section" aria-label={`${title}, ${count} đơn`} sx={{ minWidth: 0 }}>
      {hideHead ? (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{hint}</Typography>
      ) : (
        <Box sx={{ borderTop: `4px solid ${accent}`, pt: 1.25, pb: 1.5, display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 1 }}>
          <Typography variant="h5" component="h2">{title}</Typography>
          <Typography className="tnum" sx={{ fontWeight: 700 }}>{count}</Typography>
          <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>{hint}</Typography>
        </Box>
      )}
      {count === 0 ? (
        <Typography variant="body2" color="text.secondary" sx={{ py: 3, px: 0.5, textWrap: 'pretty' }}>{empty}</Typography>
      ) : (
        <Box sx={{ display: 'grid', gap: 1.5, gridTemplateColumns: grid ? { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' } : '1fr', alignItems: 'start' }}>{children}</Box>
      )}
    </Box>
  )
}

function BoardSkeleton() {
  return (
    <Box aria-hidden="true" sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: 'repeat(3, minmax(0, 1fr))' } }}>
      {[0, 1, 2].map((i) => (
        <Stack key={i} spacing={1.5} sx={{ display: { xs: i === 0 ? 'flex' : 'none', lg: 'flex' } }}>
          <Skeleton variant="text" width="50%" height={32} />
          <Skeleton variant="rounded" height={170} />
          <Skeleton variant="rounded" height={140} />
        </Stack>
      ))}
    </Box>
  )
}

export default function OrdersPage() {
  const theme = useTheme()
  const wide = useMediaQuery(theme.breakpoints.up('lg'))
  const now = useNow(5000)
  const rest = useMyRestaurant()
  const board = useBoardOrders()
  const [tab, setTab] = useState(0)

  const cols = useMemo(() => {
    const items = board.data?.items ?? []
    const oldest = (a: OrderSummary, b: OrderSummary) => a.createdAt.localeCompare(b.createdAt)
    const fresh = items.filter((o) => o.status === 'placed')
      .sort((a, b) => (a.confirmDeadline ?? a.createdAt).localeCompare(b.confirmDeadline ?? b.createdAt))
    const making = items.filter((o) => o.status === 'confirmed' || o.status === 'preparing').sort(oldest)
    const waiting = [
      ...items.filter((o) => o.status === 'ready').sort(oldest),
      ...items.filter((o) => o.status === 'delivering').sort((a, b) => oldest(b, a)),
    ]
    return [
      { key: 'fresh' as const, title: 'Mới', hint: 'Xác nhận trong 10 phút', accent: color.nghe, items: fresh, empty: 'Chưa có đơn mới. Khách vừa đặt là đơn hiện ở đây.' },
      { key: 'making' as const, title: 'Đang làm', hint: 'Đã nhận, đang làm món', accent: color.lam, items: making, empty: 'Không có món nào đang làm.' },
      { key: 'waiting' as const, title: 'Chờ shipper', hint: 'Món xong, chờ lấy', accent: color.laDua, items: waiting, empty: 'Chưa có món nào chờ shipper lấy.' },
    ]
  }, [board.data])

  const busy = (board.data?.items ?? []).filter((o) => o.status !== 'delivering').length
  const r = rest.data

  return (
    <>
      <PageHeader
        title={r?.name ?? 'Đơn hàng'}
        subtitle={r ? `${busy} đơn đang xử lý. Giờ bán ${r.openTime} đến ${r.closeTime}.` : 'Đang tải thông tin quán…'}
        actions={r ? <OpenToggle r={r} busyOrders={busy} /> : undefined}
      />
      {rest.isError ? <Alert severity="error" sx={{ mb: 3 }} action={<Button color="inherit" size="small" onClick={() => rest.refetch()}>Thử lại</Button>}>{rest.error.message}</Alert> : null}
      {r ? <StatusBanner r={r} /> : null}

      <QueryBoundary
        query={board} skeleton={<BoardSkeleton />} isEmpty={(d) => d.items.length === 0}
        empty={
          <EmptyState
            title="Chưa có đơn nào đang chạy"
            hint={r && !r.isOpen ? 'Quán đang tạm đóng nên khách chưa đặt được. Bật "Đang mở cửa" ở góc trên khi bạn sẵn sàng nhận đơn.' : r && r.status !== 'approved' ? 'Khi quán được duyệt và có khách đặt, đơn sẽ hiện ở đây ngay.' : 'Khi khách đặt món, đơn hiện ở đây ngay và tab trình duyệt báo số đơn mới.'}
          />
        }
      >
        {() => wide ? (
          <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', alignItems: 'start' }}>
            {cols.map((c) => (
              <Column key={c.key} title={c.title} hint={c.hint} count={c.items.length} accent={c.accent} empty={c.empty}>
                {c.items.map((o) => <BoardCard key={o.id} summary={o} column={c.key} now={now} />)}
              </Column>
            ))}
          </Box>
        ) : (
          <>
            <Tabs value={tab} onChange={(_, v: number) => setTab(v)} variant="fullWidth" aria-label="Nhóm đơn" sx={{ mb: 2, borderBottom: `1px solid ${color.vien}` }}>
              {cols.map((c) => <Tab key={c.key} id={`tab-${c.key}`} aria-controls={`panel-${c.key}`} label={`${c.title} (${c.items.length})`} />)}
            </Tabs>
            {cols.map((c, i) => i === tab ? (
              <Box key={c.key} role="tabpanel" id={`panel-${c.key}`} aria-labelledby={`tab-${c.key}`}>
                <Column title={c.title} hint={c.hint} count={c.items.length} accent={c.accent} empty={c.empty} hideHead grid>
                  {c.items.map((o) => <BoardCard key={o.id} summary={o} column={c.key} now={now} />)}
                </Column>
              </Box>
            ) : null)}
          </>
        )}
      </QueryBoundary>
    </>
  )
}
