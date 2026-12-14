import { AppBar, Avatar, BottomNavigation, BottomNavigationAction, Box, Button, Chip, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Toolbar, Tooltip, Typography, useMediaQuery, useTheme } from '@mui/material'
import LogoutOutlined from '@mui/icons-material/LogoutOutlined'
import type { ReactNode } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { ROLE_LABEL } from '@dta/shared'
import { useAuth } from '../auth/AuthProvider'
import { LanguageSwitch } from '../i18n/LanguageSwitch'
import { useI18n } from '../i18n'
import { useLiveConnected } from '../live/LiveProvider'
import { Logo, LogoMark } from '../components/Logo'
import { color } from '../theme/tokens'

export interface NavItem { to: string; label: string; icon: ReactNode; end?: boolean }

const WIDTH = 248

/**
 * Khung dùng chung cho cổng quán, shipper và quản trị.
 * Máy tính: thanh điều hướng bên trái. Điện thoại: thanh dưới cùng (tối đa 5 mục) để bấm một tay.
 */
export function PortalLayout({ portal, nav, children }: { portal: string; nav: NavItem[]; children: ReactNode }) {
  const { t } = useI18n()
  const theme = useTheme()
  const desktop = useMediaQuery(theme.breakpoints.up('md'))
  const { user, signOut } = useAuth()
  const live = useLiveConnected()
  const loc = useLocation()
  const navigate = useNavigate()
  const current = nav.findIndex((n) => (n.end ? loc.pathname === n.to : loc.pathname.startsWith(n.to)))
  const logout = async () => { await signOut(); navigate('/dang-nhap') }

  const status = (
    <Chip size="small" variant="outlined" label={live ? t('Đang nhận đơn trực tiếp') : t('Mất kết nối trực tiếp')}
      icon={<Box className={live ? 'live-dot' : undefined} sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: live ? color.laDua : color.ot, ml: '8px !important' }} />} />
  )

  return (
    <Box sx={{ display: 'flex', minHeight: '100dvh' }}>
      <a className="skip-link" href="#main">{t('Bỏ qua điều hướng')}</a>
      {desktop ? (
        <Drawer variant="permanent" sx={{ width: WIDTH, flexShrink: 0, '& .MuiDrawer-paper': { width: WIDTH, boxSizing: 'border-box', borderRight: `1px solid ${color.vien}`, bgcolor: color.trang, p: 2, display: 'flex' } }}>
          <Box component="aside" aria-label={t('Thanh bên')} sx={{ display: 'flex', flexDirection: 'column', flexGrow: 1, minHeight: 0 }}>
          <Box sx={{ px: 0.5, py: 1, mb: 1 }}><Logo size={34} /></Box>
          <Typography variant="subtitle2" color="text.secondary" sx={{ px: 1, mb: 1 }}>{t(portal)}</Typography>
          <List component="nav" aria-label={t(portal)} sx={{ display: 'grid', gap: 0.5 }}>
            {nav.map((n) => (
              <ListItemButton key={n.to} component={NavLink} to={n.to} end={n.end} sx={{ '&.active': { bgcolor: color.lamNhat, color: color.lam, '& .MuiListItemIcon-root': { color: color.lam } }, '&.active .MuiListItemText-primary': { fontWeight: 700 } }}>
                <ListItemIcon sx={{ minWidth: 38 }}>{n.icon}</ListItemIcon>
                <ListItemText primary={t(n.label)} />
              </ListItemButton>
            ))}
          </List>
          <Box sx={{ flexGrow: 1 }} />
          <Box sx={{ display: 'grid', gap: 1.25, pt: 2, borderTop: `1px solid ${color.vien}` }}>
            {status}
            <LanguageSwitch />
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
              <Avatar sx={{ width: 36, height: 36, bgcolor: color.lamNhat, color: color.lam, fontWeight: 700 }}>{user?.name.trim().split(/\s+/).pop()?.[0]}</Avatar>
              <Box sx={{ minWidth: 0, flexGrow: 1 }}>
                <Typography variant="subtitle2" noWrap>{user?.name}</Typography>
                <Typography variant="caption" color="text.secondary">{user ? t(ROLE_LABEL[user.role]) : ''}</Typography>
              </Box>
            </Box>
            <Button color="inherit" startIcon={<LogoutOutlined />} onClick={logout} sx={{ justifyContent: 'flex-start' }}>{t('Đăng xuất')}</Button>
          </Box>
          </Box>
        </Drawer>
      ) : (
        <AppBar position="fixed" color="inherit" elevation={0} sx={{ borderBottom: `1px solid ${color.vien}`, bgcolor: color.trang }}>
          <Toolbar sx={{ gap: 1.5 }}>
            <LogoMark size={32} />
            <Typography variant="h6" component="p" sx={{ flexGrow: 1 }} noWrap>{t(nav[current]?.label ?? portal)}</Typography>
            <Box className={live ? 'live-dot' : undefined} role="img" aria-label={live ? t('Đang nhận đơn trực tiếp') : t('Mất kết nối trực tiếp')} sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: live ? color.laDua : color.ot }} />
            <LanguageSwitch />
            <Tooltip title={t('Đăng xuất')}><IconButton aria-label={t('Đăng xuất')} onClick={logout}><LogoutOutlined /></IconButton></Tooltip>
          </Toolbar>
        </AppBar>
      )}
      <Box component="main" id="main" tabIndex={-1} sx={{ flexGrow: 1, minWidth: 0, px: { xs: 2, md: 4 }, pt: { xs: 10, md: 4 }, pb: { xs: 11, md: 6 }, outline: 'none' }}>
        <Box sx={{ maxWidth: 1180, mx: 'auto' }}>{children}</Box>
      </Box>
      {!desktop && (
        <BottomNavigation showLabels value={current < 0 ? false : current} component="nav" aria-label={t(portal)} sx={{ position: 'fixed', bottom: 0, left: 0, right: 0, borderTop: `1px solid ${color.vien}`, height: 'calc(64px + env(safe-area-inset-bottom))', pb: 'env(safe-area-inset-bottom)', zIndex: 1100, '& .MuiBottomNavigationAction-root': { minWidth: 0, px: 0.5 } }}>
          {nav.slice(0, 5).map((n) => <BottomNavigationAction key={n.to} component={NavLink} to={n.to} end={n.end} label={t(n.label)} icon={n.icon} />)}
        </BottomNavigation>
      )}
    </Box>
  )
}
