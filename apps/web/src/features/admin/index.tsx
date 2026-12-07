import { Badge } from '@mui/material'
import DashboardOutlined from '@mui/icons-material/DashboardOutlined'
import HistoryOutlined from '@mui/icons-material/HistoryOutlined'
import LocalOfferOutlined from '@mui/icons-material/LocalOfferOutlined'
import PeopleOutlined from '@mui/icons-material/PeopleOutlined'
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined'
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined'
import { Navigate, Route, Routes } from 'react-router-dom'
import { PortalLayout, type NavItem } from '../../layouts/PortalLayout'
import { usePendingRestaurants } from './hooks'
import AuditPage from './pages/AuditPage'
import OrderDetailPage from './pages/OrderDetailPage'
import OrdersPage from './pages/OrdersPage'
import OverviewPage from './pages/OverviewPage'
import PromotionsPage from './pages/PromotionsPage'
import RestaurantsPage from './pages/RestaurantsPage'
import UsersPage from './pages/UsersPage'

/** Cổng quản trị `/quan-tri`: giám sát đơn, duyệt quán, quản lý tài khoản, khuyến mãi, báo cáo. */
export default function AdminPortal() {
  const pending = usePendingRestaurants().data?.length ?? 0
  const nav: NavItem[] = [
    { to: '/quan-tri', label: 'Tổng quan', end: true, icon: <DashboardOutlined /> },
    { to: '/quan-tri/don-hang', label: 'Đơn hàng', icon: <ReceiptLongOutlined /> },
    { to: '/quan-tri/quan-an', label: 'Quán ăn', icon: <Badge color="secondary" badgeContent={pending} max={9}><StorefrontOutlined /></Badge> },
    { to: '/quan-tri/tai-khoan', label: 'Tài khoản', icon: <PeopleOutlined /> },
    { to: '/quan-tri/khuyen-mai', label: 'Khuyến mãi', icon: <LocalOfferOutlined /> },
    { to: '/quan-tri/nhat-ky', label: 'Nhật ký', icon: <HistoryOutlined /> },
  ]
  return (
    <PortalLayout portal="Quản trị" nav={nav}>
      <Routes>
        <Route index element={<OverviewPage />} />
        <Route path="don-hang" element={<OrdersPage />} />
        <Route path="don-hang/:id" element={<OrderDetailPage />} />
        <Route path="quan-an" element={<RestaurantsPage />} />
        <Route path="tai-khoan" element={<UsersPage />} />
        <Route path="khuyen-mai" element={<PromotionsPage />} />
        <Route path="nhat-ky" element={<AuditPage />} />
        <Route path="*" element={<Navigate to="/quan-tri" replace />} />
      </Routes>
    </PortalLayout>
  )
}
