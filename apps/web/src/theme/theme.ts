import '@mui/x-data-grid/themeAugmentation'
import { createTheme } from '@mui/material/styles'
import { color, font, radius } from './tokens'

const focusRing = `0 0 0 3px ${color.trang}, 0 0 0 5px ${color.lam}`

export const theme = createTheme({
  cssVariables: true,
  palette: {
    mode: 'light',
    primary: { main: color.lam, dark: color.lamDam, light: '#4A68BD', contrastText: '#FFFFFF' },
    secondary: { main: color.nghe, dark: color.ngheDam, contrastText: color.muc },
    error: { main: color.ot },
    success: { main: color.laDua },
    warning: { main: '#9A6700' },
    info: { main: color.lam },
    text: { primary: color.muc, secondary: color.mucNhat },
    background: { default: color.su, paper: color.trang },
    divider: color.vien,
  },
  shape: { borderRadius: radius.sm },
  typography: {
    fontFamily: font.body,
    fontSize: 14,
    h1: { fontFamily: font.display, fontWeight: 800, fontSize: 'clamp(2rem, 1.4rem + 2.6vw, 3.25rem)', lineHeight: 1.05, letterSpacing: '-0.025em', textWrap: 'balance' },
    h2: { fontFamily: font.display, fontWeight: 800, fontSize: 'clamp(1.5rem, 1.2rem + 1.2vw, 2.125rem)', lineHeight: 1.15, letterSpacing: '-0.02em', textWrap: 'balance' },
    h3: { fontFamily: font.display, fontWeight: 700, fontSize: '1.5rem', lineHeight: 1.2, letterSpacing: '-0.015em', textWrap: 'balance' },
    h4: { fontFamily: font.display, fontWeight: 700, fontSize: '1.25rem', lineHeight: 1.25, letterSpacing: '-0.01em' },
    h5: { fontFamily: font.display, fontWeight: 700, fontSize: '1.125rem', lineHeight: 1.3 },
    h6: { fontFamily: font.display, fontWeight: 700, fontSize: '1rem', lineHeight: 1.3 },
    subtitle1: { fontWeight: 600, fontSize: '1rem', lineHeight: 1.4 },
    subtitle2: { fontWeight: 600, fontSize: '0.875rem', lineHeight: 1.4 },
    body1: { fontSize: '1rem', lineHeight: 1.55 },
    body2: { fontSize: '0.875rem', lineHeight: 1.5 },
    caption: { fontSize: '0.8125rem', lineHeight: 1.4 },
    button: { fontWeight: 600, textTransform: 'none', letterSpacing: 0 },
  },
  components: {
    // subtitle1/2 mặc định ra thẻ h6, làm sai thứ tự tiêu đề; chỗ nào là tiêu đề thật đã đặt component riêng
    MuiTypography: { defaultProps: { variantMapping: { subtitle1: 'p', subtitle2: 'p' } } },
    MuiCssBaseline: {
      styleOverrides: {
        html: { WebkitTextSizeAdjust: '100%', colorScheme: 'light' },
        body: { backgroundColor: color.su, color: color.muc, fontFeatureSettings: '"kern", "liga"' },
        'a:focus-visible, button:focus-visible, [tabindex]:focus-visible': { outline: 'none', boxShadow: focusRing },
        '@media (prefers-reduced-motion: reduce)': {
          '*, *::before, *::after': { animationDuration: '0.01ms !important', animationIterationCount: '1 !important', transitionDuration: '0.01ms !important', scrollBehavior: 'auto !important' },
        },
      },
    },
    MuiButtonBase: { defaultProps: { disableRipple: false } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: { borderRadius: radius.sm, minHeight: 40, paddingInline: 18, transition: 'background-color .15s, box-shadow .15s, transform .15s' },
        sizeSmall: { minHeight: 34, paddingInline: 12 },
        sizeLarge: { minHeight: 48, paddingInline: 24, fontSize: '1rem' },
      },
      variants: [
        { props: { variant: 'contained', color: 'secondary' }, style: { '&:hover': { backgroundColor: color.ngheDam } } },
        { props: { variant: 'outlined', color: 'primary' }, style: { borderColor: color.vien, '&:hover': { borderColor: color.lam, backgroundColor: color.lamNhat } } },
      ],
    },
    MuiIconButton: { styleOverrides: { root: { borderRadius: radius.sm } } },
    MuiTextField: { defaultProps: { variant: 'outlined', size: 'medium' } },
    MuiOutlinedInput: {
      styleOverrides: {
        root: {
          borderRadius: radius.sm, backgroundColor: color.trang, fontSize: '1rem',
          '& .MuiOutlinedInput-notchedOutline': { borderColor: color.vien },
          '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#B4BED4' },
          '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderWidth: 2, borderColor: color.lam },
        },
      },
    },
    MuiInputLabel: { styleOverrides: { root: { fontSize: '1rem' } } },
    MuiFormHelperText: { styleOverrides: { root: { marginInline: 2, fontSize: '0.8125rem' } } },
    MuiCard: {
      defaultProps: { elevation: 0 },
      styleOverrides: { root: { borderRadius: radius.md, border: `1px solid ${color.vien}`, backgroundImage: 'none' } },
    },
    MuiPaper: { styleOverrides: { root: { backgroundImage: 'none' }, rounded: { borderRadius: radius.md } } },
    MuiDialog: { styleOverrides: { paper: { borderRadius: radius.md } } },
    MuiDrawer: { styleOverrides: { paper: { backgroundImage: 'none' } } },
    MuiChip: { styleOverrides: { root: { fontWeight: 600, borderRadius: radius.pill }, sizeSmall: { height: 24 } } },
    MuiTooltip: { styleOverrides: { tooltip: { backgroundColor: color.muc, fontSize: '0.8125rem', borderRadius: 6 } } },
    MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 600, minHeight: 44 } } },
    MuiTabs: { styleOverrides: { indicator: { height: 3, borderRadius: 3 } } },
    MuiAlert: { styleOverrides: { root: { borderRadius: radius.sm, alignItems: 'center' } } },
    MuiLink: { defaultProps: { underline: 'hover' }, styleOverrides: { root: { fontWeight: 600 } } },
    MuiListItemButton: { styleOverrides: { root: { borderRadius: radius.sm } } },
    MuiSkeleton: { styleOverrides: { root: { borderRadius: radius.sm } } },
    MuiDataGrid: { styleOverrides: { root: { borderRadius: radius.md, borderColor: color.vien, fontSize: '0.875rem' } } },
  },
})
