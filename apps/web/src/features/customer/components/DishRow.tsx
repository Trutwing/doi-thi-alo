import { Box, Button, Typography } from '@mui/material'
import type { Dish } from '@dta/shared'
import { DishArt, artTint } from '../../../components/DishArt'
import { RatingBadge } from '../../../components/Bits'
import { useI18n } from '../../../i18n'
import { formatVnd } from '../../../lib/format'
import { color } from '../../../theme/tokens'
import { Stepper } from './CartTicket'

/** Một món trong thực đơn. Chưa có trong giỏ: nút Thêm; đã có: bộ tăng giảm ngay tại chỗ. */
export function DishRow({ dish, quantity, canOrder, blockedReason, onAdd, onQuantity }: {
  dish: Dish; quantity: number; canOrder: boolean; blockedReason?: string; onAdd: () => void; onQuantity: (n: number) => void
}) {
  const { t } = useI18n()
  const soldOut = !dish.isAvailable
  const disabled = soldOut || !canOrder
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 104px', gap: 2, py: 2, borderBottom: `1px solid ${color.vien}` }}>
      <Box sx={{ minWidth: 0, display: 'grid', gap: 0.5, alignContent: 'start' }}>
        <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700, color: soldOut ? 'text.secondary' : 'text.primary' }}>{dish.name}</Typography>
        {dish.description && <Typography variant="body2" color="text.secondary" sx={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{dish.description}</Typography>}
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap', mt: 0.25 }}>
          <Typography className="tnum" sx={{ fontWeight: 800, color: soldOut ? 'text.secondary' : 'text.primary' }}>{formatVnd(dish.price)}</Typography>
          {dish.ratingCount > 0 && <RatingBadge rating={dish.rating} count={dish.ratingCount} />}
          {soldOut && <Typography variant="caption" sx={{ color: color.ot, fontWeight: 700 }}>{t('Hết món')}</Typography>}
        </Box>
      </Box>
      <Box sx={{ position: 'relative', alignSelf: 'start' }}>
        <Box sx={{ width: 104, height: 104, borderRadius: '12px', overflow: 'hidden', bgcolor: artTint(dish.artKind), filter: soldOut ? 'grayscale(.8)' : 'none', opacity: soldOut ? 0.6 : 1 }}><DishArt kind={dish.artKind} seed={dish.artSeed} /></Box>
        <Box sx={{ position: 'absolute', left: '50%', bottom: -16, transform: 'translateX(-50%)' }}>
          {quantity > 0 ? (
            <Stepper value={quantity} onChange={onQuantity} name={dish.name} />
          ) : (
            <Button variant="outlined" size="small" disabled={disabled} onClick={onAdd} aria-label={t('Thêm {{name}} vào giỏ', { name: dish.name })} title={disabled ? blockedReason : undefined} sx={{ bgcolor: color.trang, borderRadius: 999, minWidth: 76, borderColor: color.lam, '&:hover': { bgcolor: color.lamNhat } }}>{t('Thêm')}</Button>
          )}
        </Box>
      </Box>
    </Box>
  )
}
