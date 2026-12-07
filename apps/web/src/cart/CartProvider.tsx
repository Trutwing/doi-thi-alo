import type { ArtKind } from '@dta/shared'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export interface CartLine { dishId: number; name: string; price: number; quantity: number; note: string; artKind: ArtKind; artSeed: number }
export interface CartState { restaurantId: number | null; restaurantName: string; lines: CartLine[] }
export type NewLine = Omit<CartLine, 'quantity' | 'note'>

interface CartApi extends CartState {
  count: number
  subtotal: number
  /** Trả về 'other-restaurant' khi giỏ đang có món của quán khác (BR03): giao diện hỏi khách có muốn đổi giỏ không. */
  add: (restaurant: { id: number; name: string }, line: NewLine) => 'ok' | 'other-restaurant'
  replaceWith: (restaurant: { id: number; name: string }, line: NewLine) => void
  /** Thay cả giỏ một lần (dùng cho "Đặt lại" một đơn cũ). */
  setAll: (restaurant: { id: number; name: string }, lines: (NewLine & { quantity: number; note?: string })[]) => void
  setQuantity: (dishId: number, quantity: number) => void
  setNote: (dishId: number, note: string) => void
  remove: (dishId: number) => void
  clear: () => void
  quantityOf: (dishId: number) => number
}

const KEY = 'dta.cart.v1'
const EMPTY: CartState = { restaurantId: null, restaurantName: '', lines: [] }
const Ctx = createContext<CartApi | null>(null)

function load(): CartState {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return EMPTY
    const p = JSON.parse(raw) as CartState
    return Array.isArray(p.lines) && typeof p.restaurantId === 'number' ? p : EMPTY
  } catch { return EMPTY }
}

/** FR06: giỏ hàng nằm ở trình duyệt (một quán một giỏ, BR03). Máy chủ tính lại giá khi báo giá và đặt đơn. */
export function CartProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<CartState>(load)
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* chế độ riêng tư */ } }, [state])

  const api = useMemo<CartApi>(() => {
    const put = (r: { id: number; name: string }, line: NewLine, base: CartLine[]): CartState => {
      const found = base.find((l) => l.dishId === line.dishId)
      const lines = found ? base.map((l) => (l.dishId === line.dishId ? { ...l, quantity: Math.min(50, l.quantity + 1) } : l)) : [...base, { ...line, quantity: 1, note: '' }]
      return { restaurantId: r.id, restaurantName: r.name, lines }
    }
    return {
      ...state,
      count: state.lines.reduce((n, l) => n + l.quantity, 0),
      subtotal: state.lines.reduce((s, l) => s + l.price * l.quantity, 0),
      add: (r, line) => {
        if (state.restaurantId !== null && state.restaurantId !== r.id && state.lines.length > 0) return 'other-restaurant'
        setState((s) => put(r, line, s.restaurantId === r.id ? s.lines : []))
        return 'ok'
      },
      replaceWith: (r, line) => setState(put(r, line, [])),
      setAll: (r, lines) => setState(lines.length ? { restaurantId: r.id, restaurantName: r.name, lines: lines.map((l) => ({ ...l, note: l.note ?? '', quantity: Math.min(50, Math.max(1, l.quantity)) })) } : EMPTY),
      setQuantity: (id, q) => setState((s) => {
        const lines = q <= 0 ? s.lines.filter((l) => l.dishId !== id) : s.lines.map((l) => (l.dishId === id ? { ...l, quantity: Math.min(50, q) } : l))
        return lines.length ? { ...s, lines } : EMPTY
      }),
      setNote: (id, note) => setState((s) => ({ ...s, lines: s.lines.map((l) => (l.dishId === id ? { ...l, note } : l)) })),
      remove: (id) => setState((s) => { const lines = s.lines.filter((l) => l.dishId !== id); return lines.length ? { ...s, lines } : EMPTY }),
      clear: () => setState(EMPTY),
      quantityOf: (id) => state.lines.find((l) => l.dishId === id)?.quantity ?? 0,
    }
  }, [state])
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useCart(): CartApi {
  const v = useContext(Ctx)
  if (!v) throw new Error('useCart cần nằm trong CartProvider')
  return v
}
// useCallback giữ lại để tránh cảnh báo khi mở rộng sau này
void useCallback
