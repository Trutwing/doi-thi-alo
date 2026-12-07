import { Badge } from '@mui/material'
import HistoryOutlined from '@mui/icons-material/HistoryOutlined'
import InboxOutlined from '@mui/icons-material/InboxOutlined'
import TwoWheelerOutlined from '@mui/icons-material/TwoWheelerOutlined'
import { Navigate, Route, Routes } from 'react-router-dom'
import { PortalLayout, type NavItem } from '../../layouts/PortalLayout'
import { usePool } from './hooks'
import ActivePage from './pages/ActivePage'
import DetailPage from './pages/DetailPage'
import HistoryPage from './pages/HistoryPage'
import PoolPage from './pages/PoolPage'

/** Cổng shipper `/giao-hang`: ưu tiên điện thoại, mỗi bước một nút lớn. */
export default function ShipperPortal() {
  const pool = usePool()
  const waiting = pool.data?.length ?? 0

  const nav: NavItem[] = [
    { to: '/giao-hang', label: 'Đang giao', end: true, icon: <TwoWheelerOutlined /> },
    {
      to: '/giao-hang/don-moi', label: 'Đơn mới',
      icon: <Badge color="secondary" badgeContent={waiting} max={9}><InboxOutlined /></Badge>,
    },
    { to: '/giao-hang/lich-su', label: 'Lịch sử', icon: <HistoryOutlined /> },
  ]

  return (
    <PortalLayout portal="Giao hàng" nav={nav}>
      <Routes>
        <Route index element={<ActivePage />} />
        <Route path="don-moi" element={<PoolPage />} />
        <Route path="lich-su" element={<HistoryPage />} />
        <Route path="don/:id" element={<DetailPage />} />
        <Route path="*" element={<Navigate to="/giao-hang" replace />} />
      </Routes>
    </PortalLayout>
  )
}
