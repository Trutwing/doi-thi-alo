import { Alert, Snackbar } from '@mui/material'
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

type Kind = 'success' | 'error' | 'info'
interface Item { id: number; kind: Kind; message: string }
interface Api { success: (m: string) => void; error: (m: string) => void; info: (m: string) => void }

const Ctx = createContext<Api | null>(null)
let nextId = 1

/** Thông báo ngắn góc dưới trái. Mỗi lúc chỉ hiện một thông báo và thông báo mới thay ngay cái đang hiện, để kết quả của thao tác vừa làm không bị trễ sau các thông báo cũ. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [current, setCurrent] = useState<Item | null>(null)
  const push = useCallback((kind: Kind) => (message: string) => setCurrent({ id: nextId++, kind, message }), [])
  const api = useMemo<Api>(() => ({ success: push('success'), error: push('error'), info: push('info') }), [push])
  return (
    <Ctx.Provider value={api}>
      {children}
      <Snackbar
        key={current?.id}
        open={!!current}
        autoHideDuration={current?.kind === 'error' ? 7000 : 4500}
        onClose={(_, reason) => { if (reason !== 'clickaway') setCurrent(null) }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        sx={{ mb: { xs: 8, md: 0 } }}
      >
        {current ? (
          <Alert severity={current.kind} variant="filled" onClose={() => setCurrent(null)} sx={{ width: '100%', maxWidth: 440, color: '#fff' }}>
            {current.message}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Ctx.Provider>
  )
}

export function useToast(): Api {
  const v = useContext(Ctx)
  if (!v) throw new Error('useToast cần nằm trong ToastProvider')
  return v
}
