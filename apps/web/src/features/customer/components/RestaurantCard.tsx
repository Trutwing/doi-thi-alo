import { Box, Chip, Typography } from '@mui/material'
import type { RestaurantCard as Card } from '@dta/shared'
import { CUISINES } from '@dta/shared'
import { Link as RouterLink } from 'react-router-dom'
import { DishArt, artTint } from '../../../components/DishArt'
import { RatingBadge } from '../../../components/Bits'
import { useI18n } from '../../../i18n'
import { color } from '../../../theme/tokens'
import { formatKm, formatVnd } from '../../../lib/format'

const cuisineLabel = (k: string) => CUISINES.find((c) => c.key === k)?.label ?? k

/**
 * Thẻ quán. Cả thẻ là một liên kết (một điểm bấm, một điểm dừng bàn phím).
 * Quán ngoài vùng giao hoặc đang đóng cửa mờ đi nhưng vẫn bấm vào xem được thực đơn.
 */
export function RestaurantCard({ r, level = 3 }: { r: Card; level?: 2 | 3 }) {
  const { t } = useI18n()
  const out = r.deliverable === false
  const muted = !r.isOpenNow
  return (
    <Box
      component={RouterLink} to={`/quan/${r.id}`}
      sx={{
        display: 'flex', flexDirection: 'column', textDecoration: 'none', color: 'inherit', bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: '10px', overflow: 'hidden',
        transition: 'transform .18s ease, border-color .18s ease', '&:hover': { transform: 'translateY(-2px)', borderColor: color.lam },
        '@media (prefers-reduced-motion: reduce)': { '&:hover': { transform: 'none' } },
      }}
    >
      <Box sx={{ position: 'relative', aspectRatio: '16 / 9', overflow: 'hidden', bgcolor: artTint(r.cuisine), filter: muted ? 'grayscale(.3)' : 'none', opacity: muted ? 0.85 : 1 }}>
        <DishArt kind={r.cuisine} seed={r.artSeed} />
      </Box>
      <Box sx={{ p: 1.75, display: 'grid', gap: 0.75, flexGrow: 1, alignContent: 'start' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
          <Typography variant="h6" component={level === 2 ? 'h2' : 'h3'} sx={{ lineHeight: 1.25 }}>{r.name}</Typography>
          <Chip size="small" label={r.isOpenNow ? t('Đang mở') : t('Đã đóng')} sx={{ flexShrink: 0, fontWeight: 700, color: r.isOpenNow ? color.laDua : color.mucNhat, bgcolor: r.isOpenNow ? color.laNhat : '#E8ECF3' }} />
        </Box>
        <Typography variant="body2" color="text.secondary" noWrap>{t(cuisineLabel(r.cuisine))} · {t(r.areaName)}</Typography>
        <RatingBadge rating={r.rating} count={r.ratingCount} />
        <Typography variant="body2" className="tnum" sx={{ color: out ? color.ot : 'text.primary', fontWeight: out ? 600 : 500 }}>
          {r.deliverable === null
            ? t('Chuẩn bị khoảng {{n}} phút', { n: r.prepMinutes })
            : out
              ? t('Ngoài vùng giao ({{km}}, tối đa {{max}} km)', { km: formatKm(r.distanceKm ?? 0), max: r.deliveryRadiusKm })
              : t('{{km}} · phí giao {{fee}} · khoảng {{n}} phút', { km: formatKm(r.distanceKm ?? 0), fee: formatVnd(r.deliveryFee ?? 0), n: r.prepMinutes })}
        </Typography>
        {r.matchedDishes && r.matchedDishes.length > 0 && (
          <Typography variant="caption" color="text.secondary" sx={{ borderTop: `1px dashed ${color.vien}`, pt: 0.75 }}>
            {t('Có món: {{dishes}}', { dishes: r.matchedDishes.slice(0, 2).map((d) => `${d.name} (${formatVnd(d.price)})`).join(', ') })}
          </Typography>
        )}
      </Box>
    </Box>
  )
}

export function RestaurantGrid({ items, level = 3 }: { items: Card[]; level?: 2 | 3 }) {
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: { xs: 2, md: 3 }, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)', lg: 'repeat(4, 1fr)' } }}>
      {items.map((r) => <Box component="li" key={r.id} sx={{ display: 'flex', '& > a': { flexGrow: 1 } }}><RestaurantCard r={r} level={level} /></Box>)}
    </Box>
  )
}
