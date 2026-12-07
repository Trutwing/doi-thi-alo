import { Navigate, Route, Routes } from 'react-router-dom'
import { RequireRole } from '../../auth/AuthProvider'
import { CustomerLayout } from './CustomerLayout'
import AccountPage from './pages/AccountPage'
import CheckoutPage from './pages/CheckoutPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import OrderPage from './pages/OrderPage'
import OrdersPage from './pages/OrdersPage'
import RegisterPage from './pages/RegisterPage'
import RegisterRestaurantPage from './pages/RegisterRestaurantPage'
import RestaurantPage from './pages/RestaurantPage'
import SearchPage from './pages/SearchPage'

const customerOnly = (el: React.ReactNode) => <RequireRole roles={['customer']}>{el}</RequireRole>

/**
 * Cổng khách. Khách vãng lai xem quán, món và giỏ hàng; từ bước đặt hàng trở đi cần đăng nhập (BR01).
 */
export default function CustomerApp() {
  return (
    <CustomerLayout>
      <Routes>
        <Route index element={<HomePage />} />
        <Route path="tim-kiem" element={<SearchPage />} />
        <Route path="quan/:id" element={<RestaurantPage />} />
        <Route path="dat-hang" element={customerOnly(<CheckoutPage />)} />
        <Route path="don-hang" element={customerOnly(<OrdersPage />)} />
        <Route path="don-hang/:id" element={customerOnly(<OrderPage />)} />
        <Route path="tai-khoan" element={customerOnly(<AccountPage />)} />
        <Route path="dang-nhap" element={<LoginPage />} />
        <Route path="dang-ky" element={<RegisterPage />} />
        <Route path="dang-ky-quan" element={<RegisterRestaurantPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </CustomerLayout>
  )
}
