import { ToggleButton, ToggleButtonGroup } from '@mui/material'
import { color } from '../theme/tokens'
import { LANGS, useI18n, type Lang } from './index'

// Tên ngôn ngữ luôn viết bằng chính ngôn ngữ đó, để người đang đọc sai ngôn ngữ vẫn tìm thấy.
const NAME: Record<Lang, string> = { vi: 'Tiếng Việt', en: 'English' }

/** Nút chuyển ngôn ngữ VI | EN. Lựa chọn được nhớ trong trình duyệt. */
export function LanguageSwitch({ size = 'small' }: { size?: 'small' | 'medium' }) {
  const { lang, setLang } = useI18n()
  return (
    <ToggleButtonGroup
      exclusive
      size={size}
      value={lang}
      onChange={(_, v: Lang | null) => { if (v) setLang(v) }}
      aria-label={lang === 'vi' ? 'Ngôn ngữ' : 'Language'}
      sx={{
        flexShrink: 0,
        '& .MuiToggleButton-root': {
          px: 1, py: 0.25, minWidth: 36, minHeight: size === 'small' ? 32 : 40, fontWeight: 700, fontSize: 13, lineHeight: 1.2, color: color.mucNhat,
          borderColor: color.vien,
          '&.Mui-selected': { color: color.trang, bgcolor: color.lam, '&:hover': { bgcolor: color.lamDam } },
        },
      }}
    >
      {LANGS.map((l) => (
        <ToggleButton key={l} value={l} lang={l} aria-label={NAME[l]} title={NAME[l]}>{l.toUpperCase()}</ToggleButton>
      ))}
    </ToggleButtonGroup>
  )
}
