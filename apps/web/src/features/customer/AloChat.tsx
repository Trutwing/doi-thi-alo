import { useEffect, useRef, useState } from 'react'
import { Box, Button, Dialog, Fab, IconButton, TextField, Typography, Switch, FormControlLabel } from '@mui/material'
import Close from '@mui/icons-material/Close'
import Send from '@mui/icons-material/Send'
import AutoAwesome from '@mui/icons-material/AutoAwesome'
import { normalizeText, ORDER_STATUS_LABEL, type AloChoice } from '@dta/shared'
import { api } from '../../api/client'
import { useCart } from '../../cart/CartProvider'
import { DishArt } from '../../components/DishArt'
import { useDeliveryArea } from '../../location/LocationProvider'

type Message = { text: string; mine?: boolean; choices?: AloChoice[] }
const money = (n: number) => n.toLocaleString('vi-VN') + 'đ'
const shortcuts = ['Hôm nay ăn gì?', 'Cơm dưới 50k', 'Quán gần tôi', 'Mã giảm giá', 'Đơn gần nhất']

export function AloChat({ showCart }: { showCart: () => void }) {
  const { areaId } = useDeliveryArea()
  return <Chat key={areaId} areaId={areaId} showCart={showCart} />
}

function Chat({ areaId, showCart }: { areaId: number | null; showCart: () => void }) {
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
  const say = (text: string) => append({ text })
  const choices = messages.findLast(m => m.choices)?.choices ?? []

  async function add(c: AloChoice, quantity: number) {
    if (!areaId || quantity < 1 || quantity > 50) return say('Chọn từ 1 đến 50 phần nhé.')
    const r = await api.catalog.restaurant(c.restaurant.id, areaId)
    const d = r.menu.flatMap(g => g.dishes).find(item => item.id === c.dish.id)
    if (!alive.current) return
    if (!r.isOpenNow || !r.deliverable || !d?.isAvailable || d.price !== c.dish.price)
      return say('Quán, giá hoặc tình trạng món đã thay đổi. Bạn tìm lại giúp mình nhé.')
    const restaurant = { id: r.id, name: r.name }
    const line = { dishId: d.id, name: d.name, price: d.price, artKind: d.artKind, artSeed: d.artSeed, quantity }
    const same = cart.restaurantId === r.id
    if (!same && cart.count && !window.confirm('Xóa giỏ của ' + cart.restaurantName + ' để đổi sang ' + r.name + '?'))
      return say('Mình giữ nguyên giỏ cũ nhé.')
    const lines = same ? cart.lines : []
    const existing = lines.find(l => l.dishId === d.id)
    if (existing && existing.quantity + quantity > 50) return say('Mỗi món tối đa 50 phần.')
    if (existing && existing.price !== d.price) return say('Giá trong giỏ đã thay đổi. Bạn kiểm tra lại giỏ nhé.')
    cart.setAll(restaurant, existing ? lines.map(l => l === existing ? { ...l, quantity: l.quantity + quantity } : l) : [...lines, line])
    say('Đã thêm ' + quantity + ' phần ' + d.name + ' · ' + money(quantity * d.price))
  }
  async function run(fn: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    try { await fn() } catch (e) { say(e instanceof Error ? e.message : 'Chưa kết nối được máy chủ.') }
    finally { setBusy(false) }
  }
  const view = () => { setOpen(false); showCart() }
  function ask(raw: string) {
    const text = raw.trim()
    if (!text || busy) return
    setInput('')
    append({ text, mine: true })
    void run(async () => {
      const t = normalizeText(text)
      if (/^huy |huy don/.test(t)) return say('Vào Đơn hàng, chọn đơn rồi bấm Hủy đơn nếu còn được phép. Alo không tự hủy đơn.')
      if (/don hang|don gan|don cua|toi dau|tra don/.test(t)) {
        const orders = await api.orders.list({ page: 1, pageSize: 1 })
        const o = orders.items[0]
        return say(o ? 'Đơn gần nhất · ' + o.code + '\n' + o.restaurantName + ' · ' + money(o.total) + '\n' + ORDER_STATUS_LABEL[o.status] : 'Bạn chưa có đơn nào.')
      }
      if (/giam gia|khuyen mai|voucher|uu dai/.test(t)) {
        const codes = await api.catalog.promotions()
        return say(codes.map(p => p.code + ' · ' + p.description + ' · Từ ' + money(p.minOrder)).join('\n') || 'Hiện chưa có mã công khai.')
      }
      if (/^them\b|^cho (minh|toi) \d/.test(t)) {
        const m = t.match(/^(?:them|cho)(?: cho)?(?: toi| minh)? (\d+) phan(?: mon (dau|thu \d+|\d+))?[.!]?$/)
        if (!m) return say('Chọn nút + cạnh món, hoặc nhập “Thêm 2 phần món thứ 2”.')
        const c = choices[Number(m[2]?.match(/\d+/)?.[0] ?? 1) - 1]
        if (!c) return say('Bạn tìm món trước rồi chọn số thứ tự trong danh sách nhé.')
        if (choices.length > 1 && !m[2] && !window.confirm('Thêm ' + m[1] + ' phần ' + c.dish.name + '?')) return say('Giỏ hàng chưa thay đổi.')
        return add(c, Number(m[1]))
      }
      if (/gio hang/.test(t)) return view()
      if (!areaId) return say('Bạn chọn khu vực giao hàng ở đầu trang rồi hỏi lại nhé.')
      const cheaper = t.includes('re hon')
      if (cheaper && !choices.length) return say('Bạn tìm món trước để mình có giá so sánh nhé.')
      const result = await api.alo({ text, areaId, ai, ...(cheaper ? { previous, below: choices[0].dish.price } : {}) })
      if (!cheaper) setPrevious(text)
      append({ text: result.source + ' · ' + result.message, choices: result.choices })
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
        <Button color="inherit" sx={{ ml:'auto' }} disabled={busy} onClick={() => { setMessages([]); setPrevious(''); setInput('') }}>Chat mới</Button>
        <IconButton color="inherit" aria-label="Đóng" onClick={() => setOpen(false)}><Close /></IconButton>
      </Box>
      <Box role="log" sx={{ overflowY:'auto', flex:1, p:2, bgcolor:'#f3f5f9' }}>
        <Typography variant="h6">Hôm nay ăn gì?</Typography>
        <Typography variant="body2">Cho mình biết món bạn thích và ngân sách nhé.</Typography>
        <Box sx={{ display:'flex', flexWrap:'wrap', gap:1, my:2 }}>{shortcuts.map(s =>
          <Button key={s} size="small" variant="outlined" disabled={busy} onClick={() => ask(s)}>{s}</Button>)}</Box>
        {messages.map((m,i) => <Box key={i} sx={{ width:'fit-content', maxWidth:'94%', ml:m.mine?'auto':0, my:1, p:1.5,
          bgcolor:m.mine?'#1d3e9a':'white', color:m.mine?'white':'#14213d', borderRadius:'14px', fontSize:14, whiteSpace:'pre-line', overflowWrap:'anywhere' }}>
          {m.text}
          {m.choices?.map(({ dish:d, restaurant:r, distanceKm },j) => <Box key={d.id} sx={{ display:'flex', alignItems:'center', gap:1, borderTop:'1px dashed #dce1ec', mt:1, pt:1 }}>
            <DishArt kind={d.artKind} seed={d.artSeed} sx={{ width:50, height:50, borderRadius:'10px', flexShrink:0 }}/>
            <Box sx={{ flex:1 }}><b>{j+1}. {d.name}</b><br/>{r.name} · {distanceKm.toLocaleString('vi-VN')} km<br/>{money(d.price)}</Box>
            <IconButton disabled={busy} sx={{ bgcolor:'#f6b800', color:'#14213d' }} aria-label={'Thêm '+d.name}
              onClick={() => run(() => add({ dish:d, restaurant:r, distanceKm },1))}>+</IconButton>
          </Box>)}
        </Box>)}
        {busy && 'Đang kiểm tra…'}<div ref={bottom}/>
      </Box>
      <Box sx={{ p:1.5, pb:'max(12px, env(safe-area-inset-bottom))' }}>
        <Box sx={{ display:'flex', justifyContent:'space-between' }}>
          <FormControlLabel control={<Switch size="small" checked={ai} onChange={e=>{ setAi(e.target.checked); setPrevious('') }} disabled={busy}/>} label="Gemini"/>
          <Button disabled={busy} onClick={view}>Giỏ ({cart.count}) · {money(cart.subtotal)}</Button>
        </Box>
        {ai && (
          <Typography variant="caption" component="div" sx={{ mb: 1 }}>
            Gemini sử dụng câu hỏi và thực đơn để gợi ý món ăn. Tránh nhập thông tin cá nhân.
          </Typography>
        )}
        <Box component="form" sx={{ display:'flex', gap:1 }} onSubmit={e=>{ e.preventDefault(); ask(input) }}>
          <TextField fullWidth size="small" placeholder="Nhập tin nhắn…" value={input} onChange={e=>setInput(e.target.value)} slotProps={{htmlInput:{maxLength:300,'aria-label':'Tin nhắn'}}}/>
          <IconButton type="submit" aria-label="Gửi" color="primary" disabled={busy || !input.trim()}><Send/></IconButton>
        </Box>
      </Box>
    </Dialog>
  </>
}
