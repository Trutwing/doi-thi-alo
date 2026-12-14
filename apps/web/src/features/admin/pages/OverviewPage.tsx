import { Box, Button, Link as MuiLink, TextField, ToggleButton, ToggleButtonGroup, Typography, useMediaQuery, useTheme } from '@mui/material'
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined'
import { ORDER_STATUS_LABEL, type AdminStats } from '@dta/shared'
import { BarChart } from '@mui/x-charts/BarChart'
import { useQuery } from '@tanstack/react-query'
import { useState, type ReactNode } from 'react'
import { Link as RouterLink, useSearchParams } from 'react-router-dom'
import { api, qk } from '../../../api/client'
import { useOrders } from '../../../api/hooks'
import { QueryBoundary } from '../../../components/States'
import { formatNumber, formatVnd, todayVn } from '../../../lib/format'
import { STATUS_STYLE } from '../../../lib/labels'
import { color, radius } from '../../../theme/tokens'
import { PageHeader, srOnly } from '../components/PageHeader'
import { compactVnd, usePendingRestaurants } from '../hooks'

import { t, tx } from '../../../i18n'
const panel = { bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px`, p: { xs: 2, sm: 3 }, minWidth: 0 } as const
const percent = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 0 })
const monthStart = () => `${todayVn().slice(0, 8)}01`

function Todo() {
  const pending = usePendingRestaurants()
  const placed = useOrders({ status: 'placed', pageSize: 1 })
  const open = useOrders({ status: 'confirmed,preparing,ready', pageSize: 100 })
  const noShipper = open.data?.items.filter((o) => !o.shipperName).length ?? 0
  const items: { n: number; text: string; to: string }[] = [
    { n: pending.data?.length ?? 0, text: t('quán chờ duyệt'), to: '/quan-tri/quan-an?status=pending' },
    { n: placed.data?.total ?? 0, text: t('đơn đang chờ quán xác nhận'), to: '/quan-tri/don-hang?status=placed' },
    { n: noShipper, text: t('đơn đã có món nhưng chưa có shipper'), to: '/quan-tri/don-hang?status=confirmed,preparing,ready' },
  ]
  const todo = items.filter((i) => i.n > 0)
  return (
    <Box component="section" aria-labelledby="todo-h" sx={{ ...panel, mb: 3, borderColor: todo.length ? color.nghe : color.vien, bgcolor: todo.length ? color.ngheNhat : color.trang }}>
      <Typography id="todo-h" variant="h5" component="h2" sx={{ mb: 0.75 }}>{t('Cần xử lý ngay')}</Typography>
      {todo.length === 0 ? <Typography color="text.secondary">{t('Không có việc nào đang chờ. Quán nào gửi đăng ký hoặc đơn nào kẹt, việc sẽ hiện ở đây.')}</Typography> : (
        <Box component="ul" sx={{ m: 0, p: 0, listStyle: 'none', display: 'flex', gap: { xs: 1, sm: 4 }, flexWrap: 'wrap', flexDirection: { xs: 'column', sm: 'row' } }}>
          {todo.map((i) => (
            <li key={i.to}><MuiLink component={RouterLink} to={i.to} underline="hover" sx={{ color: color.muc, fontWeight: 600 }}><b className="tnum" style={{ fontSize: '1.25rem' }}>{i.n}</b> {i.text}</MuiLink></li>
          ))}
        </Box>
      )}
    </Box>
  )
}

function Chart({ s }: { s: AdminStats }) {
  const [metric, setMetric] = useState<'revenue' | 'orders'>('revenue')
  const labels = s.byDay.map((d) => d.date.slice(8) + '/' + d.date.slice(5, 7))
  const narrow = useMediaQuery(useTheme().breakpoints.down('sm'))
  const step = Math.max(1, Math.ceil(labels.length / (narrow ? 5 : 10)))
  const desc = t('Biểu đồ {{metric}} theo ngày từ {{from}} đến {{to}}', { metric: metric === 'revenue' ? t('doanh thu') : t('số đơn'), from: s.from, to: s.to })
  return (
    <Box component="section" aria-labelledby="chart-h" sx={panel}>
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 2, flexWrap: 'wrap', mb: 1 }}>
        <Typography id="chart-h" variant="h5" component="h2">{metric === 'revenue' ? t('Doanh thu theo ngày') : t('Số đơn theo ngày')}</Typography>
        <ToggleButtonGroup exclusive size="small" value={metric} onChange={(_, v) => v && setMetric(v)} aria-label={t('Chọn số liệu')}>
          <ToggleButton value="revenue">{t('Doanh thu')}</ToggleButton>
          <ToggleButton value="orders">{t('Số đơn')}</ToggleButton>
        </ToggleButtonGroup>
      </Box>
      <Box role="figure" aria-label={desc} sx={{ mx: { xs: -1, sm: 0 } }}>
        <BarChart height={300} hideLegend grid={{ horizontal: true }} margin={{ left: 4, right: 8, top: 12, bottom: 4 }} aria-label={desc}
          xAxis={[{ scaleType: 'band', data: labels, tickLabelInterval: (_v: unknown, i: number) => i % step === 0 }]}
          yAxis={[{ width: 48, valueFormatter: (v: number) => (metric === 'revenue' ? compactVnd(v) : String(v)) }]}
          series={[{ data: s.byDay.map((d) => (metric === 'revenue' ? d.revenue : d.orders)), label: metric === 'revenue' ? t('Doanh thu') : t('Số đơn'), color: color.lam,
            valueFormatter: (_v, { dataIndex }) => t('{{revenue}}, {{count}} đơn', { revenue: formatVnd(s.byDay[dataIndex]?.revenue ?? 0), count: s.byDay[dataIndex]?.orders ?? 0 }) }]} />
      </Box>
      <Box sx={srOnly}><table>
        <caption>{desc}</caption>
        <thead><tr><th scope="col">{t('Ngày')}</th><th scope="col">{t('Doanh thu')}</th><th scope="col">{t('Số đơn')}</th></tr></thead>
        <tbody>{s.byDay.map((d) => <tr key={d.date}><th scope="row">{d.date}</th><td>{formatVnd(d.revenue)}</td><td>{d.orders}</td></tr>)}</tbody>
      </table></Box>
    </Box>
  )
}

function Headline({ s }: { s: AdminStats }) {
  const tot = s.totals
  const done = tot.orders ? tot.delivered / tot.orders : 0
  const Line = ({ k, v }: { k: string; v: ReactNode }) => (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 0.75, borderTop: `1px dashed ${color.vien}` }}>
      <Typography color="text.secondary">{k}</Typography><Typography className="tnum" sx={{ fontWeight: 600 }}>{v}</Typography>
    </Box>
  )
  return (
    <Box component="section" aria-labelledby="sum-h" sx={panel}>
      <Typography id="sum-h" variant="h5" component="h2">{t('Trong kỳ này')}</Typography>
      <Typography className="tnum" sx={{ fontFamily: 'var(--mui-typography-h1-fontFamily)', fontWeight: 800, fontSize: { xs: '2rem', md: '2.5rem' }, letterSpacing: '-0.02em', mt: 1 }}>{formatVnd(tot.revenue)}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{t('Doanh thu của các đơn đã giao')}</Typography>
      <Line k={t('Số đơn')} v={formatNumber(tot.orders)} />
      <Line k={t('Đã giao')} v={`${formatNumber(tot.delivered)} (${percent.format(done)})`} />
      <Line k={t('Hủy hoặc từ chối')} v={formatNumber(tot.cancelled)} />
      <Line k={t('Giá trị trung bình mỗi đơn đã giao')} v={formatVnd(tot.delivered ? tot.revenue / tot.delivered : 0)} />
      <Line k={t('Quán đang hoạt động')} v={formatNumber(tot.restaurants)} />
      <Line k={t('Khách hàng')} v={formatNumber(tot.customers)} />
      <Line k={t('Shipper')} v={formatNumber(tot.shippers)} />
    </Box>
  )
}

function TopRestaurants({ s }: { s: AdminStats }) {
  const top = [...s.byRestaurant].sort((a, b) => b.revenue - a.revenue).slice(0, 6)
  const max = Math.max(1, ...top.map((r) => r.revenue))
  return (
    <Box component="section" aria-labelledby="top-h" sx={panel}>
      <Typography id="top-h" variant="h5" component="h2" sx={{ mb: 1.5 }}>{t('Quán bán chạy nhất')}</Typography>
      {top.length === 0 ? <Typography color="text.secondary">{t('Chưa có đơn nào trong kỳ này.')}</Typography> : (
        <Box component="ol" sx={{ m: 0, p: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 1.5 }}>
          {top.map((r) => (
            <li key={r.restaurantId}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, alignItems: 'baseline' }}>
                <Typography sx={{ fontWeight: 600 }} noWrap>{r.name}</Typography>
                <Typography className="tnum" variant="body2" sx={{ whiteSpace: 'nowrap' }}>{formatVnd(r.revenue)} · {t('{{count}} đơn', { count: r.orders })}</Typography>
              </Box>
              <Box aria-hidden sx={{ height: 8, bgcolor: color.su, borderRadius: 4, mt: 0.5 }}><Box sx={{ width: `${(r.revenue / max) * 100}%`, height: '100%', bgcolor: color.lam, borderRadius: 4 }} /></Box>
            </li>
          ))}
        </Box>
      )}
    </Box>
  )
}

function Breakdown({ s }: { s: AdminStats }) {
  const total = s.byStatus.reduce((n, x) => n + x.count, 0)
  const pay = s.paymentSplit.cod + s.paymentSplit.online
  return (
    <Box component="section" aria-labelledby="st-h" sx={panel}>
      <Typography id="st-h" variant="h5" component="h2" sx={{ mb: 1.5 }}>{t('Đơn theo trạng thái')}</Typography>
      {total === 0 ? <Typography color="text.secondary">{t('Chưa có đơn nào trong kỳ này.')}</Typography> : (
        <>
          <Box role="img" aria-label={s.byStatus.map((x) => `${t(ORDER_STATUS_LABEL[x.status])}: ${x.count}`).join(', ')} sx={{ display: 'flex', height: 14, borderRadius: 7, overflow: 'hidden', gap: '2px' }}>
            {s.byStatus.filter((x) => x.count > 0).map((x) => <Box key={x.status} sx={{ flexGrow: x.count, bgcolor: x.status === 'delivering' ? color.lam : STATUS_STYLE[x.status].fg }} />)}
          </Box>
          <Box component="ul" sx={{ m: 0, mt: 1.5, p: 0, listStyle: 'none', display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(190px, 1fr))', gap: 0.5 }}>
            {s.byStatus.filter((x) => x.count > 0).map((x) => (
              <Box component="li" key={x.status} sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Box aria-hidden sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: STATUS_STYLE[x.status].fg }} />
                <Typography variant="body2">{t(ORDER_STATUS_LABEL[x.status])}</Typography>
                <Typography variant="body2" className="tnum" sx={{ fontWeight: 700, ml: 'auto' }}>{x.count}</Typography>
              </Box>
            ))}
          </Box>
        </>
      )}
      <Typography variant="subtitle2" sx={{ mt: 3, mb: 0.75 }}>{t('Cách thanh toán')}</Typography>
      {pay === 0 ? <Typography variant="body2" color="text.secondary">{t('Chưa có dữ liệu.')}</Typography> : (
        <>
          <Box role="img" aria-label={t('Tiền mặt {{cod}} đơn, online {{online}} đơn', { cod: s.paymentSplit.cod, online: s.paymentSplit.online })} sx={{ display: 'flex', height: 14, borderRadius: 7, overflow: 'hidden', gap: '2px' }}>
            <Box sx={{ flexGrow: s.paymentSplit.cod, bgcolor: color.nghe }} /><Box sx={{ flexGrow: s.paymentSplit.online, bgcolor: color.lam }} />
          </Box>
          <Typography variant="body2" className="tnum" sx={{ mt: 0.75 }}>{t('Tiền mặt {{codPct}} ({{cod}} đơn), online {{onlinePct}} ({{online}} đơn)', { codPct: percent.format(s.paymentSplit.cod / pay), cod: s.paymentSplit.cod, onlinePct: percent.format(s.paymentSplit.online / pay), online: s.paymentSplit.online })}</Typography>
        </>
      )}
    </Box>
  )
}

export default function OverviewPage() {
  const [params, setParams] = useSearchParams()
  const from = params.get('from') ?? todayVn(-29)
  const to = params.get('to') ?? todayVn()
  const set = (f: string, t: string) => setParams({ from: f, to: t }, { replace: true })
  const q = useQuery({ queryKey: qk.adminStats(from, to), queryFn: () => api.admin.stats(from, to) })
  const quick = [[t('7 ngày'), todayVn(-6), todayVn()], [t('30 ngày'), todayVn(-29), todayVn()], [t('Tháng này'), monthStart(), todayVn()]] as const

  return (
    <>
      <PageHeader title={t('Tổng quan')} subtitle={t('Tình hình đơn hàng và doanh thu toàn hệ thống.')}
        actions={<Button component="a" href={api.admin.ordersCsvUrl(from, to)} download variant="outlined" startIcon={<FileDownloadOutlined />}>{t('Xuất đơn hàng (CSV)')}</Button>} />
      <Todo />
      <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap', mb: 3 }}>
        <TextField type="date" size="small" label={t('Từ ngày')} value={from} onChange={(e) => e.target.value && set(e.target.value, to < e.target.value ? e.target.value : to)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: to } }} />
        <TextField type="date" size="small" label={t('Đến ngày')} value={to} onChange={(e) => e.target.value && set(from > e.target.value ? e.target.value : from, e.target.value)} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: from } }} />
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          {quick.map(([l, f, t]) => <Button key={l} size="small" variant={from === f && to === t ? 'contained' : 'outlined'} onClick={() => set(f, t)}>{l}</Button>)}
        </Box>
      </Box>
      <QueryBoundary query={q}>
        {(s) => (
          <Box sx={{ display: 'grid', gap: 3 }}>
            <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 1.6fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
              <Chart s={s} /><Headline s={s} />
            </Box>
            <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', lg: '1fr 1fr' }, alignItems: 'start' }}>
              <TopRestaurants s={s} /><Breakdown s={s} />
            </Box>
            <Typography variant="body2" color="text.secondary">{tx('Cần xem ai làm gì và lúc nào? Mở {{link}}.', { link: <MuiLink component={RouterLink} to="/quan-tri/nhat-ky">{t('nhật ký thao tác')}</MuiLink> })}</Typography>
          </Box>
        )}
      </QueryBoundary>
    </>
  )
}
