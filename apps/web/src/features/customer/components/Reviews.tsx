import { Box, Button, LinearProgress, Rating, Typography } from '@mui/material'
import type { RestaurantDetail } from '@dta/shared'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { api, qk } from '../../../api/client'
import { ErrorState } from '../../../components/States'
import { useI18n } from '../../../i18n'
import { formatRating, timeAgo } from '../../../lib/format'
import { color } from '../../../theme/tokens'

export function Reviews({ restaurant }: { restaurant: RestaurantDetail }) {
  const { t } = useI18n()
  const [page, setPage] = useState(1)
  const q = useQuery({ queryKey: qk.reviews(restaurant.id, page), queryFn: () => api.catalog.reviews(restaurant.id, page) })
  const total = restaurant.ratingCount
  const dist = restaurant.ratingDistribution

  return (
    <Box component="section" aria-labelledby="reviews-h" sx={{ pt: 4 }}>
      <Typography id="reviews-h" variant="h4" component="h2" sx={{ mb: 2 }}>{t('Khách nói gì về quán')}</Typography>
      {total === 0 ? (
        <Typography color="text.secondary">{t('Chưa có đánh giá. Đơn đầu tiên giao xong, bạn sẽ là người đánh giá đầu tiên.')}</Typography>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '180px 1fr' }, gap: 3, alignItems: 'center', mb: 3 }}>
          <Box>
            <Typography className="tnum" sx={{ fontFamily: 'var(--mui-typography-h1-fontFamily)', fontWeight: 800, fontSize: '3rem', lineHeight: 1 }}>{formatRating(restaurant.rating)}</Typography>
            <Rating value={restaurant.rating ?? 0} precision={0.1} readOnly size="small" sx={{ color: color.nghe, my: 0.5 }} aria-label={t('Điểm {{score}} trên 5', { score: formatRating(restaurant.rating) })} />
            <Typography variant="body2" color="text.secondary">{t('{{count}} đánh giá', { count: total })}</Typography>
          </Box>
          <Box component="dl" sx={{ m: 0, display: 'grid', gap: 0.75 }}>
            {(['5', '4', '3', '2', '1'] as const).map((s) => (
              <Box key={s} sx={{ display: 'grid', gridTemplateColumns: '48px 1fr 36px', alignItems: 'center', gap: 1 }}>
                <Typography component="dt" variant="body2" className="tnum">{t('{{count}} sao', { count: Number(s) })}</Typography>
                <Box component="dd" sx={{ m: 0 }}><LinearProgress variant="determinate" value={total ? (dist[s] / total) * 100 : 0} aria-label={t('{{count}} đánh giá {{stars}} sao', { count: dist[s], stars: s })} sx={{ height: 8, borderRadius: 4, bgcolor: color.su, '& .MuiLinearProgress-bar': { bgcolor: color.nghe, borderRadius: 4 } }} /></Box>
                <Typography component="dd" variant="body2" className="tnum" color="text.secondary" sx={{ textAlign: 'right', m: 0 }}>{dist[s]}</Typography>
              </Box>
            ))}
          </Box>
        </Box>
      )}
      {q.isError ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0 }}>
          {(q.data?.items ?? []).map((r) => (
            <Box component="li" key={r.id} sx={{ py: 1.75, borderTop: `1px solid ${color.vien}` }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, flexWrap: 'wrap' }}>
                <Typography sx={{ fontWeight: 700 }}>{r.customerName}</Typography>
                <Rating value={r.rating} readOnly size="small" sx={{ color: color.nghe }} aria-label={t('{{count}} sao', { count: r.rating })} />
                <Typography variant="caption" color="text.secondary">{timeAgo(r.createdAt)}</Typography>
              </Box>
              {r.comment && <Typography sx={{ mt: 0.5 }}>{r.comment}</Typography>}
              {r.dishRatings.length > 0 && (
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                  {t('Món đã ăn: {{dishes}}', { dishes: r.dishRatings.map((d) => `${d.dishName} (${t('{{count}} sao', { count: d.rating })})`).join(', ') })}
                </Typography>
              )}
            </Box>
          ))}
        </Box>
      )}
      {q.data && q.data.total > page * q.data.pageSize && <Button onClick={() => setPage((p) => p + 1)} sx={{ mt: 1 }}>{t('Xem đánh giá tiếp theo')}</Button>}
      {page > 1 && <Button color="inherit" onClick={() => setPage(1)} sx={{ mt: 1, ml: 1 }}>{t('Về đầu danh sách')}</Button>}
    </Box>
  )
}
