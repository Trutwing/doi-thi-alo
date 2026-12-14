import { Badge } from '@mui/material'
import HistoryOutlined from '@mui/icons-material/HistoryOutlined'
import InsightsOutlined from '@mui/icons-material/InsightsOutlined'
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined'
import RestaurantMenuOutlined from '@mui/icons-material/RestaurantMenuOutlined'
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined'
import { Navigate, Route, Routes } from 'react-router-dom'
import { PortalLayout, type NavItem } from '../../layouts/PortalLayout'
import { useBoardOrders, useNewOrderTitle } from './hooks'
import HistoryPage from './pages/HistoryPage'
import MenuPage from './pages/MenuPage'
import OrderDetailPage from './pages/OrderDetailPage'
import OrdersPage from './pages/OrdersPage'
import StatsPage from './pages/StatsPage'
import StorePage from './pages/StorePage'

import { t } from '../../i18n'
/** Cổng chủ quán `/quan-ly`: bảng đơn cho bếp, thực đơn, thống kê, thông tin cửa hàng, lịch sử đơn. */
export default function RestaurantPortal() {
  const board = useBoardOrders()
  const fresh = (board.data?.items ?? []).filter((o) => o.status === 'placed').length
  useNewOrderTitle(fresh)

  const nav: NavItem[] = [
    {
      to: '/quan-ly', label: 'Đơn hàng', end: true,
      icon: (
        <Badge color="error" badgeContent={fresh} max={9} slotProps={{ badge: { 'aria-label': t('{{count}} đơn mới', { count: fresh }) } as object }}>
          <ReceiptLongOutlined />
        </Badge>
      ),
    },
    { to: '/quan-ly/thuc-don', label: 'Thực đơn', icon: <RestaurantMenuOutlined /> },
    { to: '/quan-ly/thong-ke', label: 'Thống kê', icon: <InsightsOutlined /> },
    { to: '/quan-ly/cua-hang', label: 'Cửa hàng', icon: <StorefrontOutlined /> },
    { to: '/quan-ly/lich-su', label: 'Lịch sử', icon: <HistoryOutlined /> },
  ]

  return (
    <PortalLayout portal="Quản lý quán" nav={nav}>
      <Routes>
        <Route index element={<OrdersPage />} />
        <Route path="don/:id" element={<OrderDetailPage />} />
        <Route path="thuc-don" element={<MenuPage />} />
        <Route path="thong-ke" element={<StatsPage />} />
        <Route path="cua-hang" element={<StorePage />} />
        <Route path="lich-su" element={<HistoryPage />} />
        <Route path="*" element={<Navigate to="/quan-ly" replace />} />
      </Routes>
    </PortalLayout>
  )
}
