import { AloChat } from './AloChat'
import { AppBar, Avatar, Badge, BottomNavigation, BottomNavigationAction, Box, Button, Divider, IconButton, InputAdornment, ListItemIcon, Menu, MenuItem, TextField, Toolbar, Typography, useMediaQuery, useTheme } from '@mui/material'
import SearchOutlined from '@mui/icons-material/SearchOutlined'
import ShoppingBagOutlined from '@mui/icons-material/ShoppingBagOutlined'
import HomeOutlined from '@mui/icons-material/HomeOutlined'
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined'
import PersonOutlined from '@mui/icons-material/PersonOutlined'
import LogoutOutlined from '@mui/icons-material/LogoutOutlined'
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined'
import { useState, type ReactNode } from 'react'
import { Link as RouterLink, NavLink, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { ROLE_LABEL } from '@dta/shared'
import { useAuth } from '../../auth/AuthProvider'
import { useI18n } from '../../i18n'
import { LanguageSwitch } from '../../i18n/LanguageSwitch'
import { useCart } from '../../cart/CartProvider'
import { Logo, LogoMark } from '../../components/Logo'
import { roleHome } from '../../lib/labels'
import { color } from '../../theme/tokens'
import { AreaPicker } from './components/AreaPicker'
import { CartDrawer } from './components/CartDrawer'

function HeaderSearch() {
  const { t } = useI18n()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const loc = useLocation()
  const q = loc.pathname === '/tim-kiem' ? params.get('q') ?? '' : ''
  return (
    <Box component="form" role="search" aria-label={t('Tìm nhanh')} key={q} onSubmit={(e) => { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('q') ?? '').trim(); navigate(`/tim-kiem${v ? `?q=${encodeURIComponent(v)}` : ''}`) }} sx={{ flexGrow: 1, maxWidth: 520 }}>
      <TextField
        name="q" defaultValue={q} fullWidth size="small" placeholder={t('Tìm món hoặc tên quán')} autoComplete="off" type="search"
        slotProps={{ htmlInput: { 'aria-label': t('Tìm món hoặc tên quán'), enterKeyHint: 'search' }, input: { startAdornment: <InputAdornment position="start"><SearchOutlined fontSize="small" /></InputAdornment>, sx: { borderRadius: 999, bgcolor: color.su } } }}
        sx={{ '& .MuiOutlinedInput-notchedOutline': { borderColor: 'transparent' } }}
      />
    </Box>
  )
}

function UserMenu() {
  const { t } = useI18n()
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  if (!user) {
    return (
      <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
        <Button component={RouterLink} to="/dang-nhap" color="inherit" sx={{ display: { xs: 'none', sm: 'inline-flex' } }}>{t('Đăng nhập')}</Button>
        <Button component={RouterLink} to="/dang-ky" variant="contained" size="small">{t('Đăng ký')}</Button>
      </Box>
    )
  }
  const close = () => setAnchor(null)
  return (
    <>
      <IconButton aria-label={t('Tài khoản của {{name}}', { name: user.name })} aria-haspopup="menu" onClick={(e) => setAnchor(e.currentTarget)} sx={{ p: 0.5 }}>
        <Avatar sx={{ width: 36, height: 36, bgcolor: color.lamNhat, color: color.lam, fontWeight: 700 }}>{user.name.trim().split(/\s+/).pop()?.[0]}</Avatar>
      </IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={close} slotProps={{ paper: { sx: { minWidth: 240 } } }}>
        <Box sx={{ px: 2, py: 1 }}>
          <Typography sx={{ fontWeight: 700 }} noWrap>{user.name}</Typography>
          <Typography variant="caption" color="text.secondary">{t(ROLE_LABEL[user.role])}</Typography>
        </Box>
        <Divider />
        {user.role === 'customer' ? [
          <MenuItem key="o" onClick={() => { close(); navigate('/don-hang') }}><ListItemIcon><ReceiptLongOutlined fontSize="small" /></ListItemIcon>{t('Đơn hàng của tôi')}</MenuItem>,
          <MenuItem key="a" onClick={() => { close(); navigate('/tai-khoan') }}><ListItemIcon><PersonOutlined fontSize="small" /></ListItemIcon>{t('Tài khoản')}</MenuItem>,
        ] : (
          <MenuItem onClick={() => { close(); navigate(roleHome(user.role)) }}><ListItemIcon><StorefrontOutlined fontSize="small" /></ListItemIcon>{t('Vào trang làm việc')}</MenuItem>
        )}
        <MenuItem onClick={async () => { close(); await signOut(); navigate('/') }}><ListItemIcon><LogoutOutlined fontSize="small" /></ListItemIcon>{t('Đăng xuất')}</MenuItem>
      </Menu>
    </>
  )
}

/** Khung của cổng khách: thanh trên (khu vực, tìm kiếm, giỏ, tài khoản), thanh dưới trên điện thoại. */
export function CustomerLayout({ children }: { children: ReactNode }) {
  const { t } = useI18n()
  const theme = useTheme()
  const desktop = useMediaQuery(theme.breakpoints.up('md'))
  const { user } = useAuth()
  const cart = useCart()
  const loc = useLocation()
  const [cartOpen, setCartOpen] = useState(false)
  const accountTo = user ? (user.role === 'customer' ? '/tai-khoan' : roleHome(user.role)) : '/dang-nhap'
  const tabs = [
    { to: '/', label: 'Trang chủ', icon: <HomeOutlined />, match: (p: string) => p === '/' || p.startsWith('/quan/') },
    { to: '/tim-kiem', label: 'Tìm kiếm', icon: <SearchOutlined />, match: (p: string) => p.startsWith('/tim-kiem') },
    { to: '/don-hang', label: 'Đơn hàng', icon: <ReceiptLongOutlined />, match: (p: string) => p.startsWith('/don-hang') || p.startsWith('/dat-hang') },
    { to: accountTo, label: user ? 'Tài khoản' : 'Đăng nhập', icon: <PersonOutlined />, match: (p: string) => p.startsWith('/tai-khoan') || p.startsWith('/dang-') },
  ]
  const current = tabs.findIndex((tab) => tab.match(loc.pathname))

  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <a className="skip-link" href="#main">{t('Bỏ qua thanh điều hướng')}</a>
      <AppBar position="sticky" color="inherit" elevation={0} sx={{ bgcolor: color.trang, borderBottom: `1px solid ${color.vien}` }}>
        <Toolbar sx={{ gap: { xs: 1, md: 2.5 }, minHeight: { xs: 60, md: 68 }, px: { xs: 2, md: 4 }, maxWidth: 1320, width: '100%', mx: 'auto' }}>
          <Box component={RouterLink} to="/" aria-label={t('Đói Thì Alo, về trang chủ')} sx={{ display: 'inline-flex', textDecoration: 'none' }}>
            {desktop ? <Logo size={34} /> : <LogoMark size={34} />}
          </Box>
          <AreaPicker compact={!desktop} />
          {desktop ? <HeaderSearch /> : <Box sx={{ flexGrow: 1 }} />}
          {desktop && !user && <Button component={RouterLink} to="/dang-ky-quan" color="inherit" size="small" sx={{ color: 'text.secondary' }}>{t('Mở quán')}</Button>}
          <IconButton aria-label={t('Giỏ hàng, {{count}} món', { count: cart.count })} onClick={() => setCartOpen(true)}>
            <Badge badgeContent={cart.count} color="secondary" max={99} sx={{ '& .MuiBadge-badge': { color: color.muc, fontWeight: 700 } }}><ShoppingBagOutlined /></Badge>
          </IconButton>
          <LanguageSwitch />
          {(desktop || user) && <UserMenu />}
        </Toolbar>
      </AppBar>

      <Box component="main" id="main" tabIndex={-1} sx={{ flexGrow: 1, outline: 'none', pb: { xs: 10, md: 0 } }}>{children}</Box>

      {desktop ? (
        <Box component="footer" sx={{ borderTop: `1px solid ${color.vien}`, bgcolor: color.trang, mt: 8 }}>
          <Box sx={{ maxWidth: 1320, mx: 'auto', px: 4, py: 3, display: 'flex', justifyContent: 'space-between', gap: 2, flexWrap: 'wrap', alignItems: 'center' }}>
            <Logo size={26} />
            <Typography variant="caption" color="text.secondary">{t('Đồ án môn Phân tích thiết kế hệ thống thông tin, Đại học Công nghệ Sài Gòn (STU), 2026. Quán và món trong ứng dụng là dữ liệu mẫu.')}</Typography>
            <Button component={RouterLink} to="/dang-ky-quan" size="small">{t('Bạn có quán? Đăng ký bán hàng')}</Button>
          </Box>
        </Box>
      ) : (
        <BottomNavigation showLabels value={current < 0 ? false : current} component="nav" aria-label={t('Điều hướng chính')} sx={{ position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 1100, borderTop: `1px solid ${color.vien}`, height: 'calc(64px + env(safe-area-inset-bottom))', pb: 'env(safe-area-inset-bottom)' }}>
          {tabs.map((tab) => <BottomNavigationAction key={tab.to} component={NavLink} to={tab.to} label={t(tab.label)} icon={tab.icon} />)}
        </BottomNavigation>
      )}
      {user?.role === "customer" && loc.pathname !== "/dat-hang" && <AloChat key={user.id} showCart={() => setCartOpen(true)} />}
      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </Box>
  )
}
