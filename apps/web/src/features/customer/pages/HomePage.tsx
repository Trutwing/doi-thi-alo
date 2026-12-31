import { Box, Button, Typography } from '@mui/material'
import SearchOutlined from '@mui/icons-material/SearchOutlined'
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined'
import { CUISINES } from '@dta/shared'
import { Link as RouterLink, useNavigate } from 'react-router-dom'
import { DishArt } from '../../../components/DishArt'
import { QueryBoundary, EmptyState, ListSkeleton } from '../../../components/States'
import { useToast } from '../../../components/Toast'
import { translateText, useI18n } from '../../../i18n'
import { useDeliveryArea } from '../../../location/LocationProvider'
import { formatDate } from '../../../lib/format'
import { color } from '../../../theme/tokens'
import { AreaPicker } from '../components/AreaPicker'
import { RestaurantGrid } from '../components/RestaurantCard'
import { usePromotions, useRestaurants, useTitle } from '../hooks'

const wrap = { maxWidth: 1320, mx: 'auto', px: { xs: 2, md: 4 } } as const

function HeroArt() {
  const disc = (kind: 'noodle' | 'rice' | 'drink', seed: number, size: number, sx: object) => (
    <Box sx={{ position: 'absolute', width: size, height: size, borderRadius: '50%', overflow: 'hidden', border: '6px solid #FFFDF7', boxShadow: '0 18px 36px rgba(8,18,60,.35)', ...sx }}>
      <DishArt kind={kind} seed={seed} />
    </Box>
  )
  return (
    <Box aria-hidden sx={{ position: 'relative', width: '100%', maxWidth: 470, height: 355, justifySelf: 'end', display: { xs: 'none', md: 'block' } }}>
      {disc('noodle', 7, 275, { right: '8%', top: 0 })}
      {disc('rice', 3, 176, { left: 0, bottom: 6 })}
      {disc('drink', 5, 120, { right: 0, bottom: 0 })}
    </Box>
  )
}

function Hero() {
  const { t } = useI18n()
  const navigate = useNavigate()
  const { area } = useDeliveryArea()
  return (
    <Box sx={{ bgcolor: color.lam, color: '#fff' }}>
      <Box sx={{ ...wrap, py: { xs: 4, md: 5 }, display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1.15fr) minmax(0, 1fr)' }, alignItems: 'center', gap: 4 }}>
        <Box className="hero-in" sx={{ display: 'grid', gap: 2.5 }}>
          <Typography variant="h1" component="h1" sx={{ color: '#fff', maxWidth: 640 }}>{t('Đói thì alo. Bữa nóng giao tới tận cửa.')}</Typography>
          <Typography sx={{ color: 'rgba(255,255,255,.86)', maxWidth: 520, fontSize: '1.0625rem' }}>
            {t('Chọn khu vực của bạn, mình hiện những quán giao tới được kèm phí giao tính theo khoảng cách.')}
          </Typography>
          <Box
            component="form" role="search" aria-label={t('Tìm quán hoặc món')}
            onSubmit={(e) => { e.preventDefault(); const q = String(new FormData(e.currentTarget).get('q') ?? '').trim(); navigate(`/tim-kiem${q ? `?q=${encodeURIComponent(q)}` : ''}`) }}
            sx={{ bgcolor: '#fff', borderRadius: { xs: '14px', md: 999 }, p: 0.75, display: 'flex', flexDirection: { xs: 'column', md: 'row' }, gap: 0.75, alignItems: { md: 'center' }, maxWidth: 640, color: color.muc }}
          >
            <Box sx={{ flexShrink: 0, '& > button': { width: { xs: '100%', md: 'auto' }, justifyContent: { xs: 'flex-start', md: 'center' } } }}><AreaPicker /></Box>
            <Box component="input" name="q" type="search" placeholder={t('Bạn muốn ăn gì?')} aria-label={t('Bạn muốn ăn gì?')} autoComplete="off"
              sx={{ flexGrow: 1, minWidth: 0, border: 0, outline: 'none', font: 'inherit', fontSize: '1rem', px: 1.5, height: 44, bgcolor: { xs: color.su, md: 'transparent' }, color: 'inherit', '&:focus-visible': { boxShadow: 'none' }, '&::placeholder': { color: color.mucNhat, opacity: 1 }, borderRadius: { xs: '10px', md: 999 } }} />
            <Button type="submit" variant="contained" color="secondary" size="large" startIcon={<SearchOutlined />} sx={{ borderRadius: { xs: '10px', md: 999 }, flexShrink: 0 }}>{t('Tìm món')}</Button>
          </Box>
          {!area && <Typography variant="body2" sx={{ color: 'rgba(255,255,255,.8)' }}>{t('Chưa chọn khu vực nên chưa tính được phí giao. Bấm vào ô khu vực ở trên để chọn.')}</Typography>}
        </Box>
        <HeroArt />
      </Box>
    </Box>
  )
}

function CuisineRow() {
  const { t } = useI18n()
  return (
    <Box component="section" aria-labelledby="cuisine-h" sx={{ ...wrap, pt: 4 }}>
      <Typography id="cuisine-h" variant="h4" component="h2" sx={{ mb: 1.5 }}>{t('Bạn thèm món gì?')}</Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid',
        gridTemplateColumns: { xs: 'repeat(2, minmax(0,1fr))', sm: 'repeat(4, minmax(0,1fr))' },
        columnGap: { xs: 1.5, md: 3 }, rowGap: 2.5 }}>
        {CUISINES.map((c, i) => (
          <Box component="li" key={c.key}>
            <Box component={RouterLink} to={`/tim-kiem?cuisine=${c.key}`}
              sx={{ display: 'block', textDecoration: 'none', color: 'inherit', '&:hover': { color: color.lam },
                '@media (prefers-reduced-motion: no-preference)': { '& img': { transition: 'transform .25s' }, '&:hover img': { transform: 'scale(1.04)' } } }}>
              <Box sx={{ aspectRatio: '16 / 9', borderRadius: '10px', overflow: 'hidden' }}>
                <DishArt kind={c.key} seed={i + 2} />
              </Box>
              <Typography sx={{ fontWeight: 700, mt: 1 }}>{t(c.label)}</Typography>
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  )
}

function Promos() {
  const { t } = useI18n()
  const q = usePromotions()
  const toast = useToast()
  if (!q.data?.length) return null
  const copy = async (code: string) => {
    try { await navigator.clipboard.writeText(code); toast.success(t('Đã chép mã {{code}}. Dán vào bước đặt hàng.', { code })) } catch { toast.info(t('Mã của bạn: {{code}}', { code })) }
  }
  return (
    <Box component="section" aria-labelledby="promo-h" sx={{ ...wrap, pt: 5 }}>
      <Typography id="promo-h" variant="h4" component="h2" sx={{ mb: 1.5 }}>{t('Mã giảm giá đang chạy')}</Typography>
      <Box component="ul" sx={{ listStyle: 'none', m: 0, p: { xs: 0.5, md: 0 }, mx: { xs: -0.5, md: 0 }, display: { xs: 'flex', md: 'grid' }, gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 1.5, overflowX: { xs: 'auto', md: 'visible' } }}>
        {q.data.map((p) => (
          <Box component="li" key={p.code} sx={{ flex: { xs: '0 0 auto', md: 'initial' }, width: { xs: 280, md: 'auto' }, bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: '14px', p: 1.75, display: 'grid', gap: 0.5 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
              <Typography className="tnum" sx={{ fontFamily: 'var(--mui-typography-h1-fontFamily)', fontWeight: 800, fontSize: '1.25rem', color: color.ot, border: `2px dashed ${color.ot}`, borderRadius: '8px', px: 1.25, py: 0.25, letterSpacing: '.02em' }}>{p.code}</Typography>
              <Button size="small" startIcon={<ContentCopyOutlined fontSize="small" />} onClick={() => copy(p.code)} aria-label={t('Chép mã {{code}}', { code: p.code })}>{t('Chép mã')}</Button>
            </Box>
            <Typography sx={{ fontWeight: 600 }}>{translateText(p.description)}</Typography>
            <Typography variant="caption" color="text.secondary">{t('Dùng được tới {{date}}.', { date: formatDate(p.expiresAt) })}</Typography>
          </Box>
        ))}
      </Box>
    </Box>
  )
}

function Section({ id, title, hint, to, children }: { id: string; title: string; hint?: string; to?: string; children: React.ReactNode }) {
  const { t } = useI18n()
  return (
    <Box component="section" aria-labelledby={id} sx={{ ...wrap, pt: 5 }}>
      <Box sx={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 2, mb: 1.5 }}>
        <Box>
          <Typography id={id} variant="h4" component="h2">{title}</Typography>
          {hint && <Typography variant="body2" color="text.secondary">{hint}</Typography>}
        </Box>
        {to && <Button component={RouterLink} to={to} size="small">{t('Xem tất cả')}</Button>}
      </Box>
      {children}
    </Box>
  )
}

export default function HomePage() {
  const { t } = useI18n()
  useTitle(null)
  const { area, areaId } = useDeliveryArea()
  const all = useRestaurants({ deliverAreaId: areaId ?? undefined, sort: areaId ? 'distance' : 'rating', pageSize: 12 })
  const open = useRestaurants({ deliverAreaId: areaId ?? undefined, openNow: true, pageSize: 1 })
  const openCount = open.data?.total
  const hint = openCount === undefined ? undefined
    : openCount === 0 ? t('Giờ này các quán đang đóng cửa. Bạn vẫn xem được thực đơn, giờ mở cửa ghi trên từng quán.')
      : area ? t('{{count}} quán đang mở, xếp theo khoảng cách tới {{area}}.', { count: openCount, area: t(area.name) })
        : t('{{count}} quán đang mở, chọn khu vực để xem khoảng cách và phí giao.', { count: openCount })
  return (
    <>
      <Hero />
      <Box sx={{ bgcolor: color.trang, pb: 4 }}><CuisineRow /></Box>
      <Promos />
      <Section id="near-h" title={area ? t('Quán quanh {{area}}', { area: t(area.name) }) : t('Quán trên Đói Thì Alo')} hint={hint} to="/tim-kiem">
        <QueryBoundary query={all} isEmpty={(d) => d.items.length === 0} skeleton={<ListSkeleton rows={2} height={240} />}
          empty={<EmptyState title={t('Chưa có quán nào')} hint={t('Quán mới sẽ hiện ở đây sau khi được duyệt.')} />}>
          {(d) => <RestaurantGrid items={d.items} />}
        </QueryBoundary>
      </Section>
      <Box sx={{ ...wrap, py: 3, fontSize: 13, color: 'text.secondary' }}>
        <a href="/food/credits.html" style={{ color: 'inherit' }}>{t('Ảnh minh họa món ăn · Nguồn và tác giả')}</a>
      </Box>
    </>
  )
}
