import { Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, InputAdornment, Stack, TextField, Typography } from '@mui/material'
import MyLocationOutlined from '@mui/icons-material/MyLocationOutlined'
import PlaceIcon from '@mui/icons-material/Place'
import SearchOutlined from '@mui/icons-material/SearchOutlined'
import PinDropOutlined from '@mui/icons-material/PinDropOutlined'
import { haversineKm, type Area } from '@dta/shared'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef, useState } from 'react'
import { useI18n } from '../../../i18n'

/** Bản đồ OpenStreetMap (Leaflet) và địa chỉ qua Nominatim: miễn phí, không cần khóa API hay thẻ thanh toán. */
export const MAPS_ENABLED = true

const HCM = { lat: 10.7769, lng: 106.7009 }
const NOMINATIM = 'https://nominatim.openstreetmap.org'

export interface PickedPlace { lat: number; lng: number; street: string }

/** Khu vực gần tâm điểm nhất. Phí giao tính theo khoảng cách tới khu vực (BR13) nên chỉ cần chọn đúng khu vực. */
export function nearestArea(areas: Area[], p: { lat: number; lng: number }): Area | null {
  let best: Area | null = null
  let bestKm = Infinity
  for (const a of areas) {
    const km = haversineKm(a, p)
    if (km < bestKm) { best = a; bestKm = km }
  }
  return best
}

interface NominatimAddress { house_number?: string; road?: string; pedestrian?: string }
interface NominatimReverse { display_name?: string; address?: NominatimAddress }
interface NominatimHit { lat: string; lon: string }

/** "Số nhà + tên đường" từ kết quả Nominatim. Không có đường thì lấy đoạn đầu của địa chỉ đầy đủ. */
function streetOf(r: NominatimReverse): string {
  const a = r.address
  const road = a?.road ?? a?.pedestrian
  if (road) return [a?.house_number, road].filter(Boolean).join(' ')
  return r.display_name?.split(',')[0]?.trim() ?? ''
}

/** Nút "Chọn trên bản đồ" và hộp thoại bản đồ. Kéo bản đồ để đưa ghim giữa khung tới đúng chỗ nhận hàng. */
export function MapPicker({ center, onPick }: { center?: { lat: number; lng: number } | null; onPick: (p: PickedPlace) => void }) {
  const { t } = useI18n()
  const [open, setOpen] = useState(false)
  const [el, setEl] = useState<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const seq = useRef(0)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [picked, setPicked] = useState<PickedPlace | null>(null)
  const [label, setLabel] = useState('')
  const [query, setQuery] = useState('')
  const startAt = useRef(center ?? HCM)
  startAt.current = center ?? HCM

  useEffect(() => {
    if (!open || !el) return
    setError(''); setPicked(null); setLabel('')
    const map = L.map(el, { center: [startAt.current.lat, startAt.current.lng], zoom: center ? 16 : 14 })
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; OpenStreetMap' }).addTo(map)
    mapRef.current = map
    // Hộp thoại còn đang trượt vào lúc dựng, nên báo cho Leaflet tính lại kích thước khung.
    const fix = window.setTimeout(() => map.invalidateSize(), 250)

    let timer = 0
    let ctrl: AbortController | null = null
    const lookup = () => {
      const c = map.getCenter()
      const pos = { lat: c.lat, lng: c.lng }
      const mine = ++seq.current
      ctrl?.abort()
      ctrl = new AbortController()
      setBusy(true)
      fetch(`${NOMINATIM}/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=vi&lat=${pos.lat}&lon=${pos.lng}`, { signal: ctrl.signal })
        .then((r) => { if (!r.ok) throw new Error('reverse'); return r.json() as Promise<NominatimReverse> })
        .then((r) => { if (mine === seq.current) { setPicked({ ...pos, street: streetOf(r) }); setLabel(r.display_name ?? ''); setBusy(false) } })
        .catch((e: unknown) => {
          if ((e as Error).name === 'AbortError' || mine !== seq.current) return
          setPicked({ ...pos, street: '' }); setLabel(''); setBusy(false)
        })
    }
    // Đợi bản đồ đứng yên khoảng 0,7 giây mới hỏi địa chỉ, để không gửi dồn dập (Nominatim giới hạn 1 yêu cầu mỗi giây).
    const onMove = () => { setBusy(true); window.clearTimeout(timer); timer = window.setTimeout(lookup, 700) }
    map.on('moveend', onMove)
    onMove()
    return () => { window.clearTimeout(fix); window.clearTimeout(timer); ctrl?.abort(); map.off(); map.remove(); mapRef.current = null }
  }, [open, el]) // eslint-disable-line react-hooks/exhaustive-deps -- tâm ban đầu lấy từ startAt, không dựng lại bản đồ khi nó đổi

  const search = () => {
    const q = query.trim()
    if (!q || !mapRef.current) return
    setError('')
    fetch(`${NOMINATIM}/search?format=jsonv2&limit=1&countrycodes=vn&accept-language=vi&viewbox=106.35,11.2,107.05,10.3&q=${encodeURIComponent(q)}`)
      .then((r) => { if (!r.ok) throw new Error('search'); return r.json() as Promise<NominatimHit[]> })
      .then((hits) => {
        const h = hits[0]
        if (!h) { setError(t('Không tìm thấy địa chỉ này.')); return }
        mapRef.current?.setView([Number(h.lat), Number(h.lon)], 17)
      })
      .catch(() => setError(t('Không tìm được địa chỉ lúc này. Bạn thử lại sau hoặc kéo bản đồ.')))
  }

  const locate = () => {
    if (!navigator.geolocation) { setError(t('Trình duyệt không lấy được vị trí của bạn.')); return }
    navigator.geolocation.getCurrentPosition(
      (p) => mapRef.current?.setView([p.coords.latitude, p.coords.longitude], 17),
      () => setError(t('Trình duyệt không lấy được vị trí của bạn.')),
      { enableHighAccuracy: true, timeout: 10000 },
    )
  }

  const confirm = () => { if (picked) { onPick(picked); setOpen(false) } }

  return (
    <>
      <Button type="button" variant="outlined" startIcon={<PinDropOutlined />} onClick={() => setOpen(true)} sx={{ alignSelf: 'flex-start' }}>
        {t('Chọn trên bản đồ')}
      </Button>
      <Dialog open={open} onClose={() => setOpen(false)} maxWidth="sm" fullWidth aria-labelledby="map-title">
        <DialogTitle id="map-title">{t('Chọn vị trí giao hàng')}</DialogTitle>
        <DialogContent>
          <Stack spacing={1.5} sx={{ pt: 0.5 }}>
            <TextField
              size="small" label={t('Tìm địa chỉ')} value={query} onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); search() } }}
              slotProps={{ input: { endAdornment: (
                <InputAdornment position="end">
                  <IconButton aria-label={t('Tìm')} onClick={search} edge="end"><SearchOutlined /></IconButton>
                  <IconButton aria-label={t('Dùng vị trí của tôi')} onClick={locate} edge="end"><MyLocationOutlined /></IconButton>
                </InputAdornment>
              ) } }}
            />
            {error && <Alert severity="error">{error}</Alert>}
            <Box sx={{ position: 'relative', height: 360, borderRadius: 2, overflow: 'hidden', bgcolor: 'action.hover' }}>
              <div ref={setEl} style={{ position: 'absolute', inset: 0 }} />
              {!el && <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>}
              {/* Ghim cố định giữa khung, mũi ghim chạm đúng tâm bản đồ. zIndex cao hơn các lớp của Leaflet (tới 1000). */}
              <PlaceIcon color="error" sx={{ position: 'absolute', left: '50%', top: '50%', zIndex: 1000, fontSize: 44, transform: 'translate(-50%, -100%)', pointerEvents: 'none', filter: 'drop-shadow(0 2px 2px rgba(0,0,0,.35))' }} />
            </Box>
            <Typography variant="body2" color="text.secondary" sx={{ minHeight: 40 }}>
              {busy ? t('Đang lấy địa chỉ…') : label || t('Kéo bản đồ để đưa ghim tới đúng nơi nhận hàng.')}
            </Typography>
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" onClick={() => setOpen(false)}>{t('Đóng bản đồ')}</Button>
          <Button variant="contained" onClick={confirm} disabled={!picked || busy}>{t('Dùng vị trí này')}</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
