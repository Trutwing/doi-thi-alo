import { Box, Button, Chip, FormControlLabel, IconButton, List, ListItemButton, ListItemText, Skeleton, Switch, Tooltip, Typography } from '@mui/material'
import AddOutlined from '@mui/icons-material/AddOutlined'
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import type { Dish, MenuCategory } from '@dta/shared'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { api, qk } from '../../../api/client'
import { ConfirmDialog } from '../../../components/Dialogs'
import { DishArt } from '../../../components/DishArt'
import { EmptyState, QueryBoundary } from '../../../components/States'
import { useToast } from '../../../components/Toast'
import { formatVnd } from '../../../lib/format'
import { color, radius } from '../../../theme/tokens'
import { CategoryDialog } from '../components/CategoryDialog'
import { DishDialog } from '../components/DishDialog'
import { PageHeader } from '../components/PageHeader'
import { useMyMenu, useMyRestaurant } from '../hooks'

import { t } from '../../../i18n'
function DishRow({ dish, first, onToggle, onEdit, onDelete }: {
  dish: Dish; first: boolean; onToggle: (on: boolean) => void; onEdit: () => void; onDelete: () => void
}) {
  const dim = dish.isAvailable ? 1 : 0.5
  return (
    <Box
      component="li"
      sx={{
        display: 'grid', columnGap: 2, rowGap: 1, alignItems: 'center', p: 2, borderTop: first ? 0 : `1px solid ${color.vien}`,
        gridTemplateColumns: { xs: '64px minmax(0, 1fr)', sm: '76px minmax(0, 1fr) auto' },
        gridTemplateAreas: { xs: '"art main" "ctl ctl"', sm: '"art main ctl"' },
      }}
    >
      <Box sx={{ gridArea: 'art', aspectRatio: '4 / 3', borderRadius: `${radius.sm}px`, overflow: 'hidden', border: `1px solid ${color.vien}`, opacity: dim }}>
        <DishArt kind={dish.artKind} seed={dish.artSeed} />
      </Box>
      <Box sx={{ gridArea: 'main', minWidth: 0, opacity: dim }}>
        <Typography sx={{ fontWeight: 700 }} noWrap>{dish.name}</Typography>
        <Typography variant="body2" color="text.secondary" noWrap>{dish.description || t('Chưa có mô tả')}</Typography>
        <Typography className="tnum" sx={{ fontWeight: 700, mt: 0.25 }}>{formatVnd(dish.price)}</Typography>
      </Box>
      <Box sx={{ gridArea: 'ctl', display: 'flex', alignItems: 'center', justifyContent: { xs: 'space-between', sm: 'flex-end' }, gap: 0.5 }}>
        <FormControlLabel
          sx={{ mr: 1 }}
          control={<Switch color="success" checked={dish.isAvailable} onChange={(e) => onToggle(e.target.checked)} slotProps={{ input: { 'aria-label': t('Còn món: {{name}}', { name: dish.name }) } }} />}
          label={<Typography variant="body2" sx={{ fontWeight: 600, minWidth: 58, color: dish.isAvailable ? color.laDua : color.ot }}>{dish.isAvailable ? t('Còn món') : t('Hết món')}</Typography>}
        />
        <Box sx={{ display: 'flex' }}>
          <Tooltip title={t('Sửa món')}><IconButton aria-label={t('Sửa món {{name}}', { name: dish.name })} onClick={onEdit}><EditOutlined /></IconButton></Tooltip>
          <Tooltip title={t('Xóa món')}><IconButton aria-label={t('Xóa món {{name}}', { name: dish.name })} onClick={onDelete}><DeleteOutlineOutlined /></IconButton></Tooltip>
        </Box>
      </Box>
    </Box>
  )
}

export default function MenuPage() {
  const qc = useQueryClient()
  const toast = useToast()
  const menu = useMyMenu()
  const rest = useMyRestaurant()
  const [params, setParams] = useSearchParams()
  const [dishDlg, setDishDlg] = useState<{ open: boolean; dish: Dish | null }>({ open: false, dish: null })
  const [catDlg, setCatDlg] = useState<{ open: boolean; cat: { id: number; name: string } | null }>({ open: false, cat: null })
  const [delDish, setDelDish] = useState<Dish | null>(null)
  const [delCat, setDelCat] = useState<MenuCategory | null>(null)

  const select = (id: number | null) => setParams((p) => { const n = new URLSearchParams(p); if (id === null) n.delete('dm'); else n.set('dm', String(id)); return n }, { replace: true })

  // Bật/tắt "Còn món": cập nhật ngay trên màn hình, lỗi thì trả lại như cũ.
  const toggle = useMutation({
    mutationFn: (v: { dish: Dish; isAvailable: boolean }) => api.restaurant.updateDish(v.dish.id, { isAvailable: v.isAvailable }),
    onMutate: async (v) => {
      await qc.cancelQueries({ queryKey: qk.myMenu })
      const prev = qc.getQueryData<MenuCategory[]>(qk.myMenu)
      qc.setQueryData<MenuCategory[]>(qk.myMenu, (m) => m?.map((c) => ({ ...c, dishes: c.dishes.map((d) => (d.id === v.dish.id ? { ...d, isAvailable: v.isAvailable } : d)) })))
      return { prev }
    },
    onError: (e: Error, _v, ctx) => { if (ctx?.prev) qc.setQueryData(qk.myMenu, ctx.prev); toast.error(e.message) },
    onSuccess: (_d, v) => toast.success(v.isAvailable ? t('{{name}}: còn món', { name: v.dish.name }) : t('{{name}}: hết món', { name: v.dish.name })),
    onSettled: () => qc.invalidateQueries({ queryKey: qk.myMenu }),
  })

  const removeDish = useMutation({
    mutationFn: (d: Dish) => api.restaurant.deleteDish(d.id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: qk.myMenu }); setDelDish(null); toast.success(t('Đã xóa món')) },
    onError: (e: Error) => toast.error(e.message),
  })
  const removeCat = useMutation({
    mutationFn: (c: MenuCategory) => api.restaurant.deleteCategory(c.id),
    onSuccess: () => { qc.invalidateQueries({ queryKey: qk.myMenu }); setDelCat(null); select(null); toast.success(t('Đã xóa danh mục')) },
    // Còn món thì máy chủ trả 422 kèm lý do: đóng hộp thoại và hiện lý do.
    onError: (e: Error) => { setDelCat(null); toast.error(e.message) },
  })

  const openAddCategory = () => setCatDlg({ open: true, cat: null })

  return (
    <>
      <PageHeader title={t('Thực đơn')} subtitle={t('Thêm món, đổi giá và đánh dấu món hết trong ngày.')} />
      <QueryBoundary
        query={menu}
        skeleton={<Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: { xs: '1fr', md: '240px 1fr' } }}><Skeleton variant="rounded" height={200} /><Skeleton variant="rounded" height={320} /></Box>}
        isEmpty={(d) => d.length === 0}
        empty={<EmptyState title={t('Thực đơn đang trống')} hint={t('Bắt đầu bằng một danh mục, ví dụ Món chính hoặc Đồ uống. Sau đó thêm món vào danh mục đó.')} action={<Button variant="contained" color="secondary" size="large" startIcon={<AddOutlined />} onClick={openAddCategory}>{t('Thêm danh mục đầu tiên')}</Button>} />}
      >
        {(cats) => {
          const current = cats.find((c) => String(c.id) === params.get('dm')) ?? cats[0]
          return (
            <Box sx={{ display: 'grid', gap: { xs: 2, md: 4 }, gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: '240px minmax(0, 1fr)' }, alignItems: 'start' }}>
              {/* Máy tính: danh mục ở thanh trái */}
              <Box component="nav" aria-label={t('Danh mục món')} sx={{ display: { xs: 'none', md: 'block' }, position: 'sticky', top: 24 }}>
                <List component="div" disablePadding sx={{ display: 'grid', gap: 0.5 }}>
                  {cats.map((c) => (
                    <ListItemButton key={c.id} selected={c.id === current.id} onClick={() => select(c.id)} sx={{ '&.Mui-selected': { bgcolor: color.lamNhat, color: color.lam }, '&.Mui-selected:hover': { bgcolor: color.lamNhat } }}>
                      <ListItemText primary={c.name} slotProps={{ primary: { sx: { fontWeight: c.id === current.id ? 700 : 500 }, noWrap: true } }} />
                      <Typography className="tnum" variant="body2" color="text.secondary" aria-label={t('{{count}} món', { count: c.dishes.length })}>{c.dishes.length}</Typography>
                    </ListItemButton>
                  ))}
                </List>
                <Button variant="outlined" fullWidth startIcon={<AddOutlined />} onClick={openAddCategory} sx={{ mt: 1.5 }}>{t('Thêm danh mục')}</Button>
              </Box>

              {/* Điện thoại: danh mục là hàng chip cuộn ngang */}
              <Box component="nav" aria-label={t('Danh mục món')} sx={{ display: { xs: 'flex', md: 'none' }, gap: 1, overflowX: 'auto', pb: 1, mx: -2, px: 2, scrollbarWidth: 'thin' }}>
                {cats.map((c) => (
                  <Chip key={c.id} clickable label={`${c.name} (${c.dishes.length})`} onClick={() => select(c.id)} aria-pressed={c.id === current.id}
                    color={c.id === current.id ? 'primary' : 'default'} variant={c.id === current.id ? 'filled' : 'outlined'} sx={{ height: 40, flexShrink: 0, bgcolor: c.id === current.id ? undefined : color.trang }} />
                ))}
                <Chip clickable icon={<AddOutlined />} label={t('Danh mục')} variant="outlined" onClick={openAddCategory} sx={{ height: 40, flexShrink: 0, bgcolor: color.trang }} />
              </Box>

              <Box component="section" aria-labelledby="cat-name" sx={{ minWidth: 0 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2 }}>
                  <Box sx={{ flexGrow: 1, minWidth: 0 }}>
                    <Typography id="cat-name" variant="h4" component="h2" noWrap>{current.name}</Typography>
                    <Typography variant="body2" color="text.secondary">{t('{{count}} món', { count: current.dishes.length })}</Typography>
                  </Box>
                  <Tooltip title={t('Đổi tên danh mục')}><IconButton aria-label={t('Đổi tên danh mục {{name}}', { name: current.name })} onClick={() => setCatDlg({ open: true, cat: { id: current.id, name: current.name } })}><EditOutlined /></IconButton></Tooltip>
                  <Tooltip title={t('Xóa danh mục')}><IconButton aria-label={t('Xóa danh mục {{name}}', { name: current.name })} onClick={() => setDelCat(current)}><DeleteOutlineOutlined /></IconButton></Tooltip>
                  <Button variant="contained" color="secondary" startIcon={<AddOutlined />} onClick={() => setDishDlg({ open: true, dish: null })}>{t('Thêm món')}</Button>
                </Box>
                {current.dishes.length === 0 ? (
                  <Box sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px` }}>
                    <EmptyState title={t('Danh mục này chưa có món')} hint={t('Bấm Thêm món để thêm món đầu tiên. Danh mục trống thì khách không thấy.')} />
                  </Box>
                ) : (
                  <Box component="ul" aria-label={t('Món trong {{name}}', { name: current.name })} sx={{ listStyle: 'none', m: 0, p: 0, bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px`, overflow: 'hidden' }}>
                    {current.dishes.map((d, i) => (
                      <DishRow key={d.id} dish={d} first={i === 0}
                        onToggle={(on) => toggle.mutate({ dish: d, isAvailable: on })}
                        onEdit={() => setDishDlg({ open: true, dish: d })} onDelete={() => setDelDish(d)} />
                    ))}
                  </Box>
                )}
              </Box>

              <DishDialog
                open={dishDlg.open} dish={dishDlg.dish} categories={cats} defaultCategoryId={current.id} defaultArtKind={rest.data?.cuisine ?? 'rice'}
                onClose={() => setDishDlg((s) => ({ ...s, open: false }))}
                onDone={(categoryId) => { setDishDlg((s) => ({ ...s, open: false })); select(categoryId) }}
              />
            </Box>
          )
        }}
      </QueryBoundary>

      <CategoryDialog
        open={catDlg.open} category={catDlg.cat}
        onClose={() => setCatDlg((s) => ({ ...s, open: false }))}
        onDone={(id) => { setCatDlg((s) => ({ ...s, open: false })); select(id) }}
      />
      <ConfirmDialog
        open={delDish !== null} busy={removeDish.isPending} tone="danger" title={t('Xóa món này?')} confirmLabel={t('Xóa món')}
        message={delDish ? t('Món "{{name}}" sẽ biến mất khỏi thực đơn. Các đơn cũ vẫn giữ tên và giá lúc khách đặt.', { name: delDish.name }) : undefined}
        onClose={() => setDelDish(null)} onConfirm={() => delDish && removeDish.mutate(delDish)}
      />
      <ConfirmDialog
        open={delCat !== null} busy={removeCat.isPending} tone="danger" title={t('Xóa danh mục này?')} confirmLabel={t('Xóa danh mục')}
        message={delCat ? t('Danh mục "{{name}}" chỉ xóa được khi không còn món nào bên trong.', { name: delCat.name }) : undefined}
        onClose={() => setDelCat(null)} onConfirm={() => delCat && removeCat.mutate(delCat)}
      />
    </>
  )
}
