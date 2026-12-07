// Giờ của máy chủ. Đồng hồ máy khách có thể lệch vài phút, mà đếm ngược 10 phút của quán (BR07) phải tính theo giờ máy chủ.
let skewMs = 0

/** Gọi sau mỗi phản hồi API với header X-Server-Time. */
export function syncServerTime(header: string | null) {
  if (!header) return
  const t = Date.parse(header)
  if (Number.isFinite(t)) skewMs = t - Date.now()
}

export const serverNow = () => Date.now() + skewMs
