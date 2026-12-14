import { Box, Button, IconButton, Skeleton, TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography, useMediaQuery, useTheme } from '@mui/material'
import ChevronLeftOutlined from '@mui/icons-material/ChevronLeftOutlined'
import ChevronRightOutlined from '@mui/icons-material/ChevronRightOutlined'
import type { RestaurantStats } from '@dta/shared'
import { BarChart } from '@mui/x-charts/BarChart'
import { useQuery } from '@tanstack/react-query'
import { useSearchParams } from 'react-router-dom'
import { api, qk } from '../../../api/client'
import { EmptyState, QueryBoundary } from '../../../components/States'
import { formatNumber, formatVnd, todayVn } from '../../../lib/format'
import { color, radius } from '../../../theme/tokens'
import { PageHeader, srOnly } from '../components/PageHeader'

import { t, getLang } from '../../../i18n'
type Range = 'day' | 'month'
const DASH = '#B8C2D8'
const panel = { bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px`, p: { xs: 2, sm: 3 }, minWidth: 0 } as const
const percent = new Intl.NumberFormat('vi-VN', { style: 'percent', maximumFractionDigits: 0 })

/** Dịch ngày hoặc tháng theo hướng `dir` (-1 lùi, 1 tiến). */
function shift(date: string, range: Range, dir: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const next = range === 'day' ? new Date(Date.UTC(y, m - 1, d + dir)) : new Date(Date.UTC(y, m - 1 + dir, 1))
  return next.toISOString().slice(0, 10)
}

function periodLabel(range: Range, date: string): string {
  const [y, m, d] = date.split('-')
  if (range === 'month') return t('tháng {{m}}/{{y}}', { m, y })
  if (date === todayVn()) return t('hôm nay, {{d}}/{{m}}/{{y}}', { d, m, y })
  if (date === todayVn(-1)) return t('hôm qua, {{d}}/{{m}}/{{y}}', { d, m, y })
  return t('ngày {{d}}/{{m}}/{{y}}', { d, m, y })
}

/** Số tiền trên trục: 1,2tr, 450k. Tooltip vẫn hiện đủ bằng formatVnd. */
const compact = (v: number) => (v >= 1e6 ? `${new Intl.NumberFormat(getLang() === 'vi' ? 'vi-VN' : 'en-GB', { maximumFractionDigits: 1 }).format(v / 1e6)}${getLang() === 'vi' ? 'tr' : 'M'}` : v >= 1e3 ? `${Math.round(v / 1e3)}k` : String(v))

function Figures({ s, label }: { s: RestaurantStats; label: string }) {
  const rate = s.orderCount > 0 ? s.cancelledCount / s.orderCount : 0
  const rows: { k: string; v: string; sub?: string }[] = [
    { k: t('Số đơn'), v: formatNumber(s.orderCount), sub: t('{{count}} đơn đã giao', { count: s.deliveredCount }) },
    { k: t('Giá trị trung bình mỗi đơn'), v: formatVnd(s.avgOrderValue) },
    { k: t('Tỷ lệ hủy hoặc từ chối'), v: percent.format(rate), sub: t('{{cancelled}} trên {{count}} đơn', { cancelled: s.cancelledCount, count: s.orderCount }) },
  ]
  return (
    <Box component="section" aria-labelledby="fig-title" sx={{ ...panel, display: 'grid', gap: { xs: 2.5, md: 5 }, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)' }, alignItems: 'center' }}>
      <Box>
        <Typography id="fig-title" variant="subtitle1" component="h2" color="text.secondary">{t('Doanh thu món, {{label}}', { label })}</Typography>
        <Typography className="tnum" sx={{ fontFamily: 'var(--mui-typography-h1-fontFamily)', fontWeight: 800, fontSize: 'clamp(2.25rem, 1.6rem + 2.6vw, 3.25rem)', lineHeight: 1.05, letterSpacing: '-0.025em', my: 0.5 }}>{formatVnd(s.revenue)}</Typography>
        <Typography variant="body2" color="text.secondary">{t('Tổng tiền món của các đơn đã giao, chưa gồm phí giao.')}</Typography>
      </Box>
      <Box component="dl" sx={{ m: 0 }}>
        {rows.map((r, i) => (
          <Box key={r.k} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2, py: 1.25, borderTop: i === 0 ? 0 : `1.5px dashed ${DASH}` }}>
            <Box component="dt">
              <Typography>{r.k}</Typography>
              {r.sub ? <Typography variant="caption" color="text.secondary">{r.sub}</Typography> : null}
            </Box>
            <Typography component="dd" className="tnum" sx={{ m: 0, fontWeight: 800, fontSize: '1.25rem', whiteSpace: 'nowrap' }}>{r.v}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  )
}

function RevenueChart({ s, label }: { s: RestaurantStats; label: string }) {
  const theme = useTheme()
  const narrow = useMediaQuery(theme.breakpoints.down('sm'))
  const day = s.range === 'day'
  const step = day ? (narrow ? 3 : 2) : (narrow ? 5 : 2)
  const month = s.date.slice(5, 7)
  const title = day ? t('Doanh thu theo giờ') : t('Doanh thu theo ngày')
  const desc = t('{{title}}, {{label}}. Tổng {{revenue}} từ {{count}} đơn đã giao.', { title, label, revenue: formatVnd(s.revenue), count: s.deliveredCount })
  const labels = s.series.map((x) => x.label)
  const busy = s.series.filter((x) => x.orders > 0 || x.revenue > 0)

  return (
    <Box component="section" aria-labelledby="chart-title" sx={panel}>
      <Typography id="chart-title" variant="h5" component="h2" sx={{ mb: 1 }}>{title}</Typography>
      {s.deliveredCount === 0 ? (
        <Typography color="text.secondary" sx={{ py: 2 }}>{t('Chưa có đơn nào giao xong trong {{label}}, nên chưa có doanh thu để vẽ biểu đồ.', { label })}</Typography>
      ) : null}
      <Box role="figure" hidden={s.deliveredCount === 0} aria-label={desc} sx={{ mx: { xs: -1, sm: 0 } }}>
        <BarChart
          height={300} hideLegend grid={{ horizontal: true }} aria-label={desc} desc={desc}
          margin={{ left: 4, right: 8, top: 12, bottom: 4 }}
          xAxis={[{
            scaleType: 'band', data: labels, tickLabelInterval: (_v: unknown, i: number) => i % step === 0,
            valueFormatter: (v: string, ctx) => (ctx.location === 'tooltip' ? (day ? t('Lúc {{time}}', { time: v }) : t('Ngày {{date}}', { date: `${v}/${month}` })) : v),
          }]}
          yAxis={[{ width: 48, valueFormatter: (v: number) => compact(v) }]}
          series={[{
            data: s.series.map((x) => x.revenue), label: t('Doanh thu món'), color: color.lam,
            valueFormatter: (v, { dataIndex }) => t('{{revenue}}, {{count}} đơn', { revenue: formatVnd(v ?? 0), count: s.series[dataIndex]?.orders ?? 0 }),
          }]}
        />
      </Box>
      {/* Bảng số liệu cho trình đọc màn hình */}
      <Box sx={srOnly}><table>
        <caption>{desc}</caption>
        <thead><tr><th scope="col">{day ? t('Giờ') : t('Ngày')}</th><th scope="col">{t('Doanh thu món')}</th><th scope="col">{t('Số đơn')}</th></tr></thead>
        <tbody>
          {busy.map((x) => <tr key={x.label}><th scope="row">{x.label}</th><td>{formatVnd(x.revenue)}</td><td>{x.orders}</td></tr>)}
        </tbody>
      </table></Box>
    </Box>
  )
}

function TopDishes({ s }: { s: RestaurantStats }) {
  const max = Math.max(1, ...s.topDishes.map((t) => t.quantity))
  return (
    <Box component="section" aria-labelledby="top-title" sx={panel}>
      <Typography id="top-title" variant="h5" component="h2" sx={{ mb: 0.5 }}>{t('Món bán chạy')}</Typography>
      {s.topDishes.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 2 }}>{t('Chưa có món nào bán ra trong khoảng này.')}</Typography>
      ) : (
        <Box component="ol" aria-label={t('Món bán chạy theo số phần')} sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {s.topDishes.map((d) => (
            <Box component="li" key={`${d.dishId}-${d.name}`} sx={{ py: 1.25 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2 }}>
                <Typography sx={{ fontWeight: 600 }} noWrap>{d.name}</Typography>
                <Typography className="tnum" variant="body2" sx={{ whiteSpace: 'nowrap' }}>{t('{{count}} phần', { count: d.quantity })}</Typography>
              </Box>
              <Box aria-hidden sx={{ height: 6, borderRadius: 3, bgcolor: color.lamNhat, my: 0.75, overflow: 'hidden' }}>
                <Box sx={{ width: `${(d.quantity / max) * 100}%`, height: '100%', bgcolor: color.lam, borderRadius: 3 }} />
              </Box>
              <Typography className="tnum" variant="caption" color="text.secondary">{formatVnd(d.revenue)}</Typography>
            </Box>
          ))}
        </Box>
      )}
    </Box>
  )
}

export default function StatsPage() {
  const [params, setParams] = useSearchParams()
  const today = todayVn()
  const range: Range = params.get('range') === 'month' ? 'month' : 'day'
  const date = /^\d{4}-\d{2}-\d{2}$/.test(params.get('date') ?? '') ? params.get('date')! : today
  const set = (next: { range?: Range; date?: string }) => setParams((p) => {
    const n = new URLSearchParams(p)
    n.set('range', next.range ?? range)
    n.set('date', next.date ?? date)
    return n
  }, { replace: true })

  const q = useQuery({ queryKey: qk.myStats(range, date), queryFn: () => api.restaurant.stats(range, date) })
  const label = periodLabel(range, date)
  const atEnd = range === 'day' ? date >= today : date.slice(0, 7) >= today.slice(0, 7)

  return (
    <>
      <PageHeader title={t('Thống kê')} subtitle={t('Doanh thu và món bán chạy của quán.')} />
      <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1.5, mb: 3 }}>
        <ToggleButtonGroup exclusive size="small" value={range} aria-label={t('Xem theo')} onChange={(_, v: Range | null) => v && set({ range: v })} sx={{ bgcolor: color.trang }}>
          <ToggleButton value="day" sx={{ px: 2.5, minHeight: 40 }}>{t('Ngày')}</ToggleButton>
          <ToggleButton value="month" sx={{ px: 2.5, minHeight: 40 }}>{t('Tháng')}</ToggleButton>
        </ToggleButtonGroup>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
          <Tooltip title={range === 'day' ? t('Ngày trước') : t('Tháng trước')}>
            <IconButton aria-label={range === 'day' ? t('Ngày trước') : t('Tháng trước')} onClick={() => set({ date: shift(date, range, -1) })}><ChevronLeftOutlined /></IconButton>
          </Tooltip>
          <TextField
            type="date" size="small" label={range === 'day' ? t('Ngày') : t('Một ngày trong tháng')} value={date}
            onChange={(e) => e.target.value && set({ date: e.target.value })}
            slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: today } }} sx={{ minWidth: 190 }}
          />
          <Tooltip title={range === 'day' ? t('Ngày sau') : t('Tháng sau')}>
            <span><IconButton aria-label={range === 'day' ? t('Ngày sau') : t('Tháng sau')} disabled={atEnd} onClick={() => set({ date: shift(date, range, 1) })}><ChevronRightOutlined /></IconButton></span>
          </Tooltip>
        </Box>
        {date !== today ? <Button color="inherit" onClick={() => set({ date: today })}>{t('Về hôm nay')}</Button> : null}
      </Box>

      <QueryBoundary
        query={q} isEmpty={(d) => d.orderCount === 0}
        skeleton={<Box sx={{ display: 'grid', gap: 3 }}><Skeleton variant="rounded" height={180} /><Skeleton variant="rounded" height={340} /></Box>}
        empty={<EmptyState title={t('Chưa có đơn trong {{label}}', { label })} hint={t('Doanh thu theo giờ và món bán chạy sẽ hiện khi quán có đơn. Thử chọn ngày hoặc tháng khác.')} />}
      >
        {(s) => (
          <Box sx={{ display: 'grid', gap: 3 }}>
            <Figures s={s} label={label} />
            <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: 'minmax(0, 1fr)', lg: 'minmax(0, 2fr) minmax(0, 1fr)' }, alignItems: 'start' }}>
              <RevenueChart s={s} label={label} />
              <TopDishes s={s} />
            </Box>
          </Box>
        )}
      </QueryBoundary>
    </>
  )
}
