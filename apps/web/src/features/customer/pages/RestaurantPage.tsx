import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Typography } from '@mui/material'
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined'
import PlaceOutlined from '@mui/icons-material/PlaceOutlined'
import ShoppingBagOutlined from '@mui/icons-material/ShoppingBagOutlined'
import { CUISINES, type Dish, type RestaurantDetail } from '@dta/shared'
import { useQuery } from '@tanstack/react-query'
import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { api, ApiError, qk } from '../../../api/client'
import { useCart } from '../../../cart/CartProvider'
import { DishArt, artTint } from '../../../components/DishArt'
import { RatingBadge } from '../../../components/Bits'
import { EmptyState, ErrorState, PageLoading } from '../../../components/States'
import { useI18n, localAddress } from '../../../i18n'
import { useDeliveryArea } from '../../../location/LocationProvider'
import { formatKm, formatVnd } from '../../../lib/format'
import { color } from '../../../theme/tokens'
import { AreaPicker } from '../components/AreaPicker'
import { CartDrawer } from '../components/CartDrawer'
import { CartTicket } from '../components/CartTicket'
import { DishRow } from '../components/DishRow'
import { Reviews } from '../components/Reviews'
import { useTitle } from '../hooks'

const wrap = { maxWidth: 1320, mx: 'auto', px: { xs: 2, md: 4 } } as const

function Header({ r }: { r: RestaurantDetail }) {
  const { t } = useI18n()
  const { area } = useDeliveryArea()
  const cuisineName = CUISINES.find((c) => c.key === r.cuisine)?.label
  const out = r.deliverable === false
  return (
    <Box sx={{ bgcolor: color.trang, borderBottom: `1px solid ${color.vien}` }}>
      <Box sx={{ ...wrap, py: { xs: 2.5, md: 4 }, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '280px 1fr' }, gap: { xs: 2, md: 4 }, alignItems: 'center' }}>
        <Box sx={{ aspectRatio: { xs: '16 / 7', md: '4 / 3' }, borderRadius: '14px', overflow: 'hidden', bgcolor: artTint(r.cuisine), border: `1px solid ${color.vien}` }}><DishArt kind={r.cuisine} seed={r.artSeed} /></Box>
        <Box sx={{ display: 'grid', gap: 1.25, minWidth: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
            <Typography variant="h1" component="h1" sx={{ fontSize: { xs: '1.75rem', md: '2.5rem' } }}>{r.name}</Typography>
            <Chip label={r.isOpenNow ? t('Đang mở') : t('Đã đóng')} sx={{ fontWeight: 700, color: r.isOpenNow ? color.laDua : color.mucNhat, bgcolor: r.isOpenNow ? color.laNhat : '#E8ECF3' }} />
          </Box>
          {r.description && <Typography color="text.secondary" sx={{ maxWidth: 640 }}>{r.description}</Typography>}
          <Box sx={{ display: 'flex', gap: { xs: 1.5, md: 3 }, flexWrap: 'wrap', alignItems: 'center' }}>
            <RatingBadge rating={r.rating} count={r.ratingCount} />
            <Typography variant="body2" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}><PlaceOutlined fontSize="small" />{localAddress(r.street)}, {t(r.areaName)}</Typography>
            <Typography variant="body2" className="tnum" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}><AccessTimeOutlined fontSize="small" />{r.openTime} {t('đến')} {r.closeTime}</Typography>
            <Typography variant="body2" color="text.secondary">{t('{{cuisine}} · chuẩn bị khoảng {{n}} phút', { cuisine: cuisineName ? t(cuisineName) : '', n: r.prepMinutes })}</Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center', flexWrap: 'wrap', pt: 0.5 }}>
            {area ? (
              out ? (
                <Alert severity="error" sx={{ py: 0 }}>{t('Quán cách {{km}}, chỉ giao trong bán kính {{radius}} km nên chưa giao tới {{area}}.', { km: formatKm(r.distanceKm ?? 0), radius: r.deliveryRadiusKm, area: t(area.name) })}</Alert>
              ) : (
                <Typography className="tnum" sx={{ fontWeight: 600 }}>{t('Giao tới {{area}}: {{km}}, phí giao {{fee}}', { area: t(area.name), km: formatKm(r.distanceKm ?? 0), fee: formatVnd(r.deliveryFee ?? 0) })}</Typography>
              )
            ) : <Typography variant="body2" color="text.secondary">{t('Chọn khu vực để biết phí giao:')}</Typography>}
            <AreaPicker compact />
          </Box>
        </Box>
      </Box>
    </Box>
  )
}

export default function RestaurantPage() {
  const { t } = useI18n()
  const id = Number(useParams().id)
  const { areaId } = useDeliveryArea()
  const cart = useCart()
  const q = useQuery({ queryKey: qk.restaurant(id, areaId ?? undefined), queryFn: () => api.catalog.restaurant(id, areaId ?? undefined), enabled: Number.isFinite(id) })
  const r = q.data
  useTitle(r?.name)
  const [conflict, setConflict] = useState<Dish | null>(null)
  const [cartOpen, setCartOpen] = useState(false)
  const [active, setActive] = useState<number | null>(null)
  const sections = useRef(new Map<number, HTMLElement>())

  useEffect(() => {
    if (!r) return
    const obs = new IntersectionObserver((entries) => {
      const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0]
      if (hit) setActive(Number((hit.target as HTMLElement).dataset.cat))
    }, { rootMargin: '-130px 0px -65% 0px' })
    sections.current.forEach((el) => obs.observe(el))
    return () => obs.disconnect()
  }, [r])

  if (q.isLoading) return <Box sx={wrap}><PageLoading label={t('Đang mở thực đơn…')} /></Box>
  if (q.isError) {
    const gone = q.error instanceof ApiError && q.error.status === 404
    return <Box sx={wrap}>{gone ? <EmptyState title={t('Không tìm thấy quán này')} hint={t('Quán có thể đã ngừng bán hoặc chưa được duyệt.')} action={<Button href="/" variant="outlined">{t('Về trang chủ')}</Button>} /> : <ErrorState error={q.error} onRetry={() => q.refetch()} />}</Box>
  }
  if (!r) return null

  const blocked = !r.isOpenNow ? t('Quán đang đóng cửa, mở lúc {{time}}.', { time: r.openTime }) : r.deliverable === false ? t('Quán chưa giao tới khu vực của bạn.') : undefined
  const canOrder = !blocked
  const menu = r.menu.filter((c) => c.dishes.length > 0)
  const add = (d: Dish) => {
    const line = { dishId: d.id, name: d.name, price: d.price, artKind: d.artKind, artSeed: d.artSeed }
    if (cart.add({ id: r.id, name: r.name }, line) === 'other-restaurant') setConflict(d)
  }
  const mine = cart.restaurantId === r.id

  return (
    <>
      <Header r={r} />
      {blocked && <Box sx={{ ...wrap, pt: 2 }}><Alert severity="warning">{blocked} {t('Bạn vẫn xem được thực đơn.')}</Alert></Box>}
      <Box sx={{ ...wrap, display: 'grid', gridTemplateColumns: { xs: '1fr', md: 'minmax(0, 1fr) 380px' }, gap: 4, alignItems: 'start', pt: 1 }}>
        <Box sx={{ minWidth: 0 }}>
          <Box component="nav" aria-label={t('Danh mục món')} sx={{ position: 'sticky', top: { xs: 60, md: 68 }, zIndex: 5, bgcolor: color.su, py: 1.25, mx: { xs: -2, md: 0 }, px: { xs: 2, md: 0 }, display: 'flex', gap: 1, overflowX: 'auto' }}>
            {menu.map((c) => (
              <Chip key={c.id} component="a" href={`#cat-${c.id}`} clickable label={c.name}
                onClick={(e) => { e.preventDefault(); document.getElementById(`cat-${c.id}`)?.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); setActive(c.id) }}
                color={active === c.id ? 'primary' : 'default'} variant={active === c.id ? 'filled' : 'outlined'} sx={{ flexShrink: 0 }} aria-current={active === c.id ? 'true' : undefined} />
            ))}
          </Box>
          {menu.length === 0 && <EmptyState title={t('Quán chưa đăng món nào')} hint={t('Bạn quay lại sau, hoặc xem các quán khác.')} />}
          {menu.map((c) => (
            <Box component="section" key={c.id} id={`cat-${c.id}`} data-cat={c.id} ref={(el: HTMLElement | null) => { if (el) sections.current.set(c.id, el); else sections.current.delete(c.id) }} aria-labelledby={`cat-h-${c.id}`} sx={{ pt: 3, scrollMarginTop: { xs: 120, md: 128 } }}>
              <Typography id={`cat-h-${c.id}`} variant="h4" component="h2">{c.name}</Typography>
              {c.dishes.map((d) => (
                <DishRow key={d.id} dish={d} quantity={mine ? cart.quantityOf(d.id) : 0} canOrder={canOrder} blockedReason={blocked} onAdd={() => add(d)} onQuantity={(n) => cart.setQuantity(d.id, n)} />
              ))}
            </Box>
          ))}
          <Reviews restaurant={r} />
        </Box>
        <Box sx={{ display: { xs: 'none', md: 'block' }, position: 'sticky', top: 92, pt: 2 }}><CartTicket /></Box>
      </Box>

      {cart.count > 0 && (
        <Box sx={{ display: { xs: 'block', md: 'none' }, position: 'fixed', left: 12, right: 12, bottom: 'calc(76px + env(safe-area-inset-bottom))', zIndex: 1050 }}>
          <Button fullWidth variant="contained" color="secondary" size="large" onClick={() => setCartOpen(true)} startIcon={<ShoppingBagOutlined />} sx={{ justifyContent: 'space-between', boxShadow: '0 8px 20px rgba(20,33,61,.25)' }}>
            <span>{t('Xem giỏ ({{count}} món)', { count: cart.count })}</span><span className="tnum">{formatVnd(cart.subtotal)}</span>
          </Button>
        </Box>
      )}
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />

      <Dialog open={!!conflict} onClose={() => setConflict(null)} maxWidth="xs" fullWidth aria-labelledby="conflict-title">
        <DialogTitle id="conflict-title">{t('Đổi sang giỏ của quán này?')}</DialogTitle>
        <DialogContent><DialogContentText>{t('Giỏ của bạn đang có món từ {{restaurant}}. Mỗi đơn chỉ đặt từ một quán, nên mình cần bỏ giỏ cũ để thêm {{dish}}.', { restaurant: cart.restaurantName ?? '', dish: conflict?.name ?? '' })}</DialogContentText></DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setConflict(null)}>{t('Giữ giỏ cũ')}</Button>
          <Button variant="contained" onClick={() => { if (conflict) cart.replaceWith({ id: r.id, name: r.name }, { dishId: conflict.id, name: conflict.name, price: conflict.price, artKind: conflict.artKind, artSeed: conflict.artSeed }); setConflict(null) }}>{t('Bỏ giỏ cũ, thêm món này')}</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
