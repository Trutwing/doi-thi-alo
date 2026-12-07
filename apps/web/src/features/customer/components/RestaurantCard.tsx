import { Box, Chip, Typography } from '@mui/material'
import type { RestaurantCard as Card } from '@dta/shared'
import { CUISINES } from '@dta/shared'
import { Link as RouterLink } from 'react-router-dom'
import { DishArt, artTint } from '../../../components/DishArt'
import { RatingBadge } from '../../../components/Bits'
import { color } from '../../../theme/tokens'
import { formatKm, formatVnd } from '../../../lib/format'

const cuisineLabel = (k: string) => CUISINES.find((c) => c.key === k)?.label ?? k

/**
 * Thẻ quán. Cả thẻ là một liên kết (một điểm bấm, một điểm dừng bàn phím).
 * Quán ngoài vùng giao hoặc đang đóng cửa mờ đi nhưng vẫn bấm vào xem được thực đơn.
 */
export function RestaurantCard({ r, level = 3 }: { r: Card; level?: 2 | 3 }) {
  const out = r.deliverable === false
  const muted = out || !r.isOpenNow
  return (
    <Box
      component={RouterLink} to={`/quan/${r.id}`}
      sx={{
        display: 'flex', flexDirection: 'column', textDecoration: 'none', color: 'inherit', bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: '14px', overflow: 'hidden',
        transition: 'transform .18s ease, border-color .18s ease', '&:hover': { transform: 'translateY(-2px)', borderColor: color.lam },
        '@media (prefers-reduced-motion: reduce)': { '&:hover': { transform: 'none' } },
      }}
    >
      <Box sx={{ position: 'relative', aspectRatio: '16 / 9', bgcolor: artTint(r.cuisine), filter: muted ? 'grayscale(.55)' : 'none', opacity: muted ? 0.85 : 1 }}>
        <DishArt kind={r.cuisine} seed={r.artSeed} />
      </Box>
      <Box sx={{ p: 1.75, display: 'grid', gap: 0.75, flexGrow: 1, alignContent: 'start' }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
          <Typography variant="h6" component={level === 2 ? 'h2' : 'h3'} sx={{ lineHeight: 1.25 }}>{r.name}</Typography>
          <Chip size="small" label={r.isOpenNow ? 'Đang mở' : 'Đã đóng'} sx={{ flexShrink: 0, fontWeight: 700, color: r.isOpenNow ? color.laDua : color.mucNhat, bgcolor: r.isOpenNow ? color.laNhat : '#E8ECF3' }} />
        </Box>
        <Typography variant="body2" color="text.secondary" noWrap>{cuisineLabel(r.cuisine)} · {r.areaName}</Typography>
        <RatingBadge rating={r.rating} count={r.ratingCount} />
        <Typography variant="body2" className="tnum" sx={{ color: out ? color.ot : 'text.primary', fontWeight: out ? 600 : 500 }}>
          {r.deliverable === null
            ? `Chuẩn bị khoảng ${r.prepMinutes} phút`
            : out
              ? `Ngoài vùng giao (${formatKm(r.distanceKm ?? 0)}, tối đa ${r.deliveryRadiusKm} km)`
              : `${formatKm(r.distanceKm ?? 0)} · phí giao ${formatVnd(r.deliveryFee ?? 0)} · khoảng ${r.prepMinutes} phút`}
        </Typography>
        {r.matchedDishes && r.matchedDishes.length > 0 && (
          <Typography variant="caption" color="text.secondary" sx={{ borderTop: `1px dashed ${color.vien}`, pt: 0.75 }}>
            Có món: {r.matchedDishes.slice(0, 2).map((d) => `${d.name} (${formatVnd(d.price)})`).join(', ')}
          </Typography>
        )}
      </Box>
    </Box>
  )
}

export function RestaurantGrid({ items, level = 3 }: { items: Card[]; level?: 2 | 3 }) {
  return (
    <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', md: 'repeat(3, 1fr)', lg: 'repeat(4, 1fr)' } }}>
      {items.map((r) => <Box component="li" key={r.id} sx={{ display: 'flex', '& > a': { flexGrow: 1 } }}><RestaurantCard r={r} level={level} /></Box>)}
    </Box>
  )
}
