import { Alert, Box, Button, CircularProgress, Skeleton, Stack, Typography } from '@mui/material'
import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'

import { t } from '../i18n'
export const PageLoading = ({ label = t('Đang tải…') }: { label?: string }) => (
  <Box role="status" sx={{ display: 'grid', placeItems: 'center', minHeight: '40vh', gap: 1.5, color: 'text.secondary' }}>
    <CircularProgress size={28} aria-label={label} />
    <Typography variant="body2">{label}</Typography>
  </Box>
)

/** Trạng thái trống: nói rõ chuyện gì đang xảy ra và việc nên làm tiếp theo. */
export function EmptyState({ title, hint, action, as = 'p' }: { title: string; hint?: string; action?: ReactNode; as?: 'p' | 'h1' | 'h2' }) {
  return (
    <Box sx={{ textAlign: 'center', py: 6, px: 2 }}>
      <Typography variant="h5" component={as} sx={{ mb: 0.75 }}>{title}</Typography>
      {hint ? <Typography color="text.secondary" sx={{ maxWidth: 420, mx: 'auto', mb: action ? 2 : 0, textWrap: 'pretty' }}>{hint}</Typography> : null}
      {action}
    </Box>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  const message = error instanceof Error ? error.message : t('Có lỗi xảy ra. Bạn thử lại sau ít phút nhé.')
  return (
    <Alert severity="error" sx={{ my: 2 }} action={onRetry ? <Button color="inherit" size="small" onClick={onRetry}>{t('Thử lại')}</Button> : undefined}>
      {message}
    </Alert>
  )
}

export const ListSkeleton = ({ rows = 4, height = 72 }: { rows?: number; height?: number }) => (
  <Stack spacing={1.5} aria-hidden="true">
    {Array.from({ length: rows }, (_, i) => <Skeleton key={i} variant="rounded" height={height} />)}
  </Stack>
)

/** Gom ba trạng thái tải, lỗi, trống của một truy vấn vào một chỗ. */
export function QueryBoundary<T>({ query, children, empty, isEmpty, skeleton }: {
  query: UseQueryResult<T>
  children: (data: T) => ReactNode
  empty?: ReactNode
  isEmpty?: (data: T) => boolean
  skeleton?: ReactNode
}) {
  if (query.isLoading) return <>{skeleton ?? <ListSkeleton />}</>
  if (query.isError) return <ErrorState error={query.error} onRetry={() => query.refetch()} />
  if (query.data === undefined) return null
  if (isEmpty?.(query.data)) return <>{empty}</>
  return <>{children(query.data)}</>
}
