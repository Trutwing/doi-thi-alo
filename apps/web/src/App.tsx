import { CssBaseline, ThemeProvider } from '@mui/material'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { lazy, Suspense } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { ApiError } from './api/client'
import { AuthProvider, RequireRole } from './auth/AuthProvider'
import { CartProvider } from './cart/CartProvider'
import { PageLoading } from './components/States'
import { ScrollManager } from './components/ScrollManager'
import { ToastProvider } from './components/Toast'
import { useFocusFirstInvalid } from './lib/useFocusFirstInvalid'
import { useI18n } from './i18n'
import { LiveProvider } from './live/LiveProvider'
import { LocationProvider } from './location/LocationProvider'
import { theme } from './theme/theme'
import CustomerApp from './features/customer'

// Mỗi cổng tải riêng khi cần (tách gói), khách hàng không phải tải mã của quán và quản trị.
const RestaurantPortal = lazy(() => import('./features/restaurant'))
const ShipperPortal = lazy(() => import('./features/shipper'))
const AdminPortal = lazy(() => import('./features/admin'))

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      refetchOnWindowFocus: true,
      retry: (count, error) => !(error instanceof ApiError && error.status >= 400 && error.status < 500) && count < 2,
    },
  },
})

export default function App() {
  useFocusFirstInvalid()
  // Đăng ký theo dõi ngôn ngữ ở gốc: đổi ngôn ngữ thì cả cây vẽ lại, nên các chỗ dùng `t` ở phạm vi module cũng được cập nhật.
  useI18n()
  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ScrollManager />
          <ToastProvider>
            <AuthProvider>
              <LiveProvider>
                <LocationProvider>
                  <CartProvider>
                    <Suspense fallback={<PageLoading />}>
                      <Routes>
                        <Route path="/quan-ly/*" element={<RequireRole roles={['restaurant']}><RestaurantPortal /></RequireRole>} />
                        <Route path="/giao-hang/*" element={<RequireRole roles={['shipper']}><ShipperPortal /></RequireRole>} />
                        <Route path="/quan-tri/*" element={<RequireRole roles={['admin']}><AdminPortal /></RequireRole>} />
                        <Route path="/*" element={<CustomerApp />} />
                        <Route path="*" element={<Navigate to="/" replace />} />
                      </Routes>
                    </Suspense>
                  </CartProvider>
                </LocationProvider>
              </LiveProvider>
            </AuthProvider>
          </ToastProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
