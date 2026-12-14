import { Button, ListItemText, Menu, MenuItem } from '@mui/material'
import PlaceOutlined from '@mui/icons-material/PlaceOutlined'
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined'
import { useState } from 'react'
import { useI18n } from '../../../i18n'
import { useDeliveryArea } from '../../../location/LocationProvider'
import { color } from '../../../theme/tokens'

/** Chọn khu vực nhận hàng. Khoảng cách và phí giao ở mọi trang tính theo khu vực này (BR13). */
export function AreaPicker({ onDark = false, compact = false }: { onDark?: boolean; compact?: boolean }) {
  const { t } = useI18n()
  const { areas, area, setAreaId } = useDeliveryArea()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  return (
    <>
      <Button
        color="inherit" onClick={(e) => setAnchor(e.currentTarget)} aria-haspopup="menu" aria-expanded={!!anchor}
        startIcon={<PlaceOutlined />} endIcon={<ExpandMoreOutlined />}
        sx={{ color: onDark ? '#fff' : color.muc, borderRadius: 999, px: compact ? 1.25 : 2, minHeight: 40, maxWidth: compact ? 170 : 260, bgcolor: onDark ? 'rgba(255,255,255,.14)' : color.su, '&:hover': { bgcolor: onDark ? 'rgba(255,255,255,.22)' : color.lamNhat }, '& .MuiButton-startIcon': { mr: 0.5 } }}
      >
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{area ? t(area.name) : t('Chọn khu vực')}</span>
      </Button>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)} slotProps={{ paper: { sx: { maxHeight: 360, minWidth: 200 } } }}>
        <MenuItem dense disabled sx={{ opacity: '1 !important' }}><ListItemText primary={t('Bạn nhận hàng ở đâu?')} slotProps={{ primary: { variant: 'caption', color: 'text.secondary' } }} /></MenuItem>
        {areas.map((a) => (
          <MenuItem key={a.id} selected={a.id === area?.id} onClick={() => { setAreaId(a.id); setAnchor(null) }}>{t(a.name)}</MenuItem>
        ))}
      </Menu>
    </>
  )
}
