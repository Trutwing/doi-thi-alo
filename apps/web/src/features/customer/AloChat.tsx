import { useEffect, useRef, useState } from 'react'
import { Box, Button, Dialog, Fab, IconButton, TextField, Typography, Switch, FormControlLabel } from '@mui/material'
import Close from '@mui/icons-material/Close'
import Send from '@mui/icons-material/Send'
import AutoAwesome from '@mui/icons-material/AutoAwesome'
import { normalizeText, ORDER_STATUS_LABEL, type AloChoice } from '@dta/shared'
import { api } from '../../api/client'
import { useCart } from '../../cart/CartProvider'
import { DishArt } from '../../components/DishArt'
import { t, translateText, useI18n } from '../../i18n'
import { formatKm, formatVnd } from '../../lib/format'
import { useDeliveryArea } from '../../location/LocationProvider'

// `text` là hàm, gọi lúc vẽ: đổi ngôn ngữ giữa chừng thì tin cũ cũng đổi theo. `t` lấy từ '../../i18n' (đọc ngôn ngữ lúc gọi).
type Message = { text: () => string; mine?: boolean; choices?: AloChoice[] }
// Câu lệnh gốc bằng tiếng Việt: bấm nút gợi ý thì gửi đúng câu này, còn chữ hiện trên nút và trong khung chat được dịch.
const shortcuts = ['Hôm nay ăn gì?', 'Cơm dưới 50k', 'Quán gần tôi', 'Mã giảm giá', 'Đơn gần nhất']

export function AloChat({ showCart }: { showCart: () => void }) {
  const { areaId } = useDeliveryArea()
  return <Chat key={areaId} areaId={areaId} showCart={showCart} />
}

function Chat({ areaId, showCart }: { areaId: number | null; showCart: () => void }) {
  useI18n() // đăng ký vẽ lại khi đổi ngôn ngữ
  const cart = useCart()
  const [open, setOpen] = useState(false)
  const [ai, setAi] = useState(false)
  const [busy, setBusy] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<Message[]>([])
  const [previous, setPrevious] = useState('')
  const bottom = useRef<HTMLDivElement>(null)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false } }, [])
  useEffect(() => { bottom.current?.scrollIntoView() }, [messages, open, busy])
  const append = (m: Message) => setMessages(old => [...old.slice(-29), m])
  const say = (text: () => string) => append({ text })
  const choices = messages.findLast(m => m.choices)?.choices ?? []

  async function add(c: AloChoice, quantity: number) {
    if (!areaId || quantity < 1 || quantity > 50) return say(() => t('Chọn từ 1 đến 50 phần nhé.'))
    const r = await api.catalog.restaurant(c.restaurant.id, areaId)
    const d = r.menu.flatMap(g => g.dishes).find(item => item.id === c.dish.id)
    if (!alive.current) return
    if (!r.isOpenNow || !r.deliverable || !d?.isAvailable || d.price !== c.dish.price)
      return say(() => t('Quán, giá hoặc tình trạng món đã thay đổi. Bạn tìm lại giúp mình nhé.'))
    const restaurant = { id: r.id, name: r.name }
    const line = { dishId: d.id, name: d.name, price: d.price, artKind: d.artKind, artSeed: d.artSeed, quantity }
    const same = cart.restaurantId === r.id
    if (!same && cart.count && !window.confirm(t('Xóa giỏ của {{from}} để đổi sang {{to}}?', { from: cart.restaurantName ?? '', to: r.name })))
      return say(() => t('Mình giữ nguyên giỏ cũ nhé.'))
    const lines = same ? cart.lines : []
    const existing = lines.find(l => l.dishId === d.id)
    if (existing && existing.quantity + quantity > 50) return say(() => t('Mỗi món tối đa 50 phần.'))
    if (existing && existing.price !== d.price) return say(() => t('Giá trong giỏ đã thay đổi. Bạn kiểm tra lại giỏ nhé.'))
    cart.setAll(restaurant, existing ? lines.map(l => l === existing ? { ...l, quantity: l.quantity + quantity } : l) : [...lines, line])
    say(() => t('Đã thêm {{count}} phần {{dish}} · {{total}}', { count: quantity, dish: d.name, total: formatVnd(quantity * d.price) }))
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    try { await fn() } catch (e) { say(() => e instanceof Error ? translateText(e.message) : t('Chưa kết nối được máy chủ.')) }
    finally { setBusy(false) }
  }
  const view = () => { setOpen(false); showCart() }
  function ask(raw: string, shortcut = false) {
    const text = raw.trim()
    if (!text || busy) return
    setInput('')
    append({ text: () => shortcut ? t(text) : text, mine: true })
    void run(async () => {
      const q = normalizeText(text)
      if (/^huy |huy don/.test(q)) return say(() => t('Vào Đơn hàng, chọn đơn rồi bấm Hủy đơn nếu còn được phép. Alo không tự hủy đơn.'))
      if (/don hang|don gan|don cua|toi dau|tra don/.test(q)) {
        const orders = await api.orders.list({ page: 1, pageSize: 1 })
        const o = orders.items[0]
        return say(() => o
          ? t('Đơn gần nhất · {{code}}\n{{restaurant}} · {{total}}\n{{status}}', { code: o.code, restaurant: o.restaurantName, total: formatVnd(o.total), status: t(ORDER_STATUS_LABEL[o.status]) })
          : t('Bạn chưa có đơn nào.'))
      }
      if (/giam gia|khuyen mai|voucher|uu dai/.test(q)) {
        const codes = await api.catalog.promotions()
        return say(() => codes.map(p => p.code + ' · ' + translateText(p.description) + ' · ' + t('Từ {{amount}}', { amount: formatVnd(p.minOrder) })).join('\n') || t('Hiện chưa có mã công khai.'))
      }
      if (/^them\b|^cho (minh|toi) \d/.test(q)) {
        const m = q.match(/^(?:them|cho)(?: cho)?(?: toi| minh)? (\d+) phan(?: mon (dau|thu \d+|\d+))?[.!]?$/)
        if (!m) return say(() => t('Chọn nút + cạnh món, hoặc nhập “Thêm 2 phần món thứ 2”.'))
        const c = choices[Number(m[2]?.match(/\d+/)?.[0] ?? 1) - 1]
        if (!c) return say(() => t('Bạn tìm món trước rồi chọn số thứ tự trong danh sách nhé.'))
        if (choices.length > 1 && !m[2] && !window.confirm(t('Thêm {{count}} phần {{dish}}?', { count: Number(m[1]), dish: c.dish.name }))) return say(() => t('Giỏ hàng chưa thay đổi.'))
        return add(c, Number(m[1]))
      }
      if (/gio hang/.test(q)) return view()
      if (!areaId) return say(() => t('Bạn chọn khu vực giao hàng ở đầu trang rồi hỏi lại nhé.'))
      const cheaper = q.includes('re hon')
      if (cheaper && !choices.length) return say(() => t('Bạn tìm món trước để mình có giá so sánh nhé.'))
      const result = await api.alo({ text, areaId, ai, ...(cheaper ? { previous, below: choices[0].dish.price } : {}) })
      if (!cheaper) setPrevious(text)
      append({
        text: () => (result.source === 'Dự phòng' ? t('Dự phòng') : result.source) + ' · ' + translateText(result.message) +
          (result.ignored?.length ? '\n' + t('Mình chưa hiểu: {{words}}.', { words: result.ignored.join(', ') }) : ''),
        choices: result.choices,
      })
    })
  }
  return <>
    <Fab variant="extended" color="primary" onClick={() => setOpen(true)}
      sx={{ position: 'fixed', bottom: { xs: 'calc(84px + env(safe-area-inset-bottom))', md: 24 }, right: 18, gap: 1 }}>
      <AutoAwesome /> Alo AI
    </Fab>
    <Dialog open={open} onClose={() => setOpen(false)} aria-label="Alo AI" maxWidth={false}
      sx={{ '& .MuiDialog-container': { justifyContent: 'flex-end', alignItems: 'flex-end' },
        '& .MuiDialog-paper': { m: { xs: 0, sm: 3 }, width: { xs: '100%', sm: 430 }, maxWidth: '100%', height: 'min(720px,100dvh)', maxHeight: '100dvh', borderRadius: '18px 18px 0 0' } }}>
      <Box sx={{ display:'flex', alignItems:'center', bgcolor:'#1d3e9a', color:'white', gap:1, p:1.5 }}>
        <AutoAwesome /><b>Alo AI</b>
        <Button color="inherit" sx={{ ml:'auto' }} disabled={busy} onClick={() => { setMessages([]); setPrevious(''); setInput('') }}>{t('Chat mới')}</Button>
        <IconButton color="inherit" aria-label={t('Đóng')} onClick={() => setOpen(false)}><Close /></IconButton>
      </Box>
      <Box role="log" sx={{ overflowY:'auto', flex:1, p:2, bgcolor:'#f3f5f9' }}>
        <Typography variant="h6">{t('Hôm nay ăn gì?')}</Typography>
        <Typography variant="body2">{t('Cho mình biết món bạn thích và ngân sách nhé.')}</Typography>
        <Box sx={{ display:'flex', flexWrap:'wrap', gap:1, my:2 }}>{shortcuts.map(s =>
          <Button key={s} size="small" variant="outlined" disabled={busy} onClick={() => ask(s, true)}>{t(s)}</Button>)}</Box>
        {messages.map((m,i) => <Box key={i} sx={{ width:'fit-content', maxWidth:'94%', ml:m.mine?'auto':0, my:1, p:1.5,
          bgcolor:m.mine?'#1d3e9a':'white', color:m.mine?'white':'#14213d', borderRadius:'14px', fontSize:14, whiteSpace:'pre-line', overflowWrap:'anywhere' }}>
          {m.text()}
          {m.choices?.map(({ dish:d, restaurant:r, distanceKm },j) => <Box key={d.id} sx={{ display:'flex', alignItems:'center', gap:1, borderTop:'1px dashed #dce1ec', mt:1, pt:1 }}>
            <DishArt kind={d.artKind} seed={d.artSeed} sx={{ width:50, height:50, borderRadius:'10px', flexShrink:0 }}/>
            <Box sx={{ flex:1 }}><b>{j+1}. {d.name}</b><br/>{r.name} · {formatKm(distanceKm)}<br/>{formatVnd(d.price)}</Box>
            <IconButton disabled={busy} sx={{ bgcolor:'#f6b800', color:'#14213d' }} aria-label={t('Thêm {{name}} vào giỏ', { name: d.name })}
              onClick={() => run(() => add({ dish:d, restaurant:r, distanceKm },1))}>+</IconButton>
          </Box>)}
        </Box>)}
        {busy && t('Đang kiểm tra…')}<div ref={bottom}/>
      </Box>
      <Box sx={{ p:1.5, pb:'max(12px, env(safe-area-inset-bottom))' }}>
        <Box sx={{ display:'flex', justifyContent:'space-between' }}>
          <FormControlLabel control={<Switch size="small" checked={ai} onChange={e=>{ setAi(e.target.checked); setPrevious('') }} disabled={busy}/>} label="Gemini"/>
          <Button disabled={busy} onClick={view}>{t('Giỏ ({{n}}) · {{total}}', { n: cart.count, total: formatVnd(cart.subtotal) })}</Button>
        </Box>
        {ai && (
          <Typography variant="caption" component="div" sx={{ mb: 1 }}>
            {t('Gemini sử dụng câu hỏi và thực đơn để gợi ý món ăn. Tránh nhập thông tin cá nhân.')}
          </Typography>
        )}
        <Box component="form" sx={{ display:'flex', gap:1 }} onSubmit={e=>{ e.preventDefault(); ask(input) }}>
          <TextField fullWidth size="small" placeholder={t('Nhập tin nhắn…')} value={input} onChange={e=>setInput(e.target.value)} slotProps={{htmlInput:{maxLength:300,'aria-label':t('Tin nhắn')}}}/>
          <IconButton type="submit" aria-label={t('Gửi')} color="primary" disabled={busy || !input.trim()}><Send/></IconButton>
        </Box>
      </Box>
    </Dialog>
  </>
}
