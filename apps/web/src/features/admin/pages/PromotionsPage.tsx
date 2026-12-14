import { Box, Button, Chip, IconButton, Switch, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material'
import AddOutlined from '@mui/icons-material/AddOutlined'
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined'
import EditOutlined from '@mui/icons-material/EditOutlined'
import type { Promotion } from '@dta/shared'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api, qk } from '../../../api/client'
import { ConfirmDialog } from '../../../components/Dialogs'
import { EmptyState, QueryBoundary } from '../../../components/States'
import { useToast } from '../../../components/Toast'
import { formatDate, formatVnd } from '../../../lib/format'
import { serverNow } from '../../../lib/serverTime'
import { color, radius } from '../../../theme/tokens'
import { PageHeader, srOnly } from '../components/PageHeader'
import { PromotionDialog } from '../components/PromotionDialog'

import { t, translateText } from '../../../i18n'
type State = { label: string; fg: string; bg: string }
/** Trạng thái tự tính từ cờ bật/tắt, thời hạn và số lượt (BR05). */
function stateOf(p: Promotion, now: number): State {
  if (!p.active) return { label: t('Đã tắt'), fg: color.mucNhat, bg: '#E8ECF3' }
  if (now < Date.parse(p.startsAt)) return { label: t('Chưa bắt đầu'), fg: color.lam, bg: color.lamNhat }
  if (now > Date.parse(p.expiresAt)) return { label: t('Hết hạn'), fg: color.ot, bg: color.otNhat }
  if (p.usageLimit !== null && p.usedCount >= p.usageLimit) return { label: t('Hết lượt'), fg: color.ot, bg: color.otNhat }
  return { label: t('Đang chạy'), fg: color.laDua, bg: color.laNhat }
}

const valueText = (p: Promotion) =>
  p.type === 'freeship' ? t('Miễn phí giao') : p.type === 'percent' ? (p.maxDiscount ? t('Giảm {{value}}%, tối đa {{max}}', { value: p.value, max: formatVnd(p.maxDiscount) }) : t('Giảm {{value}}%', { value: p.value })) : t('Giảm {{value}}', { value: formatVnd(p.value) })

export default function PromotionsPage() {
  const toast = useToast()
  const qc = useQueryClient()
  const q = useQuery({ queryKey: qk.adminPromotions, queryFn: api.admin.promotions })
  const [edit, setEdit] = useState<Promotion | null>(null)
  const [open, setOpen] = useState(false)
  const [del, setDel] = useState<Promotion | null>(null)
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin-promotions'] }); qc.invalidateQueries({ queryKey: ['promotions'] }) }

  const toggle = useMutation({
    mutationFn: (p: Promotion) => api.admin.updatePromotion(p.id, { code: p.code, description: p.description, type: p.type, value: p.value, maxDiscount: p.maxDiscount, minOrder: p.minOrder, usageLimit: p.usageLimit, startsAt: p.startsAt, expiresAt: p.expiresAt, active: !p.active }),
    onSuccess: (p) => { refresh(); toast.success(p.active ? t('Đã bật mã {{code}}', { code: p.code }) : t('Đã tắt mã {{code}}', { code: p.code })) },
    onError: (e: Error) => toast.error(e.message),
  })
  const remove = useMutation({
    mutationFn: (p: Promotion) => api.admin.deletePromotion(p.id),
    onSuccess: () => { refresh(); toast.success(t('Đã xóa mã {{code}}', { code: del?.code ?? '' })); setDel(null) },
    onError: (e: Error) => { setDel(null); toast.error(e.message) },
  })
  const now = serverNow()

  return (
    <>
      <PageHeader title={t('Khuyến mãi')} subtitle={t('Mỗi đơn dùng tối đa một mã. Mã đã gắn với đơn hàng thì tắt đi, không xóa được.')}
        actions={<Button variant="contained" color="secondary" startIcon={<AddOutlined />} onClick={() => { setEdit(null); setOpen(true) }}>{t('Tạo khuyến mãi')}</Button>} />
      <QueryBoundary query={q} isEmpty={(d) => d.length === 0} empty={<EmptyState title={t('Chưa có mã khuyến mãi nào')} hint={t('Tạo mã đầu tiên để khách có lý do đặt món.')} />}>
        {(items) => (
          <>
          <Box component="ul" sx={{ display: { xs: 'grid', md: 'none' }, gap: 1.5, listStyle: 'none', p: 0, m: 0 }}>
            {items.map((p) => {
              const s = stateOf(p, now)
              return (
                <Box component="li" key={p.id} sx={{ bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px`, p: 2 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                    <Typography className="tnum" sx={{ fontWeight: 800, fontSize: '1.0625rem' }}>{p.code}</Typography>
                    <Chip size="small" label={s.label} sx={{ fontWeight: 700, color: s.fg, bgcolor: s.bg }} />
                  </Box>
                  <Typography sx={{ fontWeight: 600, mt: 0.5 }}>{valueText(p)}</Typography>
                  <Typography variant="body2" color="text.secondary">{translateText(p.description)}</Typography>
                  <Box className="tnum" sx={{ mt: 1.25, pt: 1, borderTop: `1px dashed ${color.vien}`, display: 'grid', gap: 0.25, fontSize: '0.8125rem', color: 'text.secondary' }}>
                    <span>{t('Đơn từ: {{amount}}', { amount: p.minOrder ? formatVnd(p.minOrder) : t('mọi đơn') })}</span>
                    <span>{p.usageLimit !== null ? t('Đã dùng: {{used}} / {{limit}} lượt', { used: p.usedCount, limit: p.usageLimit }) : t('Đã dùng: {{used}} lượt', { used: p.usedCount })}</span>
                    <span>{t('{{from}} đến {{to}}', { from: formatDate(p.startsAt), to: formatDate(p.expiresAt) })}</span>
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 1 }}>
                    <Box component="label" sx={{ display: 'flex', alignItems: 'center', gap: 0.5, fontWeight: 600, fontSize: '0.875rem' }}>
                      <Switch checked={p.active} disabled={toggle.isPending} onChange={() => toggle.mutate(p)} slotProps={{ input: { 'aria-label': p.active ? t('Tắt mã {{code}}', { code: p.code }) : t('Bật mã {{code}}', { code: p.code }) } }} />
                      {p.active ? t('Đang bật') : t('Đang tắt')}
                    </Box>
                    <Box>
                      <IconButton aria-label={t('Sửa mã {{code}}', { code: p.code })} onClick={() => { setEdit(p); setOpen(true) }}><EditOutlined /></IconButton>
                      <IconButton aria-label={t('Xóa mã {{code}}', { code: p.code })} onClick={() => setDel(p)}><DeleteOutlineOutlined /></IconButton>
                    </Box>
                  </Box>
                </Box>
              )
            })}
          </Box>
          <TableContainer sx={{ display: { xs: 'none', md: 'block' }, position: 'relative', bgcolor: color.trang, border: `1px solid ${color.vien}`, borderRadius: `${radius.md}px` }}>
            <Table aria-label={t('Danh sách khuyến mãi')} sx={{ minWidth: 860 }}>
              <TableHead>
                <TableRow sx={{ '& th': { fontWeight: 700 } }}>
                  <TableCell>{t('Mã')}</TableCell><TableCell>{t('Ưu đãi')}</TableCell><TableCell align="right">{t('Đơn từ')}</TableCell><TableCell align="right">{t('Đã dùng')}</TableCell><TableCell>{t('Thời hạn')}</TableCell><TableCell>{t('Trạng thái')}</TableCell><TableCell align="center">{t('Bật')}</TableCell><TableCell align="right"><Box component="span" sx={srOnly}>{t('Thao tác')}</Box></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {items.map((p) => {
                  const s = stateOf(p, now)
                  return (
                    <TableRow key={p.id} hover>
                      <TableCell><Typography className="tnum" sx={{ fontWeight: 800 }}>{p.code}</Typography></TableCell>
                      <TableCell sx={{ maxWidth: 280 }}><Typography sx={{ fontWeight: 600 }}>{valueText(p)}</Typography><Typography variant="caption" color="text.secondary">{translateText(p.description)}</Typography></TableCell>
                      <TableCell align="right" className="tnum">{p.minOrder ? formatVnd(p.minOrder) : t('Mọi đơn')}</TableCell>
                      <TableCell align="right" className="tnum">{p.usedCount}{p.usageLimit !== null ? ` / ${p.usageLimit}` : ''}</TableCell>
                      <TableCell className="tnum" sx={{ whiteSpace: 'nowrap' }}>{formatDate(p.startsAt)}<br />{formatDate(p.expiresAt)}</TableCell>
                      <TableCell><Chip size="small" label={s.label} sx={{ fontWeight: 700, color: s.fg, bgcolor: s.bg }} /></TableCell>
                      <TableCell align="center"><Switch checked={p.active} disabled={toggle.isPending} onChange={() => toggle.mutate(p)} slotProps={{ input: { 'aria-label': p.active ? t('Tắt mã {{code}}', { code: p.code }) : t('Bật mã {{code}}', { code: p.code }) } }} /></TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <IconButton aria-label={t('Sửa mã {{code}}', { code: p.code })} onClick={() => { setEdit(p); setOpen(true) }}><EditOutlined /></IconButton>
                        <IconButton aria-label={t('Xóa mã {{code}}', { code: p.code })} onClick={() => setDel(p)}><DeleteOutlineOutlined /></IconButton>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
          </>
        )}
      </QueryBoundary>
      <Box sx={{ mt: 2 }}><Typography variant="caption" color="text.secondary">{t('Số lượt dùng tăng khi khách đặt đơn và được hoàn lại nếu đơn bị hủy.')}</Typography></Box>
      <PromotionDialog open={open} promo={edit} onClose={() => setOpen(false)} />
      <ConfirmDialog open={!!del} tone="danger" busy={remove.isPending} title={t('Xóa mã {{code}}?', { code: del?.code ?? '' })} message={t('Mã bị xóa hẳn khỏi hệ thống. Nếu mã đã có người dùng, hệ thống sẽ không cho xóa, khi đó bạn tắt mã thay vì xóa.')} confirmLabel={t('Xóa mã')} onClose={() => setDel(null)} onConfirm={() => del && remove.mutate(del)} />
    </>
  )
}
